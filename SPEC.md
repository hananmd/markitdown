# Spec: Docling + Tesseract OCR Hardening — V1

## Objective

Harden and ship the uncommitted **Docling + Tesseract OCR (`eng`, `tam`, `sin`)** prototype as a production-ready V1 release for students converting digital and scanned English, Tamil, and Sinhala PDFs into clean, AI-ready Markdown.

### User Stories & Core Outcomes

1. **Multilingual Scanned & Digital PDF Conversion:** Students uploading scanned or text-layer PDFs (lecture slides, textbooks, handwritten/printed notes in English, Tamil, Sinhala, or mixed scripts) receive structured Markdown with preserved headings, tables, and clean Unicode text (no trailing Tesseract zero-width non-joiners).
2. **Production Deployment within 2 GB RAM (Render Standard):** The live app runs full Docling + Tesseract OCR on **Render Standard (1 CPU, 2 GB RAM, \$25/mo covered by \$50 Hackathon credit)** with verified memory headroom (`--memory=2g`), bounded concurrency, and non-blocking health checks during multi-second OCR runs.
3. **Zero-Code \$0 Off-Ramp (`lite` Target):** A multi-stage `Dockerfile` provides both the default `ocr` target (Docling + PyTorch CPU + Tesseract baked in) and a slim `lite` target (`PDF_ENGINE=markitdown`, no PyTorch/Tesseract) verified in CI and published to GHCR so deployment can drop back to Render Free (512 MB RAM) when the \$50 credit expires without touching application code.
4. **Lightweight Read-Only Frontend Awareness:** The PWA surfaces active backend engine/OCR capability from `/api/health`, displays which engine (`docling` vs `markitdown`) produced each converted document, sets accurate expectations during slower OCR conversions, and explains empty output when a scanned PDF hits a non-OCR (`lite`) instance.
5. **Clean Incremental Git History:** All currently uncommitted prototype work and V1 hardening changes land on a dedicated feature branch as small, independently verifiable atomic commits before merging to `main`.

---

## Tech Stack

- **Backend:** Python `3.12`, FastAPI `>=0.110.0`, Uvicorn `>=0.28.0`, Pydantic `>=2.0.0`
- **PDF & OCR Engines:**
  - Primary (`ocr` target): `docling>=2.150.0,<3` + CPU-only `torch` / `torchvision` + system `tesseract-ocr` (`tesseract-ocr-eng`, `tesseract-ocr-tam`, `tesseract-ocr-sin`), offline baked layout + TableFormer artifacts (`/opt/docling-models`, `HF_HUB_OFFLINE=1`)
  - Fallback / Slim (`lite` target): `markitdown[pdf]>=0.1.7`, `pypdf>=4.0.0`
- **Frontend PWA:** React `19.3`, TypeScript `~7.0`, Vite `8.3`, Tailwind CSS `4.3`, `marked` `18.2`, `dompurify` `3.4`, `lucide-react` `1.72`, `oxlint` `1.90`
- **Testing & Benchmarking:** `pytest>=8.0.0`, `httpx>=0.27.0`, `reportlab>=4.0.0`, Pango + Pillow fixture generator (`make_scanned_fixtures.py`), RSS/latency benchmark (`backend/scripts/benchmark.py`)
- **Container & Deployment:** Multi-stage `Dockerfile` (`frontend-builder`, `python-base`, `lite`, `ocr`), Docker Compose, GitHub Actions CI/CD + GHCR (`:latest` and `:lite`), Render Blueprint (`render.yaml`, `plan: standard`)

---

## Commands

```bash
# Backend unit & API tests (local lightweight — OCR-dependent tests auto-skip if Docling/Tesseract absent)
python -m pytest backend/tests -v

# Frontend lint, type-check, and production bundle (outputs to backend/app/static)
npm --prefix frontend run lint
npm --prefix frontend run build

# Frontend & Backend local dev servers
uvicorn backend.app.main:app --reload --port 8000
npm --prefix frontend run dev

# Build Docker targets (slim lite target vs default full OCR target)
docker build --target lite -t markitdown-pwa:lite .
docker build --target ocr -t markitdown-pwa:ocr .

# Run full pytest suite (including English, Tamil, Sinhala OCR tests) inside OCR container
docker run --rm markitdown-pwa:ocr python -m pytest backend/tests -v -p no:cacheprovider

# Run core pytest suite inside slim lite container (verifies MarkItDown-only fallback)
docker run --rm markitdown-pwa:lite python -m pytest backend/tests -v -p no:cacheprovider

# Benchmark cold-start latency, conversion time, and peak RSS under Render Standard's 2 GB RAM cap
docker run --rm --memory=2g markitdown-pwa:ocr python -m backend.scripts.benchmark
```

