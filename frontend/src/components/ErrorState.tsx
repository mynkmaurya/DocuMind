import React from "react";
import { AlertCircle } from "lucide-react";

interface ErrorStateProps {
  message: string | null;
  onDismiss?: () => void;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  message,
  onDismiss,
  onRetry,
}) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 border border-rose-500/60 bg-rose-950/80 px-4 py-3 text-[12px] font-manrope text-rose-100 backdrop-blur-md"
    >
      <div className="flex-1 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={1.5} />
        <span>{message}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="bg-rose-500 px-2.5 py-1 text-[11px] uppercase tracking-wide text-white hover:bg-rose-400 transition-colors"
          >
            RETRY
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="border border-rose-400/40 bg-black/50 px-2.5 py-1 text-[11px] uppercase tracking-wide text-rose-200 hover:bg-rose-500/20 transition-colors"
          >
            DISMISS
          </button>
        )}
      </div>
    </div>
  );
};

export default ErrorState;
