export interface NormalizedKanbanCard {
  id: string;
  title: string;
  description?: string;
}

export interface NormalizedKanbanColumn {
  id: string;
  title: string;
  color: string;
  cards: NormalizedKanbanCard[];
}

export interface NormalizedBlockInput {
  id: string;
  type: string;
  properties: Record<string, unknown>;
  content?: string[];
  parent?: string;
}

export const MAX_SAFE_BLOCKS_BYTES = 12_000_000; // Stay safely under MongoDB's 16 MB BSON limit
export const MAX_BASE64_ICON_LENGTH = 360_000; // Fits 256 KB binary image encoded as base64

const SAFE_DATA_IMAGE_ICON_REGEX =
  /^data:image\/(?:png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=\s]+$/i;

/**
 * Validates and normalizes a page icon:
 * - Safe base64 raster images (`png`, `jpeg`, `webp`, `gif`, `ico`) up to 360 KB chars
 *   (blocks `svg+xml` and non-image `data:` URLs to prevent XSS)
 * - `http://`, `https://`, or `/api/uploads/` image URLs up to 2048 chars
 * - Built-in IDs (`logo:*`, `icon:*`) and emojis up to 512 chars
 */
export function sanitizePageIcon(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return "📄";

  if (/^data:/i.test(trimmed)) {
    if (trimmed.length > MAX_BASE64_ICON_LENGTH) return null;
    if (!SAFE_DATA_IMAGE_ICON_REGEX.test(trimmed)) return null;
    return trimmed;
  }

  if (/^(?:https?:\/\/|\/api\/uploads\/)/i.test(trimmed)) {
    return trimmed.slice(0, 2048);
  }

  return trimmed.slice(0, 512);
}

/**
 * Validates a 2D table matrix instead of storing unvalidated `Mixed` data.
 */
export function sanitizeTableData(raw: unknown): string[][] {
  if (!Array.isArray(raw)) return [];
  const maxRows = Math.min(raw.length, 500);
  const rows: string[][] = [];

  for (let r = 0; r < maxRows; r++) {
    const row = raw[r];
    if (!Array.isArray(row)) continue;
    const maxCols = Math.min(row.length, 50);
    const cells: string[] = [];
    for (let c = 0; c < maxCols; c++) {
      const cell = row[c];
      cells.push(typeof cell === "string" ? cell.slice(0, 5_000) : String(cell ?? "").slice(0, 5_000));
    }
    rows.push(cells);
  }
  return rows;
}

/**
 * Validates Kanban/Database columns & cards instead of storing unvalidated `Mixed` data.
 */
export function sanitizeKanbanColumns(raw: unknown): NormalizedKanbanColumn[] {
  if (!Array.isArray(raw)) return [];
  const result: NormalizedKanbanColumn[] = [];
  const maxCols = Math.min(raw.length, 50);

  for (let i = 0; i < maxCols; i++) {
    const col = raw[i];
    if (!col || typeof col !== "object" || Array.isArray(col)) continue;
    const c = col as Record<string, unknown>;
    const id = typeof c.id === "string" && c.id.trim() ? c.id.slice(0, 128) : `col-${i}`;
    const title = typeof c.title === "string" ? c.title.slice(0, 200) : "Untitled";
    const color = typeof c.color === "string" ? c.color.slice(0, 64) : "gray";

    const cards: NormalizedKanbanCard[] = [];
    if (Array.isArray(c.cards)) {
      const maxCards = Math.min(c.cards.length, 500);
      for (let j = 0; j < maxCards; j++) {
        const card = c.cards[j];
        if (!card || typeof card !== "object" || Array.isArray(card)) continue;
        const k = card as Record<string, unknown>;
        const cardId = typeof k.id === "string" && k.id.trim() ? k.id.slice(0, 128) : `card-${i}-${j}`;
        const cardTitle = typeof k.title === "string" ? k.title.slice(0, 500) : "";
        const entry: NormalizedKanbanCard = { id: cardId, title: cardTitle };
        if (typeof k.description === "string") {
          entry.description = k.description.slice(0, 5_000);
        }
        cards.push(entry);
      }
    }

    result.push({ id, title, color, cards });
  }

  return result;
}

/**
 * Extracts a math block's LaTeX source with legacy fallback (`latex` -> `mermaidCode` -> `text`).
 */
export function extractLatexFromProperties(props: {
  latex?: unknown;
  mermaidCode?: unknown;
  text?: unknown;
}): string {
  if (typeof props.latex === "string" && props.latex.trim()) return props.latex;
  if (typeof props.mermaidCode === "string" && props.mermaidCode.trim()) return props.mermaidCode;
  if (typeof props.text === "string" && props.text.trim()) return props.text;
  return "";
}

