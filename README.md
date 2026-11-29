# MarkItDown PWA - PDF to Markdown Converter

[![Live Demo](https://img.shields.io/badge/Live_Demo-Render-46E3B7.svg?logo=render&logoColor=white)](https://markitdown-klji.onrender.com)
[![Python](https://img.shields.io/badge/Python-3.12-blue.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6+-646CFF.svg)](https://vitejs.dev)
[![PWA](https://img.shields.io/badge/PWA-Installable-purple.svg)](https://web.dev/progressive-web-apps/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> **Live App:** [https://markitdown-klji.onrender.com](https://markitdown-klji.onrender.com) · **Interactive API Docs:** [https://markitdown-klji.onrender.com/api/docs](https://markitdown-klji.onrender.com/api/docs)

A lightweight, installable **Progressive Web Application (PWA)** that converts digital and scanned PDF documents (including **English, Tamil, and Sinhala**) into clean, AI-ready Markdown (`.md`) files using [Docling](https://github.com/docling-project/docling), [Tesseract OCR](https://github.com/tesseract-ocr/tesseract), and Microsoft's [MarkItDown](https://github.com/microsoft/markitdown).

The application makes document conversion simple, fast, private, and accessible across desktop and mobile devices.

---

## 🌟 Key Features

- **Docling + Tesseract OCR for PDFs:** [Docling](https://github.com/docling-project/docling) runs layout analysis and table-structure recognition, and calls Tesseract to OCR scanned pages in **English, Tamil and Sinhala**.
- **Automatic MarkItDown Fallback & Lite Target:** [Microsoft MarkItDown](https://github.com/microsoft/markitdown) is the automatic PDF fallback when Docling is not installed or fails on a document, and powers the slim `lite` container target (`~174 MB` peak RSS) for low-memory hosts.
- **Progressive Web App (PWA):** Fully installable on Windows, macOS, Android, and iOS. Includes Web App Manifest, app shell caching via Service Worker (`sw.js`), and offline resilience.
- **Batch Processing & ZIP Export:** Upload single or multiple PDF documents concurrently. Download individual `.md` files or export all converted files in an organized `.zip` bundle with a conversion manifest.
- **Interactive Markdown Preview:** Toggle between **Rendered HTML** (sanitized with DOMPurify), **Raw Markdown** (code editor view), and **Split View** (side-by-side).
- **1-Click Copy & Download:** Instantly copy formatted Markdown to the clipboard or download `.md` files with a single click.
- **Sample Document Generator:** Built-in "Try Sample PDF" feature to instantly test and explore the conversion pipeline without locating a PDF file.
- **Privacy & Security First:**
  - Files are processed **100% in-memory** — no user documents are persisted on disk.
  - Strict magic byte validation (`%PDF-` header check) prevents malicious masqueraded files.
  - Filename sanitization against path traversal (`../`) and null bytes.
  - Configurable file size limits (default 50MB) and batch limits (default 20 files).
  - Production-ready non-root Docker container.

---

## 🏗️ Architecture

```mermaid
flowchart TD
    User([User / Browser / PWA])
    
    subgraph Frontend["Frontend (React 19 + TypeScript + Vite + Tailwind CSS)"]
        UI[App Shell & Upload UI]
        SW[Service Worker - sw.js]
        Manifest[manifest.json]
        Preview[Markdown Preview: Rendered / Raw / Split]
    end

    subgraph Backend["Backend (FastAPI + Python 3.12)"]
        Router["FastAPI REST API (/api)"]
        Security["Security Validator (Magic Bytes, Size, Sanitization)"]
        Engine["DocumentConverter (engine router)"]
        Docling["Docling + Tesseract OCR (PDF primary)"]
        MID["Microsoft MarkItDown (PDF fallback / lite)"]
        ZipHelper["ZIP Archive Builder"]
        StaticServer["Static SPA File Server"]
    end

    User -->|Installs / Launches| Manifest
    User -->|Loads Shell| SW
    User -->|Uploads PDF / Batch| UI
    UI -->|POST /api/convert or /batch| Router
    Router --> Security
    Security --> Engine
    Engine --> Docling
    Engine --> MID
    Engine -->|Extracted Markdown| Router
    Router -->|JSON with Content & Metrics| UI
    UI --> Preview
    UI -->|POST /api/export/zip| ZipHelper
    StaticServer -.->|Serves Built Frontend| User
```

---

## 📁 Repository Structure

```
markitdown_self_project/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # FastAPI application, CORS, and SPA routing
│   │   ├── config.py            # Environment configurations & size limits
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   └── routes.py        # REST API endpoints (/convert, /batch, /sample, /export/zip)
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   └── converter.py     # PDF engine router: Docling + Tesseract primary, MarkItDown fallback
│   │   ├── utils/
│   │   │   ├── __init__.py
│   │   │   ├── security.py      # Magic bytes check & filename sanitization
│   │   │   └── zip_helper.py    # In-memory batch ZIP archiver
│   │   └── static/              # Compiled PWA assets served in production
│   ├── scripts/
│   │   └── benchmark.py         # Conversion time & peak memory per engine
│   └── tests/
│       ├── __init__.py
│       ├── fixtures/            # Scanned (image-only) PDFs + generator script
│       ├── test_converter.py    # Unit tests for converter & security logic
│       ├── test_ocr.py          # Docling, OCR (eng/tam/sin) and fallback tests
│       └── test_api.py          # Integration tests for FastAPI endpoints & static SPA
├── frontend/
│   ├── public/
│   │   ├── manifest.json        # PWA Web App Manifest
│   │   ├── sw.js                # Service Worker for offline shell caching
│   │   ├── icon-192.png         # Standard & maskable PWA app icons
│   │   └── icon-512.png
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.tsx       # Top navigation, status indicator & install button
│   │   │   ├── Dropzone.tsx     # Drag-and-drop zone with validation
│   │   │   ├── FileList.tsx     # Batch queue list with actions
│   │   │   ├── MarkdownPreview.tsx # Rendered / Raw / Split markdown viewer
│   │   │   ├── OfflineBanner.tsx   # Offline status banner
│   │   │   └── HelpModal.tsx    # Installation & usage modal
│   │   ├── hooks/
│   │   │   ├── usePwaInstall.ts # Hook capturing beforeinstallprompt
│   │   │   └── useNetworkStatus.ts # Hook tracking online/offline state
│   │   ├── services/
│   │   │   └── api.ts           # REST API client
│   │   ├── types/
│   │   │   └── index.ts         # TypeScript definitions
│   │   ├── App.tsx              # Main application coordinator
│   │   ├── main.tsx             # Entrypoint & SW registration
│   │   └── index.css            # Tailwind CSS & markdown typography styling
│   ├── package.json
│   └── vite.config.ts           # Vite build config targeting backend static folder
├── Dockerfile                   # Multi-stage production container build
├── docker-compose.yml           # Compose orchestration
├── requirements.txt             # Core Python dependencies
├── requirements-ocr.txt         # Docling (PyTorch) for PDF layout + OCR
├── .env.example                 # Environment variables reference
└── README.md
```

---

## 🚀 Quickstart

### Prerequisites

- **Python 3.10+** (tested on Python 3.12)
- **Node.js 18+** & **npm**

---

### Option 1: Run Full Production App (Single Server)

Build the frontend once, and FastAPI will host both the backend API and the PWA frontend on port `8000`:

1. **Install Python dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
   This is enough to run the app: PDFs are converted with MarkItDown. For Docling and OCR, see [PDF & OCR engine](#-pdf--ocr-engine). The Docker image includes the full stack.

2. **Build the Frontend PWA:**
   ```bash
   cd frontend
   npm install
   npm run build
   cd ..
   ```

3. **Start the application server:**
   ```bash
   python run.py
   ```
   *(Alternatively: `python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000` from the project root).*

4. Open your browser at **`http://localhost:8000`** to access the complete application!

---

### Option 2: Local Development Mode (Hot Reload)

For active development with hot-reloading on both frontend and backend:

1. **Start the FastAPI backend:**
   ```bash
   uvicorn backend.app.main:app --reload --port 8000
   ```
   *Swagger API Documentation will be live at `http://localhost:8000/api/docs`.*

2. **In a separate terminal, start Vite dev server:**
   ```bash
   cd frontend
   npm run dev
   ```
   *Frontend dev server will be live at `http://localhost:5173` with automatic `/api` proxying.*

---

## 🐳 Docker Deployment

Run the complete multi-stage containerized application with a single command:

```bash
docker compose up --build -d
```

Check logs and health status:
```bash
docker compose ps
docker compose logs -f
```

The application will be accessible at `http://localhost:8000`.

---

## 🔎 PDF & OCR Engine

| Scenario | Engine |
|---|---|
| PDF with a text layer | Docling (layout, headings, tables) |
| Scanned PDF / scanned pages | Docling + Tesseract OCR (`eng`, `tam`, `sin`) |
| Docling unavailable/failing, or `lite` target | Microsoft MarkItDown (text layer) |

Each conversion result includes an `engine` field (`docling` or `markitdown`), and the web UI surfaces live OCR capability in the navbar alongside per-document engine tags.

**Configuration** (environment variables):

| Variable | Default | Purpose |
|---|---|---|
| `PDF_ENGINE` | `docling` | `docling` or `markitdown` (fast, text layer only, no OCR) |
| `OCR_ENABLED` | `true` | Run Tesseract on scanned pages/bitmaps |
| `OCR_LANGUAGES` | `eng,tam,sin` | Tesseract language codes, in preference order |
| `OCR_FORCE_FULL_PAGE` | `false` | OCR every page even if it has a text layer (for broken text layers) |
| `DOCLING_TABLE_STRUCTURE` | `true` | Table-structure model: better tables, more memory and time |
| `MAX_CONCURRENT_CONVERSIONS` | `1` | Docling conversions running at once (memory bound) |

**Container targets & Render deployment:**

| Target | Build command | Peak RSS | Recommended Host |
|---|---|---|---|
| `ocr` *(default)* | `docker build --target ocr -t markitdown-pwa:ocr .` | `~1,261 MB` (cold start `~5.2s`, `1.8–2.4s`/scanned page) | Render **Standard** (`2 GB` RAM — live at [markitdown-klji.onrender.com](https://markitdown-klji.onrender.com)) or local Docker |
| `lite` | `docker build --target lite -t markitdown-pwa:lite .` | `~174 MB` (`<0.02s`/text PDF, no OCR) | Render **Free** (`512 MB` RAM — see `$0` off-ramp comments in `render.yaml`) |

CI publishes both `ghcr.io/hananmd/markitdown:latest` (`ocr`) and `ghcr.io/hananmd/markitdown:lite` (`lite`).

**Installing locally without Docker** (Linux/macOS/WSL):
```bash
sudo apt-get install tesseract-ocr tesseract-ocr-eng tesseract-ocr-tam tesseract-ocr-sin
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt -r requirements-ocr.txt
```
On Windows, install Tesseract from the [UB Mannheim build](https://github.com/UB-Mannheim/tesseract/wiki) with the Tamil and Sinhala language data selected, and add it to `PATH`.

**Tests and benchmarks** run inside the image, where the full stack is available:
```bash
docker build --target ocr -t markitdown-pwa:ocr .
docker run --rm markitdown-pwa:ocr python -m pytest backend/tests -p no:cacheprovider
docker run --rm --memory=2g markitdown-pwa:ocr python -m backend.scripts.benchmark
```

---

## 📡 REST API Reference

Interactive Swagger documentation is available at `/api/docs`.

### 1. Health Check
```http
GET /api/health
```
**Response:**
```json
{
  "status": "healthy",
  "app_name": "MarkItDown PWA",
  "version": "1.0.0",
  "engine": "Docling + Tesseract OCR (eng+tam+sin) (Microsoft MarkItDown fallback)",
  "pdf_engine": "docling",
  "ocr_enabled": true,
  "ocr_languages": ["eng", "tam", "sin"],
  "max_file_size_mb": 50,
  "max_batch_files": 20
}
```

### 2. Convert Single PDF
```http
POST /api/convert
Content-Type: multipart/form-data
```
**Curl example:**
```bash
curl -X POST "http://localhost:8000/api/convert" \
  -F "file=@sample.pdf"
```
**Response:**
```json
{
  "success": true,
  "filename": "sample.pdf",
  "markdown_filename": "sample.md",
  "title": "Document Title",
  "content": "# Document Title\n\nConverted markdown content...",
  "word_count": 245,
  "char_count": 1420,
  "line_count": 32,
  "size_bytes": 48120,
  "duration_ms": 68.4,
  "engine": "docling"
}
```

### 3. Convert & Download Attachment
```http
POST /api/convert/download
Content-Type: multipart/form-data
```
Directly converts the uploaded PDF and triggers a file download with `Content-Disposition: attachment; filename="document.md"`.

### 4. Batch Conversion
```http
POST /api/convert/batch
Content-Type: multipart/form-data
```
Upload multiple files under `files`. Returns a list of conversion results with status, execution timing, and content.

### 5. Export ZIP Archive
```http
POST /api/export/zip
Content-Type: application/json
```
Accepts an array of `{ markdown_filename, content, word_count, duration_ms }` and returns a streamed `.zip` archive containing the `.md` files and a `CONVERSION_MANIFEST.txt`.

### 6. Sample PDF
```http
GET /api/sample
```
Returns a sample PDF generated on-the-fly with headings, paragraphs, and tables for testing the MarkItDown conversion pipeline.

---

## 📱 Progressive Web App (PWA) Installation

| Platform | Installation Instructions |
|---|---|
| **Google Chrome / Microsoft Edge (Desktop)** | Click the **"Install App"** button in the navbar or the install icon in the URL bar. |
| **Android (Chrome / Edge / Firefox)** | Tap the installation prompt banner or open the menu (`⋮`) and select **"Install App"** / **"Add to Home screen"**. |
| **iOS / iPadOS (Safari)** | Tap the **Share** button (`⎋`), scroll down, and tap **"Add to Home Screen"**. |
| **macOS (Safari / Chrome)** | In Safari, select **File → Add to Dock**. In Chrome, click the Install icon in the address bar. |

---

## 🧪 Automated Testing

Automated unit and integration tests are written with `pytest` and `httpx`:

```bash
python -m pytest backend/tests -v
```
Without Docling/Tesseract installed, the OCR tests in `test_ocr.py` are skipped. CI runs the full suite inside the Docker image.

**Test Coverage Highlights:**
- `test_health_endpoint`: API status and version metadata check
- `test_sample_endpoint`: Sample PDF generation verification
- `test_convert_single_pdf_success`: Single file conversion with MarkItDown
- `test_convert_single_pdf_invalid_format`: Non-PDF / corrupted file rejection
- `test_convert_download`: Direct attachment streaming
- `test_convert_batch_pdfs`: Multi-document concurrent queue processing
- `test_export_zip`: In-memory ZIP archive generation & manifest creation
- `test_pwa_static_assets`: PWA Manifest, Service Worker, and index.html delivery
- `test_sanitize_filename`: Path traversal (`../`) and null byte sanitization
- `test_validate_pdf_file_valid`: Size and extension verification
- `test_validate_pdf_file_fake_magic_bytes`: Magic bytes (`%PDF-`) security enforcement
- `test_converter_service_success`: Text extraction and metric calculation
- `test_ocr_recognises_scanned_text[english|tamil|sinhala|mixed]`: OCR word recall on image-only PDFs
- `test_docling_converts_text_pdf` / `test_docling_preserves_tables`: Docling on normal PDFs
- `test_docling_runtime_failure_falls_back_to_markitdown`: Fallback when Docling fails

---

## 🔒 Security Best Practices

1. **Magic Bytes Verification:** Uploaded files are inspected for the authentic `%PDF-` binary signature, blocking renamed executables or scripts.
2. **Path Traversal Protection:** All filenames are sanitized with regex to remove directory traversal sequences (`..`), null bytes, and non-printable characters.
3. **Minimal Retention:** Uploads are handled in memory (`io.BytesIO`) and never stored or logged. One exception: when OCR runs, Docling writes each scanned page region to a temporary PNG for the Tesseract CLI and deletes it immediately afterwards.
4. **Size and Batch Limits:** Configurable limits (default 50MB per file, 20 files per batch) prevent memory exhaustion.
5. **CORS Security:** Granular origin whitelist configurable via `CORS_ORIGINS` environment variable.
6. **Container Hardening:** The production Docker image runs as an unprivileged user (`appuser:1001`).

---

## 📄 License

This project is licensed under the MIT License. Powered by [Docling](https://github.com/docling-project/docling), [Tesseract](https://github.com/tesseract-ocr/tesseract) and [Microsoft MarkItDown](https://github.com/microsoft/markitdown).
