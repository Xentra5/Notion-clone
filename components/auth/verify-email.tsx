"use client";

import { useState } from "react";

export function VerifyEmail({ onVerified }: { onVerified: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Verify your email to collaborate.");

  async function submit(value: string) {
    setBusy(true);
    try {
      const response = await fetch("/api/user/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: value }),
      });
      if (response.status === 429) return setMessage("Try again in 10 minutes.");
      if (!response.ok) throw new Error();
      if ((await response.json()).verified) onVerified();
      else setMessage("Check your email for a six-digit code. It expires in 10 minutes.");
    } catch {
      setMessage(value ? "Check the code or request another." : "Could not send the code. Try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-3 text-[13px] leading-5">
      <p role="status">{message}</p>
      <button disabled={busy} className="font-medium text-blue-700 dark:text-blue-400 hover:underline" onClick={() => submit("")}>Send code</button>
      <div className="flex gap-2">
        <input className="min-w-0 flex-1 rounded-md border bg-field px-2 py-1.5 tabular-nums" aria-label="Email verification code"
          autoComplete="one-time-code" inputMode="numeric" maxLength={6} placeholder="6-digit code"
          value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} />
        <button className="rounded bg-blue-600 px-3 text-white disabled:opacity-50"
          disabled={busy || code.length !== 6} onClick={() => submit(code)}>Verify</button>
      </div>
    </div>
  );
}
