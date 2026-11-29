"""
OCR / Docling tests.

Tests that need Docling or Tesseract language packs are skipped automatically when
they are not installed (e.g. the lightweight CI job or a Windows dev machine), and
run fully inside the Docker image:

  docker run --rm markitdown-pwa python -m pytest backend/tests -p no:cacheprovider
"""
import io
import shutil
import subprocess
import unicodedata
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from reportlab.pdfgen import canvas

from backend.app.main import app
from backend.app.services import converter as converter_module
from backend.app.services.converter import (
    DocumentConverter,
    clean_ocr_text,
    docling_installed,
    ENGINE_DOCLING,
    ENGINE_MARKITDOWN,
)

FIXTURES = Path(__file__).parent / "fixtures"


def _tesseract_languages() -> set:
    if not shutil.which("tesseract"):
        return set()
    out = subprocess.run(["tesseract", "--list-langs"], capture_output=True, text=True)
    # First line is a header: 'List of available languages in "..." (N):'
    return set((out.stdout or "").split("\n", 1)[-1].split())


TESSERACT_LANGS = _tesseract_languages()

requires_docling = pytest.mark.skipif(not docling_installed(), reason="Docling not installed")


def requires_ocr(*langs):
    missing = set(langs) - TESSERACT_LANGS
    return pytest.mark.skipif(
        not docling_installed() or bool(missing),
        reason=f"Needs Docling and Tesseract language packs: {', '.join(sorted(missing)) or 'docling'}",
    )


def _nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


def _word_recall(expected: str, actual: str) -> float:
    """Fraction of expected words that appear in the OCR output (order-insensitive)."""
    words = _nfc(expected).split()
    actual = _nfc(actual)
    return sum(1 for w in words if w in actual) / len(words)


def _text_pdf(title: str, body: str) -> bytes:
    buffer = io.BytesIO()
    p = canvas.Canvas(buffer)
    p.setFont("Helvetica-Bold", 16)
    p.drawString(72, 750, title)
    p.setFont("Helvetica", 12)
    p.drawString(72, 720, body)
    p.showPage()
    p.save()
    return buffer.getvalue()


@pytest.fixture(scope="module")
def ocr_converter():
    # One instance for the module: building the Docling pipeline loads the models
    return DocumentConverter(pdf_engine="docling", ocr_enabled=True, ocr_languages=["eng", "tam", "sin"])


# --------------------------------------------------------------------------------------------
# Engine selection and fallback (run everywhere)
# --------------------------------------------------------------------------------------------

def test_scanned_fixture_has_no_text_layer():
    """Sanity check: MarkItDown alone cannot read a scanned PDF, which is why OCR is needed."""
    res = DocumentConverter(pdf_engine="markitdown").convert_pdf_bytes(
        (FIXTURES / "scanned_english.pdf").read_bytes(), "scanned_english.pdf"
    )
    assert res["engine"] == ENGINE_MARKITDOWN
    assert "Invoice" not in res["content"]


def test_markitdown_engine_setting_is_respected():
    conv = DocumentConverter(pdf_engine="markitdown")
    res = conv.convert_pdf_bytes(_text_pdf("Plain Report", "Body text."), "plain.pdf")
    assert res["engine"] == ENGINE_MARKITDOWN
    assert "Plain Report" in res["content"]


def test_missing_docling_falls_back_to_markitdown(monkeypatch):
    monkeypatch.setattr(converter_module, "docling_installed", lambda: False)
    conv = DocumentConverter(pdf_engine="docling")
    assert conv.pdf_engine == ENGINE_MARKITDOWN
    assert conv.describe_engine() == "Microsoft MarkItDown"


def test_docling_engine_description_is_pdf_only(monkeypatch):
    monkeypatch.setattr(converter_module, "docling_installed", lambda: True)
    conv = DocumentConverter(pdf_engine="docling", ocr_enabled=True, ocr_languages=["eng", "tam", "sin"])
    desc = conv.describe_engine()
    assert "Docling + Tesseract OCR (eng+tam+sin)" in desc
    assert "Microsoft MarkItDown fallback" in desc
    assert "other formats" not in desc


def test_docling_runtime_failure_falls_back_to_markitdown(monkeypatch):
    conv = DocumentConverter(pdf_engine="markitdown")
    conv.pdf_engine = ENGINE_DOCLING  # pretend Docling is configured

    def boom(*_args, **_kwargs):
        raise RuntimeError("model crashed")

    monkeypatch.setattr(conv, "_convert_with_docling", boom)
    res = conv.convert_pdf_bytes(_text_pdf("Fallback Doc", "Still converted."), "fallback.pdf")
    assert res["success"] is True
    assert res["engine"] == ENGINE_MARKITDOWN
    assert "Fallback Doc" in res["content"]


# --------------------------------------------------------------------------------------------
# Docling on normal (text-layer) PDFs
# --------------------------------------------------------------------------------------------

