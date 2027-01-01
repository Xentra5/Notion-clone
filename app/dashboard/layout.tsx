"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sidebar } from "@/components/dashboard/sidebar";
import { TopBar } from "@/components/dashboard/top-bar";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { WorkspaceSkeleton } from "@/components/ui/skeleton";
import { deletePage, getPage } from "@/lib/actions/pages";
import { UtilityPage } from "@/components/dashboard/utility-page";
import { FloatingHelpButton } from "@/components/dashboard/floating-help-button";
import { ProAccessWelcome } from "@/components/dashboard/pro-access-welcome";
import { useWorkspaceStore } from "@/store/workspace-store";

// Lazy-load heavy modals on demand to eliminate initial workspace bundle bloat
const NotionAiPanel = dynamic(
  () => import("@/components/dashboard/notion-ai-panel").then((mod) => mod.NotionAiPanel),
  { ssr: false }
);
const SearchModal = dynamic(
  () => import("@/components/dashboard/modals/search-modal").then((mod) => mod.SearchModal),
  { ssr: false }
);
const CalendarModal = dynamic(
  () => import("@/components/dashboard/modals/calendar-modal").then((mod) => mod.CalendarModal),
  { ssr: false }
);
const SettingsModal = dynamic(
  () => import("@/components/dashboard/modals/settings-modal").then((mod) => mod.SettingsModal),
  { ssr: false }
);
const TrashModal = dynamic(
  () => import("@/components/dashboard/modals/trash-modal").then((mod) => mod.TrashModal),
  { ssr: false }
);
const AiChatModal = dynamic(
  () => import("@/components/dashboard/modals/ai-chat-modal").then((mod) => mod.AiChatModal),
  { ssr: false }
);
const CommandPalette = dynamic(
  () => import("@/components/dashboard/command-palette").then((mod) => mod.CommandPalette),
  { ssr: false }
);

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { status } = useSession();
  const params = useParams();
  const pathname = usePathname();
  const pageId = params?.pageId as string | undefined;
  const isAgentPage = pathname === "/dashboard/agent" || pathname?.startsWith("/dashboard/agent");
  const isUtilityRoute = ["/dashboard/library", "/dashboard/tasks", "/dashboard/templates", "/dashboard/help"].includes(pathname || "");

  const {
    activePage, setActivePage,
    isAiOpen, closeAi, isAiSplitView, toggleSplitView,
    isSearchOpen, closeSearch,
    isCommandPaletteOpen, closeCommandPalette, toggleCommandPalette,
    isCalendarOpen, closeCalendar,
    isSettingsOpen, closeSettings,
    isTrashOpen, closeTrash,
    isQuickAiOpen, closeQuickAi,
    sidebarOpen, closeSidebar,
    utilityPage, setUtilityPage,
    deleteTargetId, setDeleteTargetId,
  } = useWorkspaceStore();

  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) closeSidebar();
  }, [pathname, closeSidebar]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  // Global Cmd+K / Ctrl+K and Cmd+/ / Ctrl+/ shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleCommandPalette();
      } else if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        router.push("/dashboard/help");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleCommandPalette, router]);

  // Bridge legacy window custom events from deeply nested components to the store
  useEffect(() => {
    const openQuickAi = () => useWorkspaceStore.getState().openQuickAi();
    const openSettingsEvt = () => useWorkspaceStore.getState().openSettings();
    const openAiPanel = () => useWorkspaceStore.getState().openAi();
    window.addEventListener("open-quick-ai", openQuickAi);
    window.addEventListener("open-settings", openSettingsEvt);
    window.addEventListener("trigger-ai-command", openAiPanel);
    window.addEventListener("open-ai-summary", openAiPanel);
    return () => {
      window.removeEventListener("open-quick-ai", openQuickAi);
      window.removeEventListener("open-settings", openSettingsEvt);
      window.removeEventListener("trigger-ai-command", openAiPanel);
      window.removeEventListener("open-ai-summary", openAiPanel);
    };
  }, []);

  // Sync active page info when navigating to a page URL (cancel stale fetches on fast switching)
  useEffect(() => {
    if (!pageId) {
      setActivePage({
        pageId: undefined,
        blocks: [],
        isStarred: false,
        permission: "Private",
        parentPageId: null,
      });
      return;
    }
    let cancelled = false;
    setActivePage({ pageId });
    getPage(pageId)
      .then((p) => {
        if (cancelled) return;
        setActivePage({
          pageId,
          title: p.title,
          updatedAt: p.updatedAt,
          blocks: p.blocks ?? [],
          isStarred: Boolean(p.isStarred),
          permission: p.permission ?? "Private",
          parentPageId: p.parentPageId ?? null,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setActivePage({ title: "Page Not Found", blocks: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pageId, setActivePage]);

  if (status !== "authenticated") {
    return <WorkspaceSkeleton />;
  }

  async function handleConfirmDelete() {
    if (!deleteTargetId) return;
    try {
      await deletePage(deleteTargetId);
      toast.success("Page moved to Trash");
      useWorkspaceStore.getState().refreshPages();
      router.push("/dashboard");
    } catch {
      toast.error("Failed to delete page");
    } finally {
      setDeleteTargetId(null);
    }
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background font-ui antialiased text-foreground">
      {/* Left Sidebar */}
      {sidebarOpen && (
        <button aria-label="Close sidebar" onClick={closeSidebar}
          className="fixed inset-0 z-30 bg-black/40 md:hidden" />
      )}
      <div inert={!sidebarOpen} className={`fixed inset-y-0 left-0 z-40 h-full shrink-0 md:relative motion-safe:transition-[width,transform] motion-safe:duration-200 ${sidebarOpen ? "w-64" : "w-64 -translate-x-full md:w-0 md:overflow-hidden md:translate-x-0"}`}>
        <Sidebar activePage={pageId ?? activePage.title} />
      </div>

      {/* Center Main Workspace Area */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        {!isAgentPage && pathname !== "/dashboard/calendar" && <TopBar pageId={pageId} />}
        {utilityPage && !isUtilityRoute
          ? <UtilityPage type={utilityPage} onBack={() => { setUtilityPage(null); setActivePage({ title: "Getting Started with Notion" }); }} />
          : children}
      </div>

      {/* Right Notion AI Panel */}
      <NotionAiPanel
        isOpen={isAiOpen}
        onClose={closeAi}
        currentPageTitle={activePage.title}
        currentPageId={pageId}
        isSplitView={isAiSplitView}
        onToggleSplitView={toggleSplitView}
      />

      {/* Floating Help Trigger */}
      {utilityPage !== "Help" && <FloatingHelpButton />}

      {/* Overlay Modals */}
      <CommandPalette isOpen={isCommandPaletteOpen} onClose={closeCommandPalette} onOpenAi={() => useWorkspaceStore.getState().openQuickAi()} />
      <SearchModal isOpen={isSearchOpen} onClose={closeSearch} onSelectPage={(title) => setActivePage({ title })} />
      <CalendarModal isOpen={isCalendarOpen} onClose={closeCalendar} />
      <SettingsModal isOpen={isSettingsOpen} onClose={closeSettings} />
      <TrashModal isOpen={isTrashOpen} onClose={closeTrash} />
      <AiChatModal isOpen={isQuickAiOpen} onClose={closeQuickAi} />
      <ConfirmModal
        isOpen={!!deleteTargetId}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
        title="Delete page?"
        description="This page will be moved to your Trash. You can restore it anytime."
        confirmText="Delete"
      />
      <ProAccessWelcome />
    </div>
  );
}
