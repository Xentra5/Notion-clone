"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useSession } from "next-auth/react";
import {
  ArrowRight,
  Check,
  Infinity as InfinityIcon,
  ShieldCheck,
  Sparkles,
  Type,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { NotionMark } from "@/components/auth/auth-shared";

export interface WelcomeNotice {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
}

export const PRO_WELCOME_NOTICE_TITLE = "Your Pro testing access is ready";

export function findProWelcomeNotice(
  notifications: WelcomeNotice[] | undefined
): WelcomeNotice | null {
  if (!Array.isArray(notifications)) return null;
  return (
    notifications.find(
      (item) =>
        item.type === "plan_updated" &&
        item.title === PRO_WELCOME_NOTICE_TITLE &&
        !item.isRead
    ) ?? null
  );
}

const BURST_PARTICLES: Array<{ x: string; y: string; size: number; color: string; delay: number }> = [
  { x: "-76px", y: "-38px", size: 6, color: "#c4b5fd", delay: 0 },
  { x: "78px", y: "-36px", size: 6, color: "#7dd3fc", delay: 30 },
  { x: "-92px", y: "6px", size: 5, color: "#f9a8d4", delay: 40 },
  { x: "94px", y: "8px", size: 5, color: "#fde68a", delay: 20 },
  { x: "-52px", y: "-58px", size: 4, color: "#ffffff", delay: 50 },
  { x: "56px", y: "-56px", size: 4, color: "#a5b4fc", delay: 10 },
  { x: "-48px", y: "36px", size: 5, color: "#6ee7b7", delay: 35 },
  { x: "52px", y: "34px", size: 5, color: "#c4b5fd", delay: 15 },
];

const PRO_PERKS = [
  { icon: Sparkles, label: "Unlimited AI Agent" },
  { icon: Type, label: "All Page Fonts" },
  { icon: InfinityIcon, label: "Lifetime Access" },
];

export function ProAccessWelcome() {
  const { data: session, status, update } = useSession();
  const [notice, setNotice] = useState<WelcomeNotice | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [claimedAnim, setClaimedAnim] = useState(false);
  const [closing, setClosing] = useState(false);
  const syncedEmailRef = useRef<string | null>(null);

  // Keep NextAuth JWT session plan in sync when DB already upgraded the account (e.g. complimentary Pro grant).
  useEffect(() => {
    const email = session?.user?.email?.toLowerCase();
    if (status !== "authenticated" || !email) return;
    let cancelled = false;

    if (syncedEmailRef.current !== email) {
      fetch("/api/user/plan")
        .then(async (res) => {
          if (!res.ok) return null;
          return (await res.json()) as { plan?: string };
        })
        .then((planData) => {
          if (cancelled || !planData?.plan) return;
          syncedEmailRef.current = email;
          if (planData.plan !== session.user?.plan) {
            void update();
          }
        })
        .catch(() => {});
    }

    fetch("/api/notifications")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load notifications");
        return response.json();
      })
      .then((data: { notifications?: WelcomeNotice[] }) => {
        if (cancelled) return;
        const proNotice = findProWelcomeNotice(data.notifications);
        if (proNotice) setNotice(proNotice);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [status, session?.user?.email, session?.user?.plan, update]);

  const dismiss = useCallback(
    async (claimed: boolean) => {
      if (!notice || submitting || closing) return;
      setSubmitting(true);
      if (claimed) {
        setClaimedAnim(true);
      }

      try {
        const response = await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: notice.id }),
        });
        if (!response.ok) throw new Error("Could not dismiss notification");
        await update();
        if (claimed) {
          toast.success("Welcome to Notion Pro!");
        }
      } catch {
        // Still close the modal so the user is never blocked in their workspace.
      } finally {
        if (claimed) {
          await new Promise((resolve) => setTimeout(resolve, 680));
        }
        setClosing(true);
        await new Promise((resolve) => setTimeout(resolve, 250));
        setSubmitting(false);
        setClaimedAnim(false);
        setClosing(false);
        setNotice(null);
      }
    },
    [notice, submitting, closing, update]
  );

  useEffect(() => {
    if (!notice) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        void dismiss(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [notice, dismiss]);

  if (!notice) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md transition-opacity duration-300 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Outer gradient hairline rim */}
      <div
        className={`relative w-full max-w-[460px] rounded-[29px] bg-gradient-to-b from-violet-400/35 via-white/10 to-sky-400/20 p-[1px] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.85),0_0_80px_-24px_rgba(124,58,237,0.45)] ${
          closing ? "pro-modal-out" : "pro-modal-in"
        }`}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="pro-access-title"
          className="relative overflow-hidden rounded-[28px] bg-[#0c0c10] px-7 py-9 text-center text-white sm:px-10 sm:py-11"
        >
          {/* Ambient spotlight aurora behind logo */}
          <div
            aria-hidden="true"
            className="pro-aurora-drift pointer-events-none absolute -top-24 left-1/2 h-64 w-80 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.34),rgba(56,189,248,0.12)_48%,transparent_75%)] blur-2xl"
          />
          {/* Subtle top specular line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent"
          />
          {/* Faint dot grid texture */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.045]"
            style={{
              backgroundImage: "radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          />

          {/* Top-left dismiss button */}
          <button
            type="button"
            onClick={() => void dismiss(false)}
            disabled={submitting}
            aria-label="Close Pro access notice"
            className="absolute left-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/60 transition hover:bg-white/12 hover:text-white cursor-pointer disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Elevated floating Notion mark */}
          <div className="relative z-10 mx-auto mt-1 flex h-[76px] w-[76px] items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[22px] bg-violet-500/25 blur-xl"
            />
            <div className="pro-logo-float relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white p-2.5 shadow-[0_12px_30px_rgba(0,0,0,0.45),0_0_0_1px_rgba(255,255,255,0.2)]">
              <NotionMark />
            </div>
          </div>

          {/* Sender pill */}
          <div className="relative z-10 mx-auto mt-6 inline-flex items-center gap-1.5 rounded-full border border-violet-300/25 bg-violet-500/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-violet-200 shadow-inner">
            <Sparkles className="h-3 w-3 animate-pulse" />
            <span>From the Notion Team</span>
          </div>

          {/* Headline */}
          <h2
            id="pro-access-title"
            className="relative z-10 mt-4 text-[26px] font-bold leading-[1.15] tracking-tight text-white sm:text-[30px]"
          >
            Notion is granting you{" "}
            <span className="bg-gradient-to-r from-violet-200 via-white to-sky-200 bg-clip-text text-transparent">
              full Pro for lifetime
            </span>
          </h2>

          {/* Verified account pill */}
          {session?.user?.email && (
            <div className="relative z-10 mx-auto mt-4 inline-flex max-w-full items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/[0.08] px-3 py-1 text-xs text-emerald-200">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span className="truncate font-mono text-[11px]">{session.user.email}</span>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            </div>
          )}

          {/* Description */}
          <p className="relative z-10 mx-auto mt-4 max-w-sm text-[13.5px] leading-relaxed text-zinc-400">
            Complimentary Pro access for testing is already active on your account.
            Confirm below to unlock your welcome notice — no payment required.
          </p>

          {/* Compact perks row */}
          <div className="relative z-10 mt-5 grid grid-cols-3 gap-2">
            {PRO_PERKS.map((perk) => {
              const Icon = perk.icon;
              return (
                <div
                  key={perk.label}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2 py-2.5 text-[10.5px] font-medium text-zinc-300"
                >
                  <Icon className="h-3.5 w-3.5 text-violet-300" />
                  <span className="leading-tight">{perk.label}</span>
                </div>
              );
            })}
          </div>

          {/* Animated Claim Button + Sparkle Burst */}
          <div className="relative z-10 mt-7 flex justify-center">
            {claimedAnim &&
              BURST_PARTICLES.map((p, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="pro-sparkle-dot"
                  style={
                    {
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: p.color,
                      boxShadow: `0 0 8px ${p.color}`,
                      animationDelay: `${p.delay}ms`,
                      "--burst-x": p.x,
                      "--burst-y": p.y,
                    } as CSSProperties
                  }
                />
              ))}

            <button
              type="button"
              onClick={() => void dismiss(true)}
              disabled={submitting}
              className={`pro-claim-btn group inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold cursor-pointer disabled:cursor-default ${
                claimedAnim
                  ? "bg-emerald-500 text-white shadow-[0_0_32px_rgba(16,185,129,0.5)]"
                  : "bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-500 text-white shadow-[0_8px_26px_-6px_rgba(99,102,241,0.55),inset_0_1px_0_rgba(255,255,255,0.3)]"
              }`}
            >
              {claimedAnim ? (
                <>
                  <Check className="pro-check-pop h-4 w-4" />
                  <span>Pro Unlocked!</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 transition-transform duration-200 group-hover:rotate-12" />
                  <span>{submitting ? "Claiming..." : "Claim Notion Pro"}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </>
              )}
            </button>
          </div>

          <p className="relative z-10 mt-4 text-[11px] text-zinc-500">
            Complimentary access granted for testing. No payment was made.
          </p>
        </section>
      </div>
    </div>
  );
}
