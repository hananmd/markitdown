import { useState, useMemo } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { Copy, Check, Download } from 'lucide-react';
import type { ConvertedDocument } from '../types';
import { estimateTokens } from '../data/studyPrompts';

interface MarkdownPreviewProps {
  document: ConvertedDocument | null;
  ocrEnabled?: boolean;
  onDownload: (doc: ConvertedDocument) => void;
}

type ViewMode = 'preview' | 'raw' | 'split';

const EmptyState = ({ title, body, tone = 'neutral', spinner = false }: {
  title: string;
  body: string;
  tone?: 'neutral' | 'error';
  spinner?: boolean;
}) => (
  <div className="h-full min-h-[460px] flex flex-col items-center justify-center p-8 rounded-xl border border-line bg-surface text-center">
    {spinner && (
      <div className="mb-5 h-8 w-8 rounded-full border-2 border-line border-t-accent animate-spin" />
    )}
    <h3 className={`font-serif text-xl ${tone === 'error' ? 'text-err' : 'text-ink'}`}>{title}</h3>
    <p className="mt-2 text-sm text-ink-faint max-w-sm">{body}</p>
  </div>
);

const VIEW_MODES: { id: ViewMode; label: string; desktopOnly?: boolean }[] = [
  { id: 'preview', label: 'Reading' },
  { id: 'raw', label: 'Markdown' },
  { id: 'split', label: 'Split', desktopOnly: true },
];

export const MarkdownPreview = ({
  document,
  ocrEnabled = false,
  onDownload,
}: MarkdownPreviewProps) => {
  const [viewMode, setViewMode] = useState<ViewMode>('preview');
  const [copied, setCopied] = useState(false);
  const markdown = document?.markdownContent;

  // Render markdown with DOMPurify sanitization
  const renderedHtml = useMemo(() => {
    if (!markdown) return '';
    try {
      const rawHtml = marked.parse(markdown, { gfm: true, breaks: true });
      return DOMPurify.sanitize(rawHtml as string);
    } catch (e) {
      console.error('Failed to parse markdown', e);
      return '<p>Failed to render markdown content.</p>';
    }
  }, [markdown]);

  const handleCopy = async () => {
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  };

  if (!document) {
    return (
      <EmptyState
        title="Nothing selected"
        body="Pick a file from the queue to read the converted Markdown."
      />
    );
  }

  if (document.status === 'converting') {
    return (
      <EmptyState
        spinner
        title={`Converting ${document.name}`}
        body={
          ocrEnabled
            ? 'Running layout analysis & OCR (English, Tamil, Sinhala) — scanned pages may take several seconds…'
            : 'Extracting headings, paragraphs, lists and tables…'
        }
      />
    );
  }

  if (document.status === 'error') {
    return (
      <EmptyState
        tone="error"
        title="Conversion failed"
        body={document.error || 'An unexpected error occurred while processing this PDF.'}
      />
    );
  }

  if (document.status === 'pending') {
    return (
      <EmptyState
        title="Ready to convert"
        body={`Press play next to ${document.name}, or use Convert all.`}
      />
    );
  }

  const engineLabel =
    document.engine === 'docling'
      ? 'Docling'
      : document.engine === 'markitdown'
      ? 'MarkItDown'
      : null;

  const stats = [
    `${document.wordCount?.toLocaleString() || 0} words`,
    `≈ ${estimateTokens(markdown || '').toLocaleString()} tokens`,
    `${document.lineCount || 0} lines`,
    `${document.durationMs || 0} ms`,
    ...(engineLabel ? [engineLabel] : []),
  ];

  const isEmptyOutput = !(markdown || '').trim() || (document.wordCount ?? 0) === 0;

  return (
    <div className="flex flex-col h-full rounded-xl border border-line bg-surface overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-ink truncate max-w-xs sm:max-w-md">
            {document.markdownFilename || `${document.name}.md`}
          </h2>
          <p className="mt-0.5 font-mono text-[11.5px] text-ink-faint">
            {stats.join('  ·  ')}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <div role="tablist" aria-label="View mode" className="flex rounded-lg border border-line p-0.5 text-[13px]">
            {VIEW_MODES.map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={viewMode === m.id}
                onClick={() => setViewMode(m.id)}
                className={`${m.desktopOnly ? 'hidden lg:block' : ''} rounded-md px-2.5 py-1 transition-colors ${
                  viewMode === m.id ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleCopy}
            className="p-2 rounded-md text-ink-faint hover:text-ink hover:bg-sunken transition-colors"
            title="Copy Markdown"
            aria-label="Copy Markdown"
          >
            {copied ? <Check className="w-4 h-4 text-ok" /> : <Copy className="w-4 h-4" />}
          </button>

          <button
            onClick={() => onDownload(document)}
            className="inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-[13px] font-medium text-paper hover:opacity-90 transition-opacity"
          >
            <Download className="w-3.5 h-3.5" />
            .md
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {isEmptyOutput ? (
          <div className="h-full min-h-[360px] flex flex-col items-center justify-center p-8 text-center">
            <h3 className="font-serif text-lg text-ink">
              {ocrEnabled ? 'No readable text detected' : 'No selectable text found'}
            </h3>
            <p className="mt-2 text-sm text-ink-faint max-w-md">
              {ocrEnabled
                ? 'Layout analysis and OCR completed, but no readable text was detected in this PDF.'
                : 'This PDF appears to be a scanned image without an embedded text layer, and OCR is disabled on this server instance (MarkItDown text-only mode).'}
            </p>
          </div>
        ) : (
          <>
            {viewMode === 'preview' && (
              <div
                className="markdown-body max-w-[68ch] mx-auto px-5 sm:px-8 py-8"
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
            )}

            {viewMode === 'raw' && (
              <pre className="px-5 sm:px-8 py-6 font-mono text-[12.5px] leading-relaxed text-ink-soft whitespace-pre-wrap select-text">
                {markdown}
              </pre>
            )}

            {viewMode === 'split' && (
              <div className="grid grid-cols-2 h-full divide-x divide-line">
                <pre className="h-full overflow-y-auto px-5 py-6 font-mono text-[12px] leading-relaxed text-ink-soft whitespace-pre-wrap select-text">
                  {markdown}
                </pre>
                <div
                  className="markdown-body h-full overflow-y-auto px-6 py-6"
                  dangerouslySetInnerHTML={{ __html: renderedHtml }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
