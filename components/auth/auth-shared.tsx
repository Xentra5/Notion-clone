"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, Globe2, HelpCircle, Loader2 } from "lucide-react";
import type { AuthStatusBannerData } from "@/lib/auth-messages";

export type OAuthProviderId = "google" | "github";

export function AuthStatusBanner({ banner }: { banner: AuthStatusBannerData | null }) {
  if (!banner) return null;
  const isSuccess = banner.tone === "success";

  return (
    <div
      role="status"
      className={`mb-6 flex w-full items-start gap-2.5 rounded-lg border p-3 text-xs shadow-sm animate-in fade-in zoom-in-95 duration-200 ${
        isSuccess
          ? "border-emerald-200 bg-emerald-50/80 text-emerald-800"
          : "border-red-200 bg-red-50/80 text-red-700"
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      ) : (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
      )}
      <span className="leading-snug">{banner.text}</span>
    </div>
  );
}

export function SocialProviderButtons({
  activeProvider,
  disabled,
  onSelectProvider,
}: {
  activeProvider: OAuthProviderId | null;
  disabled: boolean;
  onSelectProvider: (provider: OAuthProviderId) => void;
}) {
  return (
    <div className="grid w-full grid-cols-2 gap-2.5">
      <SocialButton
        label="Google"
        isLoading={activeProvider === "google"}
        disabled={disabled}
        onClick={() => onSelectProvider("google")}
      >
        <GoogleIcon />
      </SocialButton>
      <SocialButton
        label="GitHub"
        isLoading={activeProvider === "github"}
        disabled={disabled}
        onClick={() => onSelectProvider("github")}
      >
        <GitHubIcon />
      </SocialButton>
    </div>
  );
}

function SocialButton({
  label,
  isLoading,
  disabled,
  onClick,
  children,
}: {
  label: string;
  isLoading: boolean;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 items-center justify-center gap-2 rounded-md border border-neutral-200 bg-white px-3 text-xs font-medium text-[#37352f] transition hover:bg-neutral-50 active:bg-neutral-100 cursor-pointer disabled:cursor-wait disabled:opacity-60"
    >
      <span className="flex h-4 w-4 items-center justify-center shrink-0">
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-neutral-500" /> : children}
      </span>
      <span>{isLoading ? "Connecting..." : label}</span>
    </button>
  );
}

export function AuthFooter() {
  return (
    <footer className="absolute bottom-4 left-0 right-0 flex items-center justify-between px-6 text-xs text-[#a4a29e]">
      <div className="flex items-center gap-1.5 text-[#73726e]">
        <Globe2 size={14} />
        <span>English (US)</span>
      </div>
      <Link
        href="/help"
        aria-label="Help"
        className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 shadow-sm transition hover:bg-neutral-50 hover:text-neutral-800"
      >
        <HelpCircle size={15} />
      </Link>
    </footer>
  );
}

export function NotionMark() {
  return (
    <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className="h-full w-full">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5.716 29.2178L2.27664 24.9331C1.44913 23.9023 1 22.6346 1 21.3299V5.81499C1 3.86064 2.56359 2.23897 4.58071 2.10125L20.5321 1.01218C21.691 0.933062 22.8428 1.24109 23.7948 1.8847L29.3992 5.67391C30.4025 6.35219 31 7.46099 31 8.64426V26.2832C31 28.1958 29.4626 29.7793 27.4876 29.9009L9.78333 30.9907C8.20733 31.0877 6.68399 30.4237 5.716 29.2178Z"
        fill="#FFFFFF"
      />
      <path
        d="M11.2481 13.5787V13.3756C11.2481 12.8607 11.6605 12.4337 12.192 12.3982L16.0633 12.1397L21.417 20.0235V13.1041L20.039 12.9204V12.824C20.039 12.303 20.4608 11.8732 20.9991 11.8456L24.5216 11.6652V12.1721C24.5216 12.41 24.3446 12.6136 24.1021 12.6546L23.2544 12.798V24.0037L22.1906 24.3695C21.3018 24.6752 20.3124 24.348 19.8036 23.5803L14.6061 15.7372V23.223L16.2058 23.5291L16.1836 23.6775C16.1137 24.1423 15.7124 24.4939 15.227 24.5155L11.2481 24.6926C11.1955 24.1927 11.5701 23.7456 12.0869 23.6913L12.6103 23.6363V13.6552L11.2481 13.5787Z"
        fill="#18181B"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M20.6749 2.96678L4.72347 4.05585C3.76799 4.12109 3.02734 4.88925 3.02734 5.81499V21.3299C3.02734 22.1997 3.32676 23.0448 3.87843 23.7321L7.3178 28.0167C7.87388 28.7094 8.74899 29.0909 9.65435 29.0352L27.3586 27.9454C28.266 27.8895 28.9724 27.1619 28.9724 26.2832V8.64426C28.9724 8.10059 28.6979 7.59115 28.2369 7.27951L22.6325 3.49029C22.0613 3.10413 21.3702 2.91931 20.6749 2.96678ZM5.51447 6.057C5.29261 5.89274 5.3982 5.55055 5.6769 5.53056L20.7822 4.44711C21.2635 4.41259 21.7417 4.54512 22.1309 4.82088L25.1617 6.96813C25.2767 7.04965 25.2228 7.22563 25.0803 7.23338L9.08387 8.10336C8.59977 8.12969 8.12193 7.98747 7.73701 7.7025L5.51447 6.057ZM8.33357 10.8307C8.33357 10.311 8.75341 9.88177 9.29027 9.85253L26.203 8.93145C26.7263 8.90296 27.1667 9.30534 27.1667 9.81182V25.0853C27.1667 25.604 26.7484 26.0328 26.2126 26.0633L9.40688 27.0195C8.8246 27.0527 8.33357 26.6052 8.33357 26.0415V10.8307Z"
        fill="#18181B"
      />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-full w-full">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z" fill="#34A853" />
      <path d="M5.84 14.09A7.2 7.2 0 0 1 5.49 12c0-.73.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84Z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" fill="#EA4335" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 98 96" aria-hidden="true" fill="#111111" className="h-full w-full">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M48.854 0C21.839 0 0 22 0 49.217c0 21.756 13.993 40.172 33.405 46.69 2.427.49 3.316-1.059 3.316-2.362 0-1.141-.08-5.052-.08-9.127-13.59 2.934-16.42-5.867-16.42-5.867-2.184-5.704-5.42-7.17-5.42-7.17-4.448-3.015.324-3.015.324-3.015 4.934.326 7.523 5.052 7.523 5.052 4.367 7.496 11.404 5.378 14.235 4.074.404-3.178 1.699-5.378 3.074-6.6-10.839-1.141-22.243-5.378-22.243-24.283 0-5.378 1.94-9.778 5.014-13.2-.485-1.222-2.184-6.275.486-13.038 0 0 4.125-1.304 13.426 5.052a46.97 46.97 0 0 1 12.214-1.63c4.125 0 8.33.571 12.213 1.63 9.302-6.356 13.427-5.052 13.427-5.052 2.67 6.763.97 11.816.485 13.038 3.155 3.422 5.015 7.822 5.015 13.2 0 18.905-11.404 23.06-22.324 24.283 1.78 1.548 3.316 4.481 3.316 9.126 0 6.6-.08 11.897-.08 13.526 0 1.304.89 2.853 3.316 2.364 19.412-6.52 33.405-24.935 33.405-46.691C97.707 22 75.788 0 48.854 0z"
      />
    </svg>
  );
}
