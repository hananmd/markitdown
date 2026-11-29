import { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { Dropzone } from './components/Dropzone';
import { FileList } from './components/FileList';
import { MarkdownPreview } from './components/MarkdownPreview';
import { OfflineBanner } from './components/OfflineBanner';
import { HelpModal } from './components/HelpModal';
import { StudyPrompts } from './components/StudyPrompts';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import type { ConvertedDocument, HealthInfo } from './types';
import {
  getHealthInfo,
  convertSinglePdf,
  downloadZipArchive,
  downloadTextFile,
} from './services/api';
import { Check } from 'lucide-react';

export function App() {
  const [documents, setDocuments] = useState<ConvertedDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isBatchConverting, setIsBatchConverting] = useState(false);
  const [apiConnected, setApiConnected] = useState(false);
  const [healthInfo, setHealthInfo] = useState<HealthInfo | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const { isInstallable, isInstalled, promptInstall } = usePwaInstall();
  const isOnline = useNetworkStatus();

  // Test backend connection on mount
  useEffect(() => {
    let isMounted = true;
    const checkConnection = async () => {
      try {
        const info = await getHealthInfo();
        if (isMounted) {
          setHealthInfo(info);
          setApiConnected(true);
        }
      } catch {
        if (isMounted) setApiConnected(false);
      }
    };
    checkConnection();
    const interval = setInterval(checkConnection, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Add files to queue
  const handleFilesSelected = (files: File[]) => {
    const newDocs: ConvertedDocument[] = files.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      file,
      name: file.name,
      size: file.size,
      status: 'pending',
    }));

    setDocuments((prev) => [...prev, ...newDocs]);
    if (!selectedId && newDocs.length > 0) {
      setSelectedId(newDocs[0].id);
    }
    showToast(`Added ${newDocs.length} ${newDocs.length === 1 ? 'file' : 'files'} to queue.`);
  };

  // Convert a document. Takes the document itself (not an id) so callers can convert
  // a document that was only just added and isn't in this render's `documents` yet.
  const convertDocument = useCallback(async (docToConvert: ConvertedDocument) => {
    const id = docToConvert.id;
    setDocuments((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: 'converting', error: undefined } : d))
    );
    setSelectedId(id);

    try {
      const result = await convertSinglePdf(docToConvert.file);
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                status: 'completed',
                markdownContent: result.content,
                markdownFilename: result.markdown_filename,
                title: result.title,
                wordCount: result.word_count,
                charCount: result.char_count,
                lineCount: result.line_count,
                durationMs: result.duration_ms,
                engine: result.engine,
              }
            : d
        )
      );
      showToast(`Successfully converted '${docToConvert.name}'`);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Conversion failed';
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                status: 'error',
                error: errMsg,
              }
            : d
        )
      );
      showToast(`Error converting '${docToConvert.name}': ${errMsg}`);
    }
  }, []);

  const handleConvertSingle = useCallback(
    (id: string) => {
      const doc = documents.find((d) => d.id === id);
      return doc ? convertDocument(doc) : Promise.resolve();
    },
    [documents, convertDocument]
  );

  // Convert all pending documents
  const handleConvertAll = async () => {
    const pendingDocs = documents.filter((d) => d.status === 'pending' || d.status === 'error');
    if (pendingDocs.length === 0) return;

    setIsBatchConverting(true);

    for (const doc of pendingDocs) {
      await convertDocument(doc);
    }

    setIsBatchConverting(false);
    showToast('Batch conversion complete!');
  };

  // Try with Sample PDF
  const handleLoadSample = async () => {
    try {
      const res = await fetch('/api/sample');
      if (!res.ok) throw new Error('Could not fetch sample document');
      const blob = await res.blob();
      const sampleFile = new File([blob], 'MarkItDown_Sample_Guide.pdf', {
        type: 'application/pdf',
      });

      const sampleDoc: ConvertedDocument = {
        id: `sample-${Date.now()}`,
        file: sampleFile,
        name: sampleFile.name,
        size: sampleFile.size,
        status: 'pending',
      };

      setDocuments((prev) => [sampleDoc, ...prev]);
      setSelectedId(sampleDoc.id);

      // Convert straight away
      convertDocument(sampleDoc);
    } catch (err) {
      console.error('Failed to load sample PDF', err);
      showToast('Could not load sample PDF.');
    }
  };

  // Remove document from queue
  const handleRemove = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (selectedId === id) {
      const remaining = documents.filter((d) => d.id !== id);
      setSelectedId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  // Clear queue
  const handleClearAll = () => {
    setDocuments([]);
    setSelectedId(null);
    showToast('Queue cleared.');
  };

  // Download single markdown
  const handleDownloadSingle = (doc: ConvertedDocument) => {
    if (!doc.markdownContent) return;
    const filename = doc.markdownFilename || `${doc.name.replace(/\.[^/.]+$/, '')}.md`;
    downloadTextFile(doc.markdownContent, filename);
  };

  // Download all completed as ZIP
  const handleDownloadAllZip = async () => {
    const completedDocs = documents.filter((d) => d.status === 'completed' && d.markdownContent);
    if (completedDocs.length === 0) return;

    try {
      showToast('Preparing ZIP archive...');
      await downloadZipArchive(
        completedDocs.map((d) => ({
          markdown_filename: d.markdownFilename || `${d.name.replace(/\.[^/.]+$/, '')}.md`,
          content: d.markdownContent || '',
          word_count: d.wordCount,
          duration_ms: d.durationMs,
        }))
      );
      showToast('ZIP archive downloaded!');
    } catch (err) {
      console.error(err);
      showToast('Failed to download ZIP archive.');
    }
  };

  const selectedDocument = documents.find((d) => d.id === selectedId) || null;
  const convertedDocuments = documents.filter((d) => d.status === 'completed' && d.markdownContent);

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      <Navbar
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        onInstall={promptInstall}
        isOnline={isOnline}
        apiConnected={apiConnected}
        healthInfo={healthInfo}
        onOpenHelp={() => setIsHelpOpen(true)}
      />

      <OfflineBanner isOnline={isOnline} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 pb-20">
        {/* Hero */}
        <section className="pt-12 sm:pt-20 pb-10 sm:pb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <p className="eyebrow">PDF → Markdown for students</p>
            <h1 className="mt-4 font-serif text-[2.6rem] leading-[1.05] sm:text-6xl tracking-[-0.02em] text-ink">
              Turn heavy PDFs into notes your AI can <span className="marked">actually read</span>.
            </h1>
          </div>
          <p className="lg:col-span-4 text-[15px] leading-relaxed text-ink-soft lg:pb-2">
            Convert lecture slides, papers and textbooks into clean Markdown that keeps the structure
            and costs fewer tokens. Then learn from it with ready-made study prompts.
          </p>
        </section>

        {/* Upload */}
        <section>
          <Dropzone
            onFilesSelected={handleFilesSelected}
            onLoadSample={handleLoadSample}
            isConverting={isBatchConverting}
          />
          {documents.length === 0 && (
            <dl className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-y-4 text-[13px]">
              {[
                ['Private', 'Converted in memory, never stored.'],
                ['Batch-ready', 'Queue many files, download one ZIP.'],
                ['Installable', 'Works as an app, even offline.'],
              ].map(([t, d]) => (
                <div key={t} className="flex gap-2 sm:justify-center">
                  <dt className="font-medium text-ink">{t}</dt>
                  <dd className="text-ink-faint">{d}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* Workspace */}
        {documents.length > 0 && (
          <section className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 w-full">
              <FileList
                documents={documents}
                selectedId={selectedId}
                onSelect={(id) => setSelectedId(id)}
                onRemove={handleRemove}
                onConvertSingle={handleConvertSingle}
                onConvertAll={handleConvertAll}
                onDownloadSingle={handleDownloadSingle}
                onDownloadAllZip={handleDownloadAllZip}
                onClearAll={handleClearAll}
                isBatchConverting={isBatchConverting}
              />
            </div>
            <div className="lg:col-span-7 w-full h-[600px]">
              <MarkdownPreview
                document={selectedDocument}
                ocrEnabled={Boolean(healthInfo?.ocr_enabled)}
                onDownload={handleDownloadSingle}
              />
            </div>
          </section>
        )}

        {/* Study prompts */}
        <StudyPrompts
          documents={convertedDocuments}
          preferredId={selectedId}
          onNotify={showToast}
        />
      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-ink-faint">
          <p>
            <span className="font-serif text-ink">MarkItDown</span> · built on Docling, Tesseract
            {' '}OCR &amp; Microsoft MarkItDown
          </p>
          <button onClick={() => setIsHelpOpen(true)} className="hover:text-ink transition-colors">
            About &amp; install
          </button>
        </div>
      </footer>

      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:right-5 sm:translate-x-0 z-50 flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-[13px] text-paper shadow-lg animate-fade-up max-w-[calc(100vw-2.5rem)]"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </div>
  );
}

export default App;
