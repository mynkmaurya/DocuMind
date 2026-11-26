import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Home,
  FileText,
  Clock,
  Plus,
  SlidersHorizontal,
  Sun,
  Moon,
  Trash2,
  X,
  Lock,
  ArrowUpRight,
} from "lucide-react";
import {
  DocumentItem,
  Citation,
  Conversation,
  ChatMessageItem,
} from "./types/documind";
import { docuMindApi } from "./api/client";
import { MessageInput } from "./components/MessageInput";
import { ChatMessage } from "./components/ChatMessage";
import { StreamingIndicator } from "./components/StreamingIndicator";
import { ErrorState } from "./components/ErrorState";
import { DocumentStatus } from "./components/DocumentStatus";
import { DocumentUploader } from "./components/DocumentUploader";
import { PdfPageViewer } from "./components/PdfPageViewer";
import Crosshair from "./components/Crosshair";

const GRID_V = ["12.6%", "37.5%", "61.9%", "86.2%"];
const GRID_H = ["32.7%", "71.4%"];

const WorkspaceGrid: React.FC<{ isLight: boolean }> = ({ isLight }) => (
  <div className="fixed inset-0 pointer-events-none z-0">
    {GRID_V.map((left) => (
      <div
        key={`wv-${left}`}
        className={`absolute top-0 h-full w-px ${
          isLight ? "bg-black/[0.05]" : "bg-white/[0.04]"
        }`}
        style={{ left }}
      />
    ))}
    {GRID_H.map((top) => (
      <div
        key={`wh-${top}`}
        className={`absolute left-0 w-full h-px ${
          isLight ? "bg-black/[0.05]" : "bg-white/[0.04]"
        }`}
        style={{ top }}
      />
    ))}
    {GRID_H.map((top, hi) =>
      GRID_V.map((left, vi) => (
        <div
          key={`wplus-${hi}-${vi}`}
          className="absolute"
          style={{ top, left }}
        >
          <div
            className={`absolute w-[10px] h-px -translate-x-1/2 -translate-y-1/2 ${
              isLight ? "bg-black/45" : "bg-white/55"
            }`}
          />
          <div
            className={`absolute w-px h-[10px] -translate-x-1/2 -translate-y-1/2 ${
              isLight ? "bg-black/45" : "bg-white/55"
            }`}
          />
        </div>
      ))
    )}
  </div>
);

