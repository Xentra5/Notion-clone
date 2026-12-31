const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
const MAX_OUTPUT_CHARS = 20_000;

const JAVASCRIPT_WORKER = String.raw`
self.onmessage = async ({ data }) => {
  const logs = [];
  const stringify = (value) => {
    if (typeof value === "string") return value;
    try { return JSON.stringify(value, null, 2) ?? String(value); }
    catch { return String(value); }
  };
  const append = (prefix, values) => {
    if (logs.length >= 100) return;
    const line = prefix + values.map(stringify).join(" ");
    logs.push(line.slice(0, 2000));
  };
  const safeConsole = {
    log: (...values) => append("", values),
    error: (...values) => append("[error] ", values),
    warn: (...values) => append("[warn] ", values),
    info: (...values) => append("", values),
    table: (value) => append("", [value]),
    dir: (value) => append("", [value]),
    clear: () => { logs.length = 0; },
  };
  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const execute = new AsyncFunction("console", '"use strict";\n' + data.code);
    const result = await execute(safeConsole);
    if (result !== undefined && logs.length === 0) logs.push(stringify(result).slice(0, 2000));
    self.postMessage({ output: logs.join("\n").slice(0, ${MAX_OUTPUT_CHARS}), error: null });
  } catch (error) {
    self.postMessage({
      output: logs.join("\n").slice(0, ${MAX_OUTPUT_CHARS}),
      error: String(error && error.name ? error.name + ": " + error.message : error).slice(0, 2000),
    });
  }
};`;

const PYTHON_WORKER = String.raw`
let pyodidePromise;
async function getPyodide() {
  if (!pyodidePromise) {
    importScripts(${JSON.stringify(PYODIDE_URL)});
    pyodidePromise = loadPyodide({ indexURL: ${JSON.stringify(PYODIDE_URL.slice(0, PYODIDE_URL.lastIndexOf("/") + 1))} });
  }
  return pyodidePromise;
}
self.onmessage = async ({ data }) => {
  const logs = [];
  try {
    const pyodide = await getPyodide();
    pyodide.setStdout({ batched: (text) => { if (logs.length < 100) logs.push(String(text).slice(0, 2000)); } });
    pyodide.setStderr({ batched: (text) => { if (logs.length < 100) logs.push("[stderr] " + String(text).slice(0, 2000)); } });
    const result = await pyodide.runPythonAsync(data.code);
    if (result !== undefined && result !== null && logs.length === 0) logs.push(String(result).slice(0, 2000));
    self.postMessage({ output: logs.join("\n").slice(0, ${MAX_OUTPUT_CHARS}), error: null });
  } catch (error) {
    self.postMessage({
      output: logs.join("\n").slice(0, ${MAX_OUTPUT_CHARS}),
      error: String(error && error.message ? error.message : error).slice(0, 2000),
    });
  }
};`;

function escapeForInlineScript(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function GET(request: Request) {
  const language = new URL(request.url).searchParams.get("language");
  const workerSource = language === "python" ? PYTHON_WORKER : JAVASCRIPT_WORKER;
  const connectSource = language === "python" ? "https://cdn.jsdelivr.net" : "'none'";
  const scriptSource = language === "python"
    ? "'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net"
    : "'unsafe-inline' 'unsafe-eval'";
  const policy = [
    "default-src 'none'",
    `script-src ${scriptSource}`,
    "worker-src blob:",
    `connect-src ${connectSource}`,
    "img-src 'none'",
    "style-src 'unsafe-inline'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
  const boot = `
    const runToken = location.hash.slice(1);
    const workerSource = ${escapeForInlineScript(workerSource)};
    try {
      const blob = new Blob([workerSource], { type: "text/javascript" });
      const workerUrl = URL.createObjectURL(blob);
      const worker = new Worker(workerUrl);
      worker.onmessage = (event) => parent.postMessage({ ...event.data, token: runToken }, "*");
      worker.onerror = (event) => parent.postMessage({ error: String(event.message || "Worker failed"), output: "", token: runToken }, "*");
      addEventListener("message", (event) => {
        if (event.source !== parent || event.data?.token !== runToken || event.data?.type !== "run") return;
        worker.postMessage({ code: event.data.code });
      });
    } catch (error) {
      parent.postMessage({ error: String(error && error.message ? error.message : error), output: "", token: runToken }, "*");
    }
  `;

  return new Response("<!doctype html><script>" + boot + "</script>", {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": policy + "; sandbox allow-scripts; frame-ancestors 'self'",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
