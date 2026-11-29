# ==========================================
# Stage 1: Build Frontend PWA
# ==========================================
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ==========================================
# Stage 2: Shared Python Core Base
# ==========================================
FROM python:3.12-slim AS python-base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000 \
    HOST=0.0.0.0 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install -r requirements.txt

RUN useradd -m -u 1001 appuser && chown appuser:appuser /app

# ==========================================
# Stage 3: Slim Lite Target (MarkItDown only — $0 Render Free fallback)
# Build with: docker build --target lite -t markitdown-pwa:lite .
# ==========================================
FROM python-base AS lite

ENV PDF_ENGINE=markitdown

COPY --chown=appuser:appuser backend ./backend
COPY --chown=appuser:appuser --from=frontend-builder /app/backend/app/static ./backend/app/static

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD curl -f http://localhost:${PORT:-8000}/api/health || exit 1

CMD uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8000}

# ==========================================
# Stage 4: Full OCR Target (Default — Docling + Tesseract eng/tam/sin)
# Heavy system/PyTorch/model layers sit BEFORE app code for instant rebuilds.
# ==========================================
FROM python-base AS ocr

# System packages:
# - tesseract-ocr + language packs for English, Tamil and Sinhala OCR
# - libgl1/libglib2.0-0 are runtime libraries required by OpenCV (pulled in by Docling)
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    tesseract-ocr-tam \
    tesseract-ocr-sin \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# CPU-only PyTorch first, so Docling does not pull the multi-GB CUDA build
RUN pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu

# Install Docling alongside core requirements so pip resolves compatible versions
COPY requirements-ocr.txt ./
RUN pip install -r requirements.txt -r requirements-ocr.txt

# Bake the Docling layout + table models into the image (never downloaded at runtime)
RUN HF_HUB_OFFLINE=0 python -c "from pathlib import Path; \
from docling.utils.model_downloader import download_models; \
download_models(output_dir=Path('/opt/docling-models'), with_layout=True, with_tableformer=True, \
with_code_formula=False, with_picture_classifier=False, with_rapidocr=False)" && \
    chmod -R a+rX /opt/docling-models

# Runtime configuration:
# - DOCLING_ARTIFACTS_PATH + HF_HUB_OFFLINE=1 prevent runtime model downloads
# - OMP thread limits keep memory and CPU usage predictable on 1-CPU / 2 GB instances
ENV PDF_ENGINE=docling \
    DOCLING_ARTIFACTS_PATH=/opt/docling-models \
    HF_HUB_OFFLINE=1 \
    OMP_NUM_THREADS=2 \
    OMP_THREAD_LIMIT=1

COPY --chown=appuser:appuser backend ./backend
COPY --chown=appuser:appuser --from=frontend-builder /app/backend/app/static ./backend/app/static

USER appuser

EXPOSE 8000

# Health check — Render injects $PORT; default to 8000 locally
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:${PORT:-8000}/api/health || exit 1

# Use shell form so $PORT env var is expanded at runtime (Render sets PORT automatically)
CMD uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8000}
