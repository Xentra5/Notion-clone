"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import dynamic from "next/dynamic";
import { PageCoverBanner } from "./PageCoverBanner";

const MeetingNoteView = dynamic(
  () => import("./MeetingNoteView").then((m) => m.MeetingNoteView),
  { ssr: false }
);
import { RemoteCursorOverlay } from "./RemoteCursorOverlay";
import { BlockItem } from "./BlockItem";
import {
  SlashCommandMenu,
  SLASH_ITEMS,
  getDefaultText,
  type SlashMenuItem,
} from "./SlashCommandMenu";
import { EditorHeader } from "./EditorHeader";
import { PageIcon } from "../page-icon";
import { useAutosave } from "@/hooks/use-autosave";
import { useCollaboration } from "@/hooks/use-collaboration";
import { useWorkspaceStore, workspaceStore } from "@/store/workspace-store";
import { updatePage, deletePage, type Page } from "@/lib/actions/pages";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { checklistItemToPageBlock, type ChecklistItem, type BlockType, type KanbanColumn } from "@/hooks/use-pages";
import { parseMarkdownToBlocks } from "@/lib/markdown-blocks";
import { InlineAiSelectionMenu, type InlineFormatCommand } from "./InlineAiSelectionMenu";
import { InlineAiGenerator } from "./InlineAiGenerator";
import { useGhostwriter } from "@/hooks/use-ghostwriter";
import {
  computeDocumentStats,
  getPageFontClassName,
  normalizePageFont,
  sanitizeInlineHtml,
  stripInlineHtml,
  type PageFont,
} from "@/lib/editor-utils";
import { isSafeHref } from "@/lib/agent-formatting";
import {
  Plus,
  FileText,
  ChevronRight,
  Trash2,
} from "lucide-react";

export interface EditorProps {
  activeTitle: string;
  pageId?: string;
  initialBlocks?: ChecklistItem[];
  initialCoverImage?: string;
  initialIcon?: string;
  initialFont?: PageFont;
  initialVersion?: number;
  isAiMeetingNote?: boolean;
  childPages?: Page[];
  onUserEdit?: () => void;
  onSelectSubPage: (blockId: string, subPageId?: string, title?: string) => void;
}

function makeBlock(type: BlockType = "paragraph", text = ""): ChecklistItem {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type,
    text,
    checked: false,
  };
}