---

## Project Structure

```text
markitdown_self_project/
├── SPEC.md                          → V1 specification (source of truth)
├── tasks/                           → Implementation plan (plan.md) & task checklist (todo.md)
├── backend/
│   ├── app/
│   │   ├── main.py                  → FastAPI app, CORS, SPA static mount
│   │   ├── config.py                → Upload limits & PDF/OCR env configuration
│   │   ├── api/routes.py            → /api/health, /api/convert, /api/convert/download, /api/convert/batch, /api/export/zip, /api/sample
│   │   ├── services/converter.py    → DocumentConverter (Docling + Tesseract primary, MarkItDown fallback, ZWNJ cleanup, concurrency semaphore)
│   │   ├── utils/security.py        → Filename sanitization, size check, %PDF- magic-byte validation
│   │   ├── utils/zip_helper.py      → In-memory ZIP export + manifest
│   │   └── static/                  → Compiled Vite PWA bundle served by FastAPI
│   ├── scripts/
│   │   └── benchmark.py             → Cold-start, per-file timing & peak RSS memory benchmark
│   └── tests/
│       ├── fixtures/                → Image-only scanned PDFs (eng, tam, sin, mixed) + make_scanned_fixtures.py
│       ├── test_converter.py        → Converter & security unit tests
│       ├── test_api.py              → FastAPI endpoint & PWA static asset integration tests
│       └── test_ocr.py              → Engine routing, fallback, ZWNJ cleanup & multilingual OCR recall tests
├── frontend/
│   ├── public/                      → PWA manifest.json, sw.js, icons
│   └── src/
│       ├── components/              → Navbar, Dropzone, FileList, MarkdownPreview, StudyPrompts, OfflineBanner, HelpModal
│       ├── hooks/                   → usePwaInstall, useNetworkStatus
│       ├── services/api.ts          → Typed fetch client for /api/*
│       ├── types/index.ts           → Shared TypeScript interfaces (HealthInfo, ConvertedDocument, responses)
│       └── App.tsx                  → Top-level state, health polling & conversion workflow
├── Dockerfile                       → 4-stage build: frontend-builder, python-base, lite, ocr (default)
├── docker-compose.yml               → Local container orchestration with OCR env passthrough
├── render.yaml                      → Render Standard (2 GB) Blueprint + documented Free/lite off-ramp
├── requirements.txt                 → Core FastAPI + MarkItDown dependencies
├── requirements-ocr.txt             → Optional Docling dependency (installed with CPU-only PyTorch)
└── .github/workflows/ci-cd.yml      → Backend/frontend checks, lite + ocr image builds/tests, GHCR push & Render deploy hook
```

---

## Code Style

### Backend (Python 3.12 / FastAPI)
- Explicit type hints on public methods and Pydantic response models; lazy-import heavy optional dependencies (`docling`) inside guarded helper methods so core startup and `lite` installs stay fast and dependency-free.
- Offload synchronous CPU/IO work (`convert_pdf_bytes`) via Starlette's `run_in_threadpool` so `/api/health` stays responsive under load.

```python
def _convert(self, content: bytes, filename: str) -> tuple[str, str]:
    """Returns (markdown, engine_used) with automatic fallback to MarkItDown."""
    extension = Path(filename).suffix.lower()
    if extension == ".pdf" and self.pdf_engine == ENGINE_DOCLING:
        try:
            return self._convert_with_docling(content, filename), ENGINE_DOCLING
        except Exception as exc:
            logger.warning("Docling failed on '%s', falling back to MarkItDown: %s", filename, exc, exc_info=True)
    return self._convert_with_markitdown(content, extension), ENGINE_MARKITDOWN
```

