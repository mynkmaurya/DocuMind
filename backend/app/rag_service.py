import asyncio
import json
import os
import re
import uuid
from datetime import datetime, timezone
from typing import Any, AsyncGenerator, Dict, List, Optional
from fastapi import Request

from app.database import SessionLocal
from app.models import Chunk, Conversation, Message
from app.vector_store import (
    OPENAI_API_KEY,
    OPENAI_CHAT_MODEL,
    STOPWORDS,
    retrieve_top_k,
)

async_openai_client = None
if OPENAI_API_KEY and not OPENAI_API_KEY.startswith("sk-your-"):
    try:
        from openai import AsyncOpenAI
        async_openai_client = AsyncOpenAI(api_key=OPENAI_API_KEY)
    except Exception:
        async_openai_client = None

TOP_K_CHUNKS = int(os.getenv("TOP_K_CHUNKS", "5"))
RAW_SIM_THRESHOLD = float(os.getenv("RAW_SIM_THRESHOLD", "0.22"))


def format_sse(event: str, data: Any) -> str:
    json_data = json.dumps(data) if not isinstance(data, str) else data
    return f"event: {event}\ndata: {json_data}\n\n"


def _extract_recent_history(
    messages: List[Message], max_turns: int = 4
) -> List[Dict[str, str]]:
    """Format past conversation turns for chat context."""
    history = []
    # Take up to max_turns messages
    recent = messages[-max_turns:] if len(messages) > max_turns else messages
    for m in recent:
        if m.role in ("user", "assistant") and m.text:
            history.append({"role": m.role, "content": m.text})
    return history


def _rewrite_query_with_history(current_question: str, prior_messages: List[Message]) -> str:
    """Enhance follow-up queries with key nouns/context from previous turns."""
    if not prior_messages:
        return current_question

    last_user_msg = next((m.text for m in reversed(prior_messages) if m.role == "user"), None)
    if not last_user_msg:
        return current_question

    q_lower = current_question.lower()
    # Check if current question has ambiguous pronouns or follow-up signals
    has_pronouns = any(
        w in q_lower.split()
        for w in ["it", "this", "that", "these", "those", "they", "them", "second", "first", "third", "former", "latter"]
    )
    if has_pronouns or len(current_question.split()) < 4:
        # Extract meaningful nouns/words from previous question
        prior_words = [
            w for w in re.findall(r"\b[a-zA-Z0-9_-]{3,}\b", last_user_msg)
            if w.lower() not in STOPWORDS
        ]
        if prior_words:
            return f"{current_question} (Context: {' '.join(prior_words[:6])})"

    return current_question


