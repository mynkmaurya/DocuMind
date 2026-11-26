import React from "react";

interface StreamingIndicatorProps {
  isStreaming: boolean;
  theme?: "dark" | "light";
  onStopStream?: () => void;
}

export const StreamingIndicator: React.FC<StreamingIndicatorProps> = ({
  isStreaming,
  theme = "dark",
  onStopStream,
}) => {
  if (!isStreaming) return null;
  const isLight = theme === "light";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-3 border px-3.5 py-2 text-[11px] uppercase tracking-wide font-manrope backdrop-blur-md ${
        isLight
          ? "border-black/25 bg-white text-black"
          : "border-[#AFDDFF]/40 bg-black/90 text-white"
      }`}
    >
      <span className="flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 animate-pulse ${
            isLight ? "bg-black" : "bg-[#AFDDFF]"
          }`}
        />
        <span
          className={`h-1.5 w-1.5 animate-pulse [animation-delay:150ms] ${
            isLight ? "bg-black/60" : "bg-[#AFDDFF]/60"
          }`}
        />
        <span
          className={`h-1.5 w-1.5 animate-pulse [animation-delay:300ms] ${
            isLight ? "bg-black/30" : "bg-[#AFDDFF]/30"
          }`}
        />
      </span>
      <span>[ STREAMING_GROUNDED_RESPONSE ]</span>
      {onStopStream && (
        <button
          type="button"
          onClick={onStopStream}
          className={`border px-2 py-0.5 text-[10px] uppercase tracking-wider transition-colors ${
            isLight
              ? "border-black/25 bg-[#F4F7FA] text-black hover:bg-black hover:text-white"
              : "border-white/25 bg-white/5 text-[#AFDDFF] hover:bg-[#AFDDFF] hover:text-black"
          }`}
        >
          ABORT
        </button>
      )}
    </div>
  );
};

export default StreamingIndicator;
