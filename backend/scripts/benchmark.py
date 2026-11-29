"""
Measures conversion time and peak memory for each PDF engine.

Run inside the Docker image with a memory cap matching your target host
(Render Standard has 2 GB; Render Free has 512 MB):

  docker run --rm --memory=2g markitdown-pwa:ocr python -m backend.scripts.benchmark

Pass PDF paths as arguments to benchmark your own documents instead of the fixtures.
"""
import argparse
import sys
import time
from pathlib import Path

try:
    import resource
except ImportError:  # Windows host (use Docker on Linux for accurate ru_maxrss figures)
    resource = None  # type: ignore[assignment]

from backend.app.services.converter import DocumentConverter, docling_installed

FIXTURES = Path(__file__).resolve().parents[1] / "tests" / "fixtures"


def peak_rss_mb() -> float:
    if resource is None:
        return 0.0
    rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    # Linux reports ru_maxrss in KiB; macOS reports bytes
    return rss / (1024 * 1024) if sys.platform == "darwin" else rss / 1024


def run(engine: str, files: list[Path], repeats: int) -> None:
    print(f"\n=== engine: {engine} ===")
    start = time.perf_counter()
    conv = DocumentConverter(pdf_engine=engine)
    if engine == "docling":
        conv._get_docling()  # include model loading in the cold-start number
    print(f"{'cold start':<28} {time.perf_counter() - start:>8.2f}s   peak RSS {peak_rss_mb():>7.0f} MB")

    for path in files:
        data = path.read_bytes()
        timings = []
        words = 0
        for _ in range(repeats):
            res = conv.convert_pdf_bytes(data, path.name)
            timings.append(res["duration_ms"] / 1000)
            words = res["word_count"]
        best = min(timings)
        print(
            f"{path.name:<28} {best:>8.2f}s   peak RSS {peak_rss_mb():>7.0f} MB   "
            f"{words:>5} words   (engine used: {res['engine']})"
        )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pdfs", nargs="*", type=Path, help="PDFs to convert (default: test fixtures)")
    parser.add_argument("--engine", choices=["docling", "markitdown"], help="Only benchmark one engine")
    parser.add_argument("--repeats", type=int, default=2, help="Runs per file; best time is reported")
    args = parser.parse_args()

    files = args.pdfs or sorted(FIXTURES.glob("*.pdf"))
    engines = [args.engine] if args.engine else ["markitdown", "docling"]
    if "docling" in engines and not docling_installed():
        print("Docling is not installed; skipping it.", file=sys.stderr)
        engines.remove("docling")

    # Engines run in the same process, so MarkItDown goes first: its peak RSS is then not
    # inflated by Docling's models. Use --engine docling for an isolated Docling figure.
    for engine in engines:
        run(engine, files, args.repeats)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
