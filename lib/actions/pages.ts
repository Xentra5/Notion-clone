/**
 * lib/actions/pages.ts
 *
 * Client-side fetch wrappers with Local-First IndexedDB persistence,
 * 0ms instant Stale-While-Revalidate (SWR), Multi-tab sync, and Optimistic mutations.
 */

import { localStore } from "@/lib/storage/local-store";
import type { PageFont } from "@/lib/editor-utils";

export interface PageBlock {
  id: string;
  type: string;
  properties: {
    text?: string;
    title?: string;
    checked?: boolean;
    language?: string;
    subPageId?: string;
    kanbanColumns?: unknown[];
    url?: string;
    fileName?: string;
    fileSize?: string;
    toggleChildren?: string;
    calloutIcon?: string;
    tableData?: string[][];
    latex?: string;
    mermaidCode?: string;
    whiteboardData?: string;
  };
  content?: string[];
  parent?: string;
}

export type WorkspaceItemKind = "page" | "guide" | "sop" | "template" | "task";
export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "open" | "done";

/** Metadata for pages shown in Library, Templates, and My Tasks. */
export interface WorkspaceMeta {
  kind?: WorkspaceItemKind;
  description?: string;
  tags?: string[];
  owner?: string;
  verifiedAt?: string;
  verificationExpiresAt?: string;
  templateSourceId?: string;
  templateUses?: number;
  task?: { due?: string; priority?: TaskPriority; status?: TaskStatus };
}

