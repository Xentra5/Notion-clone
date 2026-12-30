"use client";

import { useMemo } from "react";
import { renderLatexToHtml } from "@/lib/math-utils";

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Renders a single LaTeX formula with KaTeX safely (`trust: false`).
 * Displays a readable fallback if KaTeX encounters a parse issue.
 */
export function MathFormula({ latex, displayMode = false, className = "" }: MathFormulaProps) {
  const rendered = useMemo(
    () => renderLatexToHtml(latex, { displayMode, throwOnError: false }),
    [latex, displayMode]
  );

  if (!rendered.html) {
    return (
      <span
        className={`font-mono text-[0.9em] text-rose-400 ${className}`}
        title={rendered.error || "Invalid LaTeX"}
      >
        {latex}
      </span>
    );
  }

  if (displayMode) {
    return (
      <div
        className={`my-2.5 overflow-x-auto overflow-y-hidden rounded-xl border border-foreground/10 bg-foreground/[0.03] px-4 py-3 text-center [&_.katex]:text-foreground ${className}`}
        dangerouslySetInnerHTML={{ __html: rendered.html }}
      />
    );
  }

  return (
    <span
      className={`inline-block max-w-full overflow-x-auto align-middle [&_.katex]:text-current ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered.html }}
    />
  );
}