async def stream_rag_response(
    conversation_id: str,
    question: str,
    request: Optional[Request] = None,
) -> AsyncGenerator[str, None]:
    # 1. Short-lived DB session: save user message & load context
    db = SessionLocal()
    user_msg_id = f"user-{uuid.uuid4().hex[:12]}"
    assistant_msg_id = f"asst-{uuid.uuid4().hex[:12]}"
    now_utc = datetime.now(timezone.utc)

    try:
        conv = db.query(Conversation).filter(Conversation.id == conversation_id).first()
        if not conv:
            yield format_sse("error", {"message": "Conversation not found."})
            return

        doc_id = conv.document_id

        # Save user message immediately
        user_message = Message(
            id=user_msg_id,
            conversation_id=conversation_id,
            role="user",
            text=question,
            timestamp=now_utc,
            citations=None,
        )
        db.add(user_message)
        db.commit()

        # Load prior messages for conversation history
        prior_messages = (
            db.query(Message)
            .filter(Message.conversation_id == conversation_id, Message.id != user_msg_id)
            .order_by(Message.timestamp.asc())
            .all()
        )
        history_turns = _extract_recent_history(prior_messages, max_turns=6)
        expanded_query = _rewrite_query_with_history(question, prior_messages)

        # Offload synchronous retrieval to thread so event loop never blocks
        scored_results, max_raw_sim = await asyncio.to_thread(
            retrieve_top_k, db, doc_id, expanded_query, TOP_K_CHUNKS
        )

        # Build chunk data structures while session is open
        chunks_info = []
        for rank_idx, (chunk, rrf_score, raw_sim) in enumerate(scored_results, start=1):
            chunks_info.append({
                "label_id": rank_idx,  # [1], [2], ...
                "chunk_id": chunk.id,
                "document_id": chunk.document_id,
                "page_number": chunk.page_number,
                "text": chunk.text,
                "raw_sim": raw_sim,
                "rrf_score": rrf_score,
            })
    finally:
        # Crucial fix: Close database session before entering long-running async stream!
        db.close()

    # 2. Strict Unanswerable Guard on raw cosine similarity
    is_unanswerable = (
        len(chunks_info) == 0
        or (max_raw_sim < RAW_SIM_THRESHOLD and max_raw_sim > 0.0)
    )

    if is_unanswerable:
        fallback_text = (
            "The uploaded document does not contain enough information to answer this question."
        )
        words = fallback_text.split(" ")
        for i, word in enumerate(words):
            if request and await request.is_disconnected():
                return
            token = word + (" " if i < len(words) - 1 else "")
            yield format_sse("token", {"token": token})
            await asyncio.sleep(0.015)

        yield format_sse("citations", [])
        yield format_sse(
            "done",
            {"message_id": assistant_msg_id, "full_text": fallback_text},
        )

        # Persist fallback in fresh session
        save_db = SessionLocal()
        try:
            asst_msg = Message(
                id=assistant_msg_id,
                conversation_id=conversation_id,
                role="assistant",
                text=fallback_text,
                timestamp=datetime.now(timezone.utc),
                citations=json.dumps([]),
            )
            save_db.add(asst_msg)
            save_db.commit()
        finally:
            save_db.close()
        return

    # 3. Format context using concise [1], [2] tags instead of verbose IDs
    passages = []
    chunk_by_label: Dict[int, Dict] = {}
    for item in chunks_info:
        label = item["label_id"]
        chunk_by_label[label] = item
        passages.append(
            f"[{label}] (Page {item['page_number']}):\n{item['text']}"
        )
    context_text = "\n\n---\n\n".join(passages)

    raw_response_text = ""

    # 4. Stream response with AsyncOpenAI (or local fallback)
    if async_openai_client:
        system_instruction = (
            "You are DocuMind, an assistant strictly answering questions grounded in the provided document passages.\n"
            "Rules:\n"
            "1. Answer ONLY using information explicitly stated in the passages.\n"
            "2. Whenever you state a fact or point, cite the source passage number with [1], [2], etc., right after it.\n"
            "3. If the passages do not contain enough information to answer, state: "
            "'The uploaded document does not contain enough information to answer this question.'\n"
            "4. Only cite passage numbers that were provided (e.g., [1] through [5])."
        )

        user_content = f"Passages:\n{context_text}\n\nQuestion: {question}"

        messages_payload = [{"role": "system", "content": system_instruction}]
        if history_turns:
            messages_payload.extend(history_turns)
        messages_payload.append({"role": "user", "content": user_content})

        try:
            stream = await async_openai_client.chat.completions.create(
                model=OPENAI_CHAT_MODEL,
                messages=messages_payload,
                stream=True,
                temperature=0.2,
            )

            # Stream tokens live, rewriting citation tags like [1] to [Page X] on the fly
            bracket_buffer = ""
            async for chunk_resp in stream:
                if request and await request.is_disconnected():
                    print(f"[rag_service] Client disconnected during streaming. Halting generation.")
                    return

                delta = chunk_resp.choices[0].delta.content or ""
                if not delta:
                    continue

                raw_response_text += delta

                # Buffer citation characters to transform [1] into [Page X] cleanly
                i = 0
                while i < len(delta):
                    char = delta[i]
                    if bracket_buffer:
                        bracket_buffer += char
                        if char == "]":
                            match = re.match(r"\[(\d+)\]", bracket_buffer)
                            if match:
                                label_num = int(match.group(1))
                                if label_num in chunk_by_label:
                                    out_str = f"[Page {chunk_by_label[label_num]['page_number']}]"
                                else:
                                    out_str = bracket_buffer
                            else:
                                out_str = bracket_buffer
                            yield format_sse("token", {"token": out_str})
                            bracket_buffer = ""
                        elif len(bracket_buffer) > 10:
                            # Not a citation tag, flush buffer
                            yield format_sse("token", {"token": bracket_buffer})
                            bracket_buffer = ""
                    elif char == "[":
                        bracket_buffer = "["
                    else:
                        yield format_sse("token", {"token": char})
                    i += 1

            if bracket_buffer:
                yield format_sse("token", {"token": bracket_buffer})

        except Exception as exc:
            print(f"[rag_service] AsyncOpenAI streaming error: {exc}. Using deterministic local synthesis.")
            raw_response_text = ""

    # Deterministic local fallback if OpenAI is offline / unavailable
    if not raw_response_text:
        top_items = chunks_info[:3]
        parts = []
        for item in top_items:
            snippet = item["text"].strip().replace("\n", " ")
            if len(snippet) > 220:
                snippet = snippet[:220].rsplit(" ", 1)[0] + "..."
            parts.append(f"Based on Page {item['page_number']}, {snippet} [{item['label_id']}]")
        raw_response_text = " ".join(parts)

        words = raw_response_text.split(" ")
        for i, word in enumerate(words):
            if request and await request.is_disconnected():
                return
            token = word + (" " if i < len(words) - 1 else "")
            # Transform [1] in fallback tokens
            for lbl, info in chunk_by_label.items():
                token = token.replace(f"[{lbl}]", f"[Page {info['page_number']}]")
            yield format_sse("token", {"token": token})
            await asyncio.sleep(0.02)

    # 5. Extract citations & format verified output
    cited_nums = [int(n) for n in re.findall(r"\[(\d+)\]", raw_response_text)]
    verified_citations: List[Dict] = []
    seen_chunks = set()

    clean_text = raw_response_text
    for num in cited_nums:
        if num in chunk_by_label:
            matched_chunk = chunk_by_label[num]
            clean_text = clean_text.replace(f"[{num}]", f"[Page {matched_chunk['page_number']}]")
            cid = matched_chunk["chunk_id"]
            if cid not in seen_chunks:
                seen_chunks.add(cid)
                verified_citations.append({
                    "chunk_id": matched_chunk["chunk_id"],
                    "document_id": matched_chunk["document_id"],
                    "page_number": matched_chunk["page_number"],
                    "excerpt": matched_chunk["text"][:280].strip(),
                })

    # Also check if any old [CHUNK:id] exists in fallback
    for match in re.findall(r"\[CHUNK:([^\]]+)\]", clean_text):
        clean_text = clean_text.replace(f"[CHUNK:{match}]", "")

    clean_text = re.sub(r" +", " ", clean_text).strip()

    yield format_sse("citations", verified_citations)
    yield format_sse(
        "done",
        {"message_id": assistant_msg_id, "full_text": clean_text},
    )

    # 6. Save assistant message in short-lived fresh DB session
    save_db = SessionLocal()
    try:
        asst_msg = Message(
            id=assistant_msg_id,
            conversation_id=conversation_id,
            role="assistant",
            text=clean_text,
            timestamp=datetime.now(timezone.utc),
            citations=json.dumps(verified_citations),
        )
        save_db.add(asst_msg)
        save_db.commit()
    finally:
        save_db.close()