export interface Page {
  _id: string;
  userId: string;
  ownerUserId?: string | null;
  title: string;
  icon: string;
  font?: PageFont;
  coverImage?: string;
  category: "Private" | "Shared" | "Meetings";
  parentPageId?: string | null;
  isAiMeetingNote: boolean;
  isStarred?: boolean;
  permission?: "Private" | "Workspace" | "Public";
  workspaceMeta?: WorkspaceMeta;
  blocks: PageBlock[];
  version?: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

// In-flight request deduplication
let inFlightPagesPromise: Promise<Page[]> | null = null;
const inFlightPageMap = new Map<string, Promise<Page>>();
let cachedPagesList: { data: Page[]; timestamp: number } | null = null;
const pageDocCache = new Map<string, { data: Page; timestamp: number }>();

const LIST_CACHE_TTL_MS = 30_000; // 30s for memory list cache
const DOC_CACHE_TTL_MS = 60_000;  // 60s for memory doc cache
const MAX_PAGE_DOC_CACHE = 25;    // LRU cap so browser tab RAM stays bounded

function setPageDocCache(id: string, data: Page, timestamp: number) {
  if (pageDocCache.has(id)) {
    pageDocCache.delete(id);
  } else if (pageDocCache.size >= MAX_PAGE_DOC_CACHE) {
    const now = Date.now();
    for (const [k, entry] of pageDocCache.entries()) {
      if (now - entry.timestamp >= DOC_CACHE_TTL_MS) {
        pageDocCache.delete(k);
      }
    }
    while (pageDocCache.size >= MAX_PAGE_DOC_CACHE) {
      const oldestKey = pageDocCache.keys().next().value;
      if (oldestKey === undefined) break;
      pageDocCache.delete(oldestKey);
    }
  }
  pageDocCache.set(id, { data, timestamp });
}

export function invalidatePagesCache(pageId?: string) {
  inFlightPagesPromise = null;
  cachedPagesList = null;
  inFlightPageMap.clear();
  if (pageId) {
    pageDocCache.delete(pageId);
    void localStore.removePageLocal(pageId);
  } else {
    pageDocCache.clear();
  }
}

// GET /api/pages — list all pages with 0ms Local-First read & background SWR
export async function getPages(forceRefresh = false): Promise<Page[]> {
  const now = Date.now();

  // 1. Fast Memory Cache
  if (!forceRefresh && cachedPagesList && now - cachedPagesList.timestamp < LIST_CACHE_TTL_MS) {
    return cachedPagesList.data;
  }

  // 2. Fast IndexedDB Persistence Cache (0ms instant render)
  if (!forceRefresh) {
    const localPages = await localStore.getPagesListLocal();
    if (localPages && localPages.length > 0) {
      cachedPagesList = { data: localPages, timestamp: now };
      // Background revalidation
      void revalidatePagesList();
      return localPages;
    }
  }

  // 3. Deduplicated Network Request
  if (inFlightPagesPromise) {
    return inFlightPagesPromise;
  }

  return revalidatePagesList();
}

async function revalidatePagesList(): Promise<Page[]> {
  inFlightPagesPromise = (async () => {
    try {
      const res = await fetch("/api/pages", { cache: "no-store" });
      if (res.status === 401) return [];
      if (!res.ok) {
        console.warn(`Failed to fetch pages: HTTP ${res.status}`);
        return cachedPagesList?.data || [];
      }
      const data = await res.json();
      const pages = (data.pages || []) as Page[];
      cachedPagesList = { data: pages, timestamp: Date.now() };

      // Update IndexedDB persistent store asynchronously
      void localStore.setPagesListLocal(pages);
      return pages;
    } catch (err) {
      console.warn("Failed to fetch pages (network/server error):", err);
      return cachedPagesList?.data || [];
    } finally {
      inFlightPagesPromise = null;
    }
  })();

  return inFlightPagesPromise;
}

// GET /api/pages/[id] — 0ms Local-First document read with SWR
export async function getPage(
  id: string,
  forceRefresh = false,
  onFreshData?: (fresh: Page) => void
): Promise<Page> {
  if (!id) throw new Error("Page ID is required");

  const now = Date.now();
  const cached = pageDocCache.get(id);

  // 1. Instant In-Memory Cache Hit (0ms)
  if (!forceRefresh && cached) {
    if (now - cached.timestamp < DOC_CACHE_TTL_MS) {
      pageDocCache.delete(id);
      pageDocCache.set(id, cached);
      return cached.data;
    }
    pageDocCache.delete(id);
  }

  // 2. Instant IndexedDB Local Persistence Hit (0ms)
  if (!forceRefresh) {
    const localDoc = await localStore.getPageLocal(id);
    if (localDoc) {
      setPageDocCache(id, localDoc, now);
      // Asynchronously revalidate in background without blocking UI.
      // When fresh data arrives, notify the caller so it can update the UI
      // even though this is a same-tab operation.
      revalidatePage(id).then((fresh) => {
        if (onFreshData) onFreshData(fresh);
      }).catch(() => {/* ignore revalidation errors */ });
      return localDoc;
    }
  }

  // 3. Deduplicated Network Fetch
  if (inFlightPageMap.has(id)) {
    return inFlightPageMap.get(id)!;
  }

  return revalidatePage(id);
}

async function revalidatePage(id: string): Promise<Page> {
  const promise = (async () => {
    try {
      const res = await fetch(`/api/pages/${id}`, { cache: "no-store" });
      if (res.status === 401) throw new Error("Unauthorized");
      if (!res.ok) throw new Error(`Failed to fetch page ${id} (${res.status})`);
      const data = await res.json();
      const page = data.page as Page;

      // Persist in Memory (LRU-capped) and IndexedDB
      setPageDocCache(id, page, Date.now());
      void localStore.setPageLocal(page);
      return page;
    } finally {
      inFlightPageMap.delete(id);
    }
  })();

  inFlightPageMap.set(id, promise);
  return promise;
}

type PageMutationPayload = Partial<
  Pick<Page, "title" | "blocks" | "category" | "icon" | "coverImage" | "isStarred" | "permission" | "workspaceMeta">
> & {
  parentPageId?: string | null;
  isAiMeetingNote?: boolean;
};

function buildOptimisticPage(id: string, data?: PageMutationPayload): Page {
  const now = new Date().toISOString();
  return {
    _id: id,
    userId: "",
    title: data?.title || "Untitled",
    category: data?.category || "Private",
    blocks: (data?.blocks as never) || [],
    icon: data?.icon || "📄",
    coverImage: data?.coverImage || "",
    isAiMeetingNote: data?.isAiMeetingNote ?? false,
    isStarred: data?.isStarred ?? false,
    permission: data?.permission ?? "Private",
    parentPageId: data?.parentPageId ?? null,
    workspaceMeta: data?.workspaceMeta,
    createdAt: now,
    updatedAt: now,
  };
}

// POST /api/pages — create a new page and return it (with offline queue fallback)
export async function createPage(data?: {
  title?: string;
  icon?: string;
  font?: PageFont;
  coverImage?: string;
  category?: "Private" | "Shared" | "Meetings";
  parentPageId?: string;
  isAiMeetingNote?: boolean;
  isStarred?: boolean;
  permission?: "Private" | "Workspace" | "Public";
  workspaceMeta?: WorkspaceMeta;
  blocks?: PageBlock[];
}): Promise<Page> {
  try {
    const res = await fetch("/api/pages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data || {}),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({} as { detail?: string; error?: string }));
      const reason = errorData.detail || errorData.error || `HTTP ${res.status}`;
      const error = new Error(`Failed to create page: ${reason}`);
      // Do not offline-queue permanent 4xx validation/quota errors
      if (res.status < 500) {
        (error as Error & { nonRetryable?: boolean }).nonRetryable = true;
      }
      throw error;
    }
    const result = await res.json();
    const page = result.page as Page;

    // Persist locally across memory (LRU-capped) and IndexedDB
    setPageDocCache(page._id, page, Date.now());
    void localStore.setPageLocal(page);
    cachedPagesList = null;

    return page;
  } catch (err) {
    if ((err as { nonRetryable?: boolean })?.nonRetryable) {
      throw err;
    }
    console.warn("Network create failed, creating optimistic local page:", err);
    const tempId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `temp-${crypto.randomUUID()}`
        : `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimisticPage = buildOptimisticPage(tempId, data);

    setPageDocCache(tempId, optimisticPage, Date.now());
    void localStore.setPageLocal(optimisticPage);
    if (cachedPagesList) {
      const nextList = [optimisticPage, ...cachedPagesList.data];
      cachedPagesList = { data: nextList, timestamp: Date.now() };
      void localStore.setPagesListLocal(nextList);
    }
    void localStore.enqueueMutation({
      type: "create",
      pageId: tempId,
      payload: data || {},
    });

    return optimisticPage;
  }
}

// PATCH /api/pages/[id] — optimistic local update + write-through network sync
export async function updatePage(
  id: string,
  data: Partial<Pick<Page, "title" | "blocks" | "category" | "icon" | "font" | "coverImage" | "isStarred" | "permission" | "workspaceMeta">> & {
    parentPageId?: string | null;
    expectedVersion?: number;
  }
): Promise<Page> {
  const { expectedVersion, ...pageFields } = data;
  // 1. Optimistically apply change to local cache immediately
  const existing = pageDocCache.get(id)?.data || (await localStore.getPageLocal(id));
  const optimisticPage: Page = existing
    ? {
      ...existing,
      ...pageFields,
      updatedAt: new Date().toISOString(),
    }
    : buildOptimisticPage(id, pageFields);
  setPageDocCache(id, optimisticPage, Date.now());
  void localStore.setPageLocal(optimisticPage);

  // 2. Dispatch network update with background retry queue fallback
  try {
    const res = await fetch(`/api/pages/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(expectedVersion !== undefined ? { ...pageFields, expectedVersion } : pageFields),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({} as { detail?: string; error?: string; code?: string; currentVersion?: number; serverPage?: Page }));
      const error = new Error(errorData.detail || errorData.error || `Failed to update page ${id}`) as Error & {
        nonRetryable?: boolean;
        status?: number;
        code?: string;
        currentVersion?: number;
        serverPage?: Page;
      };
      error.status = res.status;
      if (errorData.code) error.code = errorData.code;
      if (typeof errorData.currentVersion === "number") error.currentVersion = errorData.currentVersion;
      if (errorData.serverPage) error.serverPage = errorData.serverPage;
      if (res.status < 500) {
        error.nonRetryable = true;
      }
      throw error;
    }

