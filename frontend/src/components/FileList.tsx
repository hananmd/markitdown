import {
  X,
  Loader2,
  Download,
  Trash2,
  Play,
  Archive,
  RefreshCw,
} from 'lucide-react';
import type { ConvertedDocument } from '../types';

interface FileListProps {
  documents: ConvertedDocument[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onConvertSingle: (id: string) => void;
  onConvertAll: () => void;
  onDownloadSingle: (doc: ConvertedDocument) => void;
  onDownloadAllZip: () => void;
  onClearAll: () => void;
  isBatchConverting: boolean;
}

export const FileList = ({
  documents,
  selectedId,
  onSelect,
  onRemove,
  onConvertSingle,
  onConvertAll,
  onDownloadSingle,
  onDownloadAllZip,
  onClearAll,
  isBatchConverting,
}: FileListProps) => {
  if (documents.length === 0) {
    return null;
  }

  const completedCount = documents.filter((d) => d.status === 'completed').length;
  const pendingCount = documents.filter((d) => d.status === 'pending' || d.status === 'error').length;

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const statusLabel = (doc: ConvertedDocument) => {
    switch (doc.status) {
      case 'completed':
        return <span className="text-ok">Converted</span>;
      case 'converting':
        return (
          <span className="inline-flex items-center gap-1 text-ink-soft">
            <Loader2 className="w-3 h-3 animate-spin" /> Converting
          </span>
        );
      case 'error':
        return (
          <span className="text-err truncate max-w-[160px]" title={doc.error}>
            {doc.error || 'Failed'}
          </span>
        );
      default:
        return <span>Waiting</span>;
    }
  };

  const iconBtn =
    'p-1.5 rounded-md text-ink-faint hover:text-ink hover:bg-sunken transition-colors disabled:opacity-40';

  return (
    <div className="flex flex-col h-full rounded-xl border border-line bg-surface overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-ink">
            Queue <span className="text-ink-faint font-normal">· {documents.length}</span>
          </h2>
          <p className="text-[12.5px] text-ink-faint mt-0.5">
            {completedCount} converted, {pendingCount} waiting
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {pendingCount > 0 && (
            <button
              onClick={onConvertAll}
              disabled={isBatchConverting}
              className="inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-[13px] font-medium text-paper hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {isBatchConverting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Converting
                </>
              ) : (
                <>Convert all</>
              )}
            </button>
          )}

          {completedCount > 0 && (
            <button
              onClick={onDownloadAllZip}
              className="inline-flex items-center gap-1.5 rounded-md border border-line-strong px-3 py-1.5 text-[13px] text-ink hover:bg-sunken transition-colors"
              title="Download all converted files as a ZIP archive"
            >
              <Archive className="w-3.5 h-3.5" />
              ZIP
            </button>
          )}

          <button
            onClick={onClearAll}
            disabled={isBatchConverting}
            className={iconBtn}
            title="Clear queue"
            aria-label="Clear queue"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Items */}
      <ul className="divide-y divide-line overflow-y-auto max-h-[480px]">
        {documents.map((doc) => {
          const isSelected = doc.id === selectedId;

          return (
            <li
              key={doc.id}
              onClick={() => onSelect(doc.id)}
              className={`relative px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                isSelected ? 'bg-sunken' : 'hover:bg-sunken/50'
              }`}
            >
              {isSelected && <span className="absolute left-0 inset-y-0 w-0.5 bg-accent" />}

              <div className="min-w-0">
                <p className="text-sm text-ink truncate">{doc.name}</p>
                <div className="flex items-center gap-1.5 text-[12px] text-ink-faint mt-0.5 font-mono">
                  <span>{formatSize(doc.size)}</span>
                  <span aria-hidden>·</span>
                  {statusLabel(doc)}
                  {doc.status === 'completed' && doc.wordCount !== undefined && (
                    <>
                      <span aria-hidden>·</span>
                      <span>{doc.wordCount.toLocaleString()} words</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                {doc.status === 'pending' && (
                  <button
                    onClick={() => onConvertSingle(doc.id)}
                    disabled={isBatchConverting}
                    className={iconBtn}
                    title="Convert this document"
                    aria-label={`Convert ${doc.name}`}
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                )}

                {doc.status === 'completed' && (
                  <button
                    onClick={() => onDownloadSingle(doc)}
                    className={iconBtn}
                    title="Download Markdown (.md)"
                    aria-label={`Download ${doc.name} as Markdown`}
                  >
                    <Download className="w-4 h-4" />
                  </button>
                )}

                {doc.status === 'error' && (
                  <button
                    onClick={() => onConvertSingle(doc.id)}
                    className={iconBtn}
                    title="Retry conversion"
                    aria-label={`Retry ${doc.name}`}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                )}

                <button
                  onClick={() => onRemove(doc.id)}
                  disabled={doc.status === 'converting'}
                  className={iconBtn}
                  title="Remove from queue"
                  aria-label={`Remove ${doc.name}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
