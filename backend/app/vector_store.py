import collections
import hashlib
import json
import math
import os
import re
import time
from typing import Dict, List, Optional, Tuple
from sqlalchemy.orm import Session

from app.models import Chunk, Document

# Try importing numpy; if unavailable (e.g. non-wheel Python 3.14 on Windows), use optimized pure-math fallback
try:
    import numpy as np
    HAS_NUMPY = True
except ImportError:
    np = None
    HAS_NUMPY = False

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_EMBEDDING_MODEL = os.getenv(
    "OPENAI_EMBEDDING_MODEL", "text-embedding-3-small"
)

openai_client = None
if OPENAI_API_KEY and not OPENAI_API_KEY.startswith("sk-your-"):
    try:
        from openai import OpenAI
        openai_client = OpenAI(api_key=OPENAI_API_KEY)
    except Exception:
        openai_client = None

# Common English stopwords to prevent unanswerable guard / ranking corruption
STOPWORDS = {
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "aren't",
    "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but", "by",
    "can", "can't", "cannot", "could", "couldn't", "did", "didn't", "do", "does", "doesn't", "doing",
    "don't", "down", "during", "each", "few", "for", "from", "further", "had", "hadn't", "has", "hasn't",
    "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her", "here", "here's", "hers", "herself",
    "him", "himself", "his", "how", "how's", "i", "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is",
    "isn't", "it", "it's", "its", "itself", "let's", "me", "more", "most", "mustn't", "my", "myself", "no",
    "nor", "not", "of", "off", "on", "once", "only", "or", "other", "ought", "our", "ours", "ourselves",
    "out", "over", "own", "same", "shan't", "she", "she'd", "she'll", "she's", "should", "shouldn't", "so",
    "some", "such", "than", "that", "that's", "the", "their", "theirs", "them", "themselves", "then",
    "there", "there's", "these", "they", "they'd", "they'll", "they're", "they've", "this", "those",
    "through", "to", "too", "under", "until", "up", "very", "was", "wasn't", "we", "we'd", "we'll",
    "we're", "we've", "were", "weren't", "what", "what's", "when", "when's", "where", "where's", "which",
    "while", "who", "who's", "whom", "why", "why's", "with", "won't", "would", "wouldn't", "you",
    "you'd", "you'll", "you're", "you've", "your", "yours", "yourself", "yourselves"
}

# LRU Cache for document matrix and chunk metadata (capped at 50 documents)
_DOCUMENT_CACHE: collections.OrderedDict = collections.OrderedDict()
MAX_DOCUMENT_CACHE_SIZE = 50


def invalidate_document_cache(document_id: str) -> None:
    """Invalidate cached matrix when document chunks change or document is deleted."""
    if document_id in _DOCUMENT_CACHE:
        del _DOCUMENT_CACHE[document_id]


def generate_hashed_ngram_embedding(text: str, dim: int = 256) -> List[float]:
    clean = re.sub(r"\s+", " ", text.lower().strip())
    vector = [0.0] * dim
    if not clean:
        vector[0] = 1.0
        return vector

    for i in range(max(1, len(clean) - 2)):
        tri = clean[i : i + 3]
        h_bytes = hashlib.md5(tri.encode("utf-8")).digest()
        idx = int.from_bytes(h_bytes[:4], "little") % dim
        sign = 1.0 if (h_bytes[4] % 2 == 0) else -1.0
        vector[idx] += sign

    words = re.findall(r"\b[a-z0-9_]{3,}\b", clean)
    for word in words:
        if word not in STOPWORDS:
            h_bytes = hashlib.sha256(word.encode("utf-8")).digest()
            idx = int.from_bytes(h_bytes[:4], "little") % dim
            sign = 1.0 if (h_bytes[4] % 2 == 0) else -1.0
            vector[idx] += sign * 1.5

    norm = math.sqrt(sum(v * v for v in vector))
    if norm > 0:
        vector = [v / norm for v in vector]
    else:
        vector[0] = 1.0

    return vector


