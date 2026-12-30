import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import { clearAllLocalData } from '../utils/storage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('HLTB Deck runtime error:', error, errorInfo);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  private handleResetAndReload = () => {
    clearAllLocalData();
    window.location.hash = '#/overview';
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#11141B] text-[#F1F5F9] flex items-center justify-center p-4">
        <div className="console-panel max-w-lg w-full p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-[#FB7185]/15 border border-[#FB7185]/40 text-[#FB7185] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#FB7185] font-medium">
                Runtime Fault Detected
              </p>
              <h1 className="font-display text-2xl font-bold text-[#F1F5F9] mt-0.5">
                HLTB Deck encountered an unexpected error
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Your library stays strictly in your browser. You can retry rendering the current view,
            or clear locally saved CSV data and preferences if a corrupted export caused this issue.
          </p>

          {this.state.errorMessage && (
            <div className="console-slot px-3.5 py-2.5 text-xs font-mono text-[#FB7185] break-words">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-4 py-2 text-xs font-semibold bg-[#F5A623] text-[#11141B] hover:bg-[#FBBF24] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="px-4 py-2 text-xs font-medium bg-[#141822] border border-[#FB7185]/40 text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset Saved Data &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