### Frontend (React 19 / TypeScript / Tailwind CSS 4)
- Strict TypeScript (`tsc -b` zero errors) and `oxlint` zero warnings; functional components using the existing warm editorial palette tokens (`bg-paper`, `bg-surface`, `bg-sunken`, `text-ink`, `text-ink-soft`, `text-ink-faint`, `border-line`, `font-serif`, `font-mono`, `text-ok`, `text-err`).
- Keep UI calm, minimal, and read-only for OCR status — subtle `font-mono` metadata badges rather than heavy banners or settings drawers.

```tsx
const engineBadge = healthInfo?.ocr_enabled
  ? `Docling + OCR (${healthInfo.ocr_languages.join('·').toUpperCase()})`
  : healthInfo?.pdf_engine === 'docling'
  ? 'Docling'
  : 'MarkItDown';
```

---

## Testing Strategy

1. **Fast Local Tier (`python -m pytest backend/tests -v`):**
   - Runs security validation, API routes, ZIP export, MarkItDown conversion, ZWNJ regex cleanup, and Docling fallback logic (via `monkeypatch`).
   - Tests requiring `docling` or Tesseract language packs skip cleanly via `@requires_docling` and `@requires_ocr(...)`.
2. **Frontend Static Verification (`npm --prefix frontend run lint && npm --prefix frontend run build`):**
   - `oxlint` lint check + `tsc -b` strict type-checking + Vite production bundle output into `backend/app/static`.
3. **Container `lite` Verification (`markitdown-pwa:lite`):**
   - Runs `pytest` inside the `lite` image to confirm `docling_installed() is False`, `pdf_engine == "markitdown"`, `ocr_enabled is False` on `/api/health`, and core PDF conversion + SPA serving pass without PyTorch/Docling installed.
4. **Container `ocr` Verification (`markitdown-pwa:ocr`):**
   - Runs full `pytest` suite inside the `ocr` image with zero unexpected failures:
     - Text-layer PDF + table preservation (`test_docling_converts_text_pdf`, `test_docling_preserves_tables`)
     - Image-only scanned PDF word recall: English `>= 90%`, Tamil `>= 80%`, Sinhala `>= 80%`, Mixed `>= 80%`, with zero trailing `U+200C` after Tamil virama / Sinhala al-lakuna
     - Known skewed-scan reading-order limitation remains tracked via `@pytest.mark.xfail(strict=True)`
5. **Memory & Performance Verification (`benchmark.py` under `--memory=2g`):**
   - Runs `backend.scripts.benchmark` inside `markitdown-pwa:ocr` capped at `--memory=2g` (matching Render Standard) across all scanned and sample PDFs to verify no OOM occurs and peak RSS stays safely below 2 GB (`< 1,800 MB`). If TableFormer pushes peak RSS unsafe on 2 GB, `DOCLING_TABLE_STRUCTURE` default on `render.yaml` will be tuned accordingly based on measured numbers.

---

## Boundaries

- **Always do:**
  - Work on a dedicated feature branch (never commit directly to `main` during implementation).
  - Split existing uncommitted prototype changes and new hardening changes into small, logical, independently testable commits.
  - Run `pytest` and/or `npm --prefix frontend run lint && npm --prefix frontend run build` after any slice touching backend or frontend code, and rebuild `backend/app/static` whenever frontend code changes.
  - Preserve 100% backward compatibility on existing `/api/*` JSON fields (new fields like `engine`, `pdf_engine`, `ocr_enabled`, `ocr_languages` are strictly additive).
  - Keep Docker layer ordering cache-friendly (`apt`, PyTorch, `requirements-ocr.txt`, and `/opt/docling-models` cached *before* `COPY backend` and `COPY --from=frontend-builder`).
- **Ask first:**
  - Adding any new Python or npm dependency beyond what is already in `requirements.txt`, `requirements-ocr.txt`, and `frontend/package.json`.
  - Changing Render plan tier (`plan: standard`), changing `DOCLING_TABLE_STRUCTURE` default if benchmark RSS exceeds safe 2 GB headroom, or pushing/merging to remote `origin/main`.
  - Altering existing security limits (`MAX_FILE_SIZE_MB=50`, `MAX_BATCH_FILES=20`, `%PDF-` magic-byte enforcement).
- **Never do:**
  - Persist user-uploaded PDFs or converted Markdown permanently to disk or logs.
  - Commit secrets, `.env` files, or API tokens.
  - Download HuggingFace/Docling models at container runtime (`HF_HUB_OFFLINE=1` must remain enforced in production `ocr` containers).
  - Delete or weaken failing tests (or remove `strict=True` on the documented `xfail`) to make CI green.

