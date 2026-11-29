import { Download, Check } from 'lucide-react';
import type { HealthInfo } from '../types';

interface NavbarProps {
  isInstallable: boolean;
  isInstalled: boolean;
  onInstall: () => void;
  isOnline: boolean;
  apiConnected: boolean;
  healthInfo?: HealthInfo | null;
  onOpenHelp: () => void;
}

export const Navbar = ({
  isInstallable,
  isInstalled,
  onInstall,
  isOnline,
  apiConnected,
  healthInfo,
  onOpenHelp,
}: NavbarProps) => {
  const status = !isOnline
    ? { label: 'Offline', dot: 'bg-[#c9952b]' }
    : apiConnected
    ? { label: 'Ready', dot: 'bg-ok' }
    : { label: 'Connecting', dot: 'bg-ink-faint animate-pulse' };

  const engineBadge =
    isOnline && apiConnected && healthInfo
      ? healthInfo.ocr_enabled
        ? `Docling + OCR (${(healthInfo.ocr_languages || []).join('·').toUpperCase()})`
        : healthInfo.pdf_engine === 'docling'
        ? 'Docling'
        : 'MarkItDown'
      : null;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-14 flex items-center justify-between">
        {/* Wordmark */}
        <a href="/" className="flex items-baseline gap-2 group" aria-label="MarkItDown home">
          <span className="font-serif text-[1.35rem] font-semibold tracking-tight text-ink">
            MarkItDown
          </span>
          <span className="hidden sm:inline font-mono text-[11px] text-ink-faint">
            pdf → md
          </span>
        </a>

        <nav className="flex items-center gap-1 sm:gap-2 text-sm">
          <span className="hidden md:flex items-center gap-2 px-3 text-[13px] text-ink-faint">
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
            <span>{status.label}</span>
            {engineBadge && (
              <>
                <span aria-hidden>·</span>
                <span className="font-mono text-[11.5px]" title={healthInfo?.engine}>
                  {engineBadge}
                </span>
              </>
            )}
          </span>

          <button
            onClick={onOpenHelp}
            className="px-3 py-1.5 rounded-md text-ink-soft hover:text-ink hover:bg-sunken transition-colors"
          >
            About
          </button>

          {isInstallable && (
            <button
              onClick={onInstall}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-line-strong text-ink hover:bg-sunken transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Install
            </button>
          )}

          {isInstalled && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 text-[13px] text-ok">
              <Check className="w-3.5 h-3.5" />
              Installed
            </span>
          )}
        </nav>
      </div>
    </header>
  );
};