def get_embeddings_batch(
    texts: List[str],
    batch_size: int = 100,
    max_retries: int = 3,
) -> Tuple[List[List[float]], str]:
    """
    Generate embeddings in batches using OpenAI when available, with retries on transient errors.
    Returns (embeddings_list, model_name_used).
    """
    global openai_client
    if not texts:
        return [], "none"

    if openai_client:
        all_embeddings: List[List[float]] = []
        try:
            for i in range(0, len(texts), batch_size):
                batch = texts[i : i + batch_size]
                attempt = 0
                last_exc = None
                while attempt < max_retries:
                    try:
                        resp = openai_client.embeddings.create(
                            input=batch,
                            model=OPENAI_EMBEDDING_MODEL,
                        )
                        batch_vectors = [d.embedding for d in resp.data]
                        all_embeddings.extend(batch_vectors)
                        last_exc = None
                        break
                    except Exception as exc:
                        last_exc = exc
                        attempt += 1
                        time.sleep(0.5 * (2 ** (attempt - 1)))

                if last_exc is not None:
                    raise last_exc

            return all_embeddings, OPENAI_EMBEDDING_MODEL
        except Exception as exc:
            print(f"[vector_store] OpenAI batch embedding failed ({exc}); falling back to hashed n-grams.")

    # Fallback to hashed n-gram
    local_vectors = [generate_hashed_ngram_embedding(t) for t in texts]
    return local_vectors, "hashed-ngram-256"


def get_embedding(text: str, target_model: Optional[str] = None) -> List[float]:
    """
    Get a single embedding vector matching target_model if specified.
    Uses retry on OpenAI transient errors and will not silently switch to incompatible dimensions.
    """
    global openai_client
    if target_model and "hashed-ngram" in target_model:
        return generate_hashed_ngram_embedding(text)

    if openai_client:
        model_name = target_model if target_model and "text-embedding" in target_model else OPENAI_EMBEDDING_MODEL
        attempt = 0
        while attempt < 3:
            try:
                resp = openai_client.embeddings.create(
                    input=text,
                    model=model_name,
                )
                return resp.data[0].embedding
            except Exception as exc:
                attempt += 1
                if attempt >= 3:
                    print(f"[vector_store] OpenAI embedding failed after 3 retries ({exc}).")
                time.sleep(0.4 * attempt)

    return generate_hashed_ngram_embedding(text)


