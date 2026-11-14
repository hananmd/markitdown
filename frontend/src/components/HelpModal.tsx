import { useEffect } from 'react';
import { X } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const POINTS = [
  {
    title: 'Private by design',
    body: 'PDFs are converted in memory and discarded. Nothing is written to disk or kept.',
  },
  {
    title: 'Built for studying',
    body: 'Markdown is compact plain text, so AI assistants can read more of your material at once.',
  },
  {
    title: 'Works like an app',
    body: 'Install it to your home screen or dock. Converted files stay readable offline.',
  },
];

export const HelpModal = ({ isOpen, onClose }: HelpModalProps) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-[2px] animate-fade-up"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg rounded-xl border border-line bg-surface p-7 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.35)]"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-md text-ink-faint hover:text-ink hover:bg-sunken transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="eyebrow">About</p>
        <h3 id="about-title" className="mt-2 font-serif text-2xl tracking-tight text-ink">
          MarkItDown
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Turns PDFs into clean, GitHub-flavoured Markdown using Microsoft’s MarkItDown engine, so you
          can read, search and study them with any AI assistant.
        </p>

        <dl className="mt-6 divide-y divide-line border-y border-line">
          {POINTS.map((p) => (
            <div key={p.title} className="py-3.5 grid grid-cols-3 gap-4">
              <dt className="text-sm font-medium text-ink">{p.title}</dt>
              <dd className="col-span-2 text-[13px] leading-relaxed text-ink-soft">{p.body}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6">
          <h4 className="text-sm font-medium text-ink">Installing the app</h4>
          <ul className="mt-2 space-y-1.5 text-[13px] text-ink-soft">
            <li>
              <span className="text-ink">Chrome / Edge:</span> use Install in the top bar, or the
              install icon in the address bar.
            </li>
            <li>
              <span className="text-ink">Android:</span> browser menu (⋮) → Add to Home screen.
            </li>
            <li>
              <span className="text-ink">iPhone / iPad:</span> Safari Share button → Add to Home
              Screen.
            </li>
          </ul>
        </div>

        <div className="mt-7 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-paper hover:opacity-90 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
