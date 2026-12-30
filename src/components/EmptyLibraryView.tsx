import { useRef, useState } from 'react';
import { HardDrive, Lock, Swords, Upload } from 'lucide-react';
import { ParseResult } from '../types/hltb';
import { parseHltbCsv } from '../utils/csvParser';

interface EmptyLibraryViewProps {
  onCommitCsv: (rawText: string, fileName: string, parsed: ParseResult) => void;
}

export function EmptyLibraryView({ onCommitCsv }: EmptyLibraryViewProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    if (
      !file.name.toLowerCase().endsWith('.csv') &&
      !file.type.includes('csv') &&
      !file.type.includes('text')
    ) {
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
      onCommitCsv(text, file.name, parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-4 sm:py-8 space-y-8">
      {/* Main Cartridge Slot Card */}
      <section aria-labelledby="empty-heading" className="console-panel p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#2D364A] pb-5">
          <div className="font-mono text-xs text-[#F5A623] uppercase tracking-wider">
            Memory Card Slot Empty
          </div>
          <h1
            id="empty-heading"
            className="mt-2 text-2xl sm:text-3xl font-bold text-[#F1F5F9]"
          >
            Load Your HowLongToBeat CSV Export
          </h1>
          <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
            Drop your exported library CSV below to unlock playtime analytics, yearly completion
            timelines, backlog diagnostics, and the Next-Game Decision Studio. Once imported, your
            data stays saved locally in this browser for future visits.
          </p>
        </div>

        {/* Interactive Dropzone */}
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
            if (file) void handleFile(file);
          }}
          className={`console-scanband p-8 sm:p-10 border-2 border-dashed text-center transition-colors ${
            dragActive
              ? 'border-[#F5A623] bg-[#F5A623]/10'
              : 'border-[#3E4B66] bg-[#11141B]'
          }`}
        >
          <Upload className="w-8 h-8 text-[#F5A623] mx-auto" aria-hidden="true" />
          <p className="mt-4 text-base font-semibold text-[#F1F5F9]">
            Drag and drop your HLTB CSV file here
          </p>
          <p className="mt-1.5 text-xs text-[#94A3B8]">
            Accepts standard <span className="font-mono text-[#E2E8F0]">HLTB_Games_*.csv</span>{' '}
            exports directly from HowLongToBeat
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            aria-label="Choose HowLongToBeat CSV file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#11141B] bg-[#F5A623] hover:bg-[#FBBF49] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Select CSV File</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 bg-rose-500/10 border border-rose-500/50 text-xs text-rose-300"
          >
            {error}
          </div>
        )}
      </section>

      {/* Feature & Privacy Strip */}
      <section aria-label="How it works" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="console-panel p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F5A623]">
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>100% Local &amp; Private</span>
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            No personal data is bundled or sent to any server. Parsing runs entirely in your
            browser.
          </p>
        </div>

        <div className="console-panel p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F5A623]">
            <HardDrive className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Saved Across Visits</span>
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Your imported CSV, shortlist, exclusions, and tournament history persist in
            localStorage until you update or clear them.
          </p>
        </div>

        <div className="console-panel p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F5A623]">
            <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Next-Game Studio</span>
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            Export from HowLongToBeat via Account → Export, then pick your next game via bracket
            tournaments or weighted rolls.
          </p>
        </div>
      </section>
    </div>
  );
}
