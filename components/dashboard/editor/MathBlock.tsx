"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { Calculator, Copy, ChevronDown, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { renderLatexToHtml, stripOuterMathDelimiters } from "@/lib/math-utils";

const EXAMPLES = [
  { label: "Quadratic formula", latex: "x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}" },
  { label: "Euler's identity", latex: "e^{i\\pi} + 1 = 0" },
  { label: "Maxwell's equations", latex: "\\nabla \\cdot \\mathbf{E} = \\frac{\\rho}{\\varepsilon_0}" },
  { label: "Schrödinger equation", latex: "i\\hbar\\frac{\\partial}{\\partial t}\\Psi = \\hat{H}\\Psi" },
  { label: "Normal distribution", latex: "f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}" },
  { label: "Fourier transform", latex: "\\hat{f}(\\xi) = \\int_{-\\infty}^{\\infty} f(x)\\,e^{-2\\pi i x\\xi}\\,dx" },
  { label: "Taylor series", latex: "f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x-a)^n" },
  { label: "2×2 Matrix", latex: "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}" },
  { label: "Piecewise function", latex: "f(x) = \\begin{cases} x^2 & x \\ge 0 \\\\ -x & x < 0 \\end{cases}" },
  { label: "Pythagorean theorem", latex: "a^2 + b^2 = c^2" },
];

const QUICK_SYMBOLS = [
  { label: "a/b", snippet: "\\frac{}{}", cursorOffset: 6, title: "Fraction" },
  { label: "√x", snippet: "\\sqrt{}", cursorOffset: 6, title: "Square root" },
  { label: "xⁿ", snippet: "^{}", cursorOffset: 2, title: "Superscript" },
  { label: "xᵢ", snippet: "_{}", cursorOffset: 2, title: "Subscript" },
  { label: "∑", snippet: "\\sum_{i=1}^{n} ", title: "Summation" },
  { label: "∫", snippet: "\\int_{a}^{b} ", title: "Integral" },
  { label: "lim", snippet: "\\lim_{x \\to \\infty} ", title: "Limit" },
  { label: "±", snippet: "\\pm ", title: "Plus-minus" },
  { label: "≤", snippet: "\\le ", title: "Less than or equal" },
  { label: "≥", snippet: "\\ge ", title: "Greater than or equal" },
  { label: "≠", snippet: "\\neq ", title: "Not equal" },
  { label: "≈", snippet: "\\approx ", title: "Approximately equal" },
  { label: "∞", snippet: "\\infty", title: "Infinity" },
  { label: "→", snippet: "\\rightarrow ", title: "Arrow" },
  { label: "α", snippet: "\\alpha", title: "Alpha" },
  { label: "β", snippet: "\\beta", title: "Beta" },
  { label: "θ", snippet: "\\theta", title: "Theta" },
  { label: "π", snippet: "\\pi", title: "Pi" },
  { label: "ℝ", snippet: "\\mathbb{R}", title: "Real numbers" },
];

interface MathBlockProps {
  code?: string;
  onUpdateCode?: (code: string) => void;
  displayMode?: boolean;
}

