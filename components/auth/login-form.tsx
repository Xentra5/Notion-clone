"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { Eye, EyeOff } from "lucide-react";
import {
  formatCredentialsError,
  getAuthStatusBanner,
  getSafeCallbackUrl,
  type AuthStatusBannerData,
} from "@/lib/auth-messages";
import {
  AuthFooter,
  AuthStatusBanner,
  NotionMark,
  SocialProviderButtons,
  type OAuthProviderId,
} from "./auth-shared";

export default function LoginForm() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeProvider, setActiveProvider] = useState<OAuthProviderId | null>(null);
  const [customBanner, setCustomBanner] = useState<AuthStatusBannerData | null>(null);

  const errorParam = searchParams.get("error");
  const signupParam = searchParams.get("signup");
  const safeCallbackUrl = getSafeCallbackUrl(searchParams.get("callbackUrl"));
  const banner = customBanner ?? getAuthStatusBanner(errorParam, signupParam);
  const isBusy = isSubmitting || activeProvider !== null;

  useEffect(() => {
    router.prefetch("/dashboard");
    if (status === "authenticated") {
      router.replace(safeCallbackUrl);
    }
  }, [status, router, safeCallbackUrl]);

  function clearCustomError() {
    if (customBanner?.tone === "error") {
      setCustomBanner(null);
    }
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCustomBanner(null);
    setIsSubmitting(true);

    try {
      const result = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (result?.error) {
        setCustomBanner({
          tone: "error",
          text: formatCredentialsError(result.error),
        });
        setIsSubmitting(false);
        return;
      }

      router.push(safeCallbackUrl);
      router.refresh();
    } catch {
      setCustomBanner({
        tone: "error",
        text: "We could not sign you in. Please check your credentials and try again.",
      });
      setIsSubmitting(false);
    }
  }

  async function handleProviderSignIn(provider: OAuthProviderId) {
    setCustomBanner(null);
    setActiveProvider(provider);
    try {
      await signIn(provider, { callbackUrl: safeCallbackUrl });
    } catch {
      setCustomBanner({
        tone: "error",
        text: "Social sign-in could not be started. Please try again or use your email and password.",
      });
      setActiveProvider(null);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-white px-4 py-8 text-[#37352f] antialiased">
      <main className="flex w-full max-w-[380px] flex-col items-center">
        {/* Logo */}
        <div className="mb-4 h-9 w-9" aria-label="Notion">
          <NotionMark />
        </div>

        {/* Heading */}
        <header className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-[#050505]">
            Your AI workspace.
          </h1>
          <p className="mt-1 text-sm font-medium text-[#73726e]">
            Log in to your Notion account
          </p>
        </header>

        {/* Status Banner (success or error) */}
        <AuthStatusBanner banner={banner} />

        {/* Form */}
        <form className="w-full space-y-4" onSubmit={handleEmailSubmit}>
          <div className="flex flex-col space-y-1.5">
            <label htmlFor="email" className="text-xs font-semibold text-[#73726e]">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearCustomError();
              }}
              placeholder="Enter your email address..."
              autoComplete="email"
              required
              autoFocus
              disabled={isBusy}
              className="h-10 w-full rounded-md border border-[#0078df] bg-white px-3 text-sm text-[#37352f] outline-none shadow-[0_0_0_1px_rgba(0,120,223,0.2)] transition placeholder:text-[#a4a29e] focus:border-[#0060b5] focus:ring-2 focus:ring-[#0078df]/30 disabled:opacity-60"
            />
          </div>

          <div className="flex flex-col space-y-1.5">
            <label htmlFor="password" className="text-xs font-semibold text-[#73726e]">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearCustomError();
                }}
                placeholder="Enter your password..."
                autoComplete="current-password"
                required
                disabled={isBusy}
                className="h-10 w-full rounded-md border border-neutral-300 bg-white pl-3 pr-10 text-sm text-[#37352f] outline-none transition placeholder:text-[#a4a29e] focus:border-[#0078df] focus:ring-2 focus:ring-[#0078df]/30 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="h-10 w-full rounded-md bg-[#0078df] font-medium text-white shadow-sm transition-all duration-150 hover:bg-[#0067c2] active:scale-[0.98] cursor-pointer disabled:cursor-wait disabled:opacity-70"
          >
            {isSubmitting ? "Signing in..." : "Continue"}
          </button>
        </form>

        {/* Divider */}
        <div className="my-6 flex w-full items-center text-xs text-[#a4a29e]">
          <span className="flex-1 border-t border-neutral-200" />
          <span className="px-3">or continue with</span>
          <span className="flex-1 border-t border-neutral-200" />
        </div>

        {/* Social Logins (configured providers in lib/auth.ts) */}
        <SocialProviderButtons
          activeProvider={activeProvider}
          disabled={isBusy}
          onSelectProvider={handleProviderSignIn}
        />

        {/* Footer Links */}
        <div className="mt-8 text-center text-xs text-[#73726e]">
          <p className="mb-4">
            New user?{" "}
            <Link href="/signup" className="font-semibold text-[#0078df] hover:underline">
              Sign up
            </Link>
          </p>
          <p className="text-[11px] leading-relaxed text-[#a4a29e]">
            By continuing, you acknowledge that you understand and agree to the{" "}
            <Link href="/" className="underline hover:text-[#37352f]">
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link href="/" className="underline hover:text-[#37352f]">
              Privacy Policy
            </Link>
          </p>
        </div>
      </main>

      <AuthFooter />
    </div>
  );
}
