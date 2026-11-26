import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Menu, X } from "lucide-react";
import Crosshair from "./components/Crosshair";

const NAV_ITEMS = [
  { number: "01", label: "WORKSPACE", delay: 350, action: "app" as const },
  { number: "02", label: "HYBRID_RAG", delay: 450, action: "app" as const },
  { number: "03", label: "PAGE_CITATIONS", delay: 550, action: "app" as const },
  { number: "04", label: "GITHUB_REPO", delay: 650, action: "github" as const },
];

const VERTICAL_POSITIONS = ["12.6%", "37.5%", "61.9%", "86.2%"];
const HORIZONTAL_POSITIONS = ["32.7%", "71.4%"];

const CONNECTORS = [
  { x1: "38%", y1: "14%", x2: "52%", y2: "14%", delay: 1200 },
  { x1: "52%", y1: "14%", x2: "60%", y2: "27%", delay: 1400 },
  { x1: "32%", y1: "58%", x2: "20%", y2: "74%", delay: 1500 },
  { x1: "20%", y1: "74%", x2: "6%", y2: "74%", delay: 1700 },
  { x1: "78%", y1: "53%", x2: "63%", y2: "53%", delay: 1800 },
  { x1: "63%", y1: "53%", x2: "50%", y2: "63%", delay: 2000 },
];