export function MathBlock({ code: initialCode, onUpdateCode, displayMode = true }: MathBlockProps) {
  const [latex, setLatex] = useState(() => stripOuterMathDelimiters(initialCode || "") || "E = mc^2");
  const [prevInitialCode, setPrevInitialCode] = useState(initialCode);
  const [isEditing, setIsEditing] = useState(!initialCode);
  const [showExamples, setShowExamples] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const examplesRef = useRef<HTMLDivElement>(null);

  // Keep local state in sync if the block updates externally (undo/redo, AI edit, cross-tab sync).
  if (initialCode !== prevInitialCode) {
    setPrevInitialCode(initialCode);
    if (typeof initialCode === "string") {
      const cleaned = stripOuterMathDelimiters(initialCode);
      if (cleaned !== latex && initialCode !== latex) {
        setLatex(cleaned);
      }
    }
  }

  // Synchronous KaTeX render — eliminates blank frames when toggling Edit <-> Display
  // and ensures syntax-error recovery always re-renders immediately.
  const { html: renderedHtml, error } = useMemo(
    () => renderLatexToHtml(latex, { displayMode, throwOnError: true }),
    [latex, displayMode]
  );

  // Close examples dropdown on outside click
  useEffect(() => {
    if (!showExamples) return;
    const handleOutside = (event: MouseEvent) => {
      if (examplesRef.current && !examplesRef.current.contains(event.target as Node)) {
        setShowExamples(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [showExamples]);

  const handleLatexChange = (val: string) => {
    setLatex(val);
    onUpdateCode?.(val);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData("text/plain");
    const stripped = stripOuterMathDelimiters(pasted);
    if (pasted && stripped !== pasted.trim() && stripped.length > 0) {
      e.preventDefault();
      insertAtCursor(stripped);
    }
  };

  const insertAtCursor = (snippet: string, cursorOffset?: number) => {
    const el = textareaRef.current;
    if (!el) {
      handleLatexChange(latex + snippet);
      return;
    }
    const start = el.selectionStart ?? latex.length;
    const end = el.selectionEnd ?? latex.length;
    const next = latex.slice(0, start) + snippet + latex.slice(end);
    handleLatexChange(next);
    const caretPos = start + (cursorOffset ?? snippet.length);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caretPos, caretPos);
    });
  };

  const handleCopy = () => {
    const clean = stripOuterMathDelimiters(latex);
    const wrapped = displayMode ? `$$${clean}$$` : `$${clean}$`;
    navigator.clipboard
      .writeText(wrapped)
      .then(() => toast.success("LaTeX copied to clipboard"))
      .catch(() => toast.error("Could not copy LaTeX"));
  };

  return (
    <div
      className="my-2 group/math"
      onClick={() => !isEditing && setIsEditing(true)}
    >
      {isEditing ? (
        <div
          className="rounded-2xl border border-violet-500/30 bg-white dark:bg-[#111] overflow-hidden shadow-sm"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-foreground/[0.07] bg-violet-50/50 dark:bg-violet-950/20">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-1.5 rounded-lg bg-violet-500/15 shrink-0">
                <Calculator className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              </div>
              <span className="text-[13px] font-semibold text-foreground/80 shrink-0">LaTeX Math</span>
              {error && (
                <span className="flex items-center gap-1 text-[11px] text-red-500 truncate" title={error}>
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span className="truncate">{error}</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {/* Examples */}
              <div className="relative" ref={examplesRef}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowExamples((prev) => !prev);
                  }}
                  className="flex items-center gap-1 text-xs text-foreground/60 hover:text-foreground px-2 py-1 rounded-lg hover:bg-foreground/[0.06] transition-all"
                >
                  Examples <ChevronDown className="h-3 w-3" />
                </button>
                {showExamples && (
                  <div className="absolute right-0 top-8 z-50 w-56 max-h-72 overflow-y-auto bg-white dark:bg-[#1c1c1c] border border-foreground/10 rounded-xl shadow-xl">
                    {EXAMPLES.map((ex) => (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLatexChange(ex.latex);
                          setShowExamples(false);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-foreground/[0.05] transition-colors"
                      >
                        <div className="text-xs font-medium text-foreground/80">{ex.label}</div>
                        <div className="text-[10px] font-mono text-foreground/40 truncate">{ex.latex}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopy();
                }}
                title="Copy LaTeX"
                className="p-1.5 rounded-lg text-foreground/40 hover:text-foreground hover:bg-foreground/[0.06] transition-all"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowExamples(false);
                  setIsEditing(false);
                }}
                className="px-2.5 py-1 text-xs font-semibold bg-violet-500 text-white rounded-lg hover:bg-violet-600 transition-all"
              >
                Done
              </button>
            </div>
          </div>

          {/* Quick Math Symbols Toolbar */}
          <div className="flex items-center gap-1 overflow-x-auto px-3 py-1.5 border-b border-foreground/[0.06] bg-foreground/[0.02]">
            {QUICK_SYMBOLS.map((sym) => (
              <button
                key={sym.title}
                type="button"
                title={`${sym.title} (${sym.snippet.trim()})`}
                onClick={() => insertAtCursor(sym.snippet, sym.cursorOffset)}
                className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-foreground/70 hover:text-foreground hover:bg-violet-500/15 transition-colors"
              >
                {sym.label}
              </button>
            ))}
          </div>

          {/* Editor */}
          <div className="flex flex-col sm:flex-row gap-0">
            {/* LaTeX input */}
            <div className="flex-1 bg-[#0d0d0d] relative min-w-0">
              <div className="absolute top-2 left-3 text-[10px] font-mono text-[#666] select-none">
                {displayMode ? "$$" : "$"}
              </div>
              <textarea
                ref={textareaRef}
                value={latex}
                onChange={(e) => handleLatexChange(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    if (showExamples) {
                      setShowExamples(false);
                    } else {
                      setIsEditing(false);
                    }
                  }
                }}
                spellCheck={false}
                autoFocus
                rows={3}
                className="w-full pt-6 pb-4 pl-8 pr-4 bg-transparent font-mono text-[13px] text-[#cdd6f4] resize-y outline-none leading-relaxed"
                style={{ fontFamily: "var(--font-mono), 'JetBrains Mono', monospace" }}
                placeholder="Enter LaTeX here (e.g. \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a})"
              />
              <div className="absolute bottom-2 right-3 text-[10px] font-mono text-[#666] select-none">
                {displayMode ? "$$" : "$"}
              </div>
            </div>

            {/* Live preview */}
            <div
              className={`sm:w-1/2 flex items-center justify-center p-5 bg-white dark:bg-[#141414] border-t sm:border-t-0 sm:border-l border-foreground/[0.07] min-h-[88px] overflow-x-auto overflow-y-hidden ${
                error ? "opacity-75" : ""
              }`}
            >
              {error ? (
                <div className="text-center space-y-1">
                  <span className="text-red-500 text-xs font-medium block">Syntax error</span>
                  <span className="text-[11px] text-foreground/50 font-mono break-all block">{error}</span>
                </div>
              ) : renderedHtml ? (
                <div
                  className="[&_.katex]:text-foreground overflow-x-auto max-w-full"
                  dangerouslySetInnerHTML={{ __html: renderedHtml }}
                />
              ) : (
                <span className="text-xs text-foreground/35 italic">Preview appears here…</span>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Display mode - click to edit */
        <div
          className="flex items-center gap-2 cursor-pointer rounded-xl px-4 py-3 hover:bg-foreground/[0.03] transition-colors w-full justify-center group/display overflow-x-auto overflow-y-hidden"
          title="Click to edit equation"
        >
          {error ? (
            <span className="text-red-400 text-sm font-mono italic" title={error}>
              {latex}
            </span>
          ) : renderedHtml ? (
            <div
              className="[&_.katex]:text-foreground overflow-x-auto max-w-full"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          ) : (
            <span className="text-sm text-foreground/40 italic">Click to add equation…</span>
          )}
          <div className="opacity-0 group-hover/display:opacity-100 transition shrink-0">
            <Calculator className="h-3.5 w-3.5 text-foreground/30" />
          </div>
        </div>
      )}
    </div>
  );
}
