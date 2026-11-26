import React, { useState } from "react";
import { Citation } from "../types/documind";

interface CitationLinkProps {
  citation: Citation;
  theme?: "dark" | "light";
  onOpenPage: (
    documentId: string,
    pageNumber: number,
    citation: Citation
  ) => void;
}

export const CitationLink: React.FC<CitationLinkProps> = ({
  citation,
  theme = "dark",
  onOpenPage,
}) => {
  const [showExcerpt, setShowExcerpt] = useState(false);
  const isLight = theme === "light";

  return (
    <div className="inline-flex flex-col items-start my-0.5 font-manrope">
      <div
        className={`inline-flex items-center gap-2 border px-2.5 py-1 text-[11px] leading-[15px] transition-colors ${
          isLight
            ? "border-black/25 bg-[#F4F7FA] text-black hover:border-black hover:bg-[#AFDDFF]"
            : "border-[#AFDDFF]/40 bg-black text-white hover:border-[#AFDDFF] hover:bg-[#AFDDFF] hover:text-black"
        }`}
      >
        <button
          type="button"
          onClick={() =>
            onOpenPage(citation.document_id, citation.page_number, citation)
          }
          className="flex items-center gap-1.5 uppercase tracking-wide focus-visible:outline-none"
          title={`Open PDF to Page ${citation.page_number}`}
        >
          <span
            className={`w-1.5 h-1.5 ${
              isLight ? "bg-black" : "bg-[#AFDDFF]"
            }`}
          />
          <span>PAGE_{String(citation.page_number).padStart(2, "0")}</span>
        </button>
        <span className="opacity-30 select-none">|</span>
        <button
          type="button"
          aria-expanded={showExcerpt}
          aria-label={`Toggle quote for page ${citation.page_number}`}
          onClick={() => setShowExcerpt((prev) => !prev)}
          className="uppercase tracking-wide opacity-75 hover:opacity-100 transition-opacity"
        >
          {showExcerpt ? "HIDE" : "QUOTE"}
        </button>
      </div>

      <div
        className={`transition-all duration-300 ease-out overflow-hidden ${
          showExcerpt ? "max-h-96 opacity-100 mt-2" : "max-h-0 opacity-0 mt-0"
        }`}
      >
        <blockquote
          className={`max-w-lg border-l-2 p-3 text-[12px] leading-[18px] ${
            isLight
              ? "border-black bg-[#F4F7FA] text-black/80 border-y border-r border-black/15"
              : "border-[#AFDDFF] bg-[#06090e] text-white/80 border-y border-r border-white/15"
          }`}
        >
          “{citation.excerpt}”
        </blockquote>
      </div>
    </div>
  );
};

export default CitationLink;
