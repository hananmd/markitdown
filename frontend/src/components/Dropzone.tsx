import { useState, useRef } from 'react';
import type { DragEvent, ChangeEvent } from 'react';
import { ArrowUp, AlertCircle } from 'lucide-react';

interface DropzoneProps {
  onFilesSelected: (files: File[]) => void;
  onLoadSample: () => void;
  isConverting?: boolean;
}

export const Dropzone = ({
  onFilesSelected,
  onLoadSample,
  isConverting = false,
}: DropzoneProps) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndFilterFiles = (fileList: FileList | File[]): File[] => {
    const validFiles: File[] = [];
    const errors: string[] = [];

    Array.from(fileList).forEach((file) => {
      const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
      if (ext !== '.pdf') {
        errors.push(`'${file.name}' is not a PDF file.`);
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        errors.push(`'${file.name}' exceeds the 50MB limit.`);
        return;
      }
      validFiles.push(file);
    });

    if (errors.length > 0) {
      setErrorMessage(errors[0]);
      setTimeout(() => setErrorMessage(null), 4000);
    }

    return validFiles;
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const valid = validateAndFilterFiles(e.dataTransfer.files);
      if (valid.length > 0) {
        onFilesSelected(valid);
      }
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const valid = validateAndFilterFiles(e.target.files);
      if (valid.length > 0) {
        onFilesSelected(valid);
      }
      // Reset input value to allow selecting same file again if desired
      e.target.value = '';
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
      role="button"
      tabIndex={0}
      aria-label="Upload PDF files"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          fileInputRef.current?.click();
        }
      }}
      className={`relative cursor-pointer rounded-xl border border-dashed transition-colors duration-200 px-6 py-12 sm:py-16 text-center ${
        isDragOver
          ? 'border-accent bg-accent-soft'
          : 'border-line-strong bg-surface hover:bg-sunken/50'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
        disabled={isConverting}
      />

      <div className="flex flex-col items-center">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-full border transition-colors ${
            isDragOver ? 'border-accent text-accent' : 'border-line-strong text-ink-soft'
          }`}
        >
          <ArrowUp className="h-5 w-5" strokeWidth={1.75} />
        </div>

        <h3 className="mt-5 font-serif text-2xl sm:text-[1.75rem] tracking-tight text-ink">
          {isDragOver ? 'Release to add your PDFs' : 'Drop your PDFs here'}
        </h3>
        <p className="mt-2 text-sm text-ink-faint">
          One file or a whole stack, up to 50 MB each. Nothing is stored.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-paper hover:opacity-90 transition-opacity"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
          >
            Choose files
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onLoadSample();
            }}
            className="rounded-lg px-4 py-2 text-sm text-ink-soft hover:text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink transition-colors"
          >
            or try a sample PDF
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="mt-6 inline-flex items-center gap-2 rounded-md bg-err-soft px-3 py-1.5 text-[13px] text-err">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
};
