import os
from pathlib import Path
from typing import List

# Base Paths
BASE_DIR = Path(__file__).resolve().parent.parent.parent
STATIC_DIR = BASE_DIR / "backend" / "app" / "static"

# Upload Limits & Security
MAX_FILE_SIZE_MB = int(os.getenv("MAX_FILE_SIZE_MB", "50"))  # Default 50 MB
MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024
MAX_BATCH_FILES = int(os.getenv("MAX_BATCH_FILES", "20"))  # Max 20 files in a single batch

# Allowed MIME types and extensions
ALLOWED_EXTENSIONS = {".pdf"}
ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/x-pdf",
    "application/acrobat",
    "applications/vnd.pdf",
    "text/pdf"
}

def _env_bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None or not value.strip():
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


# PDF / OCR engine
# PDF_ENGINE: "docling" (layout-aware + OCR) or "markitdown" (fast text-layer extraction).
# If Docling is not installed, PDFs fall back to MarkItDown automatically.
PDF_ENGINE = os.getenv("PDF_ENGINE", "docling").strip().lower()
OCR_ENABLED = _env_bool("OCR_ENABLED", True)
# Tesseract language codes, in preference order: English, Tamil, Sinhala
OCR_LANGUAGES: List[str] = [
    lang.strip()
    for lang in os.getenv("OCR_LANGUAGES", "eng,tam,sin").replace("+", ",").split(",")
    if lang.strip()
]
# OCR every page as an image, ignoring any embedded text layer (slower; for broken text layers)
OCR_FORCE_FULL_PAGE = _env_bool("OCR_FORCE_FULL_PAGE", False)
# Docling table-structure model: better tables, more memory and time
DOCLING_TABLE_STRUCTURE = _env_bool("DOCLING_TABLE_STRUCTURE", True)
# Max conversions running at once. Docling models are memory-hungry, so keep this low on small instances.
MAX_CONCURRENT_CONVERSIONS = max(1, int(os.getenv("MAX_CONCURRENT_CONVERSIONS", "1")))

# CORS Configuration
# On Render, the app serves frontend + API from the same origin, so CORS is only needed
# for local dev. Setting CORS_ORIGINS="*" via env var on Render keeps things open.
_cors_env = os.getenv("CORS_ORIGINS", "")
if _cors_env.strip() == "*":
    CORS_ORIGINS: List[str] = ["*"]
else:
    CORS_ORIGINS: List[str] = [
        origin.strip()
        for origin in (_cors_env or "http://localhost:5173,http://localhost:8000,http://127.0.0.1:5173,http://127.0.0.1:8000").split(",")
        if origin.strip()
    ]

# App Metadata
APP_NAME = "MarkItDown PWA"
APP_VERSION = "1.0.0"
APP_DESCRIPTION = "PDF to Markdown conversion with Docling + Tesseract OCR (English, Tamil, Sinhala) and Microsoft MarkItDown fallback"
