"use client";

import { VerifyEmail } from "@/components/auth/verify-email";

import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2, CheckCircle, XCircle, Users } from "lucide-react";
import { toast } from "sonner";

type Status = "loading" | "success" | "error" | "already_accepted";

export default function InviteAcceptClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { status: authStatus } = useSession();
  const [status, setStatus] = useState<Status>("loading");
  const [errorType, setErrorType] = useState<string>("");
  const [pageName, setPageName] = useState<string>("");
  const acceptedTokenRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const token = searchParams.get("token");
    const invited = searchParams.get("invited");
    const page = searchParams.get("page");
    const error = searchParams.get("error");

    if (error) {
      setErrorType(error);
      setStatus("error");
      return;
    }

    if (invited === "accepted") {
      const label = page || "the page";
      setPageName(label);
      setStatus("success");
      toast.success(`You now have access to "${label}"`);
      const timer = setTimeout(() => router.push("/dashboard"), 2500);
      return () => clearTimeout(timer);
    }

    if (invited === "already_accepted") {
      setStatus("already_accepted");
      const timer = setTimeout(() => router.push("/dashboard"), 2000);
      return () => clearTimeout(timer);
    }

    if (!token) {
      setStatus("error");
      setErrorType("missing_token");
      return;
    }

    if (authStatus === "loading") return;

    if (authStatus === "unauthenticated") {
      const callbackUrl = `/invite/accept?token=${encodeURIComponent(token)}`;
      router.replace(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
      return;
    }

    if (acceptedTokenRef.current === token) return;
    acceptedTokenRef.current = token;

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/invite/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          status?: string;
          pageId?: string;
          pageTitle?: string;
          error?: string;
        };

        if (cancelled) return;

        if (!res.ok) {
          setErrorType(data.error || "server_error");
          setStatus("error");
          return;
        }

        const label = data.pageTitle || "the page";
        setPageName(label);

        if (data.status === "already_accepted") {
          setStatus("already_accepted");
        } else {
          setStatus("success");
          toast.success(`You now have access to "${label}"`);
        }

        const target = data.pageId ? `/dashboard/${data.pageId}` : "/dashboard";
        timerRef.current = setTimeout(() => router.push(target), 2000);
      } catch {
        if (cancelled) return;
        setErrorType("server_error");
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      acceptedTokenRef.current = null;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [searchParams, router, authStatus]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f] font-sans">
      <div className="w-full max-w-sm mx-4">
        <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-2xl p-8 text-center shadow-2xl">
          {/* Logo mark */}
          <div className="flex justify-center mb-6">
            <div className="h-12 w-12 rounded-xl bg-blue-600/20 border border-blue-600/30 flex items-center justify-center">
              <Users className="h-6 w-6 text-blue-400" />
            </div>
          </div>

          {/* Loading */}
          {status === "loading" && (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-blue-400 mx-auto mb-4" />
              <h1 className="text-lg font-semibold text-white mb-2">
                Accepting invitation…
              </h1>
              <p className="text-sm text-neutral-400">
                Please wait while we set up your access.
              </p>
            </>
          )}

          {/* Success */}
          {status === "success" && (
            <>
              <div className="flex justify-center mb-4">
                <CheckCircle className="h-10 w-10 text-emerald-400" />
              </div>
              <h1 className="text-lg font-semibold text-white mb-2">
                Invitation accepted!
              </h1>
              <p className="text-sm text-neutral-400 mb-5">
                You now have access to{" "}
                <strong className="text-white">&quot;{pageName}&quot;</strong>.
                Redirecting to your workspace…
              </p>
              <div className="h-1 w-full bg-[#2a2a2a] rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ animation: "shrink-bar 2.5s linear forwards" }}
                />
              </div>
            </>
          )}

          {/* Already accepted */}
          {status === "already_accepted" && (
            <>
              <div className="flex justify-center mb-4">
                <CheckCircle className="h-10 w-10 text-blue-400" />
              </div>
              <h1 className="text-lg font-semibold text-white mb-2">
                Already accepted
              </h1>
              <p className="text-sm text-neutral-400">
                You already have access to this page. Redirecting…
              </p>
            </>
          )}

          {/* Error */}
          {status === "error" && errorType === "verification_required" && (
            <VerifyEmail onVerified={() => window.location.reload()} />
          )}
          {status === "error" && errorType !== "verification_required" && (
            <>
              <div className="flex justify-center mb-4">
                <XCircle className="h-10 w-10 text-red-400" />
              </div>
              <h1 className="text-lg font-semibold text-white mb-2">
                {errorType === "missing_token"
                  ? "Invalid invite link"
                  : errorType === "invalid_token"
                  ? "Invite link expired"
                  : errorType === "email_mismatch"
                  ? "Wrong account"
                  : "Something went wrong"}
              </h1>
              <p className="text-sm text-neutral-400 mb-6">
                {errorType === "missing_token"
                  ? "This link is missing the invite token. Please use the original email link."
                  : errorType === "invalid_token"
                  ? "This invite link has already been used or has expired. Ask the page owner to send a new invitation."
                  : errorType === "email_mismatch"
                  ? "This invitation was sent to a different email address. Please sign in with the invited account."
                  : "We couldn't process your invitation. Please try again."}
              </p>
              <button
                onClick={() => router.push("/dashboard")}
                className="w-full py-2.5 bg-[#252525] hover:bg-[#2e2e2e] border border-[#333] text-white rounded-xl text-sm font-medium transition"
              >
                Go to Dashboard
              </button>
            </>
          )}
        </div>

        <p className="text-center text-xs text-neutral-600 mt-4">
          Notion Clone — Workspace Collaboration
        </p>
      </div>

      <style>{`
        @keyframes shrink-bar {
          from { width: 100%; }
          to { width: 0%; }
        }
      `}</style>
    </div>
  );
}
