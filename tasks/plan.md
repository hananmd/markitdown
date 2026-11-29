# Implementation Plan: Docling + Tesseract OCR Hardening — V1

Source spec: `SPEC.md`

## Overview

Move the uncommitted Docling + Tesseract OCR (`eng`, `tam`, `sin`) prototype off `main` onto a clean feature branch (`feat/docling-ocr-v1`) and deliver V1 in eight small, independently verifiable slices: baseline backend engine/API commits, scanned multilingual fixtures and OCR/benchmark tooling, a cache-friendly 4-stage `Dockerfile` (`lite` + `ocr`) verified under Render Standard's 2 GB memory cap, aligned Render/Compose/CI configurations (`runtime: docker` on `plan: standard` with a documented \$0 Render Free `:lite` off-ramp), calm read-only frontend OCR/engine awareness, and accurate PDF-only documentation with real benchmark numbers.

## Architecture Decisions

- **4-Stage Cache-Friendly `Dockerfile` (`frontend-builder` → `python-base` → `lite` / `ocr`):** Placing `apt` (`tesseract-ocr` + `eng`/`tam`/`sin` + OpenCV libs), CPU-only PyTorch, `requirements-ocr.txt`, and offline `/opt/docling-models` downloads *ahead* of `COPY backend` and `COPY --from=frontend-builder` prevents 5–10 minute rebuilds on code changes. Making `ocr` the final stage lets Render's `runtime: docker` build the full OCR stack automatically without needing unsupported `dockerBuildTarget` keys in `render.yaml`.
- **Dual Image Publishing (`:latest` + `:lite`) for \$0 Off-Ramp:** GitHub Actions builds, tests, and pushes both `ghcr.io/<owner>/<repo>:latest` (`ocr` target) and `ghcr.io/<owner>/<repo>:lite` (`lite` target, `PDF_ENGINE=markitdown`). While the \$50 credit is active, `render.yaml` deploys `plan: standard` (2 GB RAM) via `runtime: docker`; afterward, switching to Render Free (`plan: free`, 512 MB RAM) requires only flipping `render.yaml` to the documented `runtime: image` (`:lite`) block (or commenting `ocr` / aliasing `FROM lite`), with zero application code edits.
- **Bounded Concurrency & Threadpool Offloading:** `DocumentConverter` gates Docling runs with `BoundedSemaphore(MAX_CONCURRENT_CONVERSIONS=1)` and `OMP_NUM_THREADS=2` so concurrent requests queue safely inside 2 GB RAM, while FastAPI routes wrap `convert_pdf_bytes` in `run_in_threadpool` so `/api/health` never stalls during multi-second OCR runs.
- **Strict PDF-Only Honesty in V1:** Because `ALLOWED_EXTENSIONS = {".pdf"}` and `%PDF-` magic-byte checks reject non-PDF files, docstrings, `/api/health` descriptions, and `README.md` are aligned to state that Docling is the primary PDF engine and MarkItDown is the PDF fallback / `lite` engine (deferring non-PDF uploads to V2).
- **Read-Only Editorial Frontend Awareness:** Reuses `App.tsx`'s existing 15s `/api/health` poll to store `HealthInfo` and render a subtle `font-mono` engine/OCR status pill in `Navbar.tsx`, per-document `engine` metadata in `MarkdownPreview.tsx`, an OCR-aware converting state message, and a 0-word empty-output callout distinguishing `lite` (OCR disabled) from unreadable scans.

## Dependency Graph

```text
Task 1 (Feature branch + SPEC/plan commit)
  └──► Task 2 (Backend config, converter & routes — PDF-only wording)
         ├──► Task 3 (Scanned eng/tam/sin/mixed PDF fixtures)
         │      └──► Task 4 (OCR test suite + 2 GB benchmark script)
         │             └──► Task 5 [Risk-First] (4-stage Dockerfile + lite/ocr container tests + 2 GB RSS benchmark)
         │                    └──► Task 6 (render.yaml Standard + docker-compose.yml + CI dual-target publish)
         └──► Task 7 (Frontend types, Navbar badge, MarkdownPreview engine/waiting/empty-scan UX + static build)
                └──► Task 8 (README.md PDF-only + Render guide + benchmark metrics + final container smoke check)
```

