import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Trash2, Upload, X } from 'lucide-react';
import { ParseResult, SavedCsvMeta } from '../types/hltb';
import { parseHltbCsv } from '../utils/csvParser';

interface ImportCsvModalProps {
  isOpen: boolean;
  currentMeta: SavedCsvMeta | null;
  onClose: () => void;
  onCommitCsv: (rawText: string, fileName: string, parsed: ParseResult) => void;
  onClearSavedCsv: () => void;
}

export function ImportCsvModal({
  isOpen,
  currentMeta,
  onClose,
  onCommitCsv,
  onClearSavedCsv,
}: ImportCsvModalProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{
    rawText: string;
    fileName: string;
    parsed: ParseResult;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setError(null);
      setPending(null);
      setDragActive(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const processFile = async (file: File) => {
    setError(null);
    setPending(null);
    if (!file.name.toLowerCase().endsWith('.csv') && !file.type.includes('csv') && !file.type.includes('text')) {
      setError('Please select a valid .csv export file from HowLongToBeat.');
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseHltbCsv(text);
      if (parsed.games.length === 0) {
        setError('No game rows were found in this CSV file.');
        return;
      }
      setPending({ rawText: text, fileName: file.name, parsed });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    }
  };

  const handleConfirm = () => {
    if (!pending) return;
    onCommitCsv(pending.rawText, pending.fileName, pending.parsed);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-[#1A1F2B] border border-[#3E4B66] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#2D364A] flex items-center justify-between gap-4 bg-[#141822]">
          <h2 id="import-modal-title" className="text-lg font-bold text-[#F1F5F9]">
            Import HowLongToBeat CSV
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          <div className="p-3.5 bg-[#141822] border border-[#2D364A] text-xs">
            <div className="text-[#94A3B8]">Currently Saved Dataset</div>
            {currentMeta ? (
              <>
                <div className="mt-1 font-mono text-[#F1F5F9] break-all">
                  {currentMeta.fileName}
                </div>
                <div className="mt-1 text-[#64748B] font-mono tabular-nums">
                  {currentMeta.rowCount.toLocaleString()} entries · Saved locally in browser
                </div>
              </>
            ) : (
              <div className="mt-1 text-[#64748B]">
                No CSV loaded yet. Import your HowLongToBeat export below.
              </div>
            )}
          </div>

          {/* Drag-and-Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processFile(file);
            }}
            className={`p-6 border-2 border-dashed text-center transition-colors ${
              dragActive
                ? 'border-[#F5A623] bg-[#F5A623]/10'
                : 'border-[#3E4B66] bg-[#11141B]'
            }`}
          >
            <Upload className="w-6 h-6 text-[#F5A623] mx-auto" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-[#F1F5F9]">
              Drop your HLTB CSV export here
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Parsed 100% locally in your browser and saved to localStorage. Nothing is uploaded.
            </p>

            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-4 px-4 py-2 text-xs font-semibold text-[#F5A623] bg-[#1A1F2B] border border-[#F5A623]/60 hover:bg-[#232A3A] cursor-pointer"
            >
              Choose CSV File
            </button>
          </div>

          {error && (
            <div role="alert" className="p-3 bg-rose-500/10 border border-rose-500/50 text-xs text-rose-300">
              {error}
            </div>
          )}

          {pending && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/50 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Ready to load: {pending.fileName}</span>
              </div>
              <div className="font-mono text-[#E2E8F0] tabular-nums">
                {pending.parsed.games.length} games ·{' '}
                {pending.parsed.games.filter((g) => g.flags.completed).length} completed ·{' '}
                {pending.parsed.games.filter((g) => g.primaryStatus === 'Backlog').length} backlog ·{' '}
                {pending.parsed.games.filter((g) => g.primaryStatus === 'Paused').length} paused
              </div>
              {pending.parsed.warnings.length > 0 && (
                <div className="text-amber-300">
                  {pending.parsed.warnings.length} minor parse warning(s) recovered automatically.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#2D364A] bg-[#141822] flex flex-wrap items-center justify-between gap-3">
          {currentMeta ? (
            <button
              type="button"
              onClick={() => {
                onClearSavedCsv();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear Saved Data</span>
            </button>
          ) : (
            <span className="text-xs text-[#64748B]">Export via HLTB Account → Export</span>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!pending}
              onClick={handleConfirm}
              className="px-4 py-2 text-xs font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Load &amp; Save Locally
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
