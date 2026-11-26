import React from "react";
import { CheckCircle2 } from "lucide-react";
import { ChatMessageItem, Citation } from "../types/documind";
import { CitationLink } from "./CitationLink";

interface ChatMessageProps {
  message: ChatMessageItem;
  theme?: "dark" | "light";
  onOpenCitationPage: (
    documentId: string,
    pageNumber: number,
    citation: Citation
  ) => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  theme = "dark",
  onOpenCitationPage,
}) => {
  const isUser = message.role === "user";
  const isLight = theme === "light";

  return (
    <article
      className={`flex w-full ${
        isUser ? "justify-end" : "justify-start"
      } my-2 anim-fade-up font-manrope`}
    >
      <div
        className={`relative max-w-2xl text-[13px] sm:text-[14px] leading-[1.6] transition-colors ${
          isUser
            ? isLight
              ? "bg-black text-white px-4 py-3 border border-black"
              : "bg-[#AFDDFF] text-black px-4 py-3 border border-[#AFDDFF]"
            : isLight
            ? "bg-white/85 border border-black/20 px-4 sm:px-5 py-4 text-black backdrop-blur-md"
            : "bg-black/50 border border-white/20 px-4 sm:px-5 py-4 text-white backdrop-blur-md"
        }`}
      >
        {/* User tag strip */}
        {isUser && (
          <div
            className={`text-[10px] uppercase tracking-wider mb-1 ${
              isLight ? "text-[#AFDDFF]" : "text-black/60"
            }`}
          >
            [ USER_QUERY ]
          </div>
        )}

        {/* Assistant header */}
        {!isUser && (
          <div
            className={`flex items-center justify-between gap-4 mb-3 pb-2 border-b text-[11px] uppercase tracking-wide ${
              isLight
                ? "border-black/10 text-black/60"
                : "border-white/10 text-white/60"
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 ${
                  isLight ? "bg-black" : "bg-[#AFDDFF]"
                }`}
              />
              <span>[ DOCUMIND_RAG ]</span>
            </div>
            <span
              className={`rounded-[3px] px-[5px] py-[2px] text-[10px] ${
                isLight
                  ? "bg-[#AFDDFF] text-black"
                  : "bg-[#AFDDFF]/15 text-[#AFDDFF]"
              }`}
            >
              GROUNDED_OUTPUT
            </span>
          </div>
        )}

        <div
          className={`whitespace-pre-wrap font-normal leading-[1.6] ${
            isUser
              ? isLight
                ? "text-white"
                : "text-black"
              : isLight
              ? "text-black"
              : "text-white/90"
          }`}
        >
          {message.text}
        </div>

        {/* Citations footer */}
        {!isUser && message.citations && message.citations.length > 0 && (
          <div
            className={`mt-4 border-t pt-3 ${
              isLight ? "border-black/10" : "border-white/10"
            }`}
          >
            <div
              className={`mb-2 flex items-center gap-1.5 text-[11px] uppercase tracking-wider ${
                isLight ? "text-black/65" : "text-[#AFDDFF]"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>VERIFIED_PAGE_CITATIONS</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {message.citations.map((citation) => (
                <CitationLink
                  key={`${message.id}-${citation.chunk_id}`}
                  citation={citation}
                  theme={theme}
                  onOpenPage={onOpenCitationPage}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
};

export default ChatMessage;
