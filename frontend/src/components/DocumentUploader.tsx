import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";

interface DocumentUploaderProps {
  isUploading: boolean;
  uploadProgress?: number;
  theme?: "dark" | "light";
  onUploadFile: (file: File) => void;
  onValidationError?: (message: string) => void;
  maxSizeMb?: number;
}

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({
  isUploading,
  uploadProgress = 0,
  theme = "dark",
  onUploadFile,
  onValidationError,
  maxSizeMb = 50,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isLight = theme === "light";

  const validateAndSubmit = (file?: File) => {
    if (!file) return;

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      onValidationError?.("Only PDF documents are allowed.");
      return;
    }

    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      onValidationError?.(`File is too large. Maximum size is ${maxSizeMb} MB.`);
      return;
    }

    onUploadFile(file);
  };

  return (
    <div className="w-full font-manrope">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload PDF Document"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          validateAndSubmit(e.dataTransfer.files?.[0]);
        }}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className={`group cursor-pointer border border-dashed p-5 text-center transition-colors focus-visible:outline-none ${
          isLight
            ? isDragging
              ? "border-black bg-[#AFDDFF]/25"
              : "border-black/30 bg-[#F4F7FA] hover:border-black hover:bg-[#AFDDFF]/15"
            : isDragging
            ? "border-[#AFDDFF] bg-[#AFDDFF]/10"
            : "border-white/25 bg-white/[0.02] hover:border-[#AFDDFF] hover:bg-white/[0.04]"
        } ${isUploading ? "pointer-events-none opacity-80" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            validateAndSubmit(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <div
          className={`mx-auto w-10 h-10 border flex items-center justify-center mb-3 transition-colors ${
            isLight
              ? "bg-white border-black/25 text-black group-hover:bg-[#AFDDFF]"
              : "bg-black border-white/25 text-[#AFDDFF] group-hover:border-[#AFDDFF]"
          }`}
        >
          <Upload className="w-4 h-4" strokeWidth={1.5} />
        </div>

        <div
          className={`text-[13px] uppercase tracking-wide ${
            isLight ? "text-black" : "text-white"
          }`}
        >
          {isUploading ? "[ INDEXING_PDF_STREAM ]" : "[ UPLOAD_PDF_DOCUMENT ]"}
        </div>
        <p
          className={`mt-1 text-[11px] ${
            isLight ? "text-black/55" : "text-white/50"
          }`}
        >
          Drag &amp; drop or click to browse · Max {maxSizeMb} MB
        </p>

        {isUploading && (
          <div className="mt-4 w-full">
            <div
              className={`h-1.5 w-full overflow-hidden ${
                isLight ? "bg-black/10" : "bg-white/10"
              }`}
            >
              <div
                className={`h-full transition-all duration-200 ${
                  isLight ? "bg-black" : "bg-[#AFDDFF]"
                }`}
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <span
              className={`mt-1.5 block text-[11px] ${
                isLight ? "text-black" : "text-[#AFDDFF]"
              }`}
            >
              {uploadProgress}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentUploader;
