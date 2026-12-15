"use client";

import React, { useState } from "react";
import { Check, ChevronDown, CircleAlert, Cloud, ImagePlus, ListTree, Plus, Sparkles, SquarePen } from "lucide-react";
import { EmojiDropdown } from "./EmojiPicker";
import { PageIcon } from "../page-icon";
import type { HeadingOutlineItem } from "@/lib/editor-utils";

export interface EditorHeaderProps {
  pageEmoji: string;
  showEmojiPicker: boolean;
  coverUrl?: string;
  currentTitle: string;
  titleRef: React.RefObject<HTMLTextAreaElement | null>;
  onEmojiClick: (e: React.MouseEvent) => void;
  onEmojiSelect: (emoji: string) => void;
  onEmojiClose: () => void;
  onAddCover: () => void;
  onAddSubPage: () => void;
  onTitleChange: (newTitle: string) => void;
  onTitleBlur: () => void;
  onTitleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  saveStatus: "saved" | "saving" | "idle" | "error";
  blockCount: number;
  wordCount?: number;
  readingMinutes?: number;
  headings?: HeadingOutlineItem[];
  onJumpToHeading?: (headingId: string) => void;
  isGhostwriterEnabled?: boolean;
  onToggleGhostwriter?: () => void;
}

export function EditorHeader({
  pageEmoji, showEmojiPicker, coverUrl, currentTitle, titleRef,
  onEmojiClick, onEmojiSelect, onEmojiClose, onAddCover, onAddSubPage,
  onTitleChange, onTitleBlur, onTitleKeyDown, saveStatus, blockCount,
  wordCount = 0, readingMinutes = 0, headings = [], onJumpToHeading,
  isGhostwriterEnabled, onToggleGhostwriter,
}: EditorHeaderProps) {
  const [showOutline, setShowOutline] = useState(false);
  const status = saveStatus === "saving"
    ? { label: "Saving changes", icon: <Cloud className="h-3 w-3 animate-pulse" />, className: "text-muted-foreground" }
    : saveStatus === "saved"
      ? { label: "Saved", icon: <Check className="h-3 w-3" />, className: "text-emerald-600 dark:text-emerald-400" }
      : saveStatus === "error"
        ? { label: "Could not save", icon: <CircleAlert className="h-3 w-3" />, className: "text-red-500" }
        : { label: "All changes saved", icon: <Cloud className="h-3 w-3" />, className: "text-muted-foreground" };

  return <>
    <div className="mb-3 flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:hover:opacity-100">
      {!coverUrl && <button type="button" onClick={onAddCover} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground"><ImagePlus className="h-3.5 w-3.5" />Add cover</button>}
      <button type="button" onClick={onAddSubPage} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-foreground/5 hover:text-foreground"><Plus className="h-3.5 w-3.5" />Add sub-page</button>
    </div>

    <div className="relative mb-3">
      <button
        type="button"
        onClick={onEmojiClick}
        className="inline-flex items-center justify-center rounded-2xl p-1.5 transition hover:scale-105 hover:bg-foreground/5 active:scale-95 cursor-pointer"
        title="Change icon"
      >
        <PageIcon icon={pageEmoji} className="w-16 h-16 text-5xl" />
      </button>
      {showEmojiPicker && <EmojiDropdown onSelect={onEmojiSelect} onClose={onEmojiClose} />}
    </div>

    <div className="group/title-container relative mb-2 flex items-start gap-2">
      <textarea ref={titleRef} value={currentTitle} onChange={(event) => onTitleChange(event.target.value)} onBlur={onTitleBlur} onKeyDown={onTitleKeyDown} placeholder="Untitled" rows={1} className="w-full resize-none overflow-hidden bg-transparent text-4xl font-bold leading-[1.08] tracking-[-0.035em] text-foreground outline-none placeholder:text-foreground/20 sm:text-5xl" style={{ height: "auto" }} />
      <button type="button" onClick={(event) => { event.stopPropagation(); titleRef.current?.focus(); titleRef.current?.select(); }} className="mt-2 shrink-0 rounded-xl p-2 text-muted-foreground opacity-0 transition hover:bg-accent hover:text-foreground group-hover/title-container:opacity-100" title="Edit title"><SquarePen className="h-5 w-5" /></button>
    </div>
    <div className="mb-7 space-y-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className={`inline-flex items-center gap-1 font-medium ${status.className}`}>{status.icon}{status.label}</span>
        <span className="hidden h-3 w-px bg-border sm:block" />
        <span>{blockCount} {blockCount === 1 ? "block" : "blocks"}</span>
        <span className="hidden h-3 w-px bg-border sm:block" />
        <span className="tabular-nums">{wordCount} {wordCount === 1 ? "word" : "words"}</span>
        {readingMinutes > 0 && (
          <>
            <span className="hidden h-3 w-px bg-border sm:block" />
            <span className="tabular-nums">{readingMinutes} min read</span>
          </>
        )}
        <span className="hidden h-3 w-px bg-border sm:block" />
        <span className="hidden sm:inline">Type <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">/</kbd> for commands</span>
        {headings.length > 0 && (
          <>
            <span className="hidden h-3 w-px bg-border sm:block" />
            <button
              type="button"
              onClick={() => setShowOutline((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium text-[11px] transition cursor-pointer ${
                showOutline
                  ? "bg-foreground/10 text-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              }`}
              title="Toggle Table of Contents"
            >
              <ListTree className="h-3 w-3" />
              <span>Outline ({headings.length})</span>
              <ChevronDown className={`h-3 w-3 transition-transform ${showOutline ? "rotate-180" : ""}`} />
            </button>
          </>
        )}
        {onToggleGhostwriter && (
          <>
            <span className="hidden h-3 w-px bg-border sm:block" />
            <button
              type="button"
              onClick={onToggleGhostwriter}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-medium text-[11px] transition cursor-pointer ${
                isGhostwriterEnabled
                  ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 hover:bg-purple-500/20"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
              title="Toggle Ghostwriter AI autocomplete"
            >
              <Sparkles className="h-3 w-3" />
              <span>Ghostwriter: {isGhostwriterEnabled ? "On" : "Off"}</span>
            </button>
          </>
        )}
      </div>

      {showOutline && headings.length > 0 && (
        <div className="rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5 text-xs animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Table of Contents
          </div>
          <nav className="space-y-0.5">
            {headings.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => onJumpToHeading?.(h.id)}
                style={{ paddingLeft: `${(h.level - 1) * 12 + 6}px` }}
                className="w-full text-left py-1 pr-2 rounded-md text-foreground/80 hover:text-foreground hover:bg-accent/60 transition truncate cursor-pointer flex items-center gap-1.5"
              >
                <span className="text-[10px] font-mono text-muted-foreground/70 shrink-0">H{h.level}</span>
                <span className="truncate">{h.text}</span>
              </button>
            ))}
          </nav>
        </div>
      )}
    </div>
  </>;
}
