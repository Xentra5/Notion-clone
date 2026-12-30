import { useCallback, useEffect, useRef } from "react";
import { updatePage } from "@/lib/actions/pages";
import { checklistItemToPageBlock, type ChecklistItem } from "./use-pages";
import { workspaceStore } from "@/store/workspace-store";

interface UseAutosaveOptions {
  pageId: string | undefined;
  initialVersion?: number;
  onStatusChange: (status: "saved" | "saving" | "idle" | "error") => void;
  onConflict?: (info: { currentVersion: number; message: string }) => void;
  delayMs?: number;
}

/** Debounced, serialized page saving with optimistic version conflict protection. */
export function useAutosave({
  pageId,
  initialVersion = 1,
  onStatusChange,
  onConflict,
  delayMs = 2000,
}: UseAutosaveOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef = useRef<{ title: string; blocks: ChecklistItem[] } | null>(null);
  const savingRef = useRef(false);
  const mountedRef = useRef(true);
  const expectedVersionRef = useRef<number>(initialVersion);
  // Track whether the USER has actually made a change since the editor mounted.
  // This prevents the autosave effect from saving on first render / remount.
  const hasUserChangedRef = useRef(false);

  useEffect(() => {
    expectedVersionRef.current = initialVersion;
  }, [pageId, initialVersion]);

  const flush = useCallback(async () => {
    if (!pageId || savingRef.current) return;
    const snapshot = latestRef.current;
    if (!snapshot) return;

    // CRITICAL: Never save an empty block list. This would wipe the page.
    if (!snapshot.blocks || snapshot.blocks.length === 0) {
      console.warn("[autosave] Blocked attempt to save empty blocks array.");
      latestRef.current = null;
      return;
    }

    savingRef.current = true;
    onStatusChange("saving");
    try {
      while (latestRef.current) {
        const snap = latestRef.current;
        latestRef.current = null;

        // Double-check the snapshot being persisted is not empty
        if (!snap.blocks || snap.blocks.length === 0) {
          console.warn("[autosave] Skipped empty snapshot mid-loop.");
          break;
        }

        try {
          const persistedBlocks = snap.blocks.map(checklistItemToPageBlock);
          const updatedPage = await updatePage(pageId, {
            title: snap.title,
            blocks: persistedBlocks as never,
            expectedVersion: expectedVersionRef.current,
          });
          if (typeof updatedPage?.version === "number" && updatedPage.version >= 1) {
            expectedVersionRef.current = updatedPage.version;
          }
          // Notify the store so TopBar title, blocks, and timestamp stay in sync
          workspaceStore.getState().setActivePage({
            title: snap.title,
            blocks: persistedBlocks as never,
            updatedAt: new Date(),
          });
          workspaceStore.getState().refreshPages();
        } catch (error) {
          const errObj = error as { code?: string; status?: number; currentVersion?: number; message?: string };
          if (errObj?.code === "VERSION_CONFLICT" || errObj?.status === 409) {
            // Do NOT keep retrying and overwriting newer remote edits.
            latestRef.current = null;
            onConflict?.({
              currentVersion: errObj.currentVersion ?? expectedVersionRef.current + 1,
              message:
                errObj.message ||
                "This page was updated in another tab or session. Reload to avoid overwriting newer changes.",
            });
            throw error;
          }
          if (!latestRef.current) latestRef.current = snap;
          throw error;
        }
      }
      if (mountedRef.current) {
        onStatusChange("saved");
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        idleTimerRef.current = setTimeout(() => {
          idleTimerRef.current = null;
          if (mountedRef.current) onStatusChange("idle");
        }, 2500);
      }
    } catch (error) {
      console.error("Auto-save error:", error);
      if (mountedRef.current) onStatusChange("error");
    } finally {
      savingRef.current = false;
    }
  }, [pageId, onStatusChange, onConflict]);

  const scheduleAutosave = useCallback((title: string, blocks: ChecklistItem[]) => {
    if (!hasUserChangedRef.current) return; // Never schedule until user has made a change
    if (!blocks || blocks.length === 0) return; // Never schedule empty blocks
    if (timerRef.current) clearTimeout(timerRef.current);
    latestRef.current = { title, blocks };
    timerRef.current = setTimeout(() => { timerRef.current = null; void flush(); }, delayMs);
  }, [flush, delayMs]);

  const immediatelySave = useCallback((title: string, blocks: ChecklistItem[]) => {
    if (!blocks || blocks.length === 0) {
      console.warn("[autosave] Blocked immediatelySave with empty blocks.");
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    latestRef.current = { title, blocks };
    void flush();
  }, [flush]);

  /** Call this when the user has actually made a change to mark the editor as dirty. */
  const markDirty = useCallback(() => {
    hasUserChangedRef.current = true;
  }, []);

  const cancelAutosave = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    // Do NOT flush here — this is called when dependencies change, not when user navigates away
  }, []);

  const retryAutosave = useCallback(() => { void flush(); }, [flush]);

  useEffect(() => {
    mountedRef.current = true;
    hasUserChangedRef.current = false; // Reset on page ID change

    const onBeforeUnload = () => {
      // Only flush if user actually made changes
      if (latestRef.current && hasUserChangedRef.current) {
        void flush();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      // Flush pending changes on unmount ONLY if user made changes
      if (latestRef.current && hasUserChangedRef.current) {
        void flush();
        latestRef.current = null;
      } else {
        latestRef.current = null;
      }
    };
  }, [flush, pageId]);

  return { scheduleAutosave, immediatelySave, cancelAutosave, retryAutosave, markDirty };
}
