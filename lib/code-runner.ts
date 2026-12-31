/**
 * Runs untrusted code in a sandboxed opaque-origin iframe and a disposable
 * worker. The iframe's CSP blocks network access; Python may only reach the
 * pinned Pyodide CDN while loading its runtime.
 */

export interface RunResult {
  output: string;
  error: string | null;
  durationMs: number;
}

type SupportedLanguage = "javascript" | "python";

const MAX_CODE_BYTES = 100_000;
const MAX_OUTPUT_CHARS = 20_000;

async function runSandboxed(language: SupportedLanguage, code: string): Promise<RunResult> {
  const startedAt = performance.now();
  if (typeof document === "undefined" || typeof window === "undefined") {
    return { output: "", error: "Code execution is only available in the browser.", durationMs: 0 };
  }
  if (new TextEncoder().encode(code).byteLength > MAX_CODE_BYTES) {
    return { output: "", error: "Code is too large to run (maximum 100 KB).", durationMs: 0 };
  }

  const token = crypto.randomUUID();
  const iframe = document.createElement("iframe");
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;width:0;height:0;border:0;left:-10000px;top:-10000px";

  return new Promise<RunResult>((resolve) => {
    let settled = false;
    const timeoutMs = language === "python" ? 30_000 : 5_000;

    const finish = (output: string, error: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      iframe.remove();
      resolve({ output: output.slice(0, MAX_OUTPUT_CHARS), error, durationMs: Math.round((performance.now() - startedAt) * 100) / 100 });
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow || event.data?.token !== token) return;
      if (typeof event.data.output !== "string" || (event.data.error !== null && typeof event.data.error !== "string")) return;
      finish(event.data.output, event.data.error);
    };

    const timeout = setTimeout(() => finish("", "Execution timed out."), timeoutMs);
    window.addEventListener("message", onMessage);
    iframe.src = "/api/code-sandbox?language=" + language + "#" + token;
    iframe.addEventListener("load", () => {
      iframe.contentWindow?.postMessage({ type: "run", token, code }, "*");
    }, { once: true });
    document.body.appendChild(iframe);
  });
}

export function runJavaScript(code: string): Promise<RunResult> {
  return runSandboxed("javascript", code);
}

export function runPython(code: string): Promise<RunResult> {
  return runSandboxed("python", code);
}
