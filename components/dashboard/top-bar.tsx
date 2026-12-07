"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import Link from "next/link";
import { updatePage, getPages, type PageBlock } from "@/lib/actions/pages";
import {
  Lock,
  ChevronDown,
  Link as LinkIcon,
  Star,
  MoreHorizontal,
  Check,
  Sidebar as SidebarIcon,
  Globe,
  Users,
  Trash2,
  SquarePen,
  FileDown,
  Printer,
  Upload,
  History as HistoryIcon,
  MessageSquare,
  Bell,
} from "lucide-react";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { ImportModal } from "@/components/dashboard/modals/import-modal";
import { HistoryModal } from "@/components/dashboard/modals/history-modal";
import { ShareModal } from "@/components/dashboard/modals/share-modal";
import { NotificationsPopover } from "@/components/dashboard/notifications-popover";
import { CommentsPanel } from "@/components/dashboard/editor/CommentsPanel";
import { LivePresenceBar } from "@/components/dashboard/editor/LivePresenceBar";
import { AnimatedBotLogo } from "@/components/dashboard/animated-bot-logo";
import { useWorkspaceStore } from "@/store/workspace-store";
import { blocksToMarkdown, downloadMarkdownFile, exportToPdfPrint } from "@/lib/export-import";


function formatRelativeTime(dateInput?: string | Date | null): string {
  if (!dateInput) return "Edited just now";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "Edited just now";
  const now = new Date();
  const diffInSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));

  if (diffInSeconds < 30) return "Edited just now";
  if (diffInSeconds < 60) return `Edited ${diffInSeconds}s ago`;
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `Edited ${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `Edited ${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) return `Edited ${diffInDays}d ago`;
  if (diffInDays < 365) {
    const diffInMonths = Math.floor(diffInDays / 30);
    return `Edited ${diffInMonths}mo ago`;
  }
  const diffInYears = Math.floor(diffInDays / 365);
  return `Edited ${diffInYears}y ago`;
}

interface TopBarProps {
  pageId?: string;
}

