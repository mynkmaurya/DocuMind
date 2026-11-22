import os
import re
from typing import Dict, List, Tuple

# Try importing fitz (PyMuPDF); if unavailable, fall back cleanly to pypdf
try:
    import fitz  # PyMuPDF
    HAS_PYMUPDF = True
except ImportError:
    fitz = None
    HAS_PYMUPDF = False

try:
    from pypdf import PdfReader
    HAS_PYPDF = True
except ImportError:
    PdfReader = None
    HAS_PYPDF = False


def validate_pdf_file(
    file_bytes: bytes,
    filename: str,
    max_size_mb: int = 25,
) -> None:
    if not filename.lower().endswith(".pdf"):
        raise ValueError("Invalid file format. Only .pdf files are supported.")

    max_bytes = max_size_mb * 1024 * 1024
    if len(file_bytes) > max_bytes:
        raise ValueError(
            f"File size exceeds the maximum limit of {max_size_mb} MB."
        )

    if not file_bytes.startswith(b"%PDF-"):
        raise ValueError("Corrupted or invalid PDF header. Magic bytes %PDF- not found.")


def clean_pdf_text(raw_text: str) -> str:
    """Normalize whitespace and wrapped newlines while preserving paragraph breaks."""
    if not raw_text:
        return ""
    # Standardize carriage returns
    text = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    # Replace single line-breaks inside sentences with a space, keep double newlines
    text = re.sub(r"(?<!\n)\n(?!\n)", " ", text)
    # Collapse multiple inline spaces/tabs
    text = re.sub(r"[ \t]+", " ", text)
    # Collapse 3+ newlines to 2
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split_text_into_chunks(
    text: str,
    page_number: int,
    document_id: str,
    start_order: int,
    chunk_size: int = 800,
    chunk_overlap: int = 150,
) -> Tuple[List[Dict], int]:
    """Split clean text into sliding chunks preferring paragraph and sentence boundaries."""
    if not text:
        return [], start_order

    chunks: List[Dict] = []
    order = start_order
    start = 0
    total_len = len(text)

    while start < total_len:
        end = start + chunk_size

        if end >= total_len:
            chunk_slice = text[start:total_len].strip()
            if chunk_slice:
                chunks.append({
                    "id": f"{document_id}-p{page_number}-c{order}",
                    "document_id": document_id,
                    "text": chunk_slice,
                    "page_number": page_number,
                    "chunk_order": order,
                })
                order += 1
            break

        # Search window for natural boundary (paragraph break first, then sentence break)
        search_window = text[max(start, end - chunk_overlap) : min(total_len, end + 60)]
        para_break = search_window.rfind("\n\n")

        if para_break != -1:
            actual_end = max(start, end - chunk_overlap) + para_break + 2
        else:
            sentence_break = -1
            for match in re.finditer(r"([.!?])\s+", search_window):
                sentence_break = max(start, end - chunk_overlap) + match.end()

            if sentence_break > start and sentence_break <= end + 60:
                actual_end = sentence_break
            else:
                space_pos = text.rfind(" ", start, end)
                if space_pos > start + (chunk_size // 2):
                    actual_end = space_pos
                else:
                    actual_end = end

        chunk_slice = text[start:actual_end].strip()
        if chunk_slice:
            chunks.append({
                "id": f"{document_id}-p{page_number}-c{order}",
                "document_id": document_id,
                "text": chunk_slice,
                "page_number": page_number,
                "chunk_order": order,
            })
            order += 1

        start = max(start + 1, actual_end - chunk_overlap)

    return chunks, order


def extract_and_chunk_pdf(
    file_path: str,
    document_id: str,
    chunk_size: int = 800,
    chunk_overlap: int = 150,
) -> Tuple[int, List[Dict]]:
    """
    Extracts text from PDF across pages with cross-page overlap.
    Uses PyMuPDF (fitz) when installed for 5-10x faster speed and better layout handling,
    falling back to pypdf seamlessly.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"PDF file not found at {file_path}")

    all_chunks: List[Dict] = []
    total_characters = 0
    current_order = 0
    page_count = 0
    carry_over = ""

    if HAS_PYMUPDF:
        try:
            doc = fitz.open(file_path)
            if doc.is_encrypted:
                raise ValueError("Encrypted or password-protected PDFs are not supported.")
            page_count = len(doc)
            if page_count == 0:
                raise ValueError("The uploaded PDF has 0 pages.")

            for i in range(page_count):
                page_num = i + 1
                try:
                    page = doc[i]
                    raw_text = page.get_text() or ""
                except Exception:
                    raw_text = ""

                cleaned = clean_pdf_text(raw_text)
                total_characters += len(cleaned)

                if cleaned:
                    # Prepend carry-over overlap from previous page if present
                    combined_text = (carry_over + "\n" + cleaned).strip() if carry_over else cleaned
                    chunks, current_order = split_text_into_chunks(
                        text=combined_text,
                        page_number=page_num,
                        document_id=document_id,
                        start_order=current_order,
                        chunk_size=chunk_size,
                        chunk_overlap=chunk_overlap,
                    )
                    all_chunks.extend(chunks)
                    carry_over = cleaned[-chunk_overlap:] if len(cleaned) > chunk_overlap else cleaned
                else:
                    carry_over = ""
            doc.close()
        except ValueError:
            raise
        except Exception as exc:
            raise ValueError(f"Failed to read PDF document with PyMuPDF: {exc}") from exc

    elif HAS_PYPDF:
        try:
            reader = PdfReader(file_path)
            if reader.is_encrypted:
                raise ValueError("Encrypted or password-protected PDFs are not supported.")
            page_count = len(reader.pages)
            if page_count == 0:
                raise ValueError("The uploaded PDF has 0 pages.")

            for i, page in enumerate(reader.pages):
                page_num = i + 1
                try:
                    raw_text = page.extract_text() or ""
                except Exception:
                    raw_text = ""

                cleaned = clean_pdf_text(raw_text)
                total_characters += len(cleaned)

                if cleaned:
                    combined_text = (carry_over + "\n" + cleaned).strip() if carry_over else cleaned
                    chunks, current_order = split_text_into_chunks(
                        text=combined_text,
                        page_number=page_num,
                        document_id=document_id,
                        start_order=current_order,
                        chunk_size=chunk_size,
                        chunk_overlap=chunk_overlap,
                    )
                    all_chunks.extend(chunks)
                    carry_over = cleaned[-chunk_overlap:] if len(cleaned) > chunk_overlap else cleaned
                else:
                    carry_over = ""
        except ValueError:
            raise
        except Exception as exc:
            raise ValueError(f"Failed to read PDF document with pypdf: {exc}") from exc
    else:
        raise RuntimeError("No PDF reader library available. Please install PyMuPDF or pypdf.")

    if total_characters < 15 or len(all_chunks) == 0:
        raise ValueError(
            "No extractable text was found in this PDF. Scanned image PDFs "
            "without OCR are not supported in this version."
        )

    return page_count, all_chunks
