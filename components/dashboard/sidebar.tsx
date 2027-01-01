"use client";

import { VerifyEmail } from "@/components/auth/verify-email";
import { useState, useEffect, useRef, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import { useWorkspaceStore } from "@/store/workspace-store";

import { ConfirmModal } from "@/components/ui/confirm-modal";
import { RenameModal } from "@/components/ui/rename-modal";
import { AnimatedBotLogo } from "@/components/dashboard/animated-bot-logo";
import { Skeleton } from "@/components/ui/skeleton";
import { getPages, createPage, updatePage, deletePage, invalidatePagesCache, type Page, type PageBlock } from "@/lib/actions/pages";
import { localStore } from "@/lib/storage/local-store";
import { PageIcon } from "./page-icon";

import {
  Home,
  Search,
  Bell,
  Settings,
  Calendar,
  Sparkles,
  FileText,
  Plus,
  Monitor,
  BookOpen,
  CheckSquare,
  ShoppingBag,
  HelpCircle,
  Trash2,
  SquarePen,
  ChevronDown,
  ChevronRight,
  LogOut,
  Mic,
  Users,
  CornerUpLeft,
  Star,
  Bot,
} from "lucide-react";

const PricingModal = dynamic(
  () => import("./pricing-modal").then((mod) => mod.PricingModal),
  { ssr: false }
);

const GETTING_STARTED_BLOCKS: PageBlock[] = [
  { id: "getting-started-intro", type: "paragraph", properties: { text: "Welcome! This page shows you the basics. You can edit it, keep it as a reference, or delete it whenever you are ready." } }, { id: "getting-started-write", type: "heading", properties: { text: "Write naturally" } }, { id: "getting-started-write-text", type: "paragraph", properties: { text: "Click anywhere and start typing. Press Enter for a new block. Press Shift + Enter for a line break." } }, { id: "getting-started-blocks", type: "heading", properties: { text: "Use blocks" } }, { id: "getting-started-blocks-text", type: "paragraph", properties: { text: "Type / to open the block menu. Try /heading, /bullet, /todo, /quote, or /code." } }, { id: "getting-started-todo", type: "to_do", properties: { text: "Try checking off this task", checked: false } }, { id: "getting-started-shortcuts", type: "heading", properties: { text: "Useful shortcuts" } }, { id: "getting-started-shortcuts-text", type: "paragraph", properties: { text: "Use Ctrl/Cmd + A to select the page, Backspace or Delete to remove selected blocks, and Ctrl/Cmd + K to search." } }, { id: "getting-started-delete", type: "quote", properties: { text: "You can delete this page later from the trash icon beside its name in the sidebar." } },
];

interface PageTreeNodeProps {
  page: Page;
  allPages: Page[];
  depth?: number;
  pathname: string;
  renamingPageId: string | null;
  renameValue: string;
  onPageClick: (e: React.MouseEvent, page: Page) => void;
  onBeginRename: (e: React.MouseEvent, page: Page) => void;
  onFinishRename: (pageId: string) => void;
  onDeletePage: (e: React.MouseEvent, pageId: string) => void;
  onCreateSubPage: (parentPageId: string) => void;
  onMoveInto: (pageId: string, newParentId: string | null) => void;
  setRenameValue: (val: string) => void;
  setRenamingPageId: (id: string | null) => void;
}

function PageTreeNode({
  page,
  allPages,
  depth = 0,
  pathname,
  renamingPageId,
  renameValue,
  onPageClick,
  onBeginRename,
  onFinishRename,
  onDeletePage,
  onCreateSubPage,
  onMoveInto,
  setRenameValue,
  setRenamingPageId,
}: PageTreeNodeProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [moveMenuPos, setMoveMenuPos] = useState<{ top: number; left: number } | null>(null);
  const childPages = allPages.filter((c) => c.parentPageId === page._id);
  const hasChildren = childPages.length > 0;

  // Collect ALL descendant IDs so we never offer them as move targets (would create cycles)
  function getDescendantIds(id: string): Set<string> {
    const result = new Set<string>();
    const stack = [id];
    while (stack.length) {
      const cur = stack.pop()!;
      allPages.forEach((p) => {
        if (p.parentPageId === cur && !result.has(p._id)) {
          result.add(p._id);
          stack.push(p._id);
        }
      });
    }
    return result;
  }

  const descendantIds = getDescendantIds(page._id);

  // Valid move targets: any Private non-meeting page that isn't this page or a descendant
  const candidateParents = allPages.filter(
    (p) =>
      p._id !== page._id &&
      !descendantIds.has(p._id) &&
      p.category === "Private" &&
      !p.isAiMeetingNote
  );

  // Close move menu on outside click
  useEffect(() => {
    if (!moveMenuPos) return;
    function close() { setMoveMenuPos(null); }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [moveMenuPos]);

  function openMoveMenu(e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setMoveMenuPos({ top: rect.bottom + 4, left: rect.left });
  }

  return (
    <div className="space-y-0.5">
      <div
        onClick={(e) => onPageClick(e, page)}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        className={`w-full flex items-center justify-between group py-1.5 pr-2 rounded-lg transition text-left font-medium cursor-pointer ${pathname === `/dashboard/${page._id}`
          ? "bg-neutral-200 dark:bg-[#2c2c2c] text-foreground font-semibold shadow-sm"
          : "hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground"
          }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
              className="p-0.5 hover:bg-neutral-300 dark:hover:bg-[#383838] rounded text-muted-foreground transition shrink-0"
            >
              {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </button>
          ) : (
            <span className="w-3.5 shrink-0" />
          )}
          <PageIcon icon={page.icon} className="w-4 h-4 text-sm shrink-0" />
          {renamingPageId === page._id ? (
            <input
              autoFocus
              value={renameValue}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setRenameValue(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onBlur={() => void onFinishRename(page._id)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
                if (e.key === "Escape") { e.preventDefault(); setRenamingPageId(null); }
              }}
              className="min-w-0 w-full bg-background border border-primary rounded px-1.5 py-0.5 text-sm outline-none font-normal text-foreground shadow-sm"
            />
          ) : (
            <span
              className="truncate text-sm flex-1"
              onDoubleClick={(e) => onBeginRename(e, page)}
              title={page.title}
            >
              {page.title}
            </span>
          )}
        </div>

        {renamingPageId !== page._id && (
          <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition">
            {/* Add child page */}
            <button
              onClick={(e) => { e.stopPropagation(); onCreateSubPage(page._id); }}
              title="Add sub-page inside"
              className="p-1 hover:bg-neutral-300 dark:hover:bg-[#383838] rounded text-muted-foreground hover:text-foreground transition"
            >
              <Plus className="h-3 w-3" />
            </button>
            {/* Move into another page */}
            <button
              onClick={openMoveMenu}
              title="Move into another page"
              className="p-1 hover:bg-neutral-300 dark:hover:bg-[#383838] rounded text-muted-foreground hover:text-blue-500 transition"
            >
              <CornerUpLeft className="h-3 w-3" />
            </button>
            {/* Rename */}
            <button
              onClick={(e) => onBeginRename(e, page)}
              title="Rename page"
              className="p-1 hover:bg-neutral-300 dark:hover:bg-[#383838] rounded text-muted-foreground hover:text-foreground transition"
            >
              <SquarePen className="h-3 w-3" />
            </button>
            {/* Delete */}
            <button
              onClick={(e) => onDeletePage(e, page._id)}
              title="Delete page"
              className="p-1 hover:bg-neutral-300 dark:hover:bg-[#383838] rounded text-muted-foreground hover:text-red-500 transition"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* Move-into dropdown â€” fixed-position so it never clips inside scrollable sidebar */}
      {moveMenuPos && typeof window !== "undefined" && (
        <div
          className="fixed z-[9999] bg-popover border border-border rounded-xl shadow-2xl p-1.5 min-w-[210px] animate-in fade-in duration-100"
          style={{ top: moveMenuPos.top, left: Math.min(moveMenuPos.left, window.innerWidth - 225) }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <p className="px-2 py-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider truncate">
            Move &quot;{page.title}&quot; intoâ€¦
          </p>
          {/* "Move to top level" shown only if this page is already nested */}
          {page.parentPageId && (
            <button
              onClick={() => { onMoveInto(page._id, null); setMoveMenuPos(null); }}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-accent text-sm text-foreground transition font-medium"
            >
              <span>📁</span>
              <span>↑ Move to top level</span>
            </button>
          )}
          {candidateParents.length === 0 && !page.parentPageId && (
            <p className="px-2 py-2 text-sm text-muted-foreground italic">No other pages available.</p>
          )}
          {candidateParents.map((p) => (
            <button
              key={p._id}
              onClick={() => { onMoveInto(page._id, p._id); setMoveMenuPos(null); }}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-accent text-sm text-foreground transition"
            >
              <PageIcon icon={p.icon} className="w-4 h-4 text-xs shrink-0" />
              <span className="truncate flex-1">{p.title}</span>
              {p.parentPageId && (
                <span className="ml-auto text-[9px] text-muted-foreground shrink-0 italic">nested</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Recursive Children Sub-Tree */}
      {isOpen && hasChildren && (
        <div className="space-y-0.5 border-l border-border/30 ml-3">
          {childPages.map((child) => (
            <PageTreeNode
              key={child._id}
              page={child}
              allPages={allPages}
              depth={depth + 1}
              pathname={pathname}
              renamingPageId={renamingPageId}
              renameValue={renameValue}
              onPageClick={onPageClick}
              onBeginRename={onBeginRename}
              onFinishRename={onFinishRename}
              onDeletePage={onDeletePage}
              onCreateSubPage={onCreateSubPage}
              onMoveInto={onMoveInto}
              setRenameValue={setRenameValue}
              setRenamingPageId={setRenamingPageId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface SidebarProps {
  activePage: string;
}

export function Sidebar({ activePage }: SidebarProps) {
  const {
    toggleAi, openSearch, openCalendar, openSettings, openTrash,
    setUtilityPage, setActivePage, toggleSidebar, refreshPages,
    pagesVersion,
  } = useWorkspaceStore();
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const newMenuRef = useRef<HTMLDivElement>(null);
  const [showPricing, setShowPricing] = useState(false);
  const [pages, setPages] = useState<Page[]>([]);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [sharedPages, setSharedPages] = useState<Array<{
    _id: string; title: string; icon: string;
    sharedBy: string; sharedByEmail: string; myRole: string;
  }>>([]);
  const [isLoadingShared, setIsLoadingShared] = useState(false);
  const [hasLoadedSharedPages, setHasLoadedSharedPages] = useState(false);
  const [sharedPagesError, setSharedPagesError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameModalPage, setRenameModalPage] = useState<Page | null>(null);
  const isSeedingOnboarding = useRef(false);
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const userEmail = session?.user?.email;
  const userEmailRef = useRef(userEmail);
  useEffect(() => {
    userEmailRef.current = userEmail;
  }, [userEmail]);

  const [expandedSections, setExpandedSections] = useState({
    starred: true,
    meetings: true,
    recents: true,
    agents: true,
    private: true,
    shared: true,
    apps: true,
  });

  const loadPages = useCallback(async () => {
    if (status !== "authenticated") return;
    try {
      const data = await getPages();
      if (data.length === 0 && !isSeedingOnboarding.current) {
        isSeedingOnboarding.current = true;
        const onboarding = await createPage({
          title: "Getting Started with Notion",
          blocks: GETTING_STARTED_BLOCKS,
        });
        setPages([onboarding]);
        if (pathnameRef.current === "/dashboard") router.push(`/dashboard/${onboarding._id}`);
        return;
      }
      setPages(data);
    } catch (e) {
      console.error("Failed to load pages:", e);
    }
  }, [router, status]);

  const loadSharedPages = useCallback(async () => {
    if (status !== "authenticated") return;
    setIsLoadingShared(true);
    setSharedPagesError(null);
    try {
      const res = await fetch("/api/pages/shared");
      if (!res.ok) throw new Error(`Failed to load shared pages (${res.status})`);
      const data = await res.json();
      setNeedsVerification(Boolean(data.needsVerification));
      setSharedPages(data.pages ?? []);
      setHasLoadedSharedPages(true);
    } catch (error) {
      console.error("Failed to load shared pages:", error);
      setSharedPagesError("Could not load shared pages.");
      setHasLoadedSharedPages(true);
    } finally {
      setIsLoadingShared(false);
    }
  }, [status]);

  useEffect(() => {
    if (status === "authenticated") {
      void loadPages();
      void loadSharedPages();
    }
  }, [status, loadPages, loadSharedPages]);

  // Refresh pages whenever the store signals a structural change
  useEffect(() => {
    if (status === "authenticated") void loadPages();
  }, [pagesVersion, loadPages, status]);

  useEffect(() => {
    // Subscribe to local store for multi-tab sync (cross-tab page_created/deleted)
    const STRUCTURAL_EVENTS = new Set(["page_created", "page_deleted", "pages_list_updated"]);
    const unsubscribeLocal = localStore.subscribe((evt) => {
      if (STRUCTURAL_EVENTS.has(evt.type)) void loadPages();
    });
    return () => unsubscribeLocal();
  }, [loadPages]);

  useEffect(() => {
    // Reload sidebar whenever AI Agent or RAG creates or modifies workspace pages
    const handlePageUpdated = () => {
      invalidatePagesCache();
      void loadPages();
    };
    window.addEventListener("page-updated", handlePageUpdated);
    return () => window.removeEventListener("page-updated", handlePageUpdated);
  }, [loadPages]);

  const userName = session?.user?.name || "o";
  const userInitial = userName.charAt(0).toUpperCase();

  async function handleNewMeetingNote() {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const meetingPage = await createPage({ title: "AI Meeting Note", isAiMeetingNote: true, category: "Meetings" });
      await loadPages();
      toast.success("AI Meeting Note created");
      router.push(`/dashboard/${meetingPage._id}`);
    } catch (e) {
      toast.error("Failed to create meeting note");
      console.error("Failed to create meeting note:", e);
    } finally {
      setIsCreating(false);
    }
  }
  async function handleNewPage() {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const newPage = await createPage({ title: "Untitled", category: "Private" });
      await loadPages();
      refreshPages();
      toast.success("New page created");
      router.push(`/dashboard/${newPage._id}`);
    } catch (e) {
      toast.error("Failed to create page");
      console.error("Failed to create page:", e);
    } finally {
      setIsCreating(false);
    }
  }

  async function handleNewSubPage(parentPageId: string) {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const newPage = await createPage({ title: "Untitled", parentPageId, category: "Private" });
      await loadPages();
      refreshPages();
      toast.success("New sub-page created");
      router.push(`/dashboard/${newPage._id}`);
    } catch (e) {
      toast.error("Failed to create sub-page");
      console.error("Failed to create sub-page:", e);
    } finally {
      setIsCreating(false);
    }
  }

  async function handleMoveInto(pageId: string, newParentId: string | null) {
    try {
      await updatePage(pageId, { parentPageId: newParentId });
      await loadPages();
      refreshPages();
      toast.success(newParentId ? "Page moved" : "Page moved to top level");
    } catch (err) {
      toast.error("Failed to move page");
      console.error("Failed to move page:", err);
    }
  }

  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  function beginRename(e: React.MouseEvent, page: Page) {
    e.stopPropagation();
    e.preventDefault();
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
    }
    setRenameModalPage(page);
  }

  function handlePageClick(e: React.MouseEvent, page: Page) {
    if (renamingPageId === page._id) return;

    if (e.detail === 2) {
      if (clickTimeoutRef.current) {
        clearTimeout(clickTimeoutRef.current);
        clickTimeoutRef.current = null;
      }
      e.stopPropagation();
      e.preventDefault();
      setRenameModalPage(page);
      return;
    }

    if (e.detail === 1) {
      if (clickTimeoutRef.current) clearTimeout(clickTimeoutRef.current);
      const targetPath = `/dashboard/${page._id}`;
      clickTimeoutRef.current = setTimeout(() => {
        if (pathname !== targetPath) {
          router.push(targetPath);
        }
        clickTimeoutRef.current = null;
      }, 230);
    }
  }

  async function finishRename(pageId: string) {
    if (!renamingPageId) return;
    const title = renameValue.trim() || "Untitled";
    setRenamingPageId(null);
    try {
      await updatePage(pageId, { title });
      await loadPages();
      window.dispatchEvent(new CustomEvent("page-updated", { detail: { title, updatedAt: new Date() } }));
      toast.success("Page renamed");
    } catch (error) {
      toast.error("Failed to rename page");
      console.error("Failed to rename page:", error);
    }
  }
  function handleDeletePage(e: React.MouseEvent, pageId: string) {
    e.stopPropagation();
    setDeleteTargetId(pageId);
  }

  async function performDeletePage() {
    if (!deleteTargetId) return;
    const id = deleteTargetId;
    setDeleteTargetId(null);
    try {
      if (pathname === `/dashboard/${id}`) {
        router.push("/dashboard");
      }
      await deletePage(id);
      await loadPages();
      toast.success("Page moved to Trash");
      refreshPages();
    } catch (err) {
      toast.error("Failed to delete page");
      console.error("Failed to delete page:", err);
    }
  }

  function toggleSection(sec: keyof typeof expandedSections) {
    setExpandedSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  }

  // Close the "New" popup when clicking outside of it
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (newMenuRef.current && !newMenuRef.current.contains(e.target as Node)) {
        setNewMenuOpen(false);
      }
    }
    if (newMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [newMenuOpen]);

  return (
    <aside className="w-64 bg-sidebar border-r border-sidebar-border flex flex-col h-full text-sidebar-foreground select-none text-sm font-ui shrink-0">
      {/* Workspace Switcher Header */}
      <div className="relative p-2 border-b border-sidebar-border">
        <button
          onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
          className="w-full flex items-center justify-between p-1.5 rounded-lg hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-neutral-200 dark:active:bg-[#2c2c2c] transition text-left group"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-5 w-5 rounded bg-neutral-200 dark:bg-[#333333] text-neutral-800 dark:text-white font-bold flex items-center justify-center text-xs shrink-0 border border-border shadow-sm">
              {userInitial}
            </div>
            <span className="font-semibold text-foreground truncate">
              {userName}&apos;s Notion
            </span>
            {session?.user?.plan === "pro" || session?.user?.plan === "ultimate" ? (
              <span className="text-[9px] font-extrabold bg-purple-600 dark:bg-purple-600 text-white px-1.5 py-0.5 rounded-full shrink-0 uppercase tracking-wide scale-90 shadow-sm border border-purple-500">
                {session?.user?.plan === "ultimate" ? "Business" : "Pro"}
              </span>
            ) : (
              <span className="text-[9px] font-extrabold bg-neutral-200 dark:bg-[#2e2e2e] text-neutral-600 dark:text-neutral-400 px-1.5 py-0.5 rounded-full shrink-0 uppercase tracking-wide scale-90 border border-neutral-300 dark:border-neutral-700">
                Free
              </span>
            )}
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground group-hover:text-foreground shrink-0 transition" />
        </button>

        {/* Workspace Dropdown */}
        {showWorkspaceMenu && (
          <div className="absolute left-2 right-2 top-full mt-1 bg-popover border border-border rounded-xl shadow-2xl p-2 z-50 animate-in fade-in duration-100 text-popover-foreground">
            <div className="px-2.5 py-2 border-b border-border mb-1">
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="font-bold text-foreground truncate">{session?.user?.name || "User"}</p>
                <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase tracking-wider ${session?.user?.plan === "pro" || session?.user?.plan === "ultimate"
                  ? "bg-purple-100 dark:bg-purple-950/80 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 animate-pulse"
                  : "bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400"
                  }`}>
                  {session?.user?.plan === "ultimate" ? "Business" : session?.user?.plan === "pro" ? "Pro" : "Free"}
                </span>
              </div>
              <p className="text-sm text-muted-foreground truncate">{session?.user?.email || "user@notion.so"}</p>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-accent text-red-600 dark:text-red-400 hover:text-red-500 dark:hover:text-red-300 transition text-xs font-medium"
            >
              <LogOut className="h-4 w-4" />
              <span>Log out</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-4 no-scrollbar">
        {/* Top Quick Actions Row */}
        <div className="flex items-center justify-between px-1 py-1 text-muted-foreground">
          <button
            onClick={() => { router.push("/dashboard"); setActivePage({ title: "Getting Started with Notion" }); }}
            className="p-1.5 rounded-md hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition"
            title="Home"
          >
            <Home className="h-4 w-4" />
          </button>
          <button
            onClick={openSearch}
            className="p-1.5 rounded-md hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition"
            title="Search (Cmd+K)"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            onClick={toggleAi}
            className="p-1.5 rounded-md hover:bg-sidebar-accent hover:text-purple-600 dark:hover:text-purple-300 transition"
            title="Notion AI"
          >
            <Sparkles className="h-4 w-4" />
          </button>
          <button
            onClick={openSettings}
            className="p-1.5 rounded-md hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition"
            title="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>

        {/* Starred / Favorites Section */}
        {pages.some((p) => p.isStarred) && (
          <div className="space-y-1">
            <button
              onClick={() => toggleSection("starred")}
              className="w-full flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition text-left"
            >
              <span className="flex items-center gap-1.5">
                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                <span>Favorites</span>
              </span>
              {expandedSections.starred ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>

            {expandedSections.starred && (
              <div className="space-y-0.5">
                {pages
                  .filter((p) => p.isStarred)
                  .map((page) => (
                    <div
                      key={page._id}
                      onClick={(e) => handlePageClick(e, page)}
                      className={`w-full flex items-center justify-between group px-2 py-1.5 rounded-lg transition text-left font-medium cursor-pointer ${pathname === `/dashboard/${page._id}`
                        ? "bg-neutral-200 dark:bg-[#2c2c2c] text-foreground font-semibold shadow-sm"
                        : "hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground"
                        }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <PageIcon icon={page.icon} className="w-4 h-4 text-sm shrink-0" />
                        <span title={page.title} className="truncate text-sm flex-1">{page.title}</span>
                      </div>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await updatePage(page._id, { isStarred: false });
                            window.dispatchEvent(
                              new CustomEvent("page-updated", { detail: { isStarred: false, updatedAt: new Date() } })
                            );
                            toast.success("Removed from Favorites");
                          } catch {
                            toast.error("Failed to unstar page");
                          }
                        }}
                        title="Remove from favorites"
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-neutral-300 dark:hover:bg-[#383838] rounded text-amber-500 transition shrink-0"
                      >
                        <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Meetings Section */}
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("meetings")}
            className="w-full flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition text-left"
          >
            <span>Meetings</span>
            {expandedSections.meetings ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>

          {expandedSections.meetings && (
            <div className="space-y-1.5 pt-0.5">
              <div
                onClick={openCalendar}
                className="cursor-pointer bg-card border border-border rounded-xl p-2.5 space-y-1 hover:border-border/80 hover:bg-neutral-100 dark:hover:bg-[#242424] transition group shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 rounded bg-[#0078df] flex items-center justify-center shrink-0">
                    <Calendar className="h-2.5 w-2.5 text-white" />
                  </div>
                  <span className="font-semibold text-foreground text-sm group-hover:text-blue-500 transition">
                    Connect your calendar
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-snug">
                  See all your events and start meeting notes for them.
                </p>
              </div>

              <button
                onClick={handleNewMeetingNote}
                className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left text-sm"
              >
                <Plus className="h-4 w-4 text-muted-foreground" />
                <span>New AI meeting note</span>
              </button>

              {/* List existing meeting note pages */}
              {pages
                .filter((p) => p.isAiMeetingNote)
                .map((page) => (
                  <div
                    key={page._id}
                    onClick={(e) => handlePageClick(e, page)}
                    className={`w-full flex items-center justify-between group px-2 py-1.5 rounded-lg transition text-left font-medium cursor-pointer ${pathname === `/dashboard/${page._id}`
                      ? "bg-neutral-200 dark:bg-[#2c2c2c] text-foreground font-semibold shadow-sm"
                      : "hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground"
                      }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <Mic className="h-4 w-4 shrink-0 text-blue-500" />
                      <span title={page.title} className="truncate text-sm flex-1">{page.title}</span>
                    </div>
                    <button
                      onClick={(e) => handleDeletePage(e, page._id)}
                      title="Delete meeting note"
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-neutral-300 dark:hover:bg-[#383838] rounded text-muted-foreground hover:text-red-500 transition shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>


        {/* Recents Section */}
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("recents")}
            className="w-full flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition text-left"
          >
            <span>Recents</span>
            {expandedSections.recents ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>

          {expandedSections.recents && (
            <div className="space-y-0.5">
              {pages
                .filter((p) => !p.isAiMeetingNote)
                .slice(0, 3)
                .map((page) => (
                  <div
                    key={page._id}
                    onClick={(e) => handlePageClick(e, page)}
                    className={`w-full flex items-center justify-between group px-2 py-1.5 rounded-lg transition text-left font-medium cursor-pointer ${pathname === `/dashboard/${page._id}`
                      ? "bg-neutral-200 dark:bg-[#2c2c2c] text-foreground font-semibold shadow-sm"
                      : "hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground"
                      }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <PageIcon icon={page.icon} className="w-4 h-4 text-sm shrink-0" />
                      {renamingPageId === page._id ? (
                        <input
                          autoFocus
                          value={renameValue}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                          onBlur={() => void finishRename(page._id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                            if (e.key === "Escape") {
                              e.preventDefault();
                              setRenamingPageId(null);
                            }
                          }}
                          className="min-w-0 w-full bg-background border border-primary rounded px-1.5 py-0.5 text-sm outline-none font-normal text-foreground shadow-sm"
                        />
                      ) : (
                        <span
                          className="truncate text-sm flex-1"
                          onDoubleClick={(e) => beginRename(e, page)}
                          title={page.title}
                        >
                          {page.title}
                        </span>
                      )}
                    </div>
                    {renamingPageId !== page._id && (
                      <button
                        onClick={(e) => beginRename(e, page)}
                        title="Rename page"
                        className="opacity-0 group-hover:opacity-100 p-1 hover:bg-neutral-300 dark:hover:bg-[#383838] rounded text-muted-foreground hover:text-foreground transition shrink-0"
                      >
                        <SquarePen className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              {pages.length === 0 && (
                <p className="px-2 py-1 text-sm text-muted-foreground">No recent pages</p>
              )}
            </div>
          )}
        </div>

        {/* AI Assistant Section */}
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("agents")}
            className="w-full flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition text-left"
          >
            <span>AI Assistant</span>
            {expandedSections.agents ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>

          {expandedSections.agents && (
            <div className="space-y-0.5">
              <button
                onClick={() => {
                  if (pathname === "/dashboard/agent") {
                    window.dispatchEvent(new Event("agent:new-chat"));
                    if (window.matchMedia("(max-width: 767px)").matches) useWorkspaceStore.getState().closeSidebar();
                  } else router.push("/dashboard/agent");
                }}
                className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left text-sm"
              >
                <Plus className="h-4 w-4 text-muted-foreground" />
                <span>New Agent chat</span>
              </button>
              <button
                onClick={() => router.push("/dashboard/agent")}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md transition text-left ${pathname === "/dashboard/agent"
                  ? "bg-neutral-200 dark:bg-[#2c2c2c] text-foreground font-semibold shadow-sm"
                  : "hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground"
                  }`}
              >
                <AnimatedBotLogo size="xs" />
                <span className="text-sm font-medium">Workspace Agent</span>
              </button>
            </div>
          )}
        </div>


        {/* Private Section */}
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("private")}
            className="w-full flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition text-left"
          >
            <span>Private</span>
            {expandedSections.private ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>

          {expandedSections.private && (
            <div className="space-y-0.5">
              {pages
                .filter((p) => !p.parentPageId && p.category === "Private" && !p.isAiMeetingNote)
                .map((page) => (
                  <PageTreeNode
                    key={page._id}
                    page={page}
                    allPages={pages}
                    depth={0}
                    pathname={pathname}
                    renamingPageId={renamingPageId}
                    renameValue={renameValue}
                    onPageClick={handlePageClick}
                    onBeginRename={beginRename}
                    onFinishRename={finishRename}
                    onDeletePage={handleDeletePage}
                    onCreateSubPage={handleNewSubPage}
                    onMoveInto={handleMoveInto}
                    setRenameValue={setRenameValue}
                    setRenamingPageId={setRenamingPageId}
                  />
                ))}
              {pages.length === 0 && (
                <p className="px-2 py-1 text-sm text-muted-foreground">No pages yet</p>
              )}
              <button
                onClick={handleNewPage}
                disabled={isCreating}
                className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left text-sm disabled:opacity-50"
              >
                <Plus className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{isCreating ? "Creating..." : "Add new"}</span>
              </button>
            </div>
          )}
        </div>

        {/* Shared Section */}
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("shared")}
            className="w-full flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition text-left"
          >
            <span className="flex items-center gap-1.5">
              <Users className="h-3 w-3" />
              <span>Shared</span>
            </span>
            {expandedSections.shared ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>

          {expandedSections.shared && (
            <div className="space-y-0.5">
              {sharedPages.length === 0 && (isLoadingShared || !hasLoadedSharedPages) && (
                <div role="status" aria-label="Loading shared pages" aria-busy="true" className="space-y-1 py-1">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="flex items-center gap-2 px-2 py-1.5">
                      <Skeleton className="h-4 w-4 shrink-0 rounded-sm" />
                      <Skeleton className={`h-3 ${item === 1 ? "w-2/3" : "w-4/5"}`} />
                    </div>
                  ))}
                </div>
              )}
              {sharedPages.map((page) => (
                <div
                  key={page._id}
                  onClick={() => { router.push(`/dashboard/${page._id}`); setActivePage({ title: page.title }); }}
                  className={`w-full flex items-center justify-between group px-2 py-1.5 rounded-lg transition text-left font-medium cursor-pointer ${pathname === `/dashboard/${page._id}`
                    ? "bg-neutral-200 dark:bg-[#2c2c2c] text-foreground font-semibold shadow-sm"
                    : "hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground"
                    }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Users className="h-4 w-4 shrink-0 text-blue-500" />
                    <span title={page.title} className="truncate text-sm flex-1">{page.title}</span>
                  </div>
                  <span
                    title={`Shared by ${page.sharedBy || page.sharedByEmail}`}
                    className="opacity-0 group-hover:opacity-100 text-[9px] text-muted-foreground truncate max-w-[70px] transition"
                  >
                    by {page.sharedBy || page.sharedByEmail}
                  </span>
                </div>
              ))}
              {!isLoadingShared && sharedPages.length === 0 && sharedPagesError && (
                <div className="px-2 py-2 text-sm text-muted-foreground">
                  <p>{sharedPagesError}</p>
                  <button
                    onClick={() => void loadSharedPages()}
                    className="mt-1 font-medium text-sidebar-foreground underline-offset-2 hover:underline"
                  >
                    Try again
                  </button>
                </div>
              )}
              {needsVerification && <VerifyEmail onVerified={loadSharedPages} />}
              {!needsVerification && !isLoadingShared && hasLoadedSharedPages && !sharedPagesError && sharedPages.length === 0 && (
                <p className="px-2 py-2 text-sm leading-relaxed text-muted-foreground">
                  No pages shared with you yet.
                </p>
              )}
              <button
                onClick={() => window.dispatchEvent(new CustomEvent("open-share-modal"))}
                className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Invite collaborator</span>
              </button>
            </div>
          )}
        </div>


        {/* Notion apps Section */}
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("apps")}
            className="w-full flex items-center justify-between px-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition text-left"
          >
            <span>Notion apps</span>
            {expandedSections.apps ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
          </button>

          {expandedSections.apps && (
            <div className="space-y-0.5">
              <button
                onClick={() => router.push("/dashboard/calendar")}
                className={`w-full flex items-center gap-2 px-2 py-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left ${pathname === "/dashboard/calendar" ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : ""
                  }`}
              >
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="truncate">Notion Calendar</span>
              </button>
              <button
                onClick={() => toast.info("Notion Desktop app launcher initialized")}
                className="w-full flex items-center gap-2 px-2 py-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left"
              >
                <Monitor className="h-4 w-4 text-muted-foreground" />
                <span className="truncate">Notion Desktop</span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom Utility Items */}
        <div className="pt-3 border-t border-sidebar-border space-y-0.5">
          <button
            onClick={() => { setUtilityPage(null); router.push("/dashboard/library"); }}
            className="w-full flex items-center gap-2 px-2 py-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left"
          >
            <BookOpen className="h-4 w-4 text-muted-foreground" />
            <span>Library</span>
          </button>
          <button
            onClick={() => { setUtilityPage(null); router.push("/dashboard/tasks"); }}
            className="w-full flex items-center gap-2 px-2 py-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left"
          >
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
            <span>My Tasks</span>
          </button>
          <button
            onClick={() => { setUtilityPage(null); router.push("/dashboard/templates"); }}
            className="w-full flex items-center gap-2 px-2 py-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left"
          >
            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
            <span>Marketplace</span>
          </button>
          <button
            onClick={() => { setUtilityPage(null); router.push("/dashboard/help"); }}
            className="w-full flex items-center gap-2 px-2 py-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left"
          >
            <HelpCircle className="h-4 w-4 text-muted-foreground" />
            <span>Help</span>
          </button>
          <button
            onClick={openTrash}
            className="w-full flex items-center gap-2 px-2 py-1 rounded-md hover:bg-sidebar-accent text-sidebar-foreground hover:text-sidebar-accent-foreground transition text-left"
          >
            <Trash2 className="h-4 w-4 text-muted-foreground" />
            <span>Trash</span>
          </button>
        </div>
      </div>

      {/* Upgrade Banner for Free Users */}
      {session?.user?.plan !== "pro" && session?.user?.plan !== "ultimate" && (
        <div className="mx-2 mb-2 p-3 bg-neutral-900/70 hover:bg-neutral-900/90 border border-neutral-800 rounded-xl text-xs text-neutral-300 transition flex flex-col gap-2 shadow-sm">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Sparkles className="h-4 w-4 text-zinc-300" />
            <span>Notion Pro</span>
          </div>
          <p className="text-xs text-neutral-400 leading-normal">
            Unlock unlimited Notion Agent, calendar sync, and workspace tools.
          </p>
          <button
            onClick={() => setShowPricing(true)}
            className="w-full py-1.5 bg-white text-black hover:bg-neutral-200 font-semibold rounded-lg transition active:scale-95 text-center text-xs"
          >
            Upgrade Plan
          </button>
        </div>
      )}

      {/* Fixed Bottom Action Bar */}
      <div ref={newMenuRef} className="relative p-2.5 border-t border-sidebar-border flex items-center justify-between gap-1.5">
        <button
          onClick={() => setNewMenuOpen(!newMenuOpen)}
          className="flex-1 flex items-center gap-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-[#242424] dark:hover:bg-[#2d2d2d] border border-border text-foreground px-3 py-2 rounded-xl text-xs font-semibold transition shadow-sm group"
        >
          <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400 fill-purple-500/20 group-hover:rotate-12 transition-transform" />
          <span className="truncate">New</span>
          <span className="text-xs text-muted-foreground ml-auto font-mono">ctrl+o</span>
        </button>

        {/* New Item Popup Menu */}
        {newMenuOpen && (
          <div className="absolute bottom-14 left-2.5 right-2.5 bg-popover border border-border rounded-xl shadow-2xl p-1.5 z-50 text-popover-foreground animate-in fade-in slide-in-from-bottom-2 duration-150">
            <button
              onClick={() => {
                setNewMenuOpen(false);
                handleNewPage();
              }}
              disabled={isCreating}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-accent hover:text-accent-foreground transition text-left font-medium disabled:opacity-50"
            >
              <FileText className="h-4 w-4 text-muted-foreground" />
              <div>
                <div>Page</div>
                <div className="text-xs text-muted-foreground font-normal">Create a new blank page</div>
              </div>
            </button>
            <button
              onClick={() => {
                setNewMenuOpen(false);
                toggleAi();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-accent hover:text-purple-600 dark:hover:text-purple-300 transition text-left font-medium"
            >
              <Sparkles className="h-4 w-4 text-purple-500" />
              <div>
                <div>Chat</div>
                <div className="text-xs text-muted-foreground font-normal">Open Notion AI assistant</div>
              </div>
            </button>
            <button
              onClick={() => { setNewMenuOpen(false); handleNewMeetingNote(); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-accent hover:text-blue-500 dark:hover:text-blue-300 transition text-left font-medium"
            >
              <Mic className="h-4 w-4 text-blue-500" />
              <div>
                <div>AI Meeting Note</div>
                <div className="text-xs text-muted-foreground font-normal">Record meeting with microphone</div>
              </div>
            </button>
          </div>
        )}

        <button
          onClick={handleNewPage}
          disabled={isCreating}
          className="h-9 w-9 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-[#242424] dark:hover:bg-[#2d2d2d] border border-border flex items-center justify-center text-foreground transition shrink-0 shadow-sm disabled:opacity-50"
          title="New page"
        >
          <SquarePen className="h-4 w-4" />
        </button>
      </div>

      <PricingModal
        isOpen={showPricing}
        onClose={() => setShowPricing(false)}
      />

      <ConfirmModal
        isOpen={!!deleteTargetId}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={performDeletePage}
        title="Delete page?"
        description="This page will be moved to Trash. You can restore it anytime."
        confirmText="Delete"
      />

      <RenameModal
        isOpen={!!renameModalPage}
        onClose={() => setRenameModalPage(null)}
        currentTitle={renameModalPage?.title || ""}
        onSave={async (newTitle) => {
          if (!renameModalPage) return;
          try {
            await updatePage(renameModalPage._id, { title: newTitle });
            await loadPages();
            window.dispatchEvent(
              new CustomEvent("page-updated", { detail: { title: newTitle, updatedAt: new Date() } })
            );
            toast.success("Page renamed");
          } catch (err) {
            toast.error("Failed to rename page");
            console.error(err);
          }
        }}
      />
    </aside>
  );
}

