import React from "react";
import { X, FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { Citation } from "../types/documind";

interface PdfPageViewerProps {
  pdfUrl: string | null;
  documentName?: string;
  pageCount?: number | null;
  activePage: number | null;
  activeCitation: Citation | null;
  theme?: "dark" | "light";
  onSelectPage?: (page: number) => void;
  onClose: () => void;
}

export const PdfPageViewer: React.FC<PdfPageViewerProps> = ({
  pdfUrl,
  documentName,
  pageCount,
  activePage,
  activeCitation,
  theme = "dark",
  onSelectPage,
  onClose,
}) => {
  if (!pdfUrl || !activePage) return null;
  const isBlobUrl = pdfUrl.startsWith("blob:");
  const isLight = theme === "light";

  return (
    <div className="fixed inset-0 z-50 flex justify-end font-manrope">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        aria-hidden="true"
      />

      <aside
        aria-label={`PDF viewer opened to page ${activePage}`}
        className={`relative z-10 flex h-full w-full max-w-full flex-col border-l sm:w-[480px] lg:w-[560px] xl:w-[640px] ${
          isLight
            ? "border-black/25 bg-[#F4F7FA] text-black"
            : "border-[#AFDDFF]/40 bg-black text-white"
        }`}
      >
        {/* Top Header */}
        <div
          className={`flex items-center justify-between border-b px-4 py-3 ${
            isLight
              ? "border-black/15 bg-white"
              : "border-white/15 bg-black"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`shrink-0 rounded-[3px] px-[6px] py-[2px] text-[11px] uppercase tracking-wide ${
                isLight
                  ? "bg-black text-[#AFDDFF]"
                  : "bg-[#AFDDFF] text-black"
              }`}
            >
              PAGE_{String(activePage).padStart(2, "0")}
              {pageCount ? ` // ${String(pageCount).padStart(2, "0")}` : ""}
            </span>
            <span
              className={`truncate text-[12px] ${
                isLight ? "text-black/80" : "text-white/80"
              }`}
            >
              {documentName || "PDF_DOCUMENT"}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`shrink-0 border p-1.5 transition-colors ${
              isLight
                ? "border-black/25 bg-[#F4F7FA] text-black hover:bg-black hover:text-white"
                : "border-white/25 bg-black text-white hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
            }`}
            title="Close PDF Preview"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Verified citation excerpt banner */}
        {activeCitation && (
          <div
            className={`border-b px-4 py-3 text-[12px] ${
              isLight
                ? "border-black/15 bg-white text-black"
                : "border-white/15 bg-[#05080c] text-white"
            }`}
          >
            <div
              className={`flex items-center gap-2 text-[11px] uppercase tracking-wider mb-1.5 ${
                isLight ? "text-black" : "text-[#AFDDFF]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 ${
                  isLight ? "bg-black" : "bg-[#AFDDFF]"
                }`}
              />
              <span>
                [ VERIFIED_PASSAGE // PAGE_{String(activeCitation.page_number).padStart(2, "0")} ]
              </span>
            </div>
            <p
              className={`leading-relaxed p-3 border-l-2 ${
                isLight
                  ? "text-black/80 bg-[#F4F7FA] border-black"
                  : "text-white/80 bg-black border-[#AFDDFF]"
              }`}
            >
              “{activeCitation.excerpt}”
            </p>
          </div>
        )}

        {/* Main Document Content View */}
        <div
          className={`flex-1 overflow-y-auto p-3 sm:p-4 ${
            isLight ? "bg-[#F4F7FA]" : "bg-black"
          }`}
        >
          {isBlobUrl ? (
            <iframe
              key={`${pdfUrl}#page=${activePage}`}
              src={`${pdfUrl}#page=${activePage}`}
              title={`PDF Document Page ${activePage}`}
              className={`h-full w-full border bg-white ${
                isLight ? "border-black/25" : "border-white/20"
              }`}
            />
          ) : (
            <div
              className={`mx-auto flex h-full max-w-lg flex-col justify-between border p-5 sm:p-6 ${
                isLight
                  ? "border-black/25 bg-white"
                  : "border-white/20 bg-[#05080c]"
              }`}
            >
              <div>
                <div
                  className={`flex items-center justify-between border-b pb-3 text-[11px] uppercase tracking-wider ${
                    isLight
                      ? "border-black/15 text-black/60"
                      : "border-white/15 text-white/60"
                  }`}
                >
                  <span className="truncate">{documentName || "PDF_DOCUMENT"}</span>
                  <span>PAGE_{String(activePage).padStart(2, "0")}</span>
                </div>

                <div className="mt-5 space-y-4 text-[13px] leading-[1.6]">
                  <div
                    className={`flex items-center gap-2 text-[11px] uppercase tracking-wider ${
                      isLight ? "text-black" : "text-[#AFDDFF]"
                    }`}
                  >
                    <FileText className="w-4 h-4" strokeWidth={1.5} />
                    <span>[ PAGE_LEVEL_GROUNDED_VIEW ]</span>
                  </div>

                  {activeCitation ? (
                    <mark
                      className={`block border p-4 font-normal ${
                        isLight
                          ? "border-black bg-[#AFDDFF]/40 text-black"
                          : "border-[#AFDDFF] bg-[#AFDDFF]/10 text-white"
                      }`}
                    >
                      {activeCitation.excerpt}
                    </mark>
                  ) : (
                    <p className={isLight ? "text-black/60" : "text-white/55"}>
                      Select any verified citation tag in the chat stream to
                      inspect the exact passage extracted from this page.
                    </p>
                  )}

                  <p
                    className={`text-[12px] pt-3 border-t ${
                      isLight
                        ? "border-black/10 text-black/55"
                        : "border-white/10 text-white/45"
                    }`}
                  >
                    Native PDF rendering activates automatically when serving
                    uploaded binary files from the FastAPI backend or local
                    browser blob.
                  </p>
                </div>
              </div>

              {onSelectPage && pageCount && pageCount > 1 && (
                <div
                  className={`mt-6 flex items-center justify-between border-t pt-3 ${
                    isLight ? "border-black/15" : "border-white/15"
                  }`}
                >
                  <button
                    type="button"
                    disabled={activePage <= 1}
                    onClick={() => onSelectPage(activePage - 1)}
                    className={`inline-flex items-center gap-1 border px-3 py-1.5 text-[11px] uppercase tracking-wide disabled:opacity-35 transition-colors ${
                      isLight
                        ? "border-black/25 bg-[#F4F7FA] text-black hover:bg-[#AFDDFF]"
                        : "border-white/25 bg-black text-white hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                    }`}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>PREV</span>
                  </button>
                  <span
                    className={`text-[11px] uppercase tracking-wide ${
                      isLight ? "text-black/60" : "text-white/55"
                    }`}
                  >
                    {activePage} / {pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={activePage >= pageCount}
                    onClick={() => onSelectPage(activePage + 1)}
                    className={`inline-flex items-center gap-1 border px-3 py-1.5 text-[11px] uppercase tracking-wide disabled:opacity-35 transition-colors ${
                      isLight
                        ? "border-black/25 bg-[#F4F7FA] text-black hover:bg-[#AFDDFF]"
                        : "border-white/25 bg-black text-white hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                    }`}
                  >
                    <span>NEXT</span>
                    <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};

export default PdfPageViewer;