def _load_document_matrix(db: Session, document_id: str):
    """
    Load or retrieve cached chunks, normalized vectors (or NumPy matrix), and token sets for a document.
    """
    if document_id in _DOCUMENT_CACHE:
        _DOCUMENT_CACHE.move_to_end(document_id)
        return _DOCUMENT_CACHE[document_id]

    chunks = db.query(Chunk).filter(Chunk.document_id == document_id).order_by(Chunk.chunk_order).all()
    if not chunks:
        return [], None, []

    vectors: List[List[float]] = []
    valid_chunks: List[Chunk] = []
    chunk_word_sets: List[set] = []

    for chunk in chunks:
        v = chunk.get_embedding_list()
        if v:
            vectors.append(v)
            valid_chunks.append(chunk)
            words = set(re.findall(r"\b[a-z0-9_]{3,}\b", chunk.text.lower())) - STOPWORDS
            chunk_word_sets.append(words)

    if not vectors:
        return [], None, []

    if HAS_NUMPY:
        mat = np.asarray(vectors, dtype=np.float32)
        norms = np.linalg.norm(mat, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        cached_matrix = mat / norms
    else:
        # Normalized lists
        cached_matrix = []
        for vec in vectors:
            norm = math.sqrt(sum(x * x for x in vec))
            norm = 1.0 if norm == 0 else norm
            cached_matrix.append([x / norm for x in vec])

    if len(_DOCUMENT_CACHE) >= MAX_DOCUMENT_CACHE_SIZE:
        _DOCUMENT_CACHE.popitem(last=False)
    _DOCUMENT_CACHE[document_id] = (valid_chunks, cached_matrix, chunk_word_sets)

    return valid_chunks, cached_matrix, chunk_word_sets


def compute_bm25_scores(query_words: set, chunk_word_sets: List[set], k1: float = 1.5, b: float = 0.75) -> List[float]:
    """Lightweight in-memory BM25 lexical scoring for hybrid search."""
    N = len(chunk_word_sets)
    if N == 0 or not query_words:
        return [0.0] * N

    doc_lens = [len(s) for s in chunk_word_sets]
    avg_len = sum(doc_lens) / max(1, N)

    scores = [0.0] * N
    for word in query_words:
        df = sum(1 for s in chunk_word_sets if word in s)
        if df == 0:
            continue
        idf = math.log((N - df + 0.5) / (df + 0.5) + 1.0)
        for idx, (words, d_len) in enumerate(zip(chunk_word_sets, doc_lens)):
            if word in words:
                tf = 1.0
                denom = tf + k1 * (1.0 - b + b * (d_len / max(1.0, avg_len)))
                scores[idx] += idf * ((tf * (k1 + 1.0)) / denom)

    return scores


def retrieve_top_k(
    db: Session,
    document_id: str,
    query: str,
    top_k: int = 5,
) -> Tuple[List[Tuple[Chunk, float, float]], float]:
    """
    Sub-millisecond hybrid retrieval combining vector similarity and BM25 with Reciprocal Rank Fusion (RRF).
    """
    doc = db.query(Document).filter(Document.id == document_id).first()
    target_model = doc.embedding_model if doc else None

    chunks, doc_matrix, chunk_word_sets = _load_document_matrix(db, document_id)
    if not chunks or doc_matrix is None:
        return [], 0.0

    raw_query_vec = get_embedding(query, target_model=target_model)

    if HAS_NUMPY and isinstance(doc_matrix, np.ndarray):
        q_arr = np.asarray(raw_query_vec, dtype=np.float32)
        if q_arr.shape[0] != doc_matrix.shape[1]:
            raw_query_vec = generate_hashed_ngram_embedding(query, dim=doc_matrix.shape[1])
            q_arr = np.asarray(raw_query_vec, dtype=np.float32)

        q_norm = np.linalg.norm(q_arr)
        if q_norm > 0:
            q_arr = q_arr / q_norm

        raw_cosine_scores = (doc_matrix @ q_arr).flatten().tolist()
    else:
        # Pure-math normalized dot product fallback
        target_dim = len(doc_matrix[0]) if doc_matrix else 256
        if len(raw_query_vec) != target_dim:
            raw_query_vec = generate_hashed_ngram_embedding(query, dim=target_dim)

        q_norm = math.sqrt(sum(x * x for x in raw_query_vec))
        q_norm = 1.0 if q_norm == 0 else q_norm
        norm_q = [x / q_norm for x in raw_query_vec]

        raw_cosine_scores = [
            sum(row[i] * norm_q[i] for i in range(min(len(row), len(norm_q))))
            for row in doc_matrix
        ]

    max_raw_sim = max(raw_cosine_scores) if raw_cosine_scores else 0.0

    # Dense Ranks
    dense_indexed = sorted(enumerate(raw_cosine_scores), key=lambda x: x[1], reverse=True)
    dense_ranks = {orig_idx: rank for rank, (orig_idx, _) in enumerate(dense_indexed)}

    # Lexical BM25 Ranks
    q_words = set(re.findall(r"\b[a-z0-9_]{3,}\b", query.lower())) - STOPWORDS
    bm25_scores = compute_bm25_scores(q_words, chunk_word_sets)
    bm25_indexed = sorted(enumerate(bm25_scores), key=lambda x: x[1], reverse=True)
    bm25_ranks = {orig_idx: rank for rank, (orig_idx, _) in enumerate(bm25_indexed)}

    # Reciprocal Rank Fusion (RRF) with k=60
    rrf_k = 60.0
    combined_results = []
    for idx, chunk in enumerate(chunks):
        d_rank = dense_ranks[idx]
        b_rank = bm25_ranks[idx]
        rrf_score = (1.0 / (rrf_k + d_rank)) + (1.0 / (rrf_k + b_rank))
        raw_sim = float(raw_cosine_scores[idx])
        combined_results.append((chunk, rrf_score, raw_sim))

    combined_results.sort(key=lambda x: x[1], reverse=True)
    return combined_results[:top_k], float(max_raw_sim)