---

## Success Criteria

- [x] **Clean Feature Branch History:** Uncommitted changes on `main` are moved onto a feature branch and organized into clean atomic commits (baseline OCR slices followed by hardening slices), leaving `git status` clean.
- [x] **Multi-Stage `Dockerfile` (`lite` + `ocr`):**
  - `docker build --target lite` succeeds without installing PyTorch, Docling, or Tesseract, defaults `PDF_ENGINE=markitdown`, and passes core `pytest` + `/api/health` (`pdf_engine: "markitdown"`, `ocr_enabled: false`).
  - `docker build` (default `ocr` stage) caches heavy OCR/model layers ahead of app code, runs offline (`HF_HUB_OFFLINE=1`), and passes the full `pytest` suite including `eng`, `tam`, `sin`, and `mixed` OCR tests.
- [x] **2 GB Memory Headroom Verified:** `docker run --rm --memory=2g markitdown-pwa:ocr python -m backend.scripts.benchmark` completes across all fixtures without OOM, with peak RSS `< 1,800 MB` documented (`1,261 MB` measured).
- [x] **Render Standard + \$0 Off-Ramp Ready:** `render.yaml` is configured for `plan: standard` with explicit OCR environment variables (`PDF_ENGINE=docling`, `OCR_ENABLED=true`, `OCR_LANGUAGES=eng,tam,sin`, `MAX_CONCURRENT_CONVERSIONS=1`) and clear inline comments showing the exact switch back to Render Free (`plan: free` + `ghcr.io/hananmd/markitdown:lite` image or `lite` stage).
- [x] **CI/CD & Compose Aligned:** `.github/workflows/ci-cd.yml` builds and tests both `lite` and `ocr` images and publishes `:lite` alongside `:latest` to GHCR; `docker-compose.yml` uses `start_period: 30s` and passes through PDF/OCR environment variables.
- [x] **Docs & PDF-Only Accuracy:** `README.md`, `converter.py`, and `config.py` accurately describe PDF-only uploads in V1 (Docling primary + MarkItDown fallback/lite), removing misleading claims that non-PDF uploads are currently accepted.
- [x] **Frontend Engine & OCR Awareness:**
  - `Navbar` displays the live engine/OCR mode when connected (`Docling + OCR` vs `Docling` vs `MarkItDown`).
  - `MarkdownPreview` (and/or `FileList`) shows the `engine` that converted each completed document, displays an OCR-aware waiting message when `ocr_enabled` is true, and shows a clear explanation when a converted PDF yields `0` words (distinguishing OCR-disabled `lite` servers from unreadable scans).
  - `npm --prefix frontend run lint` and `npm --prefix frontend run build` succeed with zero errors/warnings, and `backend/app/static` is up to date.

---

## Out of Scope (Deferred)

- **Pre-OCR Deskewing for Skewed Scans (V2):** Image deskew preprocessing before Docling layout analysis to resolve `test_ocr_keeps_reading_order_on_skewed_scan` (`xfail`); deferred to keep V1 lean without custom image-pipeline maintenance.
- **Per-Upload OCR Controls in UI & API (V2):** Per-request toggles for `force_full_page_ocr`, engine override (`docling` vs `markitdown`), or language subset selection; deferred until real student usage shows server defaults (`eng,tam,sin`, automatic OCR) are insufficient.
- **Non-PDF Document Uploads — DOCX, PPTX, XLSX, Images (V2):** Extending `ALLOWED_EXTENSIONS`, magic-byte validators, and `Dropzone` beyond `.pdf` to expose MarkItDown's non-PDF converters; deferred so V1 focuses strictly on rock-solid PDF + OCR quality.
- **Async Job Queue / Streaming Progress per Page (V2):** Background worker queue + SSE/WebSocket page-by-page OCR progress; deferred since `run_in_threadpool` + `BoundedSemaphore(1)` handles single-instance student workloads within Render's request window.

---

## Open Questions

None — resolved during spec review:
1. **Render Standard Deployment Mode:** Confirmed `runtime: docker` for `plan: standard` (builds the final `ocr` stage directly from the repo with zero registry credential setup), with `runtime: image` (`ghcr.io/<owner>/<repo>:lite`) and/or `FROM lite` documented as the \$0 Render Free off-ramp.

