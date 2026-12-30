"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createPage, getPages } from "@/lib/actions/pages";
import { DashboardSkeleton } from "@/components/ui/skeleton";

/**
 * Resolves `/dashboard` directly to a real persisted MongoDB page so edits,
 * icons, fonts, and AI insertions are always saved and never lost on refresh.
 */
export default function DashboardPage() {
  const router = useRouter();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;
    (async () => {
      try {
        const pages = await getPages();
        if (cancelled) return;

        const activePages = pages.filter((p) => !p.deletedAt);
        const target =
          activePages.find(
            (p) => p.title.trim().toLowerCase() === "getting started with notion"
          ) || activePages[0];

        if (target?._id) {
          router.replace(`/dashboard/${target._id}`);
          return;
        }

        const created = await createPage({
          title: "Getting Started with Notion",
          category: "Private",
        });
        if (cancelled) return;
        window.dispatchEvent(new CustomEvent("page-created", { detail: { page: created } }));
        router.replace(`/dashboard/${created._id}`);
      } catch (err) {
        console.error("Failed to open workspace page:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return <DashboardSkeleton />;
}