@requires_docling
def test_docling_converts_text_pdf(ocr_converter):
    res = ocr_converter.convert_pdf_bytes(
        _text_pdf("Quarterly Report", "Revenue increased by 25 percent."), "report.pdf"
    )
    assert res["engine"] == ENGINE_DOCLING
    assert "Quarterly Report" in res["content"]
    assert "Revenue increased by 25 percent." in res["content"]


@requires_docling
def test_docling_preserves_tables():
    client = TestClient(app)
    sample = client.get("/api/sample").content
    conv = DocumentConverter(pdf_engine="docling", ocr_enabled=False)
    res = conv.convert_pdf_bytes(sample, "sample.pdf")
    assert res["engine"] == ENGINE_DOCLING
    table_rows = [line for line in res["content"].splitlines() if line.strip().startswith("|")]
    assert any("Batch Support" in row for row in table_rows), res["content"]
    assert any("Legacy OCR" in row for row in table_rows), res["content"]


# --------------------------------------------------------------------------------------------
# OCR on scanned (image-only) PDFs: English, Tamil, Sinhala
# Ground truth mirrors backend/tests/fixtures/make_scanned_fixtures.py
# --------------------------------------------------------------------------------------------

OCR_CASES = [
    pytest.param(
        "scanned_english.pdf",
        "Scanned Invoice 2048 The quick brown fox jumps over the lazy dog. Total amount due: 1250 rupees",
        0.9,
        marks=requires_ocr("eng"),
        id="english",
    ),
    pytest.param(
        "scanned_tamil.pdf",
        "வணக்கம் உலகம் தமிழ் ஒரு அழகான மொழி",
        0.8,
        marks=requires_ocr("tam"),
        id="tamil",
    ),
    pytest.param(
        "scanned_sinhala.pdf",
        "ආයුබෝවන් ලෝකය ලංකාව ලස්සන රටකි",
        0.8,
        marks=requires_ocr("sin"),
        id="sinhala",
    ),
    pytest.param(
        "scanned_mixed.pdf",
        "Student Notes வணக்கம் உலகம் ආයුබෝවන් ලෝකය",
        0.8,
        marks=requires_ocr("eng", "tam", "sin"),
        id="mixed",
    ),
]


@pytest.mark.parametrize("fixture,expected,min_recall", OCR_CASES)
def test_ocr_recognises_scanned_text(ocr_converter, fixture, expected, min_recall):
    res = ocr_converter.convert_pdf_bytes((FIXTURES / fixture).read_bytes(), fixture)
    assert res["engine"] == ENGINE_DOCLING
    recall = _word_recall(expected, res["content"])
    assert recall >= min_recall, f"OCR recall {recall:.0%} < {min_recall:.0%}. Output:\n{res['content']}"
    # Exact whole-word matches only work if Tesseract's trailing ZWNJs were stripped
    assert "்‌" not in res["content"] and "්‌" not in res["content"]


@pytest.mark.xfail(
    strict=True,
    reason="Known limitation: on slightly skewed scans Docling groups some OCR words into "
    "separate blocks, scrambling reading order (Tesseract alone reads the line correctly). "
    "Fix candidate: deskew image-only pages before OCR.",
)
@requires_ocr("eng")
def test_ocr_keeps_reading_order_on_skewed_scan(ocr_converter):
    res = ocr_converter.convert_pdf_bytes(
        (FIXTURES / "scanned_english.pdf").read_bytes(), "scanned_english.pdf"
    )
    assert "The quick brown fox jumps over the lazy dog." in res["content"]


def test_clean_ocr_text_strips_only_trailing_zwnj():
    zwnj, zwj = "‌", "‍"
    tamil = "வணக்கம்" + zwnj + " உலகம்" + zwnj
    sinhala = "ආයුබෝවන්" + zwnj + ". ශ්" + zwj + "රී"
    cleaned = clean_ocr_text(tamil + "\n" + sinhala + " x" + zwnj + "y")
    assert cleaned == "வணக்கம் உலகம்\nආයුබෝවන්. ශ්" + zwj + "රී x" + zwnj + "y"


@requires_ocr("eng")
def test_api_converts_scanned_pdf():
    client = TestClient(app)
    files = {"file": ("scan.pdf", (FIXTURES / "scanned_english.pdf").read_bytes(), "application/pdf")}
    response = client.post("/api/convert", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["engine"] == ENGINE_DOCLING
    assert "Invoice" in data["content"]


def test_health_reports_ocr_configuration():
    data = TestClient(app).get("/api/health").json()
    assert data["pdf_engine"] in (ENGINE_DOCLING, ENGINE_MARKITDOWN)
    assert isinstance(data["ocr_languages"], list)
    if data["pdf_engine"] == ENGINE_DOCLING:
        assert data["ocr_enabled"] is True
        assert "Docling" in data["engine"]
