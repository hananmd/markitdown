# Task Breakdown: Docling + Tesseract OCR Hardening — V1

Source spec: `SPEC.md`  
Implementation plan: `tasks/plan.md`

---

## Phase 1: Branch Setup & Backend OCR Baseline

## Task 1: Create feature branch and commit V1 spec & planning docs

**Description:** Move off `main` onto a dedicated feature branch `feat/docling-ocr-v1` (keeping all existing uncommitted prototype changes intact in the working tree) and commit `SPEC.md`, `tasks/plan.md`, and `tasks/todo.md` as the initial specification baseline.

**Acceptance criteria:**
- [ ] Active git branch is `feat/docling-ocr-v1` branched from `main`, with `main` left untouched at `f757faf`.
- [ ] `SPEC.md`, `tasks/plan.md`, and `tasks/todo.md` are committed cleanly without staging any prototype code files yet.

**Verification:**
- [ ] Tests pass: `python -m pytest backend/tests/test_converter.py backend/tests/test_api.py -v`
- [ ] Git check: `git status --short` shows only the 16 prototype files remaining uncommitted.

**Dependencies:** None

**Files likely touched:**
- `SPEC.md`
- `tasks/plan.md`
- `tasks/todo.md`

**Estimated scope:** Small (3 files)

---

## Task 2: Land PDF/OCR engine router, configuration, and API metadata

**Description:** Review, tighten PDF-only wording (removing misleading "other formats" claims in `config.py` and `converter.py`), and commit the backend OCR routing, configuration defaults, threadpool offloading, trailing-ZWNJ cleanup, concurrency semaphore, and additive `/api/health` + `/api/convert` response fields.

**Acceptance criteria:**
- [ ] `DocumentConverter` routes `.pdf` to Docling + Tesseract (`eng`, `tam`, `sin`) when installed, falls back automatically to MarkItDown when unavailable or failing, strips word-final Tamil/Sinhala ZWNJs, and bounds concurrent Docling runs via `BoundedSemaphore`.
- [ ] `/api/health` exposes `pdf_engine`, `ocr_enabled`, and `ocr_languages`, and conversion endpoints offload work via `run_in_threadpool` and return `engine`.
- [ ] Engine descriptions and comments accurately state PDF-only V1 scope (Docling primary, MarkItDown PDF fallback/`lite`), with no claim that non-PDF uploads are accepted.

**Verification:**
- [ ] Tests pass: `python -m pytest backend/tests/test_converter.py backend/tests/test_api.py -v`
- [ ] Manual check: `git diff --cached` confirms only the 5 backend/config files are staged before committing.

**Dependencies:** Task 1

**Files likely touched:**
- `requirements-ocr.txt`
- `.env.example`
- `backend/app/config.py`
- `backend/app/services/converter.py`
- `backend/app/api/routes.py`

**Estimated scope:** Medium (5 files)

---

## Task 3: Add reproducible scanned multilingual PDF test fixtures

**Description:** Commit the Pango + Pillow fixture generator (`make_scanned_fixtures.py`) and the four deterministic image-only scanned PDF fixtures (`scanned_english.pdf`, `scanned_tamil.pdf`, `scanned_sinhala.pdf`, `scanned_mixed.pdf`) used to test OCR recall and fallback behavior.

**Acceptance criteria:**
- [ ] All four `scanned_*.pdf` files exist under `backend/tests/fixtures/`, begin with valid `%PDF-` signatures, and contain no embedded selectable text layer.
- [ ] `make_scanned_fixtures.py` documents the exact reproducible container command to regenerate them.

**Verification:**
- [ ] Tests pass: `python -m pytest backend/tests/test_converter.py backend/tests/test_api.py -v`
- [ ] Manual check: Verify all 4 fixture PDFs pass `validate_pdf_file` and yield empty text under MarkItDown.

**Dependencies:** Task 2

**Files likely touched:**
- `backend/tests/fixtures/make_scanned_fixtures.py`
- `backend/tests/fixtures/scanned_english.pdf`
- `backend/tests/fixtures/scanned_tamil.pdf`
- `backend/tests/fixtures/scanned_sinhala.pdf`
- `backend/tests/fixtures/scanned_mixed.pdf`

**Estimated scope:** Medium (5 files)

---

## Task 4: Add OCR test suite and memory/latency benchmark script

**Description:** Commit `backend/tests/test_ocr.py` (engine selection, runtime fallback, ZWNJ stripping, health fields, `@requires_docling` / `@requires_ocr` tests, and strict `xfail` for skewed-scan reading order) along with `backend/scripts/benchmark.py` (updated docstring highlighting `--memory=2g` for Render Standard).