const NavItem: React.FC<{
  number: string;
  label: string;
  delay: number;
  onClick: () => void;
}> = ({ number, label, delay, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-[3px] anim-fade-up bg-transparent border-0"
    style={{ animationDelay: `${delay}ms` }}
  >
    <span className="font-manrope text-[#AFDDFF]/80 text-[13px] leading-[15.6px]">
      {number}.
    </span>
    <span className="font-manrope text-white text-[13px] leading-[15.6px] cursor-pointer hover:text-[#AFDDFF] transition-colors">
      {label}
    </span>
  </button>
);

const GridLines: React.FC = () => (
  <div className="absolute inset-0 pointer-events-none">
    {VERTICAL_POSITIONS.map((left, i) => (
      <div
        key={`v-${left}`}
        className="absolute top-0 h-full w-px bg-white/[0.04] anim-grid-v"
        style={{ left, animationDelay: `${600 + i * 100}ms` }}
      />
    ))}

    {HORIZONTAL_POSITIONS.map((top, i) => (
      <div
        key={`h-${top}`}
        className="absolute left-0 w-full h-px bg-white/[0.04] anim-grid-h"
        style={{ top, animationDelay: `${800 + i * 150}ms` }}
      />
    ))}

    {HORIZONTAL_POSITIONS.map((top, hi) =>
      VERTICAL_POSITIONS.map((left, vi) => (
        <div
          key={`plus-${hi}-${vi}`}
          className="absolute anim-scale-in"
          style={{
            top,
            left,
            animationDelay: `${1000 + (hi * 4 + vi) * 80}ms`,
          }}
        >
          <div className="absolute w-[10px] h-px bg-white/70 -translate-x-1/2 -translate-y-1/2" />
          <div className="absolute w-px h-[10px] bg-white/70 -translate-x-1/2 -translate-y-1/2" />
        </div>
      ))
    )}
  </div>
);

const ConnectorLine: React.FC<{
  x1: string;
  y1: string;
  x2: string;
  y2: string;
  delay: number;
}> = ({ x1, y1, x2, y2, delay }) => (
  <svg
    className="absolute inset-0 w-full h-full pointer-events-none anim-fade-in"
    style={{ animationDelay: `${delay}ms` }}
  >
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke="rgba(255,255,255,0.25)"
      strokeWidth="1"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

const CentralNodes: React.FC = () => (
  <div className="absolute inset-0 pointer-events-none hidden md:block">
    {CONNECTORS.map((c, idx) => (
      <ConnectorLine key={idx} {...c} />
    ))}

    {/* Node 1: PDF_PIPELINE */}
    <div
      className="absolute top-[27%] left-[60%] w-[80px] h-[80px] lg:w-[100px] lg:h-[100px] border border-white/80 anim-scale-in"
      style={{ animationDelay: "1500ms" }}
    />
    <div
      className="absolute top-[11%] left-[26%] anim-slide-left"
      style={{ animationDelay: "1100ms" }}
    >
      <span className="font-manrope text-white text-[13px] leading-[15.6px] whitespace-nowrap block">
        [ PDF_PIPELINE ]
      </span>
      <p className="font-manrope text-white/50 text-[11px] leading-[14px] mt-[4px] max-w-[160px]">
        Cross-page chunking processing PDF streams cleanly.
      </p>
    </div>

    {/* Node 2: HYBRID_INSIGHT */}
    <div
      className="absolute top-[58%] left-[32%] w-[80px] h-[80px] lg:w-[100px] lg:h-[100px] border border-white/80 anim-scale-in"
      style={{ animationDelay: "1800ms" }}
    />
    <div
      className="absolute top-[76%] left-[3%] anim-slide-left"
      style={{ animationDelay: "1400ms" }}
    >
      <span className="font-manrope text-white text-[13px] leading-[15.6px] whitespace-nowrap block">
        [ HYBRID_INSIGHT ]
      </span>
      <p className="font-manrope text-white/50 text-[11px] leading-[14px] mt-[4px] max-w-[160px]">
        BM25 and vector fusion ranking raw passages.
      </p>
    </div>

    {/* Node 3: CITATION_VERIFY */}
    <div
      className="absolute top-[63%] left-[50%] w-[80px] h-[80px] lg:w-[100px] lg:h-[100px] border border-white/80 anim-scale-in"
      style={{ animationDelay: "2100ms" }}
    />
    <div
      className="absolute top-[50%] left-[78%] anim-slide-right"
      style={{ animationDelay: "1700ms" }}
    >
      <span className="font-manrope text-white text-[13px] leading-[15.6px] whitespace-nowrap block">
        [ CITATION_VERIFY ]
      </span>
      <p className="font-manrope text-white/50 text-[11px] leading-[14px] mt-[4px] max-w-[180px]">
        Latency-free SSE streaming with exact page proofs.
      </p>
    </div>
  </div>
);

export const LandingPage: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLElement | null>(null);
  const navigate = useNavigate();

  const handleNavAction = (action: "app" | "github") => {
    setMenuOpen(false);
    if (action === "github") {
      window.open("https://github.com/mynkmaurya/DocuMind", "_blank", "noopener,noreferrer");
    } else {
      navigate("/app");
    }
  };

  return (
    <section
      ref={containerRef}
      className="relative w-full h-screen overflow-hidden bg-black"
    >
      <Crosshair
        containerRef={containerRef}
        color="#AFDDFF"
        targetEffect="lock"
        thickness={1}
        opacity={0.75}
        smoothing={0.35}
        showCoordinates
      />
      <video
        className="absolute inset-0 w-full h-full object-cover anim-fade-in"
        src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260813_115057_94c3699b-0fd1-4124-bcf3-3626bb8c1f77.mp4"
        autoPlay
        muted
        loop
        playsInline
      />

      <div className="relative z-10 w-full h-full">
        {/* Top Navigation */}
        <nav className="absolute top-0 left-0 w-full flex items-center px-5 md:px-[35px] py-5 md:py-[27px]">
          <div className="flex items-center gap-[40px]">
            <span
              onClick={() => navigate("/app")}
              className="font-graphik text-white text-[18px] md:text-[21px] leading-[21px] whitespace-nowrap anim-fade-up cursor-pointer"
              style={{ animationDelay: "200ms" }}
            >
              DOCUMIND // INDEX
            </span>

            <div className="hidden lg:flex items-center gap-[40px]">
              {NAV_ITEMS.map((item) => (
                <NavItem
                  key={item.number}
                  number={item.number}
                  label={item.label}
                  delay={item.delay}
                  onClick={() => handleNavAction(item.action)}
                />
              ))}
            </div>
          </div>

          <div
            className="hidden lg:flex items-center gap-[12px] ml-auto anim-slide-right"
            style={{ animationDelay: "600ms" }}
          >
            <FileText className="w-[15px] h-[15px] text-white" strokeWidth={1.5} />
            <span className="font-manrope text-white text-[13px] leading-[15.6px]">
              rag://local.db
            </span>
            <span className="font-manrope text-[#AFDDFF] text-[13px] leading-[15.6px]">
              [ CONNECTED ]
            </span>
            <span className="font-manrope text-white text-[13px] leading-[15.6px] ml-[20px]">
              STATUS:
            </span>
            <span className="bg-[#AFDDFF] rounded-[3px] px-[5px] py-[2px] font-manrope text-black text-[13px] leading-[15.6px]">
              INDEX_READY
            </span>
          </div>

          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="lg:hidden ml-auto relative w-[40px] h-[40px] flex items-center justify-center anim-fade-in"
            style={{ animationDelay: "400ms" }}
          >
            <span
              className={`absolute transition-all duration-300 ease-[cubic-bezier(0.76,0,0.24,1)] ${
                menuOpen ? "opacity-0 rotate-90 scale-50" : "opacity-100 rotate-0 scale-100"
              }`}
            >
              <Menu className="w-[22px] h-[22px] text-white" strokeWidth={1.5} />
            </span>
            <span
              className={`absolute transition-all duration-300 ease-[cubic-bezier(0.76,0,0.24,1)] ${
                menuOpen ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-50"
              }`}
            >
              <X className="w-[22px] h-[22px] text-white" strokeWidth={1.5} />
            </span>
          </button>
        </nav>

        {/* Mobile Menu Overlay */}
        <div
          className={`fixed inset-0 z-50 lg:hidden transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${
            menuOpen ? "visible" : "invisible"
          }`}
        >
          <div
            onClick={() => setMenuOpen(false)}
            className={`absolute inset-0 bg-black/90 backdrop-blur-md transition-opacity duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${
              menuOpen ? "opacity-100" : "opacity-0"
            }`}
          />

          <div
            className={`relative h-full flex flex-col px-5 pt-24 pb-10 transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${
              menuOpen ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4"
            }`}
          >
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="absolute top-5 right-5 w-[40px] h-[40px] flex items-center justify-center"
            >
              <X className="w-[22px] h-[22px] text-white" strokeWidth={1.5} />
            </button>

            <div className="flex flex-col gap-8">
              {NAV_ITEMS.map((item, i) => (
                <button
                  key={item.number}
                  type="button"
                  onClick={() => handleNavAction(item.action)}
                  className={`flex items-center gap-3 text-left transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${
                    menuOpen
                      ? "opacity-100 translate-x-0"
                      : "opacity-0 -translate-x-6"
                  }`}
                  style={{ transitionDelay: menuOpen ? `${150 + i * 75}ms` : "0ms" }}
                >
                  <span className="font-manrope text-[#AFDDFF]/80 text-[14px] leading-[1]">
                    {item.number}.
                  </span>
                  <span className="font-manrope text-white text-[28px] leading-[1.2] tracking-tight">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>

            <div
              className={`mt-auto pt-10 border-t border-white/10 transition-all duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] ${
                menuOpen
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-4"
              }`}
              style={{ transitionDelay: menuOpen ? "450ms" : "0ms" }}
            >
              <div className="flex items-center gap-[10px] mb-3">
                <FileText className="w-[15px] h-[15px] text-white" strokeWidth={1.5} />
                <span className="font-manrope text-white text-[13px] leading-[15.6px]">
                  rag://local.db
                </span>
                <span className="font-manrope text-[#AFDDFF] text-[13px] leading-[15.6px]">
                  [ CONNECTED ]
                </span>
              </div>
              <div className="flex items-center gap-[8px]">
                <span className="font-manrope text-white text-[13px] leading-[15.6px]">
                  STATUS:
                </span>
                <span className="bg-[#AFDDFF] rounded-[3px] px-[5px] py-[2px] font-manrope text-black text-[13px] leading-[15.6px]">
                  INDEX_READY
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Heading */}
        <h1
          className="font-graphik text-white font-normal leading-[1em] absolute anim-fade-up text-[32px] sm:text-[48px] md:text-[68px] top-[140px] sm:top-[160px] md:top-[178px] left-5 md:left-[35px] max-w-[300px] sm:max-w-[420px] md:max-w-[554px]"
          style={{ animationDelay: "400ms" }}
        >
          Grounded Answers. Verified Pages.
        </h1>

        <GridLines />
        <CentralNodes />

        {/* Bottom Row */}
        <div className="absolute bottom-5 md:bottom-[35px] left-5 md:left-[35px] right-5 md:right-[35px] flex flex-col md:flex-row items-start md:items-end justify-between gap-5 md:gap-0">
          <button
            type="button"
            onClick={() => navigate("/app")}
            className="bg-[#AFDDFF] px-[16px] md:px-[20px] py-[10px] md:py-[12px] flex items-center gap-[10px] hover:bg-[#c8e8ff] transition-colors anim-fade-up"
            style={{ animationDelay: "900ms" }}
          >
            <span className="text-black text-[16px] leading-none">&#10022;</span>
            <span className="font-manrope text-black text-[12px] md:text-[13px] leading-[15.6px] uppercase tracking-wide">
              Launch PDF Workspace
            </span>
          </button>

          <div
            className="relative max-w-[280px] hidden sm:block anim-slide-right"
            style={{ animationDelay: "1100ms" }}
          >
            <span className="font-manrope text-black text-[13px] leading-[15.6px] bg-[#AFDDFF] px-[6px] py-[2px] inline-block mb-[10px]">
              NOT A WRAPPER — A CITATION ENGINE
            </span>

            <div className="relative p-[20px]">
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 280 168"
                preserveAspectRatio="none"
              >
                <polygon
                  points="0.5,0.5 279.5,0.5 279.5,167.5 30,167.5 0.5,137.5"
                  fill="none"
                  stroke="#AFDDFF"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <p className="relative font-manrope text-white text-[13px] leading-[18px] mb-[18px]">
                Maps dense PDF documents into grounded intelligence with strict
                retrieval and verifiable page references.
              </p>
              <button
                type="button"
                onClick={() => navigate("/app")}
                className="relative font-manrope text-[#AFDDFF] text-[13px] leading-[15.6px] cursor-pointer hover:underline bg-transparent border-0"
              >
                OPEN_LIVE_WORKSPACE
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default LandingPage;
