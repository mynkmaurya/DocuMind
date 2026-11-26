import React from "react";
import { DocumentStatusType } from "../types/documind";

interface DocumentStatusProps {
  status: DocumentStatusType;
  pageCount?: number | null;
  errorMessage?: string | null;
  theme?: "dark" | "light";
}

export const DocumentStatus: React.FC<DocumentStatusProps> = ({
  status,
  pageCount,
  errorMessage,
  theme = "dark",
}) => {
  const isLight = theme === "light";

  const styles: Record<
    DocumentStatusType,
    { label: string; badgeClass: string; dotClass: string }
  > = {
    uploading: {
      label: "UPLOADING",
      badgeClass: isLight
        ? "bg-black/5 text-black border-black/25"
        : "bg-white/10 text-white border-white/25",
      dotClass: isLight
        ? "bg-black animate-pulse"
        : "bg-white animate-pulse",
    },
    processing: {
      label: "PROCESSING",
      badgeClass: isLight
        ? "bg-amber-500/15 text-amber-900 border-amber-600/30"
        : "bg-amber-500/10 text-amber-300 border-amber-500/30",
      dotClass: "bg-amber-400 animate-pulse",
    },
    ready: {
      label: pageCount ? `READY_${pageCount}P` : "INDEX_READY",
      badgeClass: isLight
        ? "bg-[#AFDDFF] text-black border-black/20"
        : "bg-[#AFDDFF] text-black border-[#AFDDFF]",
      dotClass: "bg-black",
    },
    error: {
      label: "FAILED",
      badgeClass: isLight
        ? "bg-rose-500/15 text-rose-900 border-rose-500/40"
        : "bg-rose-500/15 text-rose-300 border-rose-500/35",
      dotClass: "bg-rose-400",
    },
  };

  const current = styles[status] || styles.processing;

  return (
    <div className="flex flex-col gap-1 font-manrope">
      <span
        className={`inline-flex items-center gap-1.5 self-start rounded-[3px] border px-[6px] py-[2px] text-[11px] leading-[14px] tracking-wide ${current.badgeClass}`}
      >
        <span className={`h-1.5 w-1.5 ${current.dotClass}`} />
        {current.label}
      </span>
      {status === "error" && errorMessage && (
        <p className="text-[11px] text-rose-400 line-clamp-2 mt-0.5">
          {errorMessage}
        </p>
      )}
    </div>
  );
};

export default DocumentStatus;