/**
 * Sanitizes block properties with strict field allowlisting, matrix/kanban validation,
 * and dedicated `latex` storage (kept mirrored with `mermaidCode` on `math` blocks
 * for full backwards compatibility).
 */
export function sanitizeBlockProperties(
  rawProps: Record<string, unknown>,
  blockType?: string
): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  if (typeof rawProps.title === "string") safe.title = rawProps.title.slice(0, 500);
  if (typeof rawProps.text === "string") safe.text = rawProps.text.slice(0, 50_000);
  if (typeof rawProps.checked === "boolean") safe.checked = rawProps.checked;
  if (typeof rawProps.language === "string") safe.language = rawProps.language.slice(0, 50);
  if (typeof rawProps.subPageId === "string") safe.subPageId = rawProps.subPageId.slice(0, 64);
  if (typeof rawProps.url === "string") safe.url = rawProps.url.slice(0, 2048);
  if (typeof rawProps.fileName === "string") safe.fileName = rawProps.fileName.slice(0, 255);
  if (typeof rawProps.fileSize === "string") safe.fileSize = rawProps.fileSize.slice(0, 64);
  if (typeof rawProps.toggleChildren === "string") safe.toggleChildren = rawProps.toggleChildren.slice(0, 50_000);
  if (typeof rawProps.calloutIcon === "string") safe.calloutIcon = rawProps.calloutIcon.slice(0, 64);
  if (typeof rawProps.latex === "string") safe.latex = rawProps.latex.slice(0, 50_000);
  if (typeof rawProps.mermaidCode === "string") safe.mermaidCode = rawProps.mermaidCode.slice(0, 50_000);
  if (typeof rawProps.whiteboardData === "string") safe.whiteboardData = rawProps.whiteboardData.slice(0, 500_000);
  if (Array.isArray(rawProps.tableData)) safe.tableData = sanitizeTableData(rawProps.tableData);
  if (Array.isArray(rawProps.kanbanColumns)) safe.kanbanColumns = sanitizeKanbanColumns(rawProps.kanbanColumns);

  if (blockType === "math") {
    const resolvedLatex = extractLatexFromProperties(safe).slice(0, 50_000);
    if (resolvedLatex) {
      safe.latex = resolvedLatex;
      safe.mermaidCode = resolvedLatex;
    }
  }

  return safe;
}

/**
 * Normalizes `parent` and `content[]` pointers across blocks so nested block trees
 * stay consistent, cycle-free, and never contain dangling child references.
 */
export function normalizeBlockTree<T extends NormalizedBlockInput>(
  blocks: T[]
): Array<T & { parent: string; content: string[] }> {
  const validIds = new Set(blocks.map((b) => b.id));
  const childrenMap = new Map<string, string[]>();

  const withValidParents = blocks.map((block) => {
    const rawParent = typeof block.parent === "string" && block.parent.trim() ? block.parent.trim() : "workspace";
    const parent = rawParent !== block.id && validIds.has(rawParent) ? rawParent : "workspace";
    if (parent !== "workspace") {
      const list = childrenMap.get(parent) ?? [];
      list.push(block.id);
      childrenMap.set(parent, list);
    }
    return { ...block, parent };
  });

  // Guard against multi-node parent cycles by detaching cycle-closing nodes to "workspace".
  const parentLookup = new Map<string, string>(withValidParents.map((b) => [b.id, b.parent]));
  for (const block of withValidParents) {
    const visited = new Set<string>([block.id]);
    let cursor = block.parent;
    while (cursor !== "workspace") {
      if (visited.has(cursor)) {
        // Break cycle
        const oldList = childrenMap.get(block.parent);
        if (oldList) {
          childrenMap.set(block.parent, oldList.filter((cid) => cid !== block.id));
        }
        block.parent = "workspace";
        parentLookup.set(block.id, "workspace");
        break;
      }
      visited.add(cursor);
      cursor = parentLookup.get(cursor) ?? "workspace";
    }
  }

  return withValidParents.map((block) => {
    const derivedChildren = childrenMap.get(block.id) ?? [];
    return {
      ...block,
      content: derivedChildren.slice(0, 500),
    };
  });
}

/**
 * Checks whether serialized blocks fit comfortably inside MongoDB's 16 MB BSON limit.
 */
export function validateBlocksPayloadSize(
  blocks: ReadonlyArray<unknown>,
  maxBytes = MAX_SAFE_BLOCKS_BYTES
): { ok: boolean; byteSize: number } {
  const byteSize = new TextEncoder().encode(JSON.stringify(blocks)).byteLength;
  return { ok: byteSize <= maxBytes, byteSize };
}