    const result = await res.json();
    const updatedPage = result.page as Page;

    // Write-through update
    setPageDocCache(id, updatedPage, Date.now());
    void localStore.setPageLocal(updatedPage);
    cachedPagesList = null;

    return updatedPage;
  } catch (err) {
    if ((err as { nonRetryable?: boolean })?.nonRetryable) {
      if (existing) {
        setPageDocCache(id, existing, Date.now());
        void localStore.setPageLocal(existing);
      }
      throw err;
    }
    console.warn("Network update failed, enqueued for background sync:", err);
    // Queue mutation for offline/background execution
    void localStore.enqueueMutation({
      type: "update",
      pageId: id,
      payload: pageFields,
    });

    // Return optimistic page so user experience remains uninterrupted
    if (existing) {
      return { ...existing, ...pageFields, updatedAt: new Date().toISOString() };
    }
    throw err;
  }
}

// DELETE /api/pages/[id] — optimistic delete
export async function deletePage(id: string): Promise<void> {
  // Optimistically remove locally
  invalidatePagesCache(id);

  try {
    const res = await fetch(`/api/pages/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const error = new Error(`Failed to delete page ${id}`);
      if (res.status < 500) {
        (error as Error & { nonRetryable?: boolean }).nonRetryable = true;
      }
      throw error;
    }
  } catch (err) {
    if ((err as { nonRetryable?: boolean })?.nonRetryable) {
      throw err;
    }
    console.warn("Network delete failed, enqueued for background sync:", err);
    void localStore.enqueueMutation({
      type: "delete",
      pageId: id,
    });
  }
}

export async function getTrashPages(): Promise<Page[]> {
  const res = await fetch("/api/pages/trash", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch trash");
  return (await res.json()).pages as Page[];
}

export async function restorePage(id: string): Promise<void> {
  const res = await fetch(`/api/pages/${id}/restore`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to restore page");
  invalidatePagesCache(id);
}

export async function permanentlyDeletePage(id: string): Promise<void> {
  const res = await fetch(`/api/pages/${id}?permanent=true`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to permanently delete page");
  invalidatePagesCache(id);
}
