import io
import re
import time
import logging
import threading
import importlib.util
from pathlib import Path
from typing import Optional, Dict, Any, List
from markitdown import MarkItDown
from ..config import (
    PDF_ENGINE,
    OCR_ENABLED,
    OCR_LANGUAGES,
    OCR_FORCE_FULL_PAGE,
    DOCLING_TABLE_STRUCTURE,
    MAX_CONCURRENT_CONVERSIONS,
)
from ..utils.security import sanitize_filename, validate_pdf_file

logger = logging.getLogger(__name__)

ENGINE_DOCLING = "docling"
ENGINE_MARKITDOWN = "markitdown"

# Tesseract appends a zero-width non-joiner (U+200C) after a word-final Tamil virama
# (U+0BCD) or Sinhala al-lakuna (U+0DCA). It is invisible but breaks search and
# copy/paste, so drop it when nothing follows it inside the word.
_TRAILING_ZWNJ = re.compile(r"(?<=[\u0BCD\u0DCA])\u200C(?!\w)")


def clean_ocr_text(markdown: str) -> str:
    return _TRAILING_ZWNJ.sub("", markdown)


class _DropHarmlessOsdErrors(logging.Filter):
    """
    With explicit OCR languages, Docling still runs Tesseract's orientation detection
    and logs an ERROR when a region has 'Too few characters' for it. OCR then proceeds
    normally, so these are noise; real Tesseract failures are still logged.
    """

    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        return not (message.startswith("OSD failed") and "Too few characters" in message)


logging.getLogger("docling.models.stages.ocr.tesseract_ocr_cli_model").addFilter(
    _DropHarmlessOsdErrors()
)


class ConversionError(Exception):
    """Custom exception raised when document conversion fails."""
    pass


def docling_installed() -> bool:
    """True when the optional Docling package (requirements-ocr.txt) is importable."""
    return importlib.util.find_spec("docling") is not None


