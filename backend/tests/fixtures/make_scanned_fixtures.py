"""
Regenerates the "scanned" PDF fixtures used by the OCR tests.

Each fixture is an image-only PDF (no text layer), so any text in the Markdown
output can only have come from OCR. Text is rendered with Pango so Tamil and
Sinhala are shaped correctly (Pillow alone cannot shape these scripts).

Run inside a throwaway container from the repo root:

  docker run --rm -v "$PWD/backend/tests/fixtures:/out" python:3.12-slim sh -c \
    "apt-get update -qq && apt-get install -y -qq pango1.0-tools fonts-noto-core >/dev/null \
     && pip install -q pillow && python /out/make_scanned_fixtures.py /out"
"""
import random
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageFilter

# Ground-truth text is mirrored in backend/tests/test_ocr.py
FIXTURES = {
    "scanned_english.pdf": (
        "Noto Sans",
        "Scanned Invoice 2048\n\nThe quick brown fox jumps over the lazy dog.\nTotal amount due: 1250 rupees",
    ),
    "scanned_tamil.pdf": (
        "Noto Sans Tamil",
        "வணக்கம் உலகம்\n\nதமிழ் ஒரு அழகான மொழி",
    ),
    "scanned_sinhala.pdf": (
        "Noto Sans Sinhala",
        "ආයුබෝවන් ලෝකය\n\nලංකාව ලස්සන රටකි",
    ),
    "scanned_mixed.pdf": (
        "Noto Sans, Noto Sans Tamil, Noto Sans Sinhala",
        "Student Notes\n\nவணக்கம் உலகம்\n\nආයුබෝවන් ලෝකය",
    ),
}

DPI = 300
PAGE_W, PAGE_H = int(8.27 * DPI), int(11.69 * DPI)  # A4


def render(font: str, text: str) -> Image.Image:
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "text.png"
        subprocess.run(
            ["pango-view", "-q", f"--font={font} 14", f"--dpi={DPI}", "--margin=0",
             f"--output={png}", f"--text={text}"],
            check=True,
        )
        text_img = Image.open(png).convert("L")

    page = Image.new("L", (PAGE_W, PAGE_H), 255)
    page.paste(text_img, (int(1 * DPI), int(1 * DPI)))

    # Light scanner artefacts: tiny skew, blur and speckle noise (seeded => reproducible)
    rng = random.Random(42)
    page = page.rotate(0.4, expand=False, fillcolor=255, resample=Image.BICUBIC)
    page = page.filter(ImageFilter.GaussianBlur(0.6))
    px = page.load()
    for _ in range(4000):
        px[rng.randrange(PAGE_W), rng.randrange(PAGE_H)] = rng.randint(120, 200)
    return page


def main(out_dir: Path) -> None:
    for name, (font, text) in FIXTURES.items():
        target = out_dir / name
        render(font, text).save(target, "PDF", resolution=DPI)
        print(f"wrote {target} ({target.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main(Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent))