**Acceptance criteria:**
- [ ] `test_ocr.py` runs engine fallback, ZWNJ cleanup, scanned-fixture no-text-layer sanity, and `/api/health` checks everywhere, while cleanly skipping Docling/Tesseract tests when optional binaries are absent on the host.
- [ ] `benchmark.py` measures cold start, per-file conversion latency, and peak RSS MB for `markitdown` and `docling`, documenting `--memory=2g` (Render Standard) and `--memory=512m` (Render Free).

**Verification:**
- [ ] Tests pass: `python -m pytest backend/tests -v`
- [ ] CLI check: `python -m backend.scripts.benchmark --help` exits `0`.

**Dependencies:** Task 3

**Files likely touched:**
- `backend/tests/test_ocr.py`
- `backend/scripts/__init__.py`
- `backend/scripts/benchmark.py`

**Estimated scope:** Small (3 files)

---

## Checkpoint 1: After Tasks 1–4 (Backend & Test Baseline)
- [ ] All host-compatible tests pass (`python -m pytest backend/tests -v`).
- [ ] Git log on `feat/docling-ocr-v1` shows 4 clean atomic commits.
- [ ] Only `Dockerfile`, `.github/workflows/ci-cd.yml`, and `README.md` remain modified in `git status`.

---

## Phase 2: Multi-Target Container, 2 GB Memory Proof & Deployment Config

## Task 5: Build 4-stage `Dockerfile` (`lite` + `ocr`) and verify 2 GB memory ceiling

**Description:** Refactor `Dockerfile` into four cache-efficient stages (`frontend-builder`, `python-base`, `lite`, and default final stage `ocr`), verify both targets build and pass `pytest` inside Docker, and run `benchmark.py` inside `markitdown-pwa:ocr` with `--memory=2g` to prove peak RSS fits safely on Render Standard.

**Acceptance criteria:**
- [ ] `docker build --target lite -t markitdown-pwa:lite .` builds without PyTorch/Docling/Tesseract, sets `PDF_ENGINE=markitdown`, runs as non-root `appuser`, and passes container `pytest`.
- [ ] `docker build --target ocr -t markitdown-pwa:ocr .` (and default `docker build`) caches Tesseract (`eng`, `tam`, `sin`), CPU PyTorch, Docling, and `/opt/docling-models` *before* copying `backend`/frontend assets, sets `HF_HUB_OFFLINE=1`, and passes the full container `pytest` suite (including English, Tamil, Sinhala, and Mixed OCR recall tests + `xfail` check).
- [ ] `docker run --rm --memory=2g markitdown-pwa:ocr python -m backend.scripts.benchmark` completes without OOM and reports peak RSS `< 1,800 MB`.

**Verification:**
- [ ] Lite tests pass: `docker run --rm markitdown-pwa:lite python -m pytest backend/tests -v -p no:cacheprovider`
- [ ] Full OCR tests pass: `docker run --rm markitdown-pwa:ocr python -m pytest backend/tests -v -p no:cacheprovider`
- [ ] Benchmark check: `docker run --rm --memory=2g markitdown-pwa:ocr python -m backend.scripts.benchmark`

**Dependencies:** Task 4

**Files likely touched:**
- `Dockerfile`

**Estimated scope:** Small (1 file, high verification depth)

---

## Task 6: Align `render.yaml` (`plan: standard`), `docker-compose.yml`, and dual-target CI/CD

**Description:** Update `render.yaml` to deploy `plan: standard` (`runtime: docker`) with explicit OCR environment variables and inline comments showing the \$0 Render Free (`:lite`) off-ramp; update `docker-compose.yml` with `start_period: 30s` and PDF/OCR env passthrough; and update `.github/workflows/ci-cd.yml` to build, test, and publish both `:lite` and `:latest` (`ocr`) images to GHCR.

**Acceptance criteria:**
- [ ] `render.yaml` specifies `plan: standard`, `runtime: docker`, explicit OCR env vars (`PDF_ENGINE=docling`, `OCR_ENABLED=true`, `OCR_LANGUAGES=eng,tam,sin`, `DOCLING_TABLE_STRUCTURE`, `MAX_CONCURRENT_CONVERSIONS=1`), and commented instructions for switching back to `plan: free` + `:lite`.
- [ ] `docker-compose.yml` sets healthcheck `start_period: 30s` and passes through PDF/OCR env vars with safe defaults matching `.env.example`.
- [ ] `.github/workflows/ci-cd.yml` builds and runs `pytest` inside both `lite` and `ocr` images and pushes `:lite` alongside `:latest` and SHA tags to GHCR.