class DocumentConverter:
    """
    Converts PDF documents to Markdown:
      - Primary: Docling (layout analysis, tables, Tesseract OCR for scanned pages)
      - Fallback / lite mode: Microsoft MarkItDown (when Docling is unavailable, disabled, or fails)
    """

    def __init__(
        self,
        pdf_engine: str = PDF_ENGINE,
        ocr_enabled: bool = OCR_ENABLED,
        ocr_languages: Optional[List[str]] = None,
        force_full_page_ocr: bool = OCR_FORCE_FULL_PAGE,
        table_structure: bool = DOCLING_TABLE_STRUCTURE,
        max_concurrent: int = MAX_CONCURRENT_CONVERSIONS,
    ):
        self._md = MarkItDown()
        self.ocr_enabled = ocr_enabled
        self.ocr_languages = list(ocr_languages if ocr_languages is not None else OCR_LANGUAGES)
        self.force_full_page_ocr = force_full_page_ocr
        self.table_structure = table_structure

        if pdf_engine not in (ENGINE_DOCLING, ENGINE_MARKITDOWN):
            logger.warning(f"Unknown PDF_ENGINE '{pdf_engine}', using '{ENGINE_DOCLING}'.")
            pdf_engine = ENGINE_DOCLING
        if pdf_engine == ENGINE_DOCLING and not docling_installed():
            logger.warning(
                "PDF_ENGINE=docling but Docling is not installed "
                "(pip install -r requirements-ocr.txt). Falling back to MarkItDown for PDFs."
            )
            pdf_engine = ENGINE_MARKITDOWN
        self.pdf_engine = pdf_engine

        # Docling loads ~hundreds of MB of models, so build it lazily on first use
        self._docling = None
        self._docling_init_lock = threading.Lock()
        # Docling is memory-hungry: bound how many heavy conversions run at once
        self._heavy_slots = threading.BoundedSemaphore(max(1, max_concurrent))

    # ------------------------------------------------------------------ engines

    def _get_docling(self):
        if self._docling is not None:
            return self._docling
        with self._docling_init_lock:
            if self._docling is None:
                from docling.datamodel.base_models import InputFormat
                from docling.datamodel.pipeline_options import (
                    OcrMode,
                    PdfPipelineOptions,
                    TesseractCliOcrOptions,
                )
                from docling.document_converter import (
                    DocumentConverter as DoclingConverter,
                    PdfFormatOption,
                )

                options = PdfPipelineOptions()
                options.do_ocr = self.ocr_enabled
                options.do_table_structure = self.table_structure
                if self.ocr_enabled:
                    options.ocr_options = TesseractCliOcrOptions(
                        lang=self.ocr_languages,
                        mode=OcrMode.FULL_PAGE if self.force_full_page_ocr else OcrMode.DEFAULT,
                    )
                start = time.perf_counter()
                converter = DoclingConverter(
                    format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=options)}
                )
                converter.initialize_pipeline(InputFormat.PDF)
                logger.info(
                    "Docling pipeline ready in %.1fs (ocr=%s, languages=%s, tables=%s)",
                    time.perf_counter() - start,
                    self.ocr_enabled,
                    "+".join(self.ocr_languages),
                    self.table_structure,
                )
                self._docling = converter
        return self._docling

    def _convert_with_docling(self, content: bytes, filename: str) -> str:
        from docling.datamodel.base_models import ConversionStatus, DocumentStream

        with self._heavy_slots:
            converter = self._get_docling()
            result = converter.convert(DocumentStream(name=filename, stream=io.BytesIO(content)))
        if result.status not in (ConversionStatus.SUCCESS, ConversionStatus.PARTIAL_SUCCESS):
            errors = "; ".join(str(e.error_message) for e in (result.errors or [])) or result.status
            raise ConversionError(f"Docling could not convert the document: {errors}")
        return clean_ocr_text(result.document.export_to_markdown())

    def _convert_with_markitdown(self, content: bytes, extension: str) -> str:
        result = self._md.convert_stream(io.BytesIO(content), file_extension=extension)
        return result.text_content or ""

    def _convert(self, content: bytes, filename: str) -> tuple[str, str]:
        """Returns (markdown, engine_used)."""
        extension = Path(filename).suffix.lower()
        if extension == ".pdf" and self.pdf_engine == ENGINE_DOCLING:
            try:
                return self._convert_with_docling(content, filename), ENGINE_DOCLING
            except Exception as e:
                logger.warning(
                    f"Docling failed on '{filename}', falling back to MarkItDown: {e}",
                    exc_info=True,
                )
        return self._convert_with_markitdown(content, extension), ENGINE_MARKITDOWN

    # ------------------------------------------------------------------ public

    def describe_engine(self) -> str:
        if self.pdf_engine == ENGINE_DOCLING:
            pdf = "Docling"
            if self.ocr_enabled:
                pdf += f" + Tesseract OCR ({'+'.join(self.ocr_languages)})"
            return f"{pdf} (Microsoft MarkItDown fallback)"
        return "Microsoft MarkItDown"

    def convert_pdf_bytes(
        self,
        content: bytes,
        original_filename: str = "document.pdf"
    ) -> Dict[str, Any]:
        """
        Validates and converts PDF byte content into Markdown.
        Returns a dictionary with markdown content and metadata.
        """
        clean_filename = sanitize_filename(original_filename)
        validate_pdf_file(clean_filename, content)

        start_time = time.perf_counter()

        try:
            markdown_content, engine = self._convert(content, clean_filename)

            elapsed_time = time.perf_counter() - start_time

            # Extract basic metrics
            word_count = len(markdown_content.split())
            char_count = len(markdown_content)
            line_count = len(markdown_content.splitlines())

            # Base target name without .pdf
            stem = clean_filename.rsplit(".", 1)[0]
            markdown_filename = f"{stem}.md"

            # Infer title from the first markdown heading
            title = None
            for line in markdown_content.splitlines():
                stripped = line.strip()
                if stripped.startswith("#"):
                    title = stripped.lstrip("#").strip()
                    break
            if not title:
                title = stem

            return {
                "success": True,
                "filename": clean_filename,
                "markdown_filename": markdown_filename,
                "title": title,
                "content": markdown_content,
                "word_count": word_count,
                "char_count": char_count,
                "line_count": line_count,
                "size_bytes": len(content),
                "duration_ms": round(elapsed_time * 1000, 2),
                "engine": engine,
            }

        except Exception as e:
            logger.error(f"Failed to convert PDF '{clean_filename}': {str(e)}", exc_info=True)
            raise ConversionError(f"Error processing '{clean_filename}': {str(e)}") from e

# Global singleton converter instance for reuse
converter_service = DocumentConverter()
