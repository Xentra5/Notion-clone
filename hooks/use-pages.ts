// Shared types and default data for page/block editing.
// Data-fetching helpers (getPage, createPage, etc.) live in lib/actions/pages.ts.

export type BlockType =
  | "paragraph"
  | "heading"
  | "heading1"
  | "heading2"
  | "heading3"
  | "heading4"
  | "bullet"
  | "numbered"
  | "todo"
  | "toggle"
  | "page"
  | "callout"
  | "quote"
  | "table"
  | "divider"
  | "link_to_page"
  | "image"
  | "video"
  | "audio"
  | "code"
  | "file"
  | "kanban"
  | "web_bookmark"
  // Supercharged blocks
  | "whiteboard"
  | "mermaid"
  | "math"
  | "iframe_embed";

export interface ChecklistItem {
  id: string;
  type: BlockType;
  text: string;
  checked?: boolean;
  hasSubPage?: boolean;
  hasAiSparkle?: boolean;
  // Extended properties for media and special blocks
  url?: string;
  codeLanguage?: string;
  calloutIcon?: string;
  toggleOpen?: boolean;
  toggleChildren?: string;
  tableData?: string[][];
  subPageId?: string;
  fileSize?: string;
  fileName?: string;
  kanbanColumns?: KanbanColumn[];
  // Supercharged block properties
  latex?: string;        // Dedicated LaTeX math source (mirrored with mermaidCode for compatibility)
  mermaidCode?: string;  // Mermaid diagram source (legacy fallback for math)
  whiteboardData?: string; // JSON-serialized WhiteboardBlock DrawCmd[]
  // Optional nested block tree pointers
  parent?: string;
  content?: string[];
}

export interface KanbanColumn {
  id: string;
  title: string;
  color: string;
  cards: KanbanCard[];
}

export interface KanbanCard {
  id: string;
  title: string;
  description?: string;
}

export const DEFAULT_ITEMS: ChecklistItem[] = [];

/** Convert an editor ChecklistItem into the persisted PageBlock API shape. */
export function checklistItemToPageBlock(item: ChecklistItem) {
  const mathLatex =
    item.type === "math"
      ? (item.latex || item.mermaidCode || item.text || "")
      : (item.latex ?? "");

  return {
    id: item.id,
    type: item.type === "todo" ? "to_do" : item.type === "bullet" ? "bulleted_list_item" : item.type,
    properties: {
      text: item.text,
      checked: !!item.checked,
      language: item.codeLanguage ?? "javascript",
      subPageId: item.subPageId ?? "",
      kanbanColumns: item.kanbanColumns ?? [],
      url: item.url ?? "",
      fileName: item.fileName ?? "",
      fileSize: item.fileSize ?? "",
      calloutIcon: item.calloutIcon ?? "💡",
      toggleChildren: item.toggleChildren ?? "",
      tableData: item.tableData ?? [],
      latex: mathLatex,
      mermaidCode: item.type === "math" ? mathLatex : (item.mermaidCode ?? ""),
      whiteboardData: item.whiteboardData ?? "",
    },
    ...(item.parent ? { parent: item.parent } : {}),
    ...(Array.isArray(item.content) ? { content: item.content } : {}),
  };
}
