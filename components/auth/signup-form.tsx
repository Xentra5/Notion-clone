"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Eye, EyeOff } from "lucide-react";
import type { AuthStatusBannerData } from "@/lib/auth-messages";
import {
  AuthFooter,
  AuthStatusBanner,
  NotionMark,
  SocialProviderButtons,
  type OAuthProviderId,
} from "./auth-shared";

export default function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeProvider, setActiveProvider] = useState<OAuthProviderId | null>(null);
  const [banner, setBanner] = useState<AuthStatusBannerData | null>(null);
  const isBusy = isSubmitting || activeProvider !== null;

  function clearError() {
    if (banner?.tone === "error") {
      setBanner(null);
    }
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);
    setIsSubmitting(true);

    try {
      // Step 1: Create the account
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setBanner({
          tone: "error",
          text: data.error ?? "Sign-up failed. Please try again.",
        });
        setIsSubmitting(false);
        return;
      }

      // Step 2: Auto-login after successful signup (account already exists now)
      try {
        const result = await signIn("credentials", {
          email: email.trim(),
          password,
          redirect: false,
        });

        if (result?.error) {
          router.push("/login?signup=success");
        } else {
          router.push("/dashboard");
          router.refresh();
        }
      } catch {
        router.push("/login?signup=success");
      }
    } catch {
      setBanner({
        tone: "error",
        text: "We could not complete sign-up. Please try again.",
      });
      setIsSubmitting(false);
    }
  }

  async function handleProviderSignIn(provider: OAuthProviderId) {
    setBanner(null);
    setActiveProvider(provider);
    try {
      await signIn(provider, { callbackUrl: "/dashboard" });
    } catch {
      setBanner({
        tone: "error",
        text: "Social sign-up could not be started. Please try again or use your email and password.",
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
            Create your workspace.
          </h1>
          <p className="mt-1 text-sm font-medium text-[#73726e]">
            Sign up for a Notion account
          </p>
        </header>

        {/* Status Banner */}
        <AuthStatusBanner banner={banner} />

        {/* Form */}
        <form className="w-full space-y-4" onSubmit={handleEmailSubmit}>
          <div className="flex flex-col space-y-1.5">
            <label htmlFor="name" className="text-xs font-semibold text-[#73726e]">
              Full Name <span className="font-normal text-neutral-400">(optional)</span>
            </label>
            <input
              id="name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError();
              }}
              placeholder="Enter your name..."
              autoComplete="name"
              disabled={isBusy}
              className="h-10 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm text-[#37352f] outline-none transition placeholder:text-[#a4a29e] focus:border-[#0078df] focus:ring-2 focus:ring-[#0078df]/30 disabled:opacity-60"
            />
          </div>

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
                clearError();
              }}
              placeholder="Enter your email address..."
              autoComplete="email"
              required
              autoFocus
              disabled={isBusy}
              className="h-10 w-full rounded-md border border-[#0078df] bg-white px-3 text-sm text-[#37352f] outline-none shadow-[0_0_0_1px_rgba(0,120,223,0.2)] transition placeholder:text-[#a4a29e] focus:border-[#0060b5] focus:ring-2 focus:ring-[#0078df]/30 disabled:opacity-60"
            />
            <p className="text-[11px] text-[#a4a29e]">
              Use an organization email to collaborate with teammates
            </p>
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
                  clearError();
                }}
                placeholder="Create a password (8+ chars)..."
                autoComplete="new-password"
                required
                minLength={8}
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
            <p className="text-[11px] text-[#a4a29e]">
              Must be at least 8 characters
            </p>
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="h-10 w-full rounded-md bg-[#0078df] font-medium text-white shadow-sm transition hover:bg-[#0067c2] active:scale-[0.99] cursor-pointer disabled:cursor-wait disabled:opacity-70"
          >
            {isSubmitting ? "Creating account..." : "Sign up"}
          </button>
        </form>

        {/* Divider */}
        <div className="my-6 flex w-full items-center text-xs text-[#a4a29e]">
          <span className="flex-1 border-t border-neutral-200" />
          <span className="px-3">or sign up with</span>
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
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[#0078df] hover:underline">
              Log in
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