**Verification:**
- [ ] Compose config check: `docker compose config --quiet` exits `0`.
- [ ] YAML validation: Python `yaml.safe_load` check on `render.yaml`, `docker-compose.yml`, and `.github/workflows/ci-cd.yml`.

**Dependencies:** Task 5

**Files likely touched:**
- `render.yaml`
- `docker-compose.yml`
- `.github/workflows/ci-cd.yml`

**Estimated scope:** Medium (3 files)

---

## Checkpoint 2: After Tasks 5–6 (Container, Memory & Deployment Verified)
- [ ] Both `lite` and `ocr` Docker targets build cleanly and pass container `pytest`.
- [ ] Peak RSS under `--memory=2g` is verified `< 1,800 MB` (recorded for `README.md`).
- [ ] `render.yaml`, `docker-compose.yml`, and `ci-cd.yml` are valid and committed cleanly.

---

## Phase 3: Lightweight Frontend Awareness & Documentation Polish

## Task 7: Add read-only engine & OCR awareness to the React PWA

**Description:** Update TypeScript interfaces and React components (`App.tsx`, `Navbar.tsx`, `MarkdownPreview.tsx`) to display the live backend engine/OCR mode in the navbar, tag each converted file with the engine that produced it, show an OCR-aware converting message when `ocr_enabled` is true, and explain 0-word conversions on scanned PDFs (distinguishing `lite` text-only mode from unreadable scans), then rebuild `backend/app/static`.

**Acceptance criteria:**
- [ ] `Navbar` displays a subtle `font-mono` engine/OCR badge alongside `Ready` when connected (`Docling + OCR (ENG·TAM·SIN)`, `Docling`, or `MarkItDown`).
- [ ] `MarkdownPreview` includes the conversion `engine` in the document stats line, shows an OCR-aware status message while `status === 'converting'` when `ocr_enabled` is true, and renders an informative callout when a completed PDF has `0` words.
- [ ] `App.tsx` footer credits Docling, Tesseract, and Microsoft MarkItDown, and `backend/app/static` is freshly compiled from `frontend/`.

**Verification:**
- [ ] Lint passes: `npm --prefix frontend run lint`
- [ ] Build & type-check succeed: `npm --prefix frontend run build`
- [ ] API/SPA tests pass: `python -m pytest backend/tests/test_api.py -v`

**Dependencies:** Task 2

**Files likely touched:**
- `frontend/src/types/index.ts`
- `frontend/src/App.tsx`
- `frontend/src/components/Navbar.tsx`
- `frontend/src/components/MarkdownPreview.tsx`
- `backend/app/static/` (generated build output)

**Estimated scope:** Medium (4 source files + static bundle)

---

## Task 8: Finalize `README.md` and run end-to-end container smoke verification

**Description:** Update `README.md` to accurately reflect PDF-only V1 scope, document both `ocr` and `lite` Docker targets, add Render Standard (2 GB) deployment + \$0 Render Free off-ramp instructions, and record measured 2 GB benchmark numbers; then rebuild `markitdown-pwa:ocr` (reusing cached OCR layers) and smoke-test `/` and `/api/health` end-to-end.

**Acceptance criteria:**
- [ ] `README.md` removes misleading "other formats" upload claims, documents `ocr` vs `lite` targets, Render Standard vs Free off-ramp, and measured latency/RSS figures from Task 5.
- [ ] Final `markitdown-pwa:ocr` image embeds the updated PWA static bundle and passes `/api/health` + `/` HTML smoke checks and `pytest`.
- [ ] `git status` is completely clean on `feat/docling-ocr-v1` with all `SPEC.md` success criteria satisfied.

**Verification:**
- [ ] Container build succeeds (fast cached layers): `docker build --target ocr -t markitdown-pwa:ocr .`
- [ ] Container tests pass: `docker run --rm markitdown-pwa:ocr python -m pytest backend/tests -v -p no:cacheprovider`
- [ ] Git check: `git status` reports working tree clean.

**Dependencies:** Task 6, Task 7

**Files likely touched:**
- `README.md`

**Estimated scope:** Small (1 file + end-to-end smoke check)

---

## Checkpoint 3: Complete (After Tasks 7–8)
- [ ] Every success criterion in `SPEC.md` is verified and checked off.
- [ ] Host `pytest`, `oxlint`, `tsc -b` + Vite build, `lite` container `pytest`, and `ocr` container `pytest` + 2 GB benchmark all pass.
- [ ] `git log main..feat/docling-ocr-v1 --oneline` shows 8 clean, atomic, revertable commits ready for review/merge.