export const App: React.FC = () => {
  // Core Data States
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);

  // UI Interactive States
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modals & Drawers
  const [showDocumentsModal, setShowDocumentsModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showToolsModal, setShowToolsModal] = useState(false);

  // PDF Viewer Drawer
  const [viewerPage, setViewerPage] = useState<number | null>(null);
  const [viewerCitation, setViewerCitation] = useState<Citation | null>(null);

  // Theme State ("dark" = #000 + #AFDDFF, "light" = #F4F7FA + #000 / #AFDDFF)
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("documind-theme");
      if (saved === "light" || saved === "dark") return saved;
    }
    return "dark";
  });

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") {
        localStorage.setItem("documind-theme", next);
      }
      return next;
    });
  };

  const isLight = theme === "light";

  const abortControllerRef = useRef<AbortController | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const selectedDocument =
    documents.find((d) => d.id === selectedDocId) || null;

  // 1. Initial Load of Documents
  useEffect(() => {
    docuMindApi
      .listDocuments()
      .then((docs) => {
        setDocuments(docs);
        if (docs.length > 0 && !selectedDocId) {
          setSelectedDocId(docs[0].id);
        }
      })
      .catch((err: Error) => setErrorMessage(err.message));
  }, []);

  // 2. Poll for pending processing documents
  useEffect(() => {
    const hasPending = documents.some(
      (d) => d.status === "uploading" || d.status === "processing"
    );
    if (!hasPending) return;

    const timer = window.setInterval(async () => {
      try {
        const updated = await docuMindApi.listDocuments();
        setDocuments(updated);
      } catch {
        // Ignore transient polling failures
      }
    }, 900);

    return () => window.clearInterval(timer);
  }, [documents]);

  // 3. Load conversations when selected document changes
  useEffect(() => {
    if (!selectedDocument || selectedDocument.status !== "ready") {
      setConversations([]);
      setActiveConvId(null);
      setMessages([]);
      return;
    }

    docuMindApi
      .listConversations(selectedDocument.id)
      .then((convs) => {
        setConversations(convs);
        if (convs.length > 0) {
          setActiveConvId(convs[0].id);
        } else {
          setActiveConvId(null);
          setMessages([]);
        }
      })
      .catch((err: Error) => setErrorMessage(err.message));
  }, [selectedDocument?.id, selectedDocument?.status]);

  // 4. Load messages when active conversation changes
  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    docuMindApi
      .getMessages(activeConvId)
      .then(setMessages)
      .catch((err: Error) => setErrorMessage(err.message));
  }, [activeConvId]);

  // 5. Smooth auto scroll chat on update
  useEffect(() => {
    if (messages.length > 0) {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isStreaming]);

  // Handle PDF upload
  const handleUploadFile = async (file: File) => {
    setErrorMessage(null);
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const created = await docuMindApi.uploadDocumentWithProgress(
        file,
        setUploadProgress
      );
      setDocuments((prev) => [
        created,
        ...prev.filter((d) => d.id !== created.id),
      ]);
      setSelectedDocId(created.id);
      setViewerPage(null);
      setShowDocumentsModal(false);
    } catch (err: any) {
      setErrorMessage(err.message || "Upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  // Handle Document Delete
  const handleDeleteDocument = async (docId: string) => {
    try {
      await docuMindApi.deleteDocument(docId);
      const remaining = documents.filter((d) => d.id !== docId);
      setDocuments(remaining);
      if (selectedDocId === docId) {
        setSelectedDocId(remaining[0]?.id || null);
        setViewerPage(null);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Could not delete document.");
    }
  };

  // Handle Create Conversation
  const handleCreateConversation = async () => {
    if (!selectedDocument || selectedDocument.status !== "ready") return;
    setErrorMessage(null);
    try {
      const conv = await docuMindApi.createConversation(selectedDocument.id);
      setConversations((prev) => [conv, ...prev]);
      setActiveConvId(conv.id);
      setMessages([]);
      setShowHistoryModal(false);
    } catch (err: any) {
      setErrorMessage(err.message);
    }
  };

  // Handle Send Question
  const handleSendQuestion = async (question: string) => {
    if (
      !selectedDocument ||
      selectedDocument.status !== "ready" ||
      isStreaming
    ) {
      return;
    }
    setErrorMessage(null);

    try {
      let targetConvId = activeConvId;
      if (!targetConvId) {
        const createdConv = await docuMindApi.createConversation(
          selectedDocument.id,
          question.slice(0, 50)
        );
        setConversations((prev) => [createdConv, ...prev]);
        setActiveConvId(createdConv.id);
        targetConvId = createdConv.id;
      }

      const tempUserMsg: ChatMessageItem = {
        id: `user-${Date.now()}`,
        conversation_id: targetConvId,
        role: "user",
        text: question,
        timestamp: new Date().toISOString(),
        citations: [],
      };

      const streamingMsgId = `assistant-stream-${Date.now()}`;
      const tempAssistantMsg: ChatMessageItem = {
        id: streamingMsgId,
        conversation_id: targetConvId,
        role: "assistant",
        text: "",
        timestamp: new Date().toISOString(),
        citations: [],
      };

      setMessages((prev) => [...prev, tempUserMsg, tempAssistantMsg]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      await docuMindApi.streamQuestion(
        targetConvId,
        question,
        {
          onToken: (delta) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId ? { ...m, text: m.text + delta } : m
              )
            );
          },
          onCitations: (persistedId, verifiedCitations) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId
                  ? { ...m, id: persistedId, citations: verifiedCitations }
                  : m
              )
            );
          },
          onDone: (persistedId, finalText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamingMsgId || m.id === persistedId
                  ? { ...m, id: persistedId, text: finalText }
                  : m
              )
            );
          },
          onError: (msg) => {
            setErrorMessage(msg);
          },
        },
        controller.signal
      );
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setErrorMessage(err.message || "Could not answer right now.");
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleCitationOpen = (
    _docId: string,
    pageNumber: number,
    citation: Citation
  ) => {
    setViewerPage(pageNumber);
    setViewerCitation(citation);
  };

  const hasMessages = messages.length > 0;

  return (
    <div
      className={`min-h-screen w-full flex flex-col relative overflow-x-hidden font-manrope bg-black transition-colors duration-200 ${
        isLight
          ? "text-black selection:bg-[#AFDDFF] selection:text-black"
          : "text-white selection:bg-[#AFDDFF] selection:text-black"
      }`}
    >
      {/* Fixed looping background video */}
      <video
        className="fixed inset-0 w-full h-full object-cover pointer-events-none z-0 anim-fade-in"
        src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260813_115057_94c3699b-0fd1-4124-bcf3-3626bb8c1f77.mp4"
        autoPlay
        muted
        loop
        playsInline
      />

      {/* Light mode translucent frosted veil so video remains visible behind crisp black typography */}
      {isLight && (
        <div
          className="fixed inset-0 bg-[#F4F7FA]/75 backdrop-blur-[2px] pointer-events-none z-0"
          aria-hidden="true"
        />
      )}

      {/* Full-bleed architectural grid & intersection marks */}
      <WorkspaceGrid isLight={isLight} />

      {/* Interactive Crosshair overlay */}
      <Crosshair
        color={isLight ? "#000000" : "#AFDDFF"}
        targetEffect="lock"
        thickness={1}
        opacity={0.45}
        smoothing={0.25}
        showCoordinates={false}
        clickPulse
      />

      <div className="relative z-10 flex-1 flex flex-col md:flex-row min-h-screen">
        {/* ================================================================== */}
        {/* LEFT ARCHITECTURAL DOCK (Desktop)                                  */}
        {/* ================================================================== */}
        <nav
          aria-label="Workspace dock"
          className={`hidden md:flex flex-col justify-between items-center py-6 px-3 w-[68px] shrink-0 border-r backdrop-blur-md transition-colors ${
            isLight
              ? "bg-white/70 border-black/15"
              : "bg-black/30 border-white/15"
          }`}
        >
          <div className="flex flex-col items-center gap-6 w-full">
            <Link
              to="/"
              title="Back to Landing"
              className={`font-graphik text-[13px] tracking-widest uppercase select-none transition-colors ${
                isLight
                  ? "text-black hover:text-black/60"
                  : "text-white hover:text-[#AFDDFF]"
              }`}
            >
              DM
            </Link>

            <div className="flex flex-col items-center gap-3 w-full">
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setViewerPage(null);
                }}
                title="Overview"
                className={`w-[40px] h-[40px] border flex items-center justify-center transition-colors ${
                  !hasMessages
                    ? isLight
                      ? "bg-black text-[#AFDDFF] border-black"
                      : "bg-[#AFDDFF] text-black border-[#AFDDFF]"
                    : isLight
                    ? "bg-[#F4F7FA] text-black border-black/25 hover:bg-[#AFDDFF]"
                    : "bg-black text-white/80 border-white/20 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <Home className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <button
                type="button"
                onClick={() => setShowDocumentsModal((v) => !v)}
                title="Documents & Uploads"
                className={`w-[40px] h-[40px] border flex items-center justify-center transition-colors ${
                  showDocumentsModal
                    ? isLight
                      ? "bg-black text-[#AFDDFF] border-black"
                      : "bg-[#AFDDFF] text-black border-[#AFDDFF]"
                    : isLight
                    ? "bg-[#F4F7FA] text-black border-black/25 hover:bg-[#AFDDFF]"
                    : "bg-black text-white/80 border-white/20 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <FileText className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <button
                type="button"
                onClick={() => setShowHistoryModal((v) => !v)}
                title="Chat History"
                className={`w-[40px] h-[40px] border flex items-center justify-center transition-colors ${
                  showHistoryModal
                    ? isLight
                      ? "bg-black text-[#AFDDFF] border-black"
                      : "bg-[#AFDDFF] text-black border-[#AFDDFF]"
                    : isLight
                    ? "bg-[#F4F7FA] text-black border-black/25 hover:bg-[#AFDDFF]"
                    : "bg-black text-white/80 border-white/20 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <Clock className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <button
                type="button"
                onClick={handleCreateConversation}
                title="New Thread"
                className={`w-[40px] h-[40px] border flex items-center justify-center transition-colors ${
                  isLight
                    ? "bg-[#F4F7FA] text-black border-black/25 hover:bg-[#AFDDFF]"
                    : "bg-black text-white/80 border-white/20 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <Plus className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          {/* Bottom Controls */}
          <div className="flex flex-col items-center gap-3 w-full">
            <button
              type="button"
              onClick={() => setShowToolsModal((v) => !v)}
              title="RAG Engine Parameters"
              className={`w-[36px] h-[36px] border flex items-center justify-center transition-colors ${
                isLight
                  ? "border-black/25 bg-[#F4F7FA] text-black hover:bg-[#AFDDFF]"
                  : "border-white/20 bg-black text-white/80 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={
                isLight
                  ? "Switch to Dark Mode (#000 // #AFDDFF)"
                  : "Switch to Light Mode (#F4F7FA // #000)"
              }
              className={`w-[36px] h-[36px] border flex items-center justify-center transition-colors ${
                isLight
                  ? "border-black bg-black text-[#AFDDFF] hover:bg-black/85"
                  : "border-[#AFDDFF] bg-[#AFDDFF] text-black hover:bg-[#c8e8ff]"
              }`}
            >
              {isLight ? (
                <Moon className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Sun className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </nav>

        {/* ================================================================== */}
        {/* MAIN VIEWPORT                                                      */}
        {/* ================================================================== */}
        <div className="flex-1 flex flex-col justify-between min-h-screen relative overflow-y-auto">
          {/* Top Technical Navigation Strip */}
          <header
            className={`w-full flex items-center justify-between px-5 md:px-[35px] py-5 md:py-[22px] border-b backdrop-blur-md z-20 ${
              isLight
                ? "border-black/15 bg-white/60"
                : "border-white/10 bg-black/25"
            }`}
          >
            <div className="flex items-center gap-6">
              <Link
                to="/"
                className={`font-graphik text-[17px] md:text-[20px] leading-[21px] whitespace-nowrap transition-colors ${
                  isLight
                    ? "text-black hover:text-black/70"
                    : "text-white hover:text-[#AFDDFF]"
                }`}
              >
                DOCUMIND // INDEX
              </Link>

              <div className="hidden lg:flex items-center gap-6 text-[12px] leading-[15.6px]">
                <button
                  type="button"
                  onClick={() => setShowDocumentsModal(true)}
                  className="flex items-center gap-[3px] hover:opacity-80 transition-opacity"
                >
                  <span
                    className={
                      isLight ? "text-black/50" : "text-[#AFDDFF]/80"
                    }
                  >
                    01.
                  </span>
                  <span>LIBRARY ({documents.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(true)}
                  className="flex items-center gap-[3px] hover:opacity-80 transition-opacity"
                >
                  <span
                    className={
                      isLight ? "text-black/50" : "text-[#AFDDFF]/80"
                    }
                  >
                    02.
                  </span>
                  <span>THREADS ({conversations.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowToolsModal(true)}
                  className="flex items-center gap-[3px] hover:opacity-80 transition-opacity"
                >
                  <span
                    className={
                      isLight ? "text-black/50" : "text-[#AFDDFF]/80"
                    }
                  >
                    03.
                  </span>
                  <span>HYBRID_RAG</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Mobile Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle Theme"
                className={`md:hidden w-8 h-8 border flex items-center justify-center ${
                  isLight
                    ? "border-black bg-black text-[#AFDDFF]"
                    : "border-[#AFDDFF] bg-[#AFDDFF] text-black"
                }`}
              >
                {isLight ? (
                  <Moon className="w-3.5 h-3.5" strokeWidth={1.5} />
                ) : (
                  <Sun className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowDocumentsModal(true)}
                className={`flex items-center gap-2.5 border px-3 py-1.5 text-[12px] leading-[15.6px] transition-colors ${
                  isLight
                    ? "border-black/25 bg-white text-black hover:border-black"
                    : "border-white/25 bg-black text-white hover:border-[#AFDDFF]"
                }`}
              >
                <span className="hidden sm:inline truncate max-w-[180px]">
                  {selectedDocument?.filename || "SELECT_DOCUMENT"}
                </span>
                <span className="sm:hidden">DOCS</span>
                <span
                  className={`rounded-[3px] px-[5px] py-[2px] text-[11px] leading-[13px] ${
                    isLight
                      ? "bg-[#AFDDFF] text-black"
                      : "bg-[#AFDDFF] text-black"
                  }`}
                >
                  {selectedDocument?.status === "ready"
                    ? "INDEX_READY"
                    : selectedDocument?.status?.toUpperCase() || "IDLE"}
                </span>
              </button>
            </div>
          </header>

          {/* Main Stage */}
          <main className="flex-1 flex flex-col justify-between px-5 md:px-[35px] py-6 max-w-5xl mx-auto w-full relative z-10 pb-24 md:pb-8">
            {errorMessage && (
              <div className="w-full max-w-2xl mx-auto mb-4">
                <ErrorState
                  message={errorMessage}
                  onDismiss={() => setErrorMessage(null)}
                />
              </div>
            )}

            {!hasMessages ? (
              /* ============================================================ */
              /* EMPTY / PROMPT HERO VIEW                                     */
              /* ============================================================ */
              <div className="flex-1 flex flex-col items-center justify-center my-auto py-4">
                <div className="w-full max-w-2xl mb-8">
                  <div className="flex items-center gap-2 text-[12px] leading-[15.6px] mb-4">
                    <span
                      className={
                        isLight ? "text-black/55" : "text-[#AFDDFF]/80"
                      }
                    >
                      01.
                    </span>
                    <span
                      className={
                        isLight ? "text-black" : "text-[#AFDDFF]"
                      }
                    >
                      [ WORKSPACE //{" "}
                      {selectedDocument?.status === "ready"
                        ? "CONNECTED"
                        : "STANDBY"}{" "}
                      ]
                    </span>
                  </div>

                  <h1
                    className={`font-graphik font-normal text-[32px] sm:text-[44px] md:text-[56px] leading-[1em] ${
                      isLight ? "text-black" : "text-white"
                    }`}
                  >
                    Ask Your Document. Verify Every Page.
                  </h1>
                  <p
                    className={`mt-4 text-[13px] leading-[18px] max-w-lg ${
                      isLight ? "text-black/60" : "text-white/55"
                    }`}
                  >
                    Query{" "}
                    <span
                      className={isLight ? "text-black font-medium" : "text-white font-medium"}
                    >
                      {selectedDocument?.filename || "your uploaded PDF"}
                    </span>{" "}
                    with hybrid BM25 + semantic retrieval and inspect grounded
                    citations mapped directly to source pages.
                  </p>
                </div>

                {/* Central Prompt Input */}
                <div className="w-full max-w-2xl">
                  <MessageInput
                    disabled={isStreaming}
                    theme={theme}
                    activeDocumentName={selectedDocument?.filename}
                    onSendQuestion={handleSendQuestion}
                    onOpenUploadModal={() => setShowDocumentsModal(true)}
                    onOpenToolsModal={() => setShowToolsModal(true)}
                  />
                </div>

                {/* Quick Action Cards */}
                <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
                  {[
                    {
                      num: "01",
                      title: "SYNTHESIZE_INSIGHTS",
                      desc: "Extract key takeaways and hidden connections across pages.",
                      prompt:
                        "Give me the core insights, key arguments, and unusual connections from this document.",
                    },
                    {
                      num: "02",
                      title: "EXTRACT_CITATIONS",
                      desc: "Locate critical claims with verified page-level proof.",
                      prompt:
                        "What are the most critical sections and exact page citations in this document?",
                    },
                    {
                      num: "03",
                      title: "EXECUTIVE_SUMMARY",
                      desc: "Condense dense PDF sections into concise bullet points.",
                      prompt:
                        "Summarise this document into clear, concise key points with page references.",
                    },
                  ].map((card) => (
                    <button
                      key={card.num}
                      type="button"
                      onClick={() => handleSendQuestion(card.prompt)}
                      className={`group relative p-4 text-left border backdrop-blur-md transition-colors ${
                        isLight
                          ? "bg-white/75 border-black/20 hover:border-black hover:bg-[#AFDDFF]/35"
                          : "bg-black/45 border-white/20 hover:border-[#AFDDFF] hover:bg-black/65"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide">
                          <span
                            className={
                              isLight ? "text-black/50" : "text-[#AFDDFF]/80"
                            }
                          >
                            {card.num}.
                          </span>
                          <span
                            className={
                              isLight ? "text-black" : "text-white"
                            }
                          >
                            {card.title}
                          </span>
                        </div>
                        <ArrowUpRight
                          className={`w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                            isLight ? "text-black/60" : "text-[#AFDDFF]"
                          }`}
                          strokeWidth={1.5}
                        />
                      </div>
                      <p
                        className={`text-[11px] leading-[15px] ${
                          isLight ? "text-black/55" : "text-white/50"
                        }`}
                      >
                        {card.desc}
                      </p>
                    </button>
                  ))}
                </div>

                {/* Privacy / Grounding Footer */}
                <div
                  className={`mt-8 flex items-center justify-center gap-2 text-[11px] uppercase tracking-wide ${
                    isLight ? "text-black/50" : "text-white/45"
                  }`}
                >
                  <Lock className="w-3 h-3" strokeWidth={1.5} />
                  <span>
                    STRICT_GROUNDING_ENABLED · VERIFIED_PASSAGE_CITATIONS
                  </span>
                </div>
              </div>
            ) : (
              /* ============================================================ */
              /* CHAT CONVERSATION STREAM VIEW                                */
              /* ============================================================ */
              <div className="flex-1 flex flex-col justify-between max-w-3xl w-full mx-auto">
                {/* Chat Subheader */}
                <div
                  className={`flex items-center justify-between pb-4 border-b mb-4 ${
                    isLight ? "border-black/15" : "border-white/15"
                  }`}
                >
                  <div>
                    <div
                      className={`text-[11px] uppercase tracking-wide mb-0.5 ${
                        isLight ? "text-black/60" : "text-[#AFDDFF]"
                      }`}
                    >
                      [ GROUNDED_QA_SESSION ]
                    </div>
                    <p
                      className={`text-[13px] truncate max-w-xs sm:max-w-md ${
                        isLight ? "text-black" : "text-white/85"
                      }`}
                    >
                      {selectedDocument?.filename || "Active PDF"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    className={`border px-3 py-1.5 text-[11px] uppercase tracking-wide transition-colors ${
                      isLight
                        ? "border-black/25 bg-white text-black hover:bg-[#AFDDFF] hover:border-black"
                        : "border-white/25 bg-black text-white hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                    }`}
                  >
                    NEW_QUERY
                  </button>
                </div>

                {/* Messages Stream */}
                <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4">
                  {messages.map((message) => (
                    <ChatMessage
                      key={message.id}
                      message={message}
                      theme={theme}
                      onOpenCitationPage={handleCitationOpen}
                    />
                  ))}

                  {isStreaming && (
                    <div className="py-2">
                      <StreamingIndicator
                        isStreaming={isStreaming}
                        theme={theme}
                        onStopStream={() => abortControllerRef.current?.abort()}
                      />
                    </div>
                  )}

                  <div ref={chatBottomRef} />
                </div>

                {/* Bottom Input */}
                <div className="w-full pt-2">
                  <MessageInput
                    disabled={isStreaming}
                    theme={theme}
                    activeDocumentName={selectedDocument?.filename}
                    onSendQuestion={handleSendQuestion}
                    onOpenUploadModal={() => setShowDocumentsModal(true)}
                    onOpenToolsModal={() => setShowToolsModal(true)}
                  />
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MOBILE BOTTOM NAVIGATION (< 768px)                                   */}
      {/* ==================================================================== */}
      <div
        className={`md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 border px-3 py-2 flex items-center gap-3 backdrop-blur-md ${
          isLight
            ? "bg-white/95 border-black/25 text-black"
            : "bg-black/95 border-white/25 text-white"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setMessages([]);
            setViewerPage(null);
          }}
          className={`w-8 h-8 border flex items-center justify-center ${
            isLight
              ? "bg-black text-[#AFDDFF] border-black"
              : "bg-[#AFDDFF] text-black border-[#AFDDFF]"
          }`}
          title="Overview"
        >
          <Home className="w-4 h-4" strokeWidth={1.5} />
        </button>

        <button
          type="button"
          onClick={() => setShowDocumentsModal(true)}
          className={`p-2 border ${
            isLight
              ? "border-black/20 text-black hover:bg-[#AFDDFF]"
              : "border-white/20 text-white hover:border-[#AFDDFF]"
          }`}
          title="Documents"
        >
          <FileText className="w-4 h-4" strokeWidth={1.5} />
        </button>

        <button
          type="button"
          onClick={handleCreateConversation}
          className={`p-2 border ${
            isLight
              ? "border-black/20 text-black hover:bg-[#AFDDFF]"
              : "border-white/20 text-white hover:border-[#AFDDFF]"
          }`}
          title="New Chat"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
        </button>

        <button
          type="button"
          onClick={() => setShowHistoryModal(true)}
          className={`p-2 border ${
            isLight
              ? "border-black/20 text-black hover:bg-[#AFDDFF]"
              : "border-white/20 text-white hover:border-[#AFDDFF]"
          }`}
          title="History"
        >
          <Clock className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* ==================================================================== */}
      {/* DOCUMENT LIBRARY MODAL                                               */}
      {/* ==================================================================== */}
      {showDocumentsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div
            className={`relative w-full max-w-lg border p-6 space-y-5 ${
              isLight
                ? "bg-white border-black text-black"
                : "bg-black border-[#AFDDFF] text-white"
            }`}
          >
            <div
              className={`flex items-center justify-between pb-3 border-b ${
                isLight ? "border-black/15" : "border-white/15"
              }`}
            >
              <div>
                <h3 className="font-graphik text-[18px]">
                  DOCUMENT_LIBRARY
                </h3>
                <p
                  className={`text-[11px] uppercase tracking-wide mt-0.5 ${
                    isLight ? "text-black/55" : "text-white/50"
                  }`}
                >
                  Select an indexed PDF or upload new documents
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDocumentsModal(false)}
                className={`border p-1.5 transition-colors ${
                  isLight
                    ? "border-black/25 hover:bg-black hover:text-white"
                    : "border-white/25 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <DocumentUploader
              isUploading={isUploading}
              uploadProgress={uploadProgress}
              theme={theme}
              onUploadFile={handleUploadFile}
              onValidationError={setErrorMessage}
            />

            <div className="space-y-2">
              <h4
                className={`text-[11px] uppercase tracking-wider ${
                  isLight ? "text-black/60" : "text-[#AFDDFF]"
                }`}
              >
                INDEXED_PDFS ({documents.length})
              </h4>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {documents.map((doc) => {
                  const isSelected = doc.id === selectedDocId;
                  return (
                    <div
                      key={doc.id}
                      className={`flex items-center justify-between p-3 border transition-colors ${
                        isSelected
                          ? isLight
                            ? "bg-[#AFDDFF]/25 border-black text-black"
                            : "bg-[#AFDDFF]/10 border-[#AFDDFF] text-white"
                          : isLight
                          ? "bg-[#F4F7FA] border-black/15 text-black hover:border-black"
                          : "bg-white/[0.02] border-white/15 text-white hover:border-white/40"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDocId(doc.id);
                          setViewerPage(null);
                          setShowDocumentsModal(false);
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="text-[13px] truncate">
                          {doc.filename}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <DocumentStatus
                            status={doc.status}
                            pageCount={doc.page_count}
                            errorMessage={doc.processing_error}
                            theme={theme}
                          />
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteDocument(doc.id)}
                        className={`ml-3 p-1.5 border transition-colors ${
                          isLight
                            ? "border-black/15 text-black/50 hover:text-rose-600 hover:border-rose-600"
                            : "border-white/15 text-white/50 hover:text-rose-400 hover:border-rose-400"
                        }`}
                        title="Delete Document"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* CONVERSATION HISTORY MODAL                                           */}
      {/* ==================================================================== */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div
            className={`w-full max-w-md border p-6 space-y-4 ${
              isLight
                ? "bg-white border-black text-black"
                : "bg-black border-[#AFDDFF] text-white"
            }`}
          >
            <div
              className={`flex items-center justify-between pb-3 border-b ${
                isLight ? "border-black/15" : "border-white/15"
              }`}
            >
              <h3 className="font-graphik text-[18px]">CHAT_THREADS</h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className={`border p-1.5 transition-colors ${
                  isLight
                    ? "border-black/25 hover:bg-black hover:text-white"
                    : "border-white/25 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {conversations.length === 0 ? (
                <p
                  className={`text-[12px] p-4 text-center ${
                    isLight ? "text-black/55" : "text-white/50"
                  }`}
                >
                  No threads for this document yet.
                </p>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveConvId(conv.id);
                      setShowHistoryModal(false);
                    }}
                    className={`w-full text-left p-3 border text-[12px] transition-colors ${
                      conv.id === activeConvId
                        ? isLight
                          ? "bg-[#AFDDFF]/25 border-black text-black"
                          : "bg-[#AFDDFF]/10 border-[#AFDDFF] text-white"
                        : isLight
                        ? "bg-[#F4F7FA] border-black/15 text-black hover:border-black"
                        : "bg-white/[0.02] border-white/15 text-white/80 hover:border-white/40"
                    }`}
                  >
                    <div className="truncate font-medium">{conv.title}</div>
                    <div className="mt-1 text-[10px] opacity-60">
                      {new Date(conv.created_date).toLocaleString()}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TOOLS & ENGINE PARAMETERS MODAL                                      */}
      {/* ==================================================================== */}
      {showToolsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div
            className={`w-full max-w-md border p-6 space-y-4 ${
              isLight
                ? "bg-white border-black text-black"
                : "bg-black border-[#AFDDFF] text-white"
            }`}
          >
            <div
              className={`flex items-center justify-between pb-3 border-b ${
                isLight ? "border-black/15" : "border-white/15"
              }`}
            >
              <h3 className="font-graphik text-[18px]">RAG_PARAMETERS</h3>
              <button
                type="button"
                onClick={() => setShowToolsModal(false)}
                className={`border p-1.5 transition-colors ${
                  isLight
                    ? "border-black/25 hover:bg-black hover:text-white"
                    : "border-white/25 hover:border-[#AFDDFF] hover:text-[#AFDDFF]"
                }`}
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-3 text-[12px]">
              {[
                {
                  title: "CITATION_STRICTNESS",
                  desc: "Cross-check passages against Chunk metadata",
                  badge: "ACTIVE",
                },
                {
                  title: "HYBRID_RETRIEVAL",
                  desc: "BM25 + dense cosine similarity via RRF (k=60)",
                  badge: "TOP_5",
                },
                {
                  title: "CHUNK_WINDOW",
                  desc: "800 chars / 150 overlap (cross-page carry)",
                  badge: "800/150",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className={`flex items-center justify-between p-3 border ${
                    isLight
                      ? "bg-[#F4F7FA] border-black/15"
                      : "bg-white/[0.02] border-white/15"
                  }`}
                >
                  <div>
                    <div className="uppercase tracking-wide font-medium">
                      {item.title}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        isLight ? "text-black/55" : "text-white/50"
                      }`}
                    >
                      {item.desc}
                    </div>
                  </div>
                  <span className="rounded-[3px] bg-[#AFDDFF] text-black px-[6px] py-[2px] text-[11px]">
                    {item.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* PDF PAGE VIEWER DRAWER                                               */}
      {/* ==================================================================== */}
      {selectedDocument && viewerPage && (
        <PdfPageViewer
          pdfUrl={docuMindApi.getDocumentPdfUrl(selectedDocument.id)}
          documentName={selectedDocument.filename}
          pageCount={selectedDocument.page_count}
          activePage={viewerPage}
          activeCitation={viewerCitation}
          theme={theme}
          onSelectPage={(newPage) => setViewerPage(newPage)}
          onClose={() => {
            setViewerPage(null);
            setViewerCitation(null);
          }}
        />
      )}
    </div>
  );
};

export default App;
