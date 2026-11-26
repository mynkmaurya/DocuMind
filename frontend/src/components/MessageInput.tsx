import React, { useRef, useState } from "react";
import { Paperclip, SlidersHorizontal, ArrowUp } from "lucide-react";

interface MessageInputProps {
  disabled: boolean;
  placeholder?: string;
  activeDocumentName?: string | null;
  theme?: "dark" | "light";
  onSendQuestion: (question: string) => void;
  onOpenUploadModal?: () => void;
  onOpenToolsModal?: () => void;
}

export const MessageInput: React.FC<MessageInputProps> = ({
  disabled,
  placeholder = "ENTER_QUERY // ASK ABOUT YOUR PDF...",
  activeDocumentName,
  theme = "dark",
  onSendQuestion,
  onOpenUploadModal,
  onOpenToolsModal,
}) => {
  const [question, setQuestion] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isLight = theme === "light";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || disabled) return;
    onSendQuestion(trimmed);
    setQuestion("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setQuestion(e.target.value);
    const target = e.target;
    target.style.height = "auto";
    target.style.height = `${Math.min(target.scrollHeight, 140)}px`;
  };

  const hasContent = question.trim().length > 0;

  return (
    <div className="w-full max-w-2xl mx-auto font-manrope">
      {/* Sharp architectural outer frame */}
      <div
        className={`relative border transition-colors duration-200 backdrop-blur-md ${
          isLight
            ? isFocused
              ? "bg-white/90 border-black"
              : "bg-white/75 border-black/25"
            : isFocused
            ? "bg-black/70 border-[#AFDDFF]"
            : "bg-black/45 border-white/25"
        }`}
      >
        {/* Top technical metadata strip */}
        <div
          className={`flex items-center justify-between px-4 py-2 text-[11px] leading-[14px] border-b ${
            isLight
              ? "border-black/10 text-black/70 bg-[#F4F7FA]"
              : "border-white/10 text-white/70 bg-white/[0.02]"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`text-[13px] leading-none ${
                isLight ? "text-black" : "text-[#AFDDFF]"
              }`}
            >
              &#10022;
            </span>
            <span className="uppercase tracking-wide truncate">
              {activeDocumentName
                ? `GROUNDED_ON // ${activeDocumentName}`
                : "RAG_ENGINE // READY"}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenToolsModal}
            className={`shrink-0 flex items-center gap-1.5 text-[11px] uppercase tracking-wide transition-colors ${
              isLight
                ? "text-black hover:underline"
                : "text-[#AFDDFF] hover:text-[#c8e8ff]"
            }`}
          >
            <span>ENGINE_PARAMS</span>
            <span>↗</span>
          </button>
        </div>

        {/* Input form */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-4">
          <label htmlFor="documind-question-input" className="sr-only">
            Ask a grounded question
          </label>
          <textarea
            ref={textareaRef}
            id="documind-question-input"
            rows={1}
            value={question}
            disabled={disabled}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={
              activeDocumentName
                ? `Query ${activeDocumentName}...`
                : placeholder
            }
            onChange={handleInput}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            className={`w-full resize-none bg-transparent px-1 pt-1 pb-3 text-[13px] sm:text-[14px] leading-[1.5] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 min-h-[42px] ${
              isLight
                ? "text-black placeholder:text-black/40"
                : "text-white placeholder:text-white/35"
            }`}
          />

          {/* Bottom action strip */}
          <div
            className={`flex items-center justify-between pt-3 border-t ${
              isLight ? "border-black/10" : "border-white/10"
            }`}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onOpenUploadModal}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] uppercase tracking-wide transition-colors ${
                  isLight
                    ? "border-black/25 bg-[#F4F7FA] text-black hover:bg-[#AFDDFF] hover:border-black"
                    : "border-white/20 bg-white/[0.03] text-white/80 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <Paperclip className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>IMPORT_PDF</span>
              </button>

              <button
                type="button"
                onClick={onOpenToolsModal}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] uppercase tracking-wide transition-colors ${
                  isLight
                    ? "border-black/25 bg-[#F4F7FA] text-black hover:bg-[#AFDDFF] hover:border-black"
                    : "border-white/20 bg-white/[0.03] text-white/80 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>PARAMS</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`hidden sm:inline text-[11px] uppercase tracking-wide ${
                  isLight ? "text-black/45" : "text-white/40"
                }`}
              >
                [ HYB_RRF ]
              </span>

              <button
                type="submit"
                disabled={disabled || !hasContent}
                aria-label="Send question"
                className={`px-3.5 py-2 flex items-center gap-1.5 text-[12px] uppercase tracking-wide transition-colors ${
                  isLight
                    ? hasContent && !disabled
                      ? "bg-black text-[#AFDDFF] hover:bg-black/85 cursor-pointer"
                      : "bg-black/15 text-black/40 cursor-not-allowed"
                    : hasContent && !disabled
                    ? "bg-[#AFDDFF] text-black hover:bg-[#c8e8ff] cursor-pointer"
                    : "bg-white/10 text-white/30 cursor-not-allowed"
                }`}
              >
                <span className="hidden sm:inline">QUERY</span>
                <ArrowUp className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MessageInput;