// ── Main Editor ───────────────────────────────────────────────────────────────
export function Editor({ activeTitle, pageId, initialBlocks, initialCoverImage, initialIcon, initialFont, initialVersion, isAiMeetingNote, childPages, onUserEdit, onSelectSubPage }: EditorProps) {
  const router = useRouter();
  const [pageEmoji, setPageEmoji] = useState(initialIcon || "📄");
  const [pageFont, setPageFont] = useState<PageFont>(() => normalizePageFont(initialFont));
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [currentTitle, setCurrentTitle] = useState(activeTitle);
  const [coverUrl, setCoverUrl] = useState<string | undefined>(initialCoverImage);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [items, setItems] = useState<ChecklistItem[]>(() =>
    initialBlocks && initialBlocks.length > 0 ? initialBlocks : [makeBlock("paragraph")]
  );
  const itemsRef = useRef<ChecklistItem[]>(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "idle" | "error">("idle");

  const { collaborators, remoteCursors, broadcastBlockFocus } = useCollaboration({ pageId });

  // Sync real-time collaborators to the central workspace store for LivePresenceBar
  const setStoreCollaborators = useWorkspaceStore((s) => s.setCollaborators);
  useEffect(() => {
    setStoreCollaborators(collaborators);
  }, [collaborators, setStoreCollaborators]);

  // Real-time text selection for inline AI floating menu
  const [selectedText, setSelectedText] = useState("");
  const [selectionRect, setSelectionRect] = useState<DOMRect | null>(null);
  const [activeAiGeneratorBlockId, setActiveAiGeneratorBlockId] = useState<string | null>(null);

  useEffect(() => {
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      const container = document.getElementById("editor-page-container");
      if (!sel || sel.isCollapsed || !sel.rangeCount || !container) {
        setSelectedText("");
        setSelectionRect(null);
        return;
      }
      const anchorInEditor = sel.anchorNode ? container.contains(sel.anchorNode) : false;
      if (!anchorInEditor) {
        setSelectedText("");
        setSelectionRect(null);
        return;
      }
      const text = sel.toString().trim();
      if (text.length >= 2) {
        try {
          const range = sel.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          if (rect && (rect.width > 0 || rect.height > 0)) {
            setSelectedText(text);
            setSelectionRect(rect);
            return;
          }
        } catch {
          // ignore selection errors
        }
      }
      setSelectedText("");
      setSelectionRect(null);
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    return () => document.removeEventListener("selectionchange", handleSelectionChange);
  }, []);

  const handleAutosaveConflict = useCallback(
    (info: { currentVersion: number; message: string }) => {
      toast.error(info.message, {
        duration: 8000,
        action: {
          label: "Reload",
          onClick: () => window.location.reload(),
        },
      });
    },
    []
  );

  const { scheduleAutosave, immediatelySave, cancelAutosave, retryAutosave, markDirty: markAutosaveDirty } = useAutosave({
    pageId,
    initialVersion: initialVersion ?? 1,
    onStatusChange: setSaveStatus,
    onConflict: handleAutosaveConflict,
  });

  const markDirty = useCallback(() => {
    markAutosaveDirty();
    onUserEdit?.();
  }, [markAutosaveDirty, onUserEdit]);

  // Always mark dirty whenever a user interaction mutates editor blocks
  const commitItems = useCallback(
    (updater: ChecklistItem[] | ((prev: ChecklistItem[]) => ChecklistItem[])) => {
      markDirty();
      setItems(updater);
    },
    [markDirty]
  );

  // Keep TopBar export & diff blocks synchronized with live editor blocks
  useEffect(() => {
    if (!pageId) return;
    const timer = setTimeout(() => {
      workspaceStore.getState().setActivePage({
        blocks: items.map(checklistItemToPageBlock) as never,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [pageId, items]);

  useEffect(() => {
    if (initialIcon) setPageEmoji(initialIcon);
  }, [initialIcon]);

  useEffect(() => {
    if (initialFont) setPageFont(normalizePageFont(initialFont));
  }, [initialFont]);

  const handleFontChange = useCallback(
    async (nextFont: PageFont) => {
      markDirty();
      setPageFont(nextFont);
      if (!pageId) return;
      try {
        await updatePage(pageId, { font: nextFont });
        window.dispatchEvent(
          new CustomEvent("page-updated", { detail: { font: nextFont, updatedAt: new Date() } })
        );
      } catch (err) {
        console.error("Failed to update page font:", err);
      }
    },
    [pageId, markDirty]
  );

  const handleEmojiChange = useCallback(
    async (newEmoji: string) => {
      markDirty();
      setPageEmoji(newEmoji);
      setShowEmojiPicker(false);
      if (!pageId) return;
      try {
        await updatePage(pageId, { icon: newEmoji });
        window.dispatchEvent(
          new CustomEvent("page-updated", { detail: { icon: newEmoji, updatedAt: new Date() } })
        );
      } catch (err) {
        console.error("Failed to update page icon:", err);
      }
    },
    [pageId, markDirty]
  );

  // Slash command menu
  const [slash, setSlash] = useState<{ blockId: string; query: string; open: boolean }>({ blockId: "", query: "", open: false });
  const [slashIdx, setSlashIdx] = useState(0);

  const blockRefs = useRef<Map<string, HTMLElement>>(new Map());
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const titleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasMounted = useRef(false);
  // Keep a ref in sync with currentTitle so event handlers always see the latest value
  const currentTitleRef = useRef(activeTitle);
  useEffect(() => { currentTitleRef.current = currentTitle; }, [currentTitle]);

  const handleTitleChange = useCallback((newTitle: string) => {
    setCurrentTitle(newTitle);
    markDirty();
    if (!pageId) return;

    if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
    titleTimerRef.current = setTimeout(async () => {
      const finalTitle = newTitle.trim() || "Untitled";
      try {
        await updatePage(pageId, { title: finalTitle });
        window.dispatchEvent(
          new CustomEvent("page-updated", { detail: { title: finalTitle, updatedAt: new Date() } })
        );
      } catch (err) {
        console.error("Title save error:", err);
      }
    }, 300);
  }, [pageId]);

  const handleTitleBlur = useCallback(async () => {
    if (!pageId) return;
    if (titleTimerRef.current) clearTimeout(titleTimerRef.current);
    cancelAutosave();
    const title = currentTitle.trim() || "Untitled";
    try {
      immediatelySave(title, items);
      window.dispatchEvent(
        new CustomEvent("page-updated", { detail: { title, updatedAt: new Date() } })
      );
    } catch (error) {
      console.error("Title save failed:", error);
    }
  }, [pageId, cancelAutosave, currentTitle, immediatelySave, items]);

  // Helper to extract clean plain-text representation of all blocks in the editor
  const getPagePlainText = useCallback(() => {
    const lines: string[] = [];
    if (currentTitle && currentTitle.trim()) {
      lines.push(`# ${currentTitle.trim()}`);
    }
    for (const item of items) {
      if (!item) continue;
      const plainText = stripInlineHtml(item.text || "");
      if (item.type === "heading1") {
        if (plainText) lines.push(`\n# ${plainText}`);
      } else if (item.type === "heading2") {
        if (plainText) lines.push(`\n## ${plainText}`);
      } else if (item.type === "heading3" || item.type === "heading4" || item.type === "heading") {
        if (plainText) lines.push(`\n### ${plainText}`);
      } else if (item.type === "bullet") {
        if (plainText) lines.push(`• ${plainText}`);
      } else if (item.type === "numbered") {
        if (plainText) lines.push(`- ${plainText}`);
      } else if (item.type === "todo") {
        if (plainText) lines.push(`[${item.checked ? "x" : " "}] ${plainText}`);
      } else if (item.type === "quote") {
        if (plainText) lines.push(`> ${plainText}`);
      } else if (item.type === "callout") {
        if (plainText) lines.push(`💡 ${plainText}`);
      } else if (item.type === "toggle") {
        if (plainText) lines.push(`▶ ${plainText}${item.toggleChildren ? `\n  ${item.toggleChildren}` : ""}`);
      } else if (item.type === "code") {
        if (item.text?.trim()) lines.push(`\`\`\`${item.codeLanguage || ""}\n${item.text.trim()}\n\`\`\``);
      } else if (item.type === "math") {
        const latex = (item.mermaidCode || item.text || "").trim();
        if (latex) lines.push(`$$\n${latex}\n$$`);
      } else if (item.type === "table" && item.tableData && item.tableData.length > 0) {
        const tableStr = item.tableData.map(row => row.join(" | ")).join("\n");
        if (tableStr.trim()) lines.push(`\n[Table]\n${tableStr}`);
      } else if (item.type === "page" || item.type === "link_to_page") {
        if (plainText) lines.push(`📄 Sub-page: ${plainText}`);
      } else {
        if (plainText) lines.push(plainText);
      }
    }
    return lines.join("\n").trim();
  }, [currentTitle, items]);

  // Debounced active page context generation — avoids document-wide string loops on every keystroke
  useEffect(() => {
    if (typeof window === "undefined") return;
    const timer = setTimeout(() => {
      (window as any).__ACTIVE_PAGE_CONTEXT__ = {
        pageId: pageId || "workspace-home",
        title: currentTitle || "Untitled",
        content: getPagePlainText(),
        updatedAt: Date.now(),
      };
    }, 1000);
    return () => clearTimeout(timer);
  }, [pageId, currentTitle, items, getPagePlainText]);

  useEffect(() => {
    const handleAiAppend = (e: Event) => {
      const detail = (e as CustomEvent<{ text: string; type?: BlockType; language?: string }>).detail;
      if (detail && detail.text) {
        let newBlocks: ChecklistItem[] = [];

        if (detail.type === "code") {
          const codeBlock = makeBlock("code", detail.text);
          if (detail.language) codeBlock.codeLanguage = detail.language;
          newBlocks = [codeBlock];
        } else if (detail.type === "kanban") {
          newBlocks = [makeBlock("kanban", detail.text)];
        } else if (detail.type === "table") {
          newBlocks = [makeBlock("table", detail.text)];
        } else {
          // Parse rich markdown (headings, bullets, numbered lists, todos, code, quotes, paragraphs)
          newBlocks = parseMarkdownToBlocks(detail.text, detail.type, detail.language);
        }

        if (newBlocks.length === 0) {
          newBlocks = [makeBlock(detail.type || "paragraph", detail.text)];
        }

        const currentItems = itemsRef.current;
        const firstBlock = currentItems[0];
        const isInitialEmpty =
          currentItems.length === 1 &&
          (!firstBlock.type || firstBlock.type === "paragraph") &&
          (!firstBlock.text || !firstBlock.text.trim()) &&
          !firstBlock.mermaidCode &&
          !firstBlock.whiteboardData &&
          !firstBlock.url;
        const nextItems = isInitialEmpty ? newBlocks : [...currentItems, ...newBlocks];

        setItems(nextItems);
        itemsRef.current = nextItems;

        markDirty();
        const activeTitleToSave = currentTitleRef.current || "Untitled";
        immediatelySave(activeTitleToSave, nextItems);
      }
    };
    window.addEventListener("ai-append-block", handleAiAppend);
    return () => window.removeEventListener("ai-append-block", handleAiAppend);
  }, [immediatelySave, markDirty]);

  const handleCoverChange = useCallback(
    async (newCoverUrl?: string) => {
      markDirty();
      setCoverUrl(newCoverUrl);
      if (!pageId) return;
      try {
        await updatePage(pageId, { coverImage: newCoverUrl || "" });
      } catch (err) {
        console.error("Failed to update cover image:", err);
      }
    },
    [pageId, markDirty]
  );

  // Active block focus clears on unmount or blur
  useEffect(() => {
    return () => {
      broadcastBlockFocus(undefined);
    };
  }, [broadcastBlockFocus]);

  // Sync when navigating to a new page — only fires on pageId change.
  // activeTitle, initialBlocks, initialCoverImage are intentionally omitted:
  // they are *seed* values that should only apply on navigation, not on every
  // autosave cycle (which would reset the entire editor and cause a blink).
  useEffect(() => {
    setCurrentTitle(activeTitle);
    setCoverUrl(initialCoverImage);
    setItems(initialBlocks && initialBlocks.length > 0 ? initialBlocks : [makeBlock("paragraph")]);
    setShowEmojiPicker(false);
    setSlash({ blockId: "", query: "", open: false });
    setFocusedId(null);
    hasMounted.current = false;
  }, [pageId]);

  // Auto-resize title textarea
  useEffect(() => {
    const ta = titleRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight}px`;
  }, [currentTitle]);

  // Autosave
  useEffect(() => {
    if (!hasMounted.current) { hasMounted.current = true; return; }
    scheduleAutosave(currentTitle, items);
    return cancelAutosave;
  }, [currentTitle, items, scheduleAutosave, cancelAutosave]);

  const registerRef = useCallback((id: string, el: HTMLElement | null) => {
    if (el) blockRefs.current.set(id, el);
    else blockRefs.current.delete(id);
  }, []);

  const focusBlock = useCallback((id: string, atEnd = false) => {
    setFocusedId(id);
    broadcastBlockFocus(id);
    requestAnimationFrame(() => {
      const el = blockRefs.current.get(id);
      if (!el) return;
      el.focus();
      if (atEnd) {
        const r = document.createRange();
        r.selectNodeContents(el);
        r.collapse(false);
        const s = window.getSelection();
        s?.removeAllRanges();
        s?.addRange(r);
      }
    });
  }, [broadcastBlockFocus]);

  const subPageRenameTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const updateText = useCallback((id: string, text: string) => {
    markDirty();
    const currentBlock = itemsRef.current.find((b) => b.id === id);
    if (currentBlock && (currentBlock.type === "page" || currentBlock.type === "link_to_page") && currentBlock.subPageId) {
      const subId = currentBlock.subPageId;
      const existingTimer = subPageRenameTimersRef.current.get(subId);
      if (existingTimer) clearTimeout(existingTimer);
      subPageRenameTimersRef.current.set(
        subId,
        setTimeout(() => {
          subPageRenameTimersRef.current.delete(subId);
          updatePage(subId, { title: text.trim() || "Untitled" })
            .then((updated) => {
              window.dispatchEvent(new CustomEvent("page-updated", { detail: updated }));
            })
            .catch(() => {});
        }, 300)
      );
    }

    setItems((prev) => {
      const block = prev.find((b) => b.id === id);
      if (!block) return prev;

      // Auto-formatting markdown shortcuts when typing in a paragraph block
      if (block.type === "paragraph" || !block.type) {
        // Heading 1 (# )
        if (text === "# " || text.startsWith("# ")) {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "heading1", text: text.replace(/^#\s*/, "") } : b
          );
        }
        // Heading 2 (## )
        if (text === "## " || text.startsWith("## ")) {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "heading2", text: text.replace(/^##\s*/, "") } : b
          );
        }
        // Heading 3 (### )
        if (text === "### " || text.startsWith("### ")) {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "heading3", text: text.replace(/^###\s*/, "") } : b
          );
        }
        // Bullet (- , * , + )
        if (text === "- " || text === "* " || text === "+ " || text.startsWith("- ") || text.startsWith("* ") || text.startsWith("+ ")) {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "bullet", text: text.replace(/^[-*+]\s*/, "") } : b
          );
        }
        // Numbered (1. )
        if (/^\d+[\.\)]\s+/.test(text)) {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "numbered", text: text.replace(/^\d+[\.\)]\s*/, "") } : b
          );
        }
        // To-do ([] or [ ])
        if (text === "[] " || text === "[ ] " || text.startsWith("[] ") || text.startsWith("[ ] ")) {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "todo", text: text.replace(/^\[ ?\]\s*/, ""), checked: false } : b
          );
        }
        // Quote (> )
        if (text === "> " || text.startsWith("> ")) {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "quote", text: text.replace(/^>\s*/, "") } : b
          );
        }
        // Divider (--- or ***)
        if (text === "---" || text === "***") {
          const nextBlock = makeBlock("paragraph", "");
          const idx = prev.findIndex((b) => b.id === id);
          const next = [...prev];
          next.splice(idx, 1, { ...block, type: "divider", text: "" }, nextBlock);
          setTimeout(() => focusBlock(nextBlock.id), 50);
          return next;
        }
        // Code (```)
        if (text === "```") {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "code", text: "", codeLanguage: "javascript" } : b
          );
        }
        // Math Equation ($$)
        if (text === "$$") {
          return prev.map((b) =>
            b.id === id ? { ...b, type: "math", text: "", mermaidCode: "" } : b
          );
        }
      }

      return prev.map((b) => (b.id === id ? { ...b, text } : b));
    });
  }, [focusBlock]);

  const handlePaste = useCallback((e: React.ClipboardEvent, id: string) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text) return;

    // Check if the pasted text has multiple lines or markdown structures
    const hasMultipleLines = text.includes("\n");
    const hasMarkdown = /^#+\s+|^\s*[-*+•]\s+|^\s*\d+[\.\)]\s+|^\s*```|^\s*\$\$|^\s*\\\[|^\s*>\s+|^\s*\[[ xX]\]/m.test(text);

    if (hasMultipleLines || hasMarkdown) {
      e.preventDefault();
      const parsedBlocks = parseMarkdownToBlocks(text);
      if (parsedBlocks.length === 0) return;

      markDirty();
      setItems((prev) => {
        const idx = prev.findIndex((b) => b.id === id);
        if (idx < 0) return [...prev, ...parsedBlocks];

        const currentBlock = prev[idx];
        const next = [...prev];

        // If the current block is an empty paragraph, replace it
        if ((currentBlock.type === "paragraph" || !currentBlock.type) && !currentBlock.text.trim()) {
          next.splice(idx, 1, ...parsedBlocks);
        } else {
          next.splice(idx + 1, 0, ...parsedBlocks);
        }

        const activeTitleToSave = currentTitleRef.current || "Untitled";
        immediatelySave(activeTitleToSave, next);
        return next;
      });

      const lastParsed = parsedBlocks[parsedBlocks.length - 1];
      if (lastParsed) {
        setTimeout(() => focusBlock(lastParsed.id, true), 50);
      }
    }
  }, [immediatelySave, focusBlock, markDirty]);

  const updateLanguage = useCallback((id: string, codeLanguage: string) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, codeLanguage } : b));
  }, [commitItems]);

  const toggleCheck = useCallback((id: string) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, checked: !b.checked } : b));
  }, [commitItems]);

  const updateCalloutIcon = useCallback((id: string, calloutIcon: string) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, calloutIcon } : b));
  }, [commitItems]);

  const updateToggleChildren = useCallback((id: string, toggleChildren: string) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, toggleChildren } : b));
  }, [commitItems]);

  const updateTableData = useCallback((id: string, tableData: string[][]) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, tableData } : b));
  }, [commitItems]);

  const updateKanbanColumns = useCallback((id: string, kanbanColumns: KanbanColumn[]) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, kanbanColumns } : b));
  }, [commitItems]);

  const updateFile = useCallback((id: string, url: string, fileName: string, fileSize?: string) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, url, fileName, fileSize } : b));
  }, [commitItems]);

  const updateUrl = useCallback((id: string, url: string) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, url } : b));
  }, [commitItems]);

  const updateMermaidCode = useCallback((id: string, source: string) => {
    commitItems(prev =>
      prev.map(b =>
        b.id === id
          ? b.type === "math"
            ? { ...b, latex: source, mermaidCode: source }
            : { ...b, mermaidCode: source }
          : b
      )
    );
  }, [commitItems]);

  const updateWhiteboardData = useCallback((id: string, whiteboardData: string) => {
    commitItems(prev => prev.map(b => b.id === id ? { ...b, whiteboardData } : b));
  }, [commitItems]);

  const handleAddAfter = useCallback((id: string) => {
    const newBlock = makeBlock("paragraph");
    commitItems((p) => {
      const idx = p.findIndex((b) => b.id === id);
      const next = [...p];
      next.splice(idx + 1, 0, newBlock);
      return next;
    });
    setTimeout(() => focusBlock(newBlock.id), 0);
  }, [focusBlock, commitItems]);

  const handleDeleteBlock = useCallback((id: string) => {
    commitItems((p) => {
      if (p.length > 1) {
        const idx = p.findIndex((b) => b.id === id);
        const prev = p[idx - 1] ?? p[idx + 1];
        if (prev) setTimeout(() => focusBlock(prev.id, true), 0);
        return p.filter((b) => b.id !== id);
      } else {
        return [makeBlock("paragraph")];
      }
    });
  }, [focusBlock, commitItems]);

  const handleDeleteSubPage = useCallback(async (subPageId: string) => {
    try {
      await deletePage(subPageId);
      toast.success("Sub-page deleted");
      commitItems((prev) => prev.filter((b) => b.subPageId !== subPageId));
      window.dispatchEvent(new CustomEvent("page-deleted", { detail: { pageId: subPageId } }));
    } catch (err) {
      console.error("Failed to delete sub-page:", err);
      toast.error("Failed to delete sub-page");
    }
  }, [commitItems]);

  // Precomputed O(N) sequence number map for numbered lists
  const seqNumbers = useMemo(() => {
    const map = new Map<string, number>();
    let currentCount = 0;
    for (const b of items) {
      if (b.type === "numbered") {
        currentCount++;
        map.set(b.id, currentCount);
      } else {
        currentCount = 0;
      }
    }
    return map;
  }, [items]);

  const slashFiltered = slash.query
    ? SLASH_ITEMS.filter((s) => {
        const q = slash.query.toLowerCase().trim();
        return (
          s.label.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.type.toLowerCase().includes(q) ||
          (s.aliases && s.aliases.some((a) => a.toLowerCase().includes(q)))
        );
      })
    : SLASH_ITEMS;

  const applySlash = useCallback((itemOrType: BlockType | SlashMenuItem) => {
    const targetItem: SlashMenuItem | undefined =
      typeof itemOrType === "object"
        ? itemOrType
        : SLASH_ITEMS.find((s) => s.type === itemOrType);
    const type = typeof itemOrType === "string" ? itemOrType : itemOrType.type;
    const bid = slash.blockId;
    setSlash({ blockId: "", query: "", open: false });

    if (targetItem?.action === "ai_summary") {
      commitItems((prev) => prev.map((b) => (b.id === bid ? { ...b, text: "" } : b)));
      window.dispatchEvent(new CustomEvent("open-ai-summary"));
      window.dispatchEvent(
        new CustomEvent("trigger-ai-command", { detail: { prompt: "/summary" } })
      );
      return;
    }

    if (targetItem?.action === "ai_generate") {
      commitItems((prev) => prev.map((b) => (b.id === bid ? { ...b, text: "" } : b)));
      setActiveAiGeneratorBlockId(bid);
      return;
    }

    commitItems(prev => {
      const idx = prev.findIndex(b => b.id === bid);
      if (idx < 0) return prev;
      const next = [...prev];
      if (type === "divider") {
        next.splice(idx, 1, { ...prev[idx], type: "divider", text: "" }, makeBlock("paragraph"));
      } else {
        next[idx] = { ...prev[idx], type, text: getDefaultText(type) };
      }
      return next;
    });

    if (type === "page" || type === "link_to_page") {
      setTimeout(() => {
        onSelectSubPage(bid, undefined, "Untitled");
      }, 100);
    } else if (type === "whiteboard" || type === "mermaid" || type === "math" || type === "iframe_embed" || type === "kanban" || type === "divider") {
      // Non-text blocks — don't try to focus a contenteditable
    } else {
      setTimeout(() => focusBlock(bid, true), 0);
    }
  }, [slash.blockId, focusBlock, onSelectSubPage, commitItems]);

  const slashRef = useRef(slash);
  const slashFilteredRef = useRef(slashFiltered);
  const slashIdxRef = useRef(slashIdx);
  useEffect(() => {
    slashRef.current = slash;
    slashFilteredRef.current = slashFiltered;
    slashIdxRef.current = slashIdx;
  }, [slash, slashFiltered, slashIdx]);

  // ── Keyboard handler (uses refs so memoized BlockItem callbacks never go stale) ──
  const handleKeyDown = useCallback((e: React.KeyboardEvent, id: string) => {
    const el = blockRefs.current.get(id);
    const text = el?.innerText ?? "";
    const itemsSnap = itemsRef.current;
    const idx = itemsSnap.findIndex(b => b.id === id);
    const curSlash = slashRef.current;
    const curSlashFiltered = slashFilteredRef.current;
    const curSlashIdx = slashIdxRef.current;

    // Slash menu controls
    if (curSlash.open && curSlash.blockId === id) {
      if (e.key === "ArrowDown") { e.preventDefault(); setSlashIdx(i => Math.min(i + 1, curSlashFiltered.length - 1)); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setSlashIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === "Enter") {
        e.preventDefault();
        const selected = curSlashFiltered[curSlashIdx] || curSlashFiltered[0];
        if (selected) applySlash(selected);
        return;
      }
      if (e.key === "Escape") { e.preventDefault(); setSlash({ blockId: "", query: "", open: false }); return; }
    }

    // Open slash menu on "/"
    if (e.key === "/" && text.trim() === "") {
      setTimeout(() => {
        if ((el?.innerText ?? "").startsWith("/")) {
          setSlash({ blockId: id, query: "", open: true });
          setSlashIdx(0);
        }
      }, 0);
      return;
    }

    // Update slash query while typing
    if (curSlash.open && curSlash.blockId === id) {
      setTimeout(() => {
        const t = el?.innerText ?? "";
        if (t.startsWith("/")) {
          setSlash(s => ({ ...s, query: t.slice(1) }));
          setSlashIdx(0);
        } else {
          setSlash({ blockId: "", query: "", open: false });
        }
      }, 0);
    }

    // Enter → split block (code blocks handle Enter internally via CodeBlock component)
    if (e.key === "Enter" && !e.shiftKey) {
      const curType = itemsSnap[idx]?.type;

      // Code blocks: let the CodeBlock component handle Enter (insert newline)
      if (curType === "code") return;

      // Page / Link to Page blocks: insert a new empty paragraph directly below
      if (curType === "page" || curType === "link_to_page") {
        e.preventDefault();
        const nb = makeBlock("paragraph", "");
        commitItems((prev) => {
          const next = [...prev];
          next.splice(idx + 1, 0, nb);
          return next;
        });
        setTimeout(() => focusBlock(nb.id), 0);
        return;
      }

      e.preventDefault();
      const sel = window.getSelection();
      let before = text;
      let after = "";
      if (sel && el && sel.rangeCount > 0) {
        try {
          const range = sel.getRangeAt(0);
          const bRange = document.createRange();
          bRange.setStart(el, 0);
          bRange.setEnd(range.startContainer, range.startOffset);
          before = bRange.toString();
          const aRange = document.createRange();
          aRange.setStart(range.endContainer, range.endOffset);
          if (el.childNodes.length > 0) aRange.setEnd(el, el.childNodes.length);
          after = aRange.toString();
        } catch { /* ignore */ }
      }

      // Empty bullet/numbered/todo → convert to paragraph (like Notion)
      if ((curType === "bullet" || curType === "numbered" || curType === "todo") && text.trim() === "") {
        commitItems(prev => prev.map(b => b.id === id ? { ...b, type: "paragraph", text: "" } : b));
        setTimeout(() => focusBlock(id), 0);
        return;
      }

      const newType: BlockType = curType === "bullet" || curType === "numbered" || curType === "todo" ? curType : "paragraph";
      const nb = makeBlock(newType, after);
      commitItems(prev => {
        const next = [...prev];
        next[idx] = { ...next[idx], text: before };
        next.splice(idx + 1, 0, nb);
        return next;
      });
      setTimeout(() => focusBlock(nb.id), 0);
      return;
    }

    // Backspace / Delete → handle multi-block selection or empty block deletion
    if (e.key === "Backspace" || e.key === "Delete") {
      const sel = window.getSelection();
      // If user selected text across multiple blocks or the entire page
      if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const editorContainer = document.getElementById("editor-page-container");

        // Check if selection covers multiple blocks or elements
        const isMultiBlockSelection =
          !el ||
          !range.commonAncestorContainer ||
          (range.commonAncestorContainer !== el && !el.contains(range.commonAncestorContainer));

        if (isMultiBlockSelection) {
          e.preventDefault();

          const allBlockElements = editorContainer
            ? Array.from(editorContainer.querySelectorAll("[data-block-id]"))
            : [];

          // Find which blocks are included in the selection
          let selectedBlockElements = allBlockElements.filter((blockEl) => {
            try {
              return sel.containsNode(blockEl, true) || range.intersectsNode(blockEl);
            } catch {
              return true;
            }
          });

          // Fallback if container selection returned 0 via containsNode/intersectsNode
          if (selectedBlockElements.length === 0 && allBlockElements.length > 0) {
            selectedBlockElements = allBlockElements;
          }

          const selectedIds = new Set(
            selectedBlockElements.map((bEl) => bEl.getAttribute("data-block-id")).filter(Boolean)
          );

          if (selectedIds.size > 0) {
            commitItems((prev) => {
              const remaining = prev.filter((b) => !selectedIds.has(b.id));
              if (remaining.length === 0) {
                const fresh = makeBlock("paragraph", "");
                setTimeout(() => focusBlock(fresh.id), 0);
                return [fresh];
              }
              setTimeout(() => focusBlock(remaining[0].id), 0);
              return remaining;
            });
            sel.removeAllRanges();
            return;
          }
        }
      }

      const range = sel?.rangeCount ? sel.getRangeAt(0) : null;
      const atStart = !!(range && el && range.collapsed && (() => {
        const start = range.cloneRange();
        start.selectNodeContents(el);
        start.setEnd(range.startContainer, range.startOffset);
        return start.toString() === "";
      })());
      const atEnd = !!(range && el && range.collapsed && (() => {
        const end = range.cloneRange();
        end.selectNodeContents(el);
        end.setStart(range.endContainer, range.endOffset);
        return end.toString() === "";
      })());

      if (e.key === "Backspace" && atStart && idx > 0) {
        e.preventDefault();
        const previous = itemsSnap[idx - 1];
        commitItems((prev) => prev.filter((b) => b.id !== id).map((b) =>
          b.id === previous.id ? { ...b, text: b.text + text } : b
        ));
        setTimeout(() => focusBlock(previous.id, true), 0);
        return;
      }
      if (e.key === "Delete" && atEnd && idx < itemsSnap.length - 1) {
        e.preventDefault();
        const next = itemsSnap[idx + 1];
        const mergedText = text + next.text;
        commitItems((prev) => prev.filter((b) => b.id !== next.id).map((b) =>
          b.id === id ? { ...b, text: mergedText } : b
        ));
        setTimeout(() => {
          const domEl = blockRefs.current.get(id);
          if (domEl && domEl.innerText !== mergedText) {
            domEl.innerText = mergedText;
          }
          focusBlock(id);
        }, 0);
        return;
      }

      // Single block backspace on empty → delete block & move focus
      if (text === "" && itemsSnap.length > 1) {
        e.preventDefault();
        const prev = itemsSnap[idx - 1] ?? itemsSnap[idx + 1];
        commitItems((p) => p.filter((b) => b.id !== id));
        if (prev) setTimeout(() => focusBlock(prev.id, true), 0);
        return;
      }
    }

    // Ctrl+A / Cmd+A → Select block text first, then all blocks on second press
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      const sel = window.getSelection();
      const editorContainer = document.getElementById("editor-page-container");

      if (sel && el && editorContainer) {
        const textLen = (el.innerText || "").length;
        const selectedLen = sel.toString().length;

        if (textLen === 0 || selectedLen >= textLen) {
          e.preventDefault();
          const range = document.createRange();
          range.selectNodeContents(editorContainer);
          sel.removeAllRanges();
          sel.addRange(range);
          return;
        }
      }
    }

    // Arrow up/down between blocks
    if (e.key === "ArrowUp" && idx > 0) {
      const sel = window.getSelection();
      if (sel && sel.anchorOffset === 0) {
        e.preventDefault();
        focusBlock(itemsSnap[idx - 1].id, true);
      }
    }
    if (e.key === "ArrowDown" && idx < itemsSnap.length - 1) {
      const sel = window.getSelection();
      const atEnd = sel && sel.anchorOffset === (sel.anchorNode?.textContent?.length ?? 0);
      if (atEnd) {
        e.preventDefault();
        focusBlock(itemsSnap[idx + 1].id);
      }
    }
  }, [applySlash, focusBlock, commitItems]);

  const focusedBlock = useMemo(() => items.find((b) => b.id === focusedId), [items, focusedId]);
  const precedingText = useMemo(() => {
    if (!focusedId) return "";
    const idx = items.findIndex((b) => b.id === focusedId);
    if (idx <= 0) return "";
    return items.slice(Math.max(0, idx - 3), idx).map((b) => b.text).join("\n");
  }, [items, focusedId]);

  const {
    ghostText,
    isEnabled: isGhostwriterEnabled,
    toggleEnabled: toggleGhostwriter,
    acceptGhost,
    dismissGhost,
  } = useGhostwriter({
    pageTitle: currentTitle,
    focusedBlockId: focusedId,
    focusedBlockText: focusedBlock?.text || "",
    precedingText,
    onApplyGhostText: (bid, newText) => {
      updateText(bid, newText);
      const el = blockRefs.current.get(bid);
      if (el) {
        el.innerText = newText;
        focusBlock(bid, true);
      }
    },
  });

  const handleReplaceSelection = useCallback((newText: string) => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      try {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const textNode = document.createTextNode(newText);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      } catch {
        // fallback
      }
    }
    if (focusedId) {
      const el = blockRefs.current.get(focusedId);
      if (el) {
        const hasFormatting = Boolean(
          el.querySelector("b,strong,i,em,u,s,strike,del,code,a,span,font")
        );
        updateText(focusedId, hasFormatting ? sanitizeInlineHtml(el.innerHTML) : el.innerText);
      }
    }
    setSelectionRect(null);
    setSelectedText("");
  }, [focusedId, updateText]);

  const handleFormatSelection = useCallback(
    (command: InlineFormatCommand, value?: string) => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
      const range = sel.getRangeAt(0);
      const getBlockId = (node: Node | null) => {
        const element = node instanceof HTMLElement ? node : node?.parentElement;
        return element?.closest<HTMLElement>("[data-block-id]")?.dataset.blockId;
      };
      const startBlockId = getBlockId(range.startContainer);
      const endBlockId = getBlockId(range.endContainer);
      if (startBlockId && endBlockId && startBlockId !== endBlockId) {
        toast.error("Select text within one block to apply formatting.");
        return;
      }
      const containerNode = range.commonAncestorContainer;
      const hostEl =
        containerNode instanceof HTMLElement
          ? containerNode.closest<HTMLElement>("[data-block-id]")
          : containerNode.parentElement?.closest<HTMLElement>("[data-block-id]");
      const targetBlockId = hostEl?.dataset.blockId || focusedId;

      if (command === "bold") {
        document.execCommand("bold");
      } else if (command === "italic") {
        document.execCommand("italic");
      } else if (command === "underline") {
        document.execCommand("underline");
      } else if (command === "strikethrough") {
        document.execCommand("strikeThrough");
      } else if (command === "color" && value) {
        document.execCommand("styleWithCSS", false, "true");
        document.execCommand("foreColor", false, value === "inherit" ? "currentColor" : value);
      } else if (command === "code") {
        const existingCode =
          containerNode instanceof HTMLElement
            ? containerNode.closest("code")
            : containerNode.parentElement?.closest("code");
        if (existingCode && existingCode.parentNode) {
          const textNode = document.createTextNode(existingCode.textContent || "");
          existingCode.parentNode.replaceChild(textNode, existingCode);
        } else {
          const codeEl = document.createElement("code");
          codeEl.className = "px-1 py-0.5 rounded bg-muted font-mono text-[0.9em]";
          codeEl.textContent = sel.toString();
          range.deleteContents();
          range.insertNode(codeEl);
          const nextRange = document.createRange();
          nextRange.selectNodeContents(codeEl);
          sel.removeAllRanges();
          sel.addRange(nextRange);
        }
      } else if (command === "link" && value && isSafeHref(value)) {
        const anchor = document.createElement("a");
        anchor.href = value;
        if (/^https?:\/\//i.test(value)) {
          anchor.target = "_blank";
          anchor.rel = "noopener noreferrer";
        }
        anchor.className = "underline text-primary hover:opacity-80";
        anchor.textContent = sel.toString();
        range.deleteContents();
        range.insertNode(anchor);
        const nextRange = document.createRange();
        nextRange.selectNodeContents(anchor);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }

      if (targetBlockId) {
        const editable = blockRefs.current.get(targetBlockId);
        if (editable) {
          const hasFormatting = Boolean(
            editable.querySelector("b,strong,i,em,u,s,strike,del,code,a,span,font")
          );
          updateText(
            targetBlockId,
            hasFormatting ? sanitizeInlineHtml(editable.innerHTML) : editable.innerText
          );
        }
      }
    },
    [focusedId, updateText]
  );

  const documentStats = useMemo(() => computeDocumentStats(items), [items]);

  const handleJumpToHeading = useCallback(
    (headingId: string) => {
      const el = blockRefs.current.get(headingId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      focusBlock(headingId, true);
    },
    [focusBlock]
  );

  const handleInsertBelow = useCallback((newText: string) => {
    const parsed = parseMarkdownToBlocks(newText);
    const blocksToInsert = parsed.length > 0 ? parsed : [makeBlock("paragraph", newText)];
    const prev = itemsRef.current;
    const idx = focusedId ? prev.findIndex((b) => b.id === focusedId) : prev.length - 1;
    const next = [...prev];
    if (idx >= 0) {
      next.splice(idx + 1, 0, ...blocksToInsert);
    } else {
      next.push(...blocksToInsert);
    }
    itemsRef.current = next;
    markDirty();
    setItems(next);
    immediatelySave(currentTitleRef.current || "Untitled", next);
    setSelectionRect(null);
    setSelectedText("");
  }, [focusedId, markDirty, immediatelySave]);

  const handleTriggerInlineAi = useCallback((blockId: string) => {
    setActiveAiGeneratorBlockId(blockId);
  }, []);

  const handleApplyAiGeneratedBlocks = useCallback((targetBlockId: string, newBlocks: ChecklistItem[]) => {
    if (!newBlocks || newBlocks.length === 0) return;
    const prev = itemsRef.current;
    const idx = prev.findIndex((b) => b.id === targetBlockId);
    const next = [...prev];
    if (idx < 0) {
      next.push(...newBlocks);
    } else {
      const target = prev[idx];
      const isEmptyParagraph =
        (!target.type || target.type === "paragraph") &&
        !target.text?.trim() &&
        !target.mermaidCode &&
        !target.whiteboardData &&
        !target.url;
      // Preserve any existing content instead of overwriting it.
      if (isEmptyParagraph) {
        next.splice(idx, 1, ...newBlocks);
      } else {
        next.splice(idx + 1, 0, ...newBlocks);
      }
    }
    itemsRef.current = next;
    markDirty();
    setItems(next);
    immediatelySave(currentTitleRef.current || "Untitled", next);
    setActiveAiGeneratorBlockId(null);
    setTimeout(() => focusBlock(newBlocks[0].id, true), 50);
  }, [focusBlock, markDirty, immediatelySave]);

  if (isAiMeetingNote || activeTitle === "AI Meeting Note") {
    return (
      <MeetingNoteView
        currentTitle={currentTitle}
        pageId={pageId}
        initialBlocks={initialBlocks}
        onTitleChange={handleTitleChange}
      />
    );
  }

  return (
    <div
      className={`flex-1 bg-background text-foreground overflow-y-auto relative ${getPageFontClassName(pageFont)}`}
      onClick={e => {
        setShowEmojiPicker(false);
        const target = e.target as HTMLElement;
        // Don't intercept clicks on any block, form element, or button
        if (
          target.closest("[data-block-id]") ||
          target.closest("textarea") ||
          target.closest("input") ||
          target.closest("button") ||
          target.closest("select")
        ) return;

        // Click in the blank area below all content → add a new paragraph at end
        const last = items[items.length - 1];
        if (!last) return;

        // If last block has text, add a new empty block below it
        if (last.text && last.type !== "divider") {
          const newBlock = makeBlock("paragraph");
          commitItems(prev => [...prev, newBlock]);
          setTimeout(() => focusBlock(newBlock.id), 0);
        } else {
          // Just focus the last empty block
          focusBlock(last.id, false);
        }
      }}
    >
      {/* Save indicator */}
      {saveStatus === "error" && (
        <button type="button" onClick={retryAutosave} className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-full border border-red-500/20 bg-background px-3 py-1.5 text-xs font-medium text-red-500 shadow-lg hover:bg-red-500/10">
          Save failed — retry now
        </button>
      )}

      {/* Remote Multi-Cursor Overlay */}
      <RemoteCursorOverlay cursors={remoteCursors} />

      {/* Full-width Page Cover Banner */}
      <PageCoverBanner
        url={coverUrl}
        onUpdateCover={handleCoverChange}
        openPicker={showCoverPicker}
        onPickerClosed={() => setShowCoverPicker(false)}
      />

      {/* Floating Selection AI & Formatting Menu */}
      {selectionRect && selectedText && (
        <InlineAiSelectionMenu
          selectedText={selectedText}
          selectionRect={selectionRect}
          onReplaceSelection={handleReplaceSelection}
          onInsertBelow={handleInsertBelow}
          onFormatSelection={handleFormatSelection}
          onClose={() => {
            setSelectionRect(null);
            setSelectedText("");
          }}
        />
      )}

      <div id="editor-page-container" className="mx-auto max-w-[880px] px-5 pb-60 pt-8 select-text sm:px-10 sm:pt-12 lg:px-16">
        {/* Editor Header: Cover, Icon, Title, Ghostwriter toggle */}
        <EditorHeader
          pageEmoji={pageEmoji}
          showEmojiPicker={showEmojiPicker}
          coverUrl={coverUrl}
          currentTitle={currentTitle}
          titleRef={titleRef}
          onEmojiClick={(e) => {
            e.stopPropagation();
            setShowEmojiPicker(!showEmojiPicker);
          }}
          onEmojiSelect={handleEmojiChange}
          onEmojiClose={() => setShowEmojiPicker(false)}
          onAddCover={() => setShowCoverPicker(true)}
          onAddSubPage={() => {
            const newBlock = makeBlock("page", "Untitled");
            commitItems((prev) => [...prev, newBlock]);
            setTimeout(() => onSelectSubPage(newBlock.id, undefined, "Untitled"), 50);
          }}
          onTitleChange={handleTitleChange}
          onTitleBlur={handleTitleBlur}
          onTitleKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (items[0]) focusBlock(items[0].id);
            }
          }}
          saveStatus={saveStatus}
          hasPageId={Boolean(pageId)}
          blockCount={items.filter((item) => item.text.trim() || item.type !== "paragraph").length}
          wordCount={documentStats.wordCount}
          readingMinutes={documentStats.readingMinutes}
          headings={documentStats.headings}
          onJumpToHeading={handleJumpToHeading}
          isGhostwriterEnabled={isGhostwriterEnabled}
          onToggleGhostwriter={toggleGhostwriter}
          pageFont={pageFont}
          onFontChange={handleFontChange}
        />

        {/* Blocks */}
        <div className="space-y-px">
          {items.map((item) => {
            const seqNumber = item.type === "numbered" ? (seqNumbers.get(item.id) ?? 1) : 1;

            return (
              <div key={item.id} className="relative">
                <BlockItem
                  item={item}
                  seqNumber={seqNumber}
                  isFocused={focusedId === item.id}
                  ghostText={focusedId === item.id ? ghostText : undefined}
                  onAcceptGhost={acceptGhost}
                  onDismissGhost={dismissGhost}
                  onTriggerInlineAi={handleTriggerInlineAi}
                  onFocus={setFocusedId}
                  onBlur={(id) => setFocusedId((current) => (current === id ? null : current))}
                  onUpdateText={updateText}
                  onUpdateLanguage={updateLanguage}
                  onUpdateCalloutIcon={updateCalloutIcon}
                  onUpdateToggleChildren={updateToggleChildren}
                  onUpdateTableData={updateTableData}
                  onUpdateKanbanColumns={updateKanbanColumns}
                  onUpdateFile={updateFile}
                  onUpdateUrl={updateUrl}
                  onUpdateMermaidCode={updateMermaidCode}
                  onUpdateWhiteboardData={updateWhiteboardData}
                  onToggleCheck={toggleCheck}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  onAddAfter={handleAddAfter}
                  onDelete={handleDeleteBlock}
                  onDeleteSubPage={handleDeleteSubPage}
                  onSelectSubPage={onSelectSubPage}
                  registerRef={registerRef}
                />

                {/* Inline AI Generator attached to this block */}
                {activeAiGeneratorBlockId === item.id && (
                  <InlineAiGenerator
                    blockId={item.id}
                    pageTitle={currentTitle}
                    pageContext={getPagePlainText()}
                    onApplyBlocks={handleApplyAiGeneratedBlocks}
                    onClose={() => setActiveAiGeneratorBlockId(null)}
                  />
                )}

                {/* Slash menu attached to this block */}
                {slash.open && slash.blockId === item.id && (
                  <SlashCommandMenu
                    filteredItems={slashFiltered}
                    selectedIndex={slashIdx}
                    onSelect={applySlash}
                  />
                )}
              </div>
            );
          })}

          {/* Empty state hint */}
          {items.length === 1 && !items[0].text && focusedId !== items[0].id && (
            <p
              className="cursor-text select-none rounded-lg border border-dashed border-border/80 bg-muted/20 px-3 py-2 text-sm text-muted-foreground transition hover:border-primary/40 hover:bg-muted/40"
              onClick={() => focusBlock(items[0].id)}
            >
              Press <kbd className="font-mono text-[11px] border border-foreground/10 rounded px-1 py-0.5">/</kbd> for commands…
            </p>
          )}

          {/* Sub-pages / Child pages shelf */}
          {(() => {
            const unlinkedChildPages = (childPages || []).filter(
              (child) => !items.some((item) => item.subPageId === child._id)
            );
            if (unlinkedChildPages.length === 0) return null;
            return (
              <div className="mt-10 pt-6 border-t border-foreground/10 space-y-3 select-none">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    <span>Nested Subpages ({unlinkedChildPages.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const newBlock = makeBlock("page", "Untitled");
                      commitItems((prev) => [...prev, newBlock]);
                      setTimeout(() => onSelectSubPage(newBlock.id, undefined, "Untitled"), 50);
                    }}
                    className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>New subpage</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {unlinkedChildPages.map((child) => (
                    <div
                      key={child._id}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.02] hover:bg-foreground/[0.05] hover:border-foreground/20 transition-all cursor-pointer group shadow-2xs"
                      onClick={() => router.push(`/dashboard/${child._id}`)}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <PageIcon icon={child.icon} className="w-5 h-5 text-base shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[13px] text-foreground truncate group-hover:text-primary transition-colors">
                            {child.title || "Untitled"}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {child.updatedAt ? `Edited ${new Date(child.updatedAt).toLocaleDateString()}` : "Subpage"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground group-hover:translate-x-0.5 transition shrink-0" />
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            await handleDeleteSubPage(child._id);
                          }}
                          title="Delete sub-page"
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-red-500/10 text-foreground/40 hover:text-red-500 transition shrink-0 ml-1"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Click-to-add area below all blocks — ensures user can always write after page/media blocks */}
          <div
            className="min-h-40 cursor-text py-4"
            onClick={() => {
              const last = items[items.length - 1];
              if (!last || last.text !== "" || last.type !== "paragraph") {
                const newBlock = makeBlock("paragraph");
                commitItems((prev) => [...prev, newBlock]);
                setTimeout(() => focusBlock(newBlock.id), 0);
              } else {
                focusBlock(last.id, true);
              }
            }}
          />
        </div>
      </div>

    </div>
  );
}