## Task List

Detailed acceptance criteria, verification commands, dependencies, and file lists are recorded in `tasks/todo.md`.

### Phase 1: Branch Setup & Backend OCR Baseline
- [x] Task 1: Create feature branch and commit V1 spec & planning docs
- [x] Task 2: Land PDF/OCR engine router, configuration, and API metadata
- [x] Task 3: Add reproducible scanned multilingual PDF test fixtures
- [x] Task 4: Add OCR test suite and memory/latency benchmark script

### Checkpoint 1: Backend & Test Baseline
- [x] Host `pytest` passes (`test_converter.py`, `test_api.py`, non-skipped `test_ocr.py`) with clean atomic history

### Phase 2: Multi-Target Container, 2 GB Memory Proof & Deployment Config
- [x] Task 5: Build 4-stage `Dockerfile` (`lite` + `ocr`) and verify 2 GB memory ceiling
- [x] Task 6: Align `render.yaml` (`plan: standard`), `docker-compose.yml`, and dual-target CI/CD

### Checkpoint 2: Container, Memory & Deployment Verified
- [x] Both `lite` and `ocr` Docker images pass container `pytest`; peak RSS under `--memory=2g` is `< 1,800 MB` (`1,261 MB` measured)

### Phase 3: Lightweight Frontend Awareness & Documentation Polish
- [x] Task 7: Add read-only engine & OCR awareness to the React PWA
- [x] Task 8: Finalize `README.md` and run end-to-end container smoke verification

### Checkpoint 3: Complete
- [x] All `SPEC.md` success criteria met, working tree clean on `feat/docling-ocr-v1`, ready for review/merge

## Parallelization Opportunities

- **Must be sequential:** Tasks 1 → 2 → 3 → 4 → 5 (each slice builds on the previous git working tree and baseline backend/fixtures).
- **Independent once Task 2's API contract is committed:** Task 6 (ops/CI YAML) and Task 7 (frontend TypeScript/React) touch disjoint directories (`render.yaml` / `docker-compose.yml` / `.github/` vs `frontend/` + `backend/app/static/`), though executing them sequentially on the single working tree keeps atomic commits clean and avoids index collisions. Task 8 runs last so `README.md` captures measured Task 5 benchmark numbers and the final container build embeds Task 7's compiled frontend.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Docling + TableFormer peak RSS approaches or exceeds 2 GB on Render Standard | High | Run `benchmark.py` inside `docker run --memory=2g` in Task 5 (fail-fast). Keep `OMP_NUM_THREADS=2`, `OMP_THREAD_LIMIT=1`, and `MAX_CONCURRENT_CONVERSIONS=1`. If RSS exceeds `1,800 MB`, pause and ask user before toggling `DOCLING_TABLE_STRUCTURE=false` in `render.yaml`. |
| Docker rebuilds take 5–10 minutes after frontend/backend edits | Medium | 4-stage `Dockerfile` places `apt`, CPU PyTorch, `requirements-ocr.txt`, and `/opt/docling-models` in `ocr` *before* copying `backend` and `frontend-builder` static assets, reducing rebuilds to seconds. |
| Docker Desktop daemon not running locally during Task 5 | Medium | Verify daemon status before building; if stopped, start Docker Desktop or inform user so local container verification isn't skipped silently. |
| Scanned PDF uploaded to a `lite` (`PDF_ENGINE=markitdown`) server returns empty Markdown silently | Medium | Task 7 adds an explicit 0-word empty-output callout in `MarkdownPreview.tsx` that checks `healthInfo?.ocr_enabled` and explains why text-only mode returned empty output. |
| Splitting uncommitted changes loses or mixes hunks | Low | `git checkout -b feat/docling-ocr-v1` preserves the entire working tree untouched; stage explicit file paths per task (`git add <files>`) and run `git diff --cached` before each commit. |

## Open Questions

None — all architectural and deployment decisions resolved in `SPEC.md`.
