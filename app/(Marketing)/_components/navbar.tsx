"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Menu, X } from "lucide-react";

import { AuthButton } from "@/components/auth/auth-button";
import { Button } from "@/components/ui/button";

const navItems = [
  { label: "Product", href: "/product" },
  { label: "Solutions", href: "/solutions" },
  { label: "Resources", href: "/resources" },
  { label: "Developers", href: "/developers" },
  { label: "Enterprise", href: "/enterprise" },
  { label: "Pricing", href: "/pricing" },
  { label: "Request a demo", href: "/request-demo" },
];

export const Navbar = () => {
  const { data: session } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-neutral-100 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 sm:h-20 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        {/* Left: Logo */}
        <div className="flex shrink-0 items-center">
          <Link href="/" aria-label="Notion home" className="flex shrink-0 items-center gap-2">
            <Image
              src="/notion-svgrepo-com.svg"
              alt="Notion"
              width={34}
              height={34}
              priority
              className="h-7 w-7 sm:h-8 sm:w-8"
            />
          </Link>
        </div>

        {/* Middle: Responsive Desktop Navigation */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center justify-center gap-5 xl:gap-7 text-[14px] xl:text-[15px] font-semibold text-[#262626] whitespace-nowrap"
        >
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="flex shrink-0 items-center transition hover:text-black"
            >
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        {/* Right: Actions & Mobile Toggle */}
        <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-3 text-[13px] sm:text-[14px] lg:text-[15px] font-semibold">
          <AuthButton />
          {!session ? (
            <Link href="/signup" className="hidden sm:inline-flex shrink-0">
              <Button className="h-8.5 sm:h-9 rounded-lg bg-[#0078df] px-3 sm:px-4 text-xs sm:text-[14px] font-bold text-white hover:bg-[#006dcc] shrink-0 whitespace-nowrap">
                Get Notion free
              </Button>
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-100 lg:hidden"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Navigation Drawer */}
      {mobileOpen ? (
        <div className="border-t border-neutral-200 bg-white px-4 py-4 lg:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#262626] hover:bg-neutral-100 hover:text-black"
              >
                {item.label}
              </Link>
            ))}
            {!session ? (
              <Link
                href="/signup"
                onClick={() => setMobileOpen(false)}
                className="mt-2 sm:hidden"
              >
                <Button className="w-full h-10 rounded-lg bg-[#0078df] text-sm font-bold text-white hover:bg-[#006dcc]">
                  Get Notion free
                </Button>
              </Link>
            ) : null}
          </nav>
        </div>
      ) : null}
    </header>
  );
};