export function TopBar({ pageId }: TopBarProps) {
  const {
    activePage, setActivePage,
    toggleAi, isAiOpen,
    toggleSidebar,
    setDeleteTargetId,
    refreshPages,
  } = useWorkspaceStore();
  const activeTitle = activePage.title;
  const updatedAt = activePage.updatedAt;
  const blocks: PageBlock[] = activePage.blocks ?? [];
  const [isStarred, setIsStarred] = useState(Boolean(activePage.isStarred));
  const [copied, setCopied] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [permission, setPermission] = useState<"Private" | "Workspace" | "Public">(
    activePage.permission ?? "Private"
  );
  const [showPermissionDropdown, setShowPermissionDropdown] = useState(false);
  const [lastEdited, setLastEdited] = useState<string | Date | null>(updatedAt || null);
  const [isRenamingTitle, setIsRenamingTitle] = useState(false);
  const [renameTitleValue, setRenameTitleValue] = useState(activeTitle);

  // Modals state
  const [showImportModal, setShowImportModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showCommentsPanel, setShowCommentsPanel] = useState(false);

  const [breadcrumbs, setBreadcrumbs] = useState<{ id: string; title: string }[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { notifications?: Array<{ isRead?: boolean }> } | null) => {
        if (!cancelled && data?.notifications) {
          setUnreadCount(data.notifications.filter((n) => !n.isRead).length);
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [showNotifications]);

  useEffect(() => {
    queueMicrotask(() => setIsStarred(Boolean(activePage.isStarred)));
  }, [activePage.isStarred]);

  useEffect(() => {
    queueMicrotask(() => setPermission(activePage.permission ?? "Private"));
  }, [activePage.permission]);

  useEffect(() => {
    if (!pageId) {
      queueMicrotask(() => setBreadcrumbs([]));
      return;
    }
    let cancelled = false;
    getPages()
      .then((allPages) => {
        if (cancelled) return;
        const byId = new Map(allPages.map((p) => [p._id, p]));
        const chain: { id: string; title: string }[] = [];
        const visited = new Set<string>([pageId]);
        let curParentId = activePage.parentPageId ?? byId.get(pageId)?.parentPageId;
        while (curParentId && !visited.has(curParentId)) {
          visited.add(curParentId);
          const parent = byId.get(curParentId);
          if (!parent) break;
          chain.unshift({ id: parent._id, title: parent.title || "Untitled" });
          curParentId = parent.parentPageId;
        }
        setBreadcrumbs(chain);
      })
      .catch(() => {
        if (!cancelled) setBreadcrumbs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [pageId, activePage.parentPageId]);

  useEffect(() => {
    queueMicrotask(() => setLastEdited(updatedAt || null));
  }, [updatedAt]);

  useEffect(() => {
    // Sync title value when store's active page changes
    queueMicrotask(() => setRenameTitleValue(activePage.title));
  }, [activePage.title]);

  // Listen for the sidebar "Invite collaborator" button to open this Share modal
  useEffect(() => {
    const handler = () => setShowShareModal(true);
    window.addEventListener("open-share-modal", handler);
    return () => window.removeEventListener("open-share-modal", handler);
  }, []);

  async function handleFinishTitleRename() {
    setIsRenamingTitle(false);
    if (!pageId) return;
    const title = renameTitleValue.trim() || "Untitled";
    try {
      await updatePage(pageId, { title });
      setActivePage({ title, updatedAt: new Date() }); refreshPages();
      toast.success("Page title updated");
    } catch (err) {
      toast.error("Failed to update page title");
      console.error(err);
    }
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    toast.success("Page link copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  }

  function handleExportMarkdown() {
    setShowMoreMenu(false);
    const md = blocksToMarkdown(activeTitle, blocks);
    downloadMarkdownFile(activeTitle || "notion-export", md);
    toast.success("Exported page as Markdown");
  }

  function handleExportPdf() {
    setShowMoreMenu(false);
    exportToPdfPrint(activeTitle, blocks);
  }

  return (
    <>
      <header className="h-11 border-b border-border bg-background px-3 flex items-center justify-between text-xs text-muted-foreground select-none shrink-0 font-sans">
        {/* Left section: Sidebar toggle & Breadcrumbs */}
        <div className="flex items-center gap-2 overflow-hidden">
          {toggleSidebar && (
            <button
              onClick={toggleSidebar}
              className="p-1 rounded-md hover:bg-neutral-200 dark:hover:bg-[#252525] text-neutral-600 dark:text-[#9b9b9b] hover:text-neutral-900 dark:hover:text-white transition md:hidden"
              title="Toggle Sidebar"
            >
              <SidebarIcon className="h-4 w-4" />
            </button>
          )}

          <div className="flex items-center gap-1.5 font-medium text-foreground truncate">
            {breadcrumbs.map((crumb) => (
              <div key={crumb.id} className="flex items-center gap-1 shrink-0">
                <Link
                  href={`/dashboard/${crumb.id}`}
                  className="text-muted-foreground hover:text-foreground transition truncate max-w-[110px] font-normal"
                >
                  {crumb.title}
                </Link>
                <span className="text-muted-foreground/30 font-normal">/</span>
              </div>
            ))}
            {isRenamingTitle ? (
              <input
                autoFocus
                value={renameTitleValue}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setRenameTitleValue(e.target.value)}
                onBlur={() => void handleFinishTitleRename()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                  if (e.key === "Escape") {
                    setIsRenamingTitle(false);
                    setRenameTitleValue(activeTitle);
                  }
                }}
                className="min-w-[120px] max-w-[200px] bg-background border border-primary rounded px-1.5 py-0.5 text-xs outline-none font-semibold text-foreground shadow-sm"
              />
            ) : (
              <div className="flex items-center gap-1 group/title">
                <span
                  className="hover:text-foreground/80 transition cursor-pointer truncate font-semibold"
                  onDoubleClick={() => {
                    if (pageId) {
                      setRenameTitleValue(activeTitle);
                      setIsRenamingTitle(true);
                    }
                  }}
                  title="Double-click to rename"
                >
                  {activeTitle}
                </span>
                {pageId && (
                  <button
                    onClick={() => {
                      setRenameTitleValue(activeTitle);
                      setIsRenamingTitle(true);
                    }}
                    className="opacity-0 group-hover/title:opacity-100 p-0.5 hover:bg-accent rounded text-muted-foreground transition"
                    title="Rename page"
                  >
                    <SquarePen className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* Permission Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowPermissionDropdown(!showPermissionDropdown)}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:bg-neutral-200 dark:hover:bg-[#252525] hover:text-foreground px-1.5 py-0.5 rounded transition"
              >
                <Lock className="h-3 w-3" />
                <span>{permission}</span>
                <ChevronDown className="h-3 w-3" />
              </button>

              {showPermissionDropdown && (
                <div className="absolute left-0 top-full mt-1 w-44 bg-popover border border-border rounded-xl shadow-2xl p-1 z-50 text-xs text-popover-foreground">
                  <button
                    onClick={async () => {
                      setPermission("Private");
                      setShowPermissionDropdown(false);
                      if (pageId) {
                        try {
                          await updatePage(pageId, { permission: "Private" });
                          setActivePage({ permission: "Private" });
                          refreshPages();
                          toast.success("Page set to Private");
                        } catch { toast.error("Failed to update permission"); }
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-accent text-left transition"
                  >
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Private</span>
                  </button>
                  <button
                    onClick={async () => {
                      setPermission("Workspace");
                      setShowPermissionDropdown(false);
                      if (pageId) {
                        try {
                          await updatePage(pageId, { permission: "Workspace" });
                          setActivePage({ permission: "Workspace" });
                          refreshPages();
                          toast.success("Page shared with Workspace");
                        } catch { toast.error("Failed to update permission"); }
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-accent text-left transition"
                  >
                    <Users className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Workspace</span>
                  </button>
                  <button
                    onClick={async () => {
                      setPermission("Public");
                      setShowPermissionDropdown(false);
                      if (pageId) {
                        try {
                          await updatePage(pageId, { permission: "Public" });
                          setActivePage({ permission: "Public" });
                          refreshPages();
                          toast.success("Page published to Public Web");
                        } catch { toast.error("Failed to update permission"); }
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-accent text-left transition"
                  >
                    <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Public Web</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right section: Metadata & Page Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Live Collaboration Presence Bar */}
          <LivePresenceBar pageId={pageId} />

          <span className="hidden sm:inline-block text-[11px] text-muted-foreground mr-1">
            {formatRelativeTime(lastEdited)}
          </span>

          {/* Notifications Bell */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className={`p-1.5 rounded-md hover:bg-neutral-200 dark:hover:bg-[#252525] transition relative ${showNotifications ? "text-primary bg-primary/10" : "text-muted-foreground"
                }`}
              title="Notifications & Activity"
            >
              <Bell className="h-3.5 w-3.5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-blue-500" />
              )}
            </button>
            <NotificationsPopover
              isOpen={showNotifications}
              onClose={() => setShowNotifications(false)}
            />
          </div>

          {/* Comments Panel Button */}
          <button
            onClick={() => setShowCommentsPanel(!showCommentsPanel)}
            className={`p-1.5 rounded-md hover:bg-neutral-200 dark:hover:bg-[#252525] transition ${showCommentsPanel ? "text-primary bg-primary/10" : "text-muted-foreground"
              }`}
            title="Comments & Mentions"
          >
            <MessageSquare className="h-3.5 w-3.5" />
          </button>

          {/* Version History Button */}
          {pageId && (
            <button
              onClick={() => setShowHistoryModal(true)}
              className="p-1.5 rounded-md hover:bg-neutral-200 dark:hover:bg-[#252525] hover:text-foreground transition text-muted-foreground"
              title="Page Revision History"
            >
              <HistoryIcon className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Share Button */}
          <button
            onClick={() => setShowShareModal(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2383e2] hover:bg-[#1a73d8] text-white transition text-xs font-semibold shadow-xs"
          >
            <Users className="h-3 w-3" />
            <span>Share</span>
          </button>

          {/* Link Button */}
          <button
            onClick={handleCopyLink}
            className="p-1.5 rounded-md hover:bg-neutral-200 dark:hover:bg-[#252525] hover:text-foreground transition text-muted-foreground"
            title="Copy link"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <LinkIcon className="h-3.5 w-3.5" />
            )}
          </button>

          {/* Favorite / Star */}
          <button
            onClick={async () => {
              if (!pageId) return;
              const nextStarred = !isStarred;
              setIsStarred(nextStarred);
              try {
                await updatePage(pageId, { isStarred: nextStarred });
                setActivePage({ isStarred: nextStarred });
                refreshPages();
                toast.success(nextStarred ? "Added to Starred" : "Removed from Starred");
              } catch {
                setIsStarred(!nextStarred);
                toast.error("Failed to update favorite status");
              }
            }}
            className="p-1.5 rounded-md hover:bg-neutral-200 dark:hover:bg-[#252525] hover:text-foreground transition text-muted-foreground cursor-pointer"
            title={isStarred ? "Remove from Starred" : "Add to Starred"}
          >
            <Star
              className={`h-3.5 w-3.5 transition-colors ${isStarred ? "fill-amber-500 text-amber-500 font-bold" : ""
                }`}
            />
          </button>

          {/* More Options */}
          <div className="relative">
            <button
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="p-1.5 rounded-md hover:bg-neutral-200 dark:hover:bg-[#252525] hover:text-foreground transition text-muted-foreground"
              title="More options"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>

            {showMoreMenu && (
              <div className="absolute right-0 top-full mt-1 w-48 bg-popover border border-border rounded-xl shadow-2xl p-1 z-50 text-xs text-popover-foreground">
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowImportModal(true);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-accent text-left transition"
                >
                  <Upload className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Import Markdown</span>
                </button>
                <button
                  onClick={handleExportMarkdown}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-accent text-left transition"
                >
                  <FileDown className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Export as Markdown</span>
                </button>
                <button
                  onClick={handleExportPdf}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-accent text-left transition"
                >
                  <Printer className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>Export / Print PDF</span>
                </button>
                <div className="h-[1px] bg-border my-1" />
                {pageId && setDeleteTargetId ? (
                  <button
                    onClick={() => {
                      setShowMoreMenu(false);
                      setDeleteTargetId(pageId);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 transition text-left"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete page</span>
                  </button>
                ) : null}
              </div>
            )}
          </div>

          {/* Theme Toggle option */}
          <div className="h-7 w-[1px] bg-border mx-1" />
          <ThemeToggle />
          <div className="h-7 w-[1px] bg-border mx-1" />

          {/* Notion Agent Toggle Button */}
          <button
            onClick={toggleAi}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition ml-1 ${isAiOpen
              ? "bg-white/15 border border-white/20 text-white"
              : "hover:bg-neutral-200 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
              }`}
            title="Toggle Notion Agent Side Panel"
          >
            <AnimatedBotLogo size="xs" />
            <span className="hidden sm:inline">Notion Agent</span>
          </button>
        </div>
      </header>

      {/* Modals & Slideouts */}
      <ImportModal isOpen={showImportModal} onClose={() => setShowImportModal(false)} />
      <HistoryModal
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        pageId={pageId}
        currentTitle={activeTitle}
        currentBlocks={blocks}
      />
      <ShareModal isOpen={showShareModal} onClose={() => setShowShareModal(false)} pageId={pageId} activeTitle={activeTitle} />
      {showCommentsPanel && (
        <div className="fixed right-0 top-11 bottom-0 z-40">
          <CommentsPanel isOpen={showCommentsPanel} onClose={() => setShowCommentsPanel(false)} pageId={pageId} />
        </div>
      )}
    </>
  );
}


