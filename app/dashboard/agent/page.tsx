"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Sparkles,
  Send,
  Mic,
  MicOff,
  Calendar,
  CalendarDays,
  FileText,
  FilePlus,
  Search,
  Globe,
  CheckCircle2,
  Loader2,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  ArrowUpRight,
  Lock,
  Copy,
  Check,
  Cpu,
  Terminal,
  Zap,
  X,
  History,
  Brain,
  Plus,
  Trash2,
  MessagesSquare,
  Square,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AnimatedBotLogo, BotCharacterState } from "@/components/dashboard/animated-bot-logo";
import { AgentMemoryModal } from "@/components/dashboard/modals/agent-memory-modal";
import { AgentHistoryDrawer } from "@/components/dashboard/modals/agent-history-drawer";
import { useWorkspaceStore } from "@/store/workspace-store";
import { cleanAiText } from "@/lib/clean-ai-text";
import { createPage } from "@/lib/actions/pages";
import { parseMarkdownToBlocks } from "@/lib/markdown-blocks";
import { splitBlockMathAndCode } from "@/lib/math-utils";
import { MathFormula } from "@/components/ui/math-renderer";
import { checklistItemToPageBlock } from "@/hooks/use-pages";
import {
  appendVoiceTranscript,
  canSubmitAgentPrompt,
  derivePageTitleFromAnswer,
  isAgentErrorMessage,
  isFailedToolOutput,
  tokenizeInlineMarkdown,
} from "@/lib/agent-formatting";

const PricingModal = dynamic(
  () => import("@/components/dashboard/pricing-modal").then((m) => m.PricingModal),
  { ssr: false }
);

export interface Persona {
  id: string;
  name: string;
  role: string;
  badge: string;
  icon: string;
  description: string;
  accent: string;
}

const PERSONAS: Persona[] = [
  {
    id: "project_hr",
    name: "Notion Agent",
    role: "People & Operations",
    badge: "AGENT",
    icon: "✦",
    description: "Find answers, shape ideas into pages, and keep your work moving.",
    accent: "text-indigo-400 border-indigo-500/30 bg-indigo-500/10",
  },
  {
    id: "executive_assistant",
    name: "Executive Assistant",
    role: "Scheduling & Execution",
    badge: "EA",
    icon: "⚡",
    description: "Protect your time with clear schedules, follow-ups, and summaries.",
    accent: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  },
  {
    id: "tech_lead",
    name: "Tech Lead & PM",
    role: "Product & Architecture",
    badge: "TECH",
    icon: "🛠️",
    description: "Turn product questions into decisions, plans, and practical next steps.",
    accent: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  },
  {
    id: "note_taker",
    name: "Note Architect",
    role: "Document Architecture",
    badge: "DOC",
    icon: "📄",
    description: "Turn rough notes into clear, useful documents your team can use.",
    accent: "text-purple-400 border-purple-500/30 bg-purple-500/10",
  },
];

interface ToolCall {
  tool: string;
  input: string;
  output: string;
}

interface AgentMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  toolCalls?: ToolCall[];
  isLoading?: boolean;
  isError?: boolean;
  timestamp: Date;
  mode?: "fast" | "think" | "deepsearch";
}

const QUICK_CHIPS = [
  { label: "📅 Schedule meeting", text: "Schedule a meeting with the team tomorrow at 2pm" },
  { label: "🔍 Search notes", text: "Search my notes for recent project updates" },
  { label: "📝 New doc", text: "Create a project planning page with action items" },
  { label: "🌐 Web search", text: "Search the web for the latest updates on AI agents" },
];

// Intent-first language is clearer than exposing implementation/tool names on the welcome screen.
const WELCOME_QUICK_CHIP_COPY = [
  { label: "Plan a meeting", text: "Plan a focused meeting for tomorrow afternoon. Include an agenda, attendees, and a follow-up note." },
  { label: "Find an answer", text: "Search my workspace for the latest project decisions and give me a short summary." },
  { label: "Create a page", text: "Create a clear project plan with goals, milestones, owners, and next steps." },
  { label: "Research a topic", text: "Research the latest updates on AI agents and cite the most useful sources." },
];

interface AgentSkill {
  id: string;
  prefix: string;
  label: string;
  category: string;
  icon: any;
  title: string;
  description: string;
  samplePrompt: string;
}

const AGENT_SKILLS: AgentSkill[] = [
  {
    id: "workspace",
    prefix: "@workspace ",
    label: "@workspace",
    category: "Knowledge RAG",
    icon: Search,
    title: "Find answers in your workspace",
    description: "Search your notes, documents, and decisions — then get the useful parts.",
    samplePrompt: "@workspace What were our key decisions on React architecture?",
  },
  {
    id: "calendar",
    prefix: "/calendar ",
    label: "/calendar",
    category: "Calendar",
    icon: Calendar,
    title: "Plan a meeting or event",
    description: "Create a calendar event with the right time, people, agenda, and note.",
    samplePrompt: "/calendar Schedule a team sync tomorrow at 10am with meeting notes",
  },
  {
    id: "events",
    prefix: "/events ",
    label: "/events",
    category: "Agenda",
    icon: CalendarDays,
    title: "Review your schedule",
    description: "See today’s meetings, upcoming events, and the time you still have.",
    samplePrompt: "/events List my scheduled meetings for today",
  },
  {
    id: "page",
    prefix: "/page ",
    label: "/page",
    category: "Page Builder",
    icon: FilePlus,
    title: "Create a polished page",
    description: "Turn an idea into a project brief, roadmap, task list, or team doc.",
    samplePrompt: "/page Create a new page for Q4 product roadmap with key deliverables",
  },
  {
    id: "pages",
    prefix: "/pages ",
    label: "/pages",
    category: "Documents",
    icon: FileText,
    title: "Explore workspace documents",
    description: "Find the pages your team already has before creating something new.",
    samplePrompt: "/pages Show all workspace pages created this week",
  },
  {
    id: "search",
    prefix: "/search ",
    label: "/search",
    category: "Live Web",
    icon: Globe,
    title: "Research the web",
    description: "Find current information and return a concise answer with sources.",
    samplePrompt: "/search Search the web for Next.js 16 features, breaking changes and best practices",
  },
];

const TOOL_META: Record<string, { label: string; icon: any }> = {
  create_calendar_event: { label: "Calendar Event Created", icon: Calendar },
  update_calendar_event: { label: "Calendar Event Revised", icon: Calendar },
  delete_calendar_event: { label: "Calendar Event Deleted", icon: Calendar },
  list_calendar_events:  { label: "Calendar Events Queried", icon: Calendar },
  create_page:           { label: "Workspace Page Created", icon: FileText },
  update_page:           { label: "Workspace Page Revised", icon: FileText },
  list_pages:            { label: "Workspace Pages Queried", icon: FileText },
  search_workspace:      { label: "Workspace Notes Searched", icon: Search },
  remember_fact:         { label: "Saved to Persistent Memory", icon: Cpu },
  web_search:            { label: "Live Web Search Executed", icon: Globe },
};

function msgId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Grok-style Tool Execution / DeepSearch reasoning trace */
function ToolCallTrace({ toolCalls }: { toolCalls: ToolCall[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!toolCalls || toolCalls.length === 0) return null;
  const failedCount = toolCalls.filter((tc) => isFailedToolOutput(tc.output)).length;
  const allFailed = failedCount === toolCalls.length;

  return (
    <div className={`my-2.5 rounded-xl border overflow-hidden text-xs ${failedCount > 0 ? "border-amber-500/35 bg-black/50" : "border-white/15 bg-black/50"}`}>
      <button
        onClick={() => setExpanded((p) => !p)}
        className="w-full flex items-center justify-between px-3.5 py-2.5 bg-zinc-950/80 hover:bg-zinc-900 transition text-left"
      >
        <div className="flex items-center gap-2 text-zinc-200">
          <Terminal className="h-4 w-4 text-zinc-300" />
          <span className="text-xs font-semibold tracking-wide text-zinc-100">
            Action Trace ({toolCalls.length} tool{toolCalls.length > 1 ? "s" : ""})
          </span>
        </div>
        <div className="flex items-center gap-2 text-zinc-300">
          <span className={`text-xs flex items-center gap-1 font-mono font-semibold ${allFailed ? "text-rose-400" : failedCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
            <span className={`w-1.5 h-1.5 rounded-full inline-block ${allFailed ? "bg-rose-400" : failedCount > 0 ? "bg-amber-400" : "bg-emerald-400"}`} />
            {allFailed ? "FAILED" : failedCount > 0 ? `${failedCount} FAILED` : "COMPLETED"}
          </span>
          {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </div>
      </button>

      {expanded && (
        <div className="p-3 space-y-2.5 border-t border-white/15 bg-zinc-950">
          {toolCalls.map((tc, idx) => {
            const meta = TOOL_META[tc.tool] || { label: tc.tool, icon: Cpu };
            const Icon = meta.icon;
            const failed = isFailedToolOutput(tc.output);
            return (
              <div key={idx} className={`rounded-lg border p-3 space-y-2 text-xs ${failed ? "border-rose-500/35 bg-rose-950/20" : "border-white/10 bg-zinc-900/80"}`}>
                <div className="flex items-center gap-2 text-zinc-200">
                  <Icon className={`h-4 w-4 shrink-0 ${failed ? "text-rose-400" : "text-zinc-300"}`} />
                  <span className="font-semibold text-white">{meta.label}</span>
                  {failed && <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">FAILED</span>}
                  <span className="text-zinc-300 ml-auto font-mono text-xs">{tc.tool}</span>
                </div>
                {tc.input && (
                  <div className="bg-black/40 rounded px-2.5 py-1.5 text-zinc-300 whitespace-pre-wrap leading-relaxed border border-white/10 font-mono text-[11px]">
                    <span className="text-zinc-500 mr-1.5">input:</span>
                    {typeof tc.input === "string" ? tc.input : JSON.stringify(tc.input)}
                  </div>
                )}
                {tc.output && (
                  <div className={`rounded p-2.5 whitespace-pre-wrap leading-relaxed border font-mono text-xs ${failed ? "bg-rose-950/40 text-rose-200 border-rose-500/25" : "bg-black/70 text-zinc-200 border-white/10"}`}>
                    {tc.output}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Assistant Markdown message formatter with large, clear, high-contrast typography */
function FormattedAssistantText({ text }: { text: string }) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const copyCode = (code: string, idx: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(idx);
    toast.success("Code copied to clipboard");
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const cleanedText = cleanAiText(text);
  const rawBlocks = splitBlockMathAndCode(cleanedText);

  return (
    <div className="space-y-3 text-[15px] sm:text-[16px] leading-[1.75] text-zinc-100 font-normal">
      {rawBlocks.map((segment, idx) => {
        if (segment.type === "display_math") {
          return (
            <MathFormula
              key={idx}
              latex={segment.value}
              displayMode={true}
              className="border-white/10 bg-zinc-950/70 [&_.katex]:text-zinc-100"
            />
          );
        }

        if (segment.type === "code") {
          const block = segment.value;
          const lines = block.slice(3, -3).trim().split("\n");
          const firstLine = lines[0].trim();
          const hasLang = !firstLine.includes(" ") && firstLine.length < 15;
          const lang = hasLang ? firstLine : "text";
          const code = hasLang ? lines.slice(1).join("\n") : lines.join("\n");

          return (
            <div key={idx} className="my-3.5 rounded-xl border border-white/15 bg-zinc-950 overflow-hidden font-mono text-xs sm:text-sm">
              <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-b border-white/10 text-zinc-300 text-xs">
                <span>{lang || "code"}</span>
                <button
                  onClick={() => copyCode(code, idx)}
                  className="flex items-center gap-1.5 hover:text-white transition"
                >
                  {copiedIndex === idx ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-400 text-xs">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span className="text-xs">Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 overflow-x-auto text-zinc-200 leading-relaxed font-mono">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        const block = segment.value;
        const lines = block.split(/\r?\n/);
        const renderedLines: React.ReactNode[] = [];
        for (let lIdx = 0; lIdx < lines.length; lIdx++) {
          const trimmed = lines[lIdx].trim();
          if (!trimmed) {
            renderedLines.push(<div key={lIdx} className="h-2" />);
            continue;
          }

          if (trimmed.startsWith("|") && lIdx + 1 < lines.length && /^\|[\s:|-]+\|?$/.test(lines[lIdx + 1].trim())) {
            const parseRow = (row: string) =>
              row
                .trim()
                .replace(/^\|/, "")
                .replace(/\|$/, "")
                .split("|")
                .map((cell) => cell.trim());
            const headers = parseRow(trimmed);
            const rows: string[][] = [];
            let cursor = lIdx + 2;
            while (cursor < lines.length && lines[cursor].trim().startsWith("|")) {
              rows.push(parseRow(lines[cursor]));
              cursor++;
            }
            renderedLines.push(
              <div key={`table-${lIdx}`} className="my-3 overflow-x-auto rounded-xl border border-white/15 bg-zinc-950/80">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/15 bg-white/5 text-zinc-200">
                      {headers.map((h, hIdx) => (
                        <th key={hIdx} className="px-3 py-2 font-semibold">
                          {renderInline(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, rIdx) => (
                      <tr key={rIdx} className="border-b border-white/5 last:border-b-0 text-zinc-300">
                        {headers.map((_, cIdx) => (
                          <td key={cIdx} className="px-3 py-2">
                            {renderInline(r[cIdx] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            lIdx = cursor - 1;
            continue;
          }

          if (/^#{1,3}\s/.test(trimmed)) {
            const headingText = trimmed.replace(/^#+\s/, "");
            renderedLines.push(
              <h3 key={lIdx} className="text-white font-bold text-base sm:text-lg mt-4 mb-1 border-b border-white/10 pb-1.5">
                {renderInline(headingText)}
              </h3>
            );
            continue;
          }

          if (/^>\s?/.test(trimmed)) {
            renderedLines.push(
              <blockquote
                key={lIdx}
                className="border-l-2 border-indigo-400/60 bg-white/[0.03] pl-3.5 py-1.5 pr-2 rounded-r-lg text-zinc-300 italic text-[14px] sm:text-[15px]"
              >
                {renderInline(trimmed.replace(/^>\s?/, ""))}
              </blockquote>
            );
            continue;
          }

          if (/^[-*•]\s/.test(trimmed)) {
            renderedLines.push(
              <div key={lIdx} className="flex gap-3 items-start pl-1">
                <span className="text-zinc-300 font-bold text-lg leading-tight shrink-0 mt-0.5">•</span>
                <span className="flex-1 text-[15px] sm:text-[16px] text-zinc-100 leading-relaxed font-normal">
                  {renderInline(trimmed.replace(/^[-*•]\s/, ""))}
                </span>
              </div>
            );
            continue;
          }

          if (/^\d+\.\s/.test(trimmed)) {
            const num = trimmed.match(/^(\d+\.)/)?.[1];
            renderedLines.push(
              <div key={lIdx} className="flex gap-2.5 items-start pl-1">
                <span className="text-white font-bold text-[15px] sm:text-[16px] shrink-0 mt-0.5 font-sans">
                  {num}
                </span>
                <span className="flex-1 text-[15px] sm:text-[16px] text-zinc-100 leading-relaxed font-normal">
                  {renderInline(trimmed.replace(/^\d+\.\s/, ""))}
                </span>
              </div>
            );
            continue;
          }

          renderedLines.push(
            <p key={lIdx} className="text-[15px] sm:text-[16px] text-zinc-100 leading-relaxed font-normal">
              {renderInline(trimmed)}
            </p>
          );
        }
        return (
          <div key={idx} className="space-y-2">
            {renderedLines}
          </div>
        );
      })}
    </div>
  );
}

function renderInline(str: string): React.ReactNode {
  const tokens = tokenizeInlineMarkdown(str);
  return tokens.map((token, i) => {
    if (token.type === "bold") {
      return (
        <strong key={i} className="text-white font-bold">
          {token.value}
        </strong>
      );
    }
    if (token.type === "italic") {
      return (
        <em key={i} className="italic text-zinc-200">
          {token.value}
        </em>
      );
    }
    if (token.type === "code") {
      return (
        <code key={i} className="bg-zinc-800 text-zinc-100 px-2 py-0.5 rounded text-sm font-mono border border-white/10">
          {token.value}
        </code>
      );
    }
    if (token.type === "inline_math") {
      return (
        <MathFormula
          key={i}
          latex={token.value}
          displayMode={false}
          className="mx-0.5 text-zinc-100"
        />
      );
    }
    if (token.type === "display_math") {
      return (
        <MathFormula
          key={i}
          latex={token.value}
          displayMode={true}
          className="border-white/10 bg-zinc-950/70 [&_.katex]:text-zinc-100"
        />
      );
    }
    if (token.type === "link") {
      const isExternal = /^https?:\/\//i.test(token.href);
      return (
        <a
          key={i}
          href={token.href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          className="text-sky-400 hover:text-sky-300 underline decoration-sky-400/50 underline-offset-2 transition"
        >
          {token.label}
        </a>
      );
    }
    return token.value;
  });
}

function AssistantMessage({
  msg,
  personaName = "Notion Agent",
  onOpenMemory,
  onRetry,
  onSaveAsPage,
}: {
  msg: AgentMessage;
  personaName?: string;
  onOpenMemory?: () => void;
  onRetry?: () => void;
  onSaveAsPage?: (text: string) => Promise<void>;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [savingPage, setSavingPage] = useState(false);
  const isErrorMsg = Boolean(msg.isError) || isAgentErrorMessage(msg.text);

  const copyFull = () => {
    navigator.clipboard.writeText(cleanAiText(msg.text));
    setCopied(true);
    toast.success("Response copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveAsPage = async () => {
    if (!onSaveAsPage || savingPage) return;
    setSavingPage(true);
    try {
      await onSaveAsPage(msg.text);
    } finally {
      setSavingPage(false);
    }
  };

  const hasCalendarAction = msg.toolCalls?.some(
    (tc) =>
      (tc.tool === "create_calendar_event" || tc.tool === "update_calendar_event") &&
      !isFailedToolOutput(tc.output)
  );
  const hasPageAction = msg.toolCalls?.some(
    (tc) =>
      (tc.tool === "create_page" || tc.tool === "update_page") &&
      !isFailedToolOutput(tc.output)
  );
  const hasMemoryAction = msg.toolCalls?.some(
    (tc) => tc.tool === "remember_fact" && !isFailedToolOutput(tc.output)
  );

  return (
    <div className="group flex gap-3.5 py-2 max-w-4xl mx-auto w-full">
      <div className="shrink-0 mt-0.5">
        <AnimatedBotLogo
          size="sm"
          state={isErrorMsg ? "error" : "idle"}
          showStatusBadge={true}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-sm font-bold text-white tracking-tight">{personaName}</span>
          {msg.mode && (
            <span className="text-[10px] uppercase tracking-wider font-mono px-2 py-0.5 rounded bg-white/15 border border-white/20 text-zinc-100 font-bold">
              {msg.mode}
            </span>
          )}
          <span className="text-xs text-zinc-300 font-sans font-medium ml-auto">
            {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>

        {/* Action / Tool Execution Trace */}
        {msg.toolCalls && msg.toolCalls.length > 0 && (
          <ToolCallTrace toolCalls={msg.toolCalls} />
        )}

        {/* Quick Action Badges */}
        {(hasCalendarAction || hasPageAction || hasMemoryAction) && (
          <div className="flex flex-wrap gap-2 mb-3">
            {hasCalendarAction && (
              <button
                onClick={() => router.push("/dashboard/calendar")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-300 hover:bg-blue-500/25 text-xs font-medium transition"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Open Calendar</span>
                <ArrowUpRight className="h-3 w-3 opacity-70" />
              </button>
            )}
            {hasPageAction && (() => {
              const pageTool = msg.toolCalls?.find(
                (tc) =>
                  (tc.tool === "create_page" || tc.tool === "update_page") &&
                  !isFailedToolOutput(tc.output)
              );
              const createdPageId = pageTool?.output?.match(/ID:\s*([a-f0-9]+)/i)?.[1];
              return (
                <button
                  onClick={() => router.push(createdPageId ? `/dashboard/${createdPageId}` : "/dashboard")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 text-xs font-medium transition"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>{createdPageId ? "Open Created Page" : "Open Workspace"}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-70" />
                </button>
              );
            })()}
            {hasMemoryAction && (
              <button
                onClick={() => onOpenMemory?.()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 hover:bg-purple-500/25 text-xs font-medium transition"
              >
                <Brain className="h-3.5 w-3.5" />
                <span>View Stored Memory</span>
                <ArrowUpRight className="h-3 w-3 opacity-70" />
              </button>
            )}
          </div>
        )}

        {/* Content Body */}
        <FormattedAssistantText text={msg.text} />

        {/* Action bar */}
        <div className={`flex flex-wrap items-center gap-2 mt-2.5 pt-1 transition-opacity ${isErrorMsg ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"}`}>
          <button
            onClick={copyFull}
            className="flex items-center gap-1.5 text-xs text-zinc-200 hover:text-white transition px-3 py-1 rounded-md bg-zinc-900 border border-white/15 hover:bg-zinc-800 font-medium shadow-xs"
            title="Copy response"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-zinc-300" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>

          {onSaveAsPage && !isErrorMsg && (
            <button
              onClick={handleSaveAsPage}
              disabled={savingPage}
              className="flex items-center gap-1.5 text-xs text-zinc-200 hover:text-white transition px-3 py-1 rounded-md bg-zinc-900 border border-white/15 hover:bg-zinc-800 font-medium shadow-xs disabled:opacity-50"
              title="Save this response as a new workspace page"
            >
              {savingPage ? <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" /> : <FilePlus className="h-3.5 w-3.5 text-emerald-400" />}
              <span>{savingPage ? "Saving..." : "Save as Page"}</span>
            </button>
          )}

          {onRetry && (
            <button
              onClick={onRetry}
              className="flex items-center gap-1.5 text-xs text-zinc-200 hover:text-white transition px-3 py-1 rounded-md bg-zinc-900 border border-white/15 hover:bg-zinc-800 font-medium shadow-xs"
              title="Retry prompt"
            >
              <RotateCcw className="h-3.5 w-3.5 text-zinc-300" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}


function UserMessage({ msg }: { msg: AgentMessage }) {
  return (
    <div className="flex justify-end py-2 max-w-4xl mx-auto w-full">
      <div className="max-w-[80%] bg-zinc-800/95 border border-white/20 rounded-2xl rounded-tr-sm px-5 py-3.5 shadow-md">
        <p className="text-[15px] sm:text-[16px] text-white leading-relaxed select-text font-normal">{msg.text}</p>
        <p className="text-zinc-300 font-sans text-xs mt-1.5 text-right font-medium">
          {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </div>
  );
}

function AgentProgressIndicator({ mode = "fast", personaName = "Notion Agent" }: { mode?: "fast" | "think" | "deepsearch"; personaName?: string }) {
  const isDeep = mode === "deepsearch";
  const isThink = mode === "think";

  const PROGRESS_STEPS = [
    { label: "Understanding your request", durationMs: 2500 },
    {
      label: isDeep
        ? "Searching your workspace and the web"
        : isThink
          ? "Thinking through the details"
          : "Finding relevant context",
      durationMs: 4000,
    },
    { label: "Writing a response", durationMs: 5000 },
    { label: "Finishing up", durationMs: 6000 },
  ];

  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    let cumulative = 0;
    PROGRESS_STEPS.forEach((step, idx) => {
      if (idx > 0) {
        cumulative += PROGRESS_STEPS[idx - 1].durationMs;
        timeouts.push(setTimeout(() => setActiveStep(idx), cumulative));
      }
    });
    return () => timeouts.forEach(clearTimeout);
  }, []);

  return (
    <div className="flex gap-3.5 py-4 max-w-4xl mx-auto w-full" role="status" aria-live="polite">
      <div className="shrink-0 mt-0.5">
        <AnimatedBotLogo
          size="sm"
          state={isDeep ? "deepsearch" : isThink ? "thinking" : "fast"}
          showStatusBadge={false}
        />
      </div>

      <div className="flex-1 min-w-0 pt-1">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-medium text-zinc-200">{personaName}</span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="text-xs text-zinc-500">
            {isDeep ? "Deep search" : isThink ? "Thinking" : "Working"}
          </span>
        </div>
        <div className="mt-1 flex items-center gap-2 text-[13px] text-zinc-400">
          <span>{PROGRESS_STEPS[activeStep].label}</span>
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="h-1 w-1 rounded-full bg-zinc-500 animate-pulse" />
            <span className="h-1 w-1 rounded-full bg-zinc-500 animate-pulse [animation-delay:150ms]" />
            <span className="h-1 w-1 rounded-full bg-zinc-500 animate-pulse [animation-delay:300ms]" />
          </span>
        </div>
      </div>
    </div>
  );
}

export default function AgentPage() {
  const router = useRouter();
  const { data: session, update } = useSession();
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const speechRecognitionRef = useRef<{ stop: () => void } | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const operationIdRef = useRef(0);
  const isBusyRef = useRef(false);
  const voiceBaseInputRef = useRef("");
  const [showPricing, setShowPricing] = useState(false);
  const [activeMode, setActiveMode] = useState<"fast" | "think" | "deepsearch">("fast");
  const [liveUsage, setLiveUsage] = useState<{ plan: string; aiUsageCount: number } | null>(null);
  const [hasError, setHasError] = useState(false);
  // Personality & Multi-Agent Persona State
  const [selectedPersona, setSelectedPersona] = useState<string>("project_hr");
  const [showPersonaMenu, setShowPersonaMenu] = useState(false);
  const [showPermissions, setShowPermissions] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(true);
  useEffect(() => {
    try {
      setShowShortcuts(localStorage.getItem("agent.shortcuts.hidden") !== "true");
    } catch { /* Storage may be unavailable. */ }
  }, []);

  function toggleShortcuts() {
    setShowShortcuts(!showShortcuts);
    try {
      localStorage.setItem("agent.shortcuts.hidden", String(showShortcuts));
    } catch { /* Keep the current tab's preference. */ }
  }
  const [permissionsBusy, setPermissionsBusy] = useState(true);
  const [confirmActions, setConfirmActions] = useState(false);
  const [agentPermissions, setAgentPermissions] = useState({ allowPageChanges: false, allowCalendarChanges: false, allowEventDeletion: false, allowMemoryWrites: false });

  useEffect(() => {
    fetch("/api/ai/agent/settings").then(async (res) => {
      if (!res.ok) return;
      const data = await res.json();
      if (data.settings) setAgentPermissions({
        allowPageChanges: Boolean(data.settings.allowPageChanges),
        allowCalendarChanges: Boolean(data.settings.allowCalendarChanges),
        allowEventDeletion: Boolean(data.settings.allowEventDeletion),
        allowMemoryWrites: Boolean(data.settings.allowMemoryWrites),
      });
    }).catch(() => toast.error("Could not load agent permissions"))
      .finally(() => setPermissionsBusy(false));
  }, []);

  const updateAgentPermission = useCallback(async (key: keyof typeof agentPermissions, value: boolean) => {
    const next = { ...agentPermissions, [key]: value };
    setPermissionsBusy(true);
    setConfirmActions(false);
    try {
      const res = await fetch("/api/ai/agent/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error("Could not save agent permissions");
      setAgentPermissions(next);
    } catch {
      toast.error("Could not save agent permissions");
    } finally {
      setPermissionsBusy(false);
    }
  }, [agentPermissions]);

  // Chat Session Persistence State
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<Array<{ _id: string; title: string; personaId: string; updatedAt: string }>>([]);
  const [showSessionMenu, setShowSessionMenu] = useState(false);

  // Memory Modal & Action History Drawer States
  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [historyDrawerTab, setHistoryDrawerTab] = useState<"chats" | "actions">("chats");

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const currentPersona = PERSONAS.find((p) => p.id === selectedPersona) || PERSONAS[0];

  const isTyping = input.trim().length > 0 && !isLoading;
  const botState: BotCharacterState = hasError
    ? "error"
    : isLoading
    ? activeMode === "deepsearch"
      ? "deepsearch"
      : activeMode === "think"
      ? "thinking"
      : "fast"
    : activeMode === "deepsearch"
    ? "deepsearch"
    : activeMode === "think"
    ? "thinking"
    : isTyping
    ? "fast"
    : "idle";

  const plan = liveUsage?.plan ?? session?.user?.plan ?? "free";
  const aiUsageCount = liveUsage?.aiUsageCount ?? session?.user?.aiUsageCount ?? 0;
  const FREE_LIMIT = 3;
  const isLimitReached = plan === "free" && aiUsageCount >= FREE_LIMIT;
  const remainingFree = Math.max(0, FREE_LIMIT - aiUsageCount);

  // Slash Command Menu & Autocomplete State
  const [slashIndex, setSlashIndex] = useState(0);
  const [isSlashDismissed, setIsSlashDismissed] = useState(false);

  const slashMatch = input.match(/(?:^|\s)([\/@][a-zA-Z0-9_-]*)$/);
  const slashQuery = slashMatch ? slashMatch[1].toLowerCase() : "";
  const isSlashActive = Boolean(slashMatch) && !isSlashDismissed && !isLoading;

  const filteredSkills = isSlashActive
    ? AGENT_SKILLS.filter((skill) => {
        if (slashQuery === "/" || slashQuery === "") return true;
        if (slashQuery === "@") return skill.prefix.startsWith("@");
        const cleanQuery = slashQuery.replace(/^[\/@]/, "");
        return (
          skill.label.toLowerCase().includes(slashQuery) ||
          skill.id.toLowerCase().includes(cleanQuery) ||
          skill.title.toLowerCase().includes(cleanQuery) ||
          skill.category.toLowerCase().includes(cleanQuery)
        );
      })
    : [];

  const showSlashMenu = isSlashActive && filteredSkills.length > 0;
  const activeSkillRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (showSlashMenu) activeSkillRef.current?.scrollIntoView({ block: "nearest" });
  }, [showSlashMenu, slashIndex]);

  // Selected Tool Blocks State
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  const toggleSkill = useCallback((skillId: string) => {
    setIsSlashDismissed(true);
    setSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId]
    );
    inputRef.current?.focus();
  }, []);

  const removeSkill = useCallback((skillId: string) => {
    setSelectedSkills((prev) => prev.filter((id) => id !== skillId));
    inputRef.current?.focus();
  }, []);

  const applySkill = useCallback((skill: AgentSkill) => {
    setSelectedSkills((prev) => (prev.includes(skill.id) ? prev : [...prev, skill.id]));
    setInput((prev) => prev.replace(/(?:^|\s)([\/@][a-zA-Z0-9_-]*)$/, "").trimStart());
    setSlashIndex(0);
    setIsSlashDismissed(false);
    inputRef.current?.focus();
  }, []);

  const stopDictation = useCallback(() => {
    const recognition = speechRecognitionRef.current;
    speechRecognitionRef.current = null;
    try { recognition?.stop(); } catch { /* Already stopped. */ }
    setIsListening(false);
  }, []);

  const resetDraft = useCallback(() => {
    stopDictation();
    setInput("");
    setSelectedSkills([]);
    setConfirmActions(false);
    setIsSlashDismissed(false);
    setSlashIndex(0);
    setHasError(false);
  }, [stopDictation]);

  const [openingChat, setOpeningChat] = useState(false);

  // Load a chat session
  const loadSession = useCallback(async (sessionId: string) => {
    const operationId = ++operationIdRef.current;
    abortControllerRef.current?.abort("session-switch");
    abortControllerRef.current = null;
    try {
      isBusyRef.current = true;
      setOpeningChat(true);
      setIsLoading(true);
      const res = await fetch(`/api/ai/agent/sessions/${sessionId}`);
      if (operationId !== operationIdRef.current) return;
      if (!res.ok) throw new Error("Failed to load conversation");
      const data = await res.json();
      if (operationId !== operationIdRef.current) return;
      if (!data.session) throw new Error("Conversation data is missing");
      resetDraft();
      setCurrentSessionId(data.session._id);
      if (data.session.personaId) {
        setSelectedPersona(data.session.personaId);
      }
      const loadedMsgs = (data.session.messages || []).map((m: any) => ({
        id: m.id || msgId(),
        role: m.role,
        text: m.role === "assistant" ? cleanAiText(m.text) : m.text,
        toolCalls: m.toolCalls,
        mode: m.mode || "fast",
        timestamp: new Date(m.timestamp || Date.now()),
      }));
      setMessages(loadedMsgs);
    } catch {
      if (operationId === operationIdRef.current) {
        toast.error("Failed to load conversation");
      }
    } finally {
      if (operationId === operationIdRef.current) {
        isBusyRef.current = false;
        setIsLoading(false);
        setOpeningChat(false);
        setShowSessionMenu(false);
      }
    }
  }, [resetDraft]);

  // Keep the welcome screen available until the user explicitly resumes a chat.
  const sessionListRequest = useRef(0);
  const fetchSessions = useCallback(async () => {
    const request = ++sessionListRequest.current;
    try {
      const res = await fetch("/api/ai/agent/sessions");
      if (!res.ok) return;
      const data = await res.json();
      if (request === sessionListRequest.current) setSessions(data.sessions ?? []);
    } catch {
      // A temporary history outage should not block a new conversation.
    }
  }, []);

  // Start new chat
  const createNewSession = useCallback(() => {
    operationIdRef.current += 1;
    abortControllerRef.current?.abort("session-switch");
    abortControllerRef.current = null;
    isBusyRef.current = false;
    setCurrentSessionId(null);
    setOpeningChat(false);
    setIsLoading(false);
    setMessages([]);
    setShowSessionMenu(false);
    resetDraft();
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [resetDraft]);

  useEffect(() => {
    window.addEventListener("agent:new-chat", createNewSession);
    return () => window.removeEventListener("agent:new-chat", createNewSession);
  }, [createNewSession]);

  // Delete chat session
  const deleteSession = useCallback(
    async (sessionId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        const res = await fetch(`/api/ai/agent/sessions/${sessionId}`, { method: "DELETE" });
        if (res.ok) {
          sessionListRequest.current++;
          setSessions((prev) => prev.filter((s) => s._id !== sessionId));
          if (currentSessionId === sessionId) createNewSession();
          toast.success("Chat deleted");
        } else {
          toast.error("Failed to delete chat");
        }
      } catch {
        toast.error("Failed to delete chat");
      }
    },
    [currentSessionId, createNewSession]
  );

  // Sync actual usage and fetch sessions on mount
  const refreshUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/user/plan");
      if (res.ok) {
        const data = await res.json();
        setLiveUsage({ plan: data.plan || "free", aiUsageCount: data.aiUsageCount || 0 });
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    refreshUsage();
    fetchSessions();
    return () => {
      abortControllerRef.current?.abort();
      try {
        speechRecognitionRef.current?.stop();
      } catch {
        // Recognition may already have stopped while unmounting.
      }
    };
  }, [refreshUsage, fetchSessions]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    const field = inputRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = Math.min(field.scrollHeight, 180) + "px";
  }, [input]);

  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    setIsSlashDismissed(false);
    setSlashIndex(0);
    if (hasError) setHasError(false);
  }

  const stopGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const saveResponseAsPage = useCallback(
    async (text: string) => {
      try {
        const cleaned = cleanAiText(text);
        const title = derivePageTitleFromAnswer(cleaned);
        const blocks = parseMarkdownToBlocks(cleaned).map(checklistItemToPageBlock);
        const created = await createPage({
          title,
          icon: "✨",
          blocks,
        });
        useWorkspaceStore.getState().refreshPages();
        window.dispatchEvent(new Event("page-updated"));
        toast.success(`Saved "${created.title}" to workspace`, {
          action: {
            label: "Open",
            onClick: () => router.push(`/dashboard/${created._id}`),
          },
        });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save page");
      }
    },
    [router]
  );

  const sendMessage = useCallback(
    async (text: string, options?: { skipSkillPrefixes?: boolean; pageRetry?: boolean }) => {
      const trimmed = text.trim();
      const useSkillPrefixes = !options?.skipSkillPrefixes && selectedSkills.length > 0;
      if ((!trimmed && !useSkillPrefixes) || isLoading || isBusyRef.current) return;

      if (isLimitReached) {
        setHasError(true);
        setShowPricing(true);
        return;
      }

      // Prepend selected tool blocks
      const toolPrefixes = useSkillPrefixes
        ? selectedSkills
            .map((id) => AGENT_SKILLS.find((s) => s.id === id)?.prefix || "")
            .filter((prefix) => !trimmed.toLowerCase().startsWith(prefix) && trimmed.toLowerCase() !== prefix.trim())
            .join("")
        : "";
      const fullMessage = toolPrefixes ? `${toolPrefixes}${trimmed}` : trimmed;
      const pageRequest = options?.pageRetry || /^\/page(?:\s|$)/i.test(fullMessage)
        || /^(?:please\s+)?(?:create|make|update|edit)\s+(?:(?:a|the|my|new|notion)\s+)*page\b/i.test(trimmed);
      let confirmForThisRequest = confirmActions;
      if (pageRequest) {
        if (permissionsBusy) {
          toast.error("Wait for agent permissions to finish loading, then try again.");
          return;
        }
        if (!agentPermissions.allowPageChanges) {
          setShowPermissions(true);
          toast.error('Enable “Create and edit pages” in Permissions, then try again.');
          return;
        }
        if (!confirmForThisRequest) {
          if (!window.confirm(`Allow the agent to make changes using your enabled permissions for this request only?\n\n${fullMessage}`)) return;
          confirmForThisRequest = true;
        }
      }
      stopDictation();
      setConfirmActions(false);

      const userMsg: AgentMessage = {
        id: msgId(),
        role: "user",
        text: fullMessage,
        timestamp: new Date(),
        mode: activeMode,
      };

      setMessages((prev) => [...prev, userMsg]);
      isBusyRef.current = true;
      if (!options?.skipSkillPrefixes) {
        setInput("");
        setSelectedSkills([]);
        if (inputRef.current) {
          inputRef.current.style.height = "auto";
        }
      }
      setIsLoading(true);
      setHasError(false);

      const operationId = ++operationIdRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        // Augment prompt context if DeepSearch or Think mode is toggled (preserving selected skill prefixes)
        let queryMessage = fullMessage;
        if (activeMode === "deepsearch") {
          queryMessage = `[Mode: DeepSearch - Perform comprehensive search across workspace notes and web tools] ${fullMessage}`;
        } else if (activeMode === "think") {
          queryMessage = `[Mode: Extended Reasoning - Think step-by-step] ${fullMessage}`;
        }

        const res = await fetch("/api/ai/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: queryMessage,
            displayMessage: fullMessage,
            sessionId: currentSessionId,
            personaId: selectedPersona,
            history: messages.slice(-10).map(({ role, text }) => ({ role, text })),
            mode: activeMode,
            confirmActions: confirmForThisRequest,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (operationId !== operationIdRef.current) return;
        if (res.status === 403 && data.quotaExceeded) {
          setLiveUsage({ plan: "free", aiUsageCount: FREE_LIMIT });
          await update();
          if (operationId !== operationIdRef.current) return;
          setHasError(true);
          setShowPricing(true);
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || `Agent request failed (${res.status})`);
        }

        await refreshUsage();
        if (operationId !== operationIdRef.current) return;
        const rawAnswer = data.answer;
        const answer = (rawAnswer ? cleanAiText(rawAnswer) : "") || "Request processed.";

        if (data.sessionId && data.sessionId !== currentSessionId) {
          setCurrentSessionId(data.sessionId);
        }
        void fetchSessions();

        const assistantMsg: AgentMessage = {
          id: msgId(),
          role: "assistant",
          text: answer,
          toolCalls: Array.isArray(data.toolCalls) ? data.toolCalls : [],
          isError: Boolean(data.isError) || isAgentErrorMessage(answer),
          timestamp: new Date(),
          mode: activeMode,
        };

        if (assistantMsg.isError) {
          setHasError(true);
        }
        setMessages((prev) => [...prev, assistantMsg]);

        if (
          (data.toolCalls ?? []).some(
            (tc: ToolCall) =>
              (tc.tool === "create_page" ||
                tc.tool === "update_page" ||
                tc.tool === "create_calendar_event" ||
                tc.tool === "update_calendar_event") &&
              !isFailedToolOutput(tc.output)
          )
        ) {
          useWorkspaceStore.getState().refreshPages();
          window.dispatchEvent(new Event("page-updated"));
        }
      } catch (error) {
        if (operationId !== operationIdRef.current) return;
        if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
          setMessages((prev) => [
            ...prev,
            {
              id: msgId(),
              role: "assistant",
              text: "Generation stopped.",
              timestamp: new Date(),
              mode: activeMode,
            },
          ]);
          return;
        }
        setHasError(true);
        setMessages((prev) => [
          ...prev,
          {
            id: msgId(),
            role: "assistant",
            text: error instanceof Error && error.message && !(error instanceof TypeError)
              ? error.message
              : "Connection error. Ensure the Python RAG agent service is running on port 8000 (`npm run dev`).",
            timestamp: new Date(),
            mode: activeMode,
          },
        ]);
      } finally {
        if (operationId === operationIdRef.current) {
          isBusyRef.current = false;
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
          setIsLoading(false);
          inputRef.current?.focus();
        }
      }
    },
    [isLoading, isLimitReached, messages, update, activeMode, currentSessionId, selectedPersona, selectedSkills, fetchSessions, refreshUsage, confirmActions, stopDictation, permissionsBusy, agentPermissions.allowPageChanges]
  );

  const retryFromIndex = useCallback(
    (assistantIndex: number) => {
      if (isLoading) return;
      for (let i = assistantIndex - 1; i >= 0; i--) {
        if (messages[i]?.role === "user") {
          const pageRetry = messages[assistantIndex]?.toolCalls?.some(
            ({ tool }) => tool === "create_page" || tool === "update_page"
          );
          void sendMessage(messages[i].text, { skipSkillPrefixes: true, pageRetry });
          return;
        }
      }
    },
    [isLoading, messages, sendMessage]
  );

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing) return;
    if (showSlashMenu && filteredSkills.length > 0 && !e.shiftKey) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashIndex((prev) => (prev + 1) % filteredSkills.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashIndex((prev) => (prev - 1 + filteredSkills.length) % filteredSkills.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        applySkill(filteredSkills[slashIndex] || filteredSkills[0]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setIsSlashDismissed(true);
        return;
      }
    }

    if (e.key === "Backspace" && input === "" && selectedSkills.length > 0) {
      e.preventDefault();
      setSelectedSkills((prev) => prev.slice(0, -1));
      return;
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  function toggleVoice() {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      toast.error("Speech recognition is not supported in this browser.");
      return;
    }
    if (isListening) {
      stopDictation();
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const r = new SR();
    speechRecognitionRef.current = r;
    voiceBaseInputRef.current = input;
    r.continuous = false;
    r.interimResults = true;
    r.lang = "en-US";
    r.onstart = () => { if (speechRecognitionRef.current === r) setIsListening(true); };
    r.onresult = (e: any) => {
      if (speechRecognitionRef.current !== r) return;
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setInput(appendVoiceTranscript(voiceBaseInputRef.current, t));
    };
    r.onerror = () => {
      if (speechRecognitionRef.current !== r) return;
      speechRecognitionRef.current = null;
      setIsListening(false);
    };
    r.onend = () => {
      if (speechRecognitionRef.current !== r) return;
      speechRecognitionRef.current = null;
      setIsListening(false);
    };
    try {
      r.start();
    } catch {
      speechRecognitionRef.current = null;
      setIsListening(false);
      toast.error("Could not start speech recognition. Please try again.");
    }
  }

  const showWelcome = messages.length === 0;

  return (
    <div className="flex flex-col h-full bg-[#06060a] text-zinc-100 overflow-hidden font-sans selection:bg-white/20 selection:text-white relative">
      {/* Deep ambient spotlight — more visible, more dramatic */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_-5%,rgba(99,91,255,0.14),transparent_70%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_40%_30%_at_80%_80%,rgba(168,85,247,0.05),transparent)] pointer-events-none" />
      {/* Fine dot grid */}
      <div className="absolute inset-0 [background-image:radial-gradient(rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_30%,#000_60%,transparent_100%)] pointer-events-none" />

      {/* Pricing Paywall Modal */}
      <PricingModal
        isOpen={showPricing}
        onClose={() => setShowPricing(false)}
        onUpgradeSuccess={async () => {
          await update();
          setShowPricing(false);
        }}
      />

      {/* AI Memory Manager Modal */}
      <AgentMemoryModal
        isOpen={showMemoryModal}
        onClose={() => setShowMemoryModal(false)}
      />

      {/* Changes & History Audit Log Drawer */}
      <AgentHistoryDrawer
        isOpen={showHistoryDrawer}
        onClose={() => { setShowHistoryDrawer(false); void fetchSessions(); }}
        initialTab={historyDrawerTab}
        onSelectSession={loadSession}
        currentSessionId={currentSessionId}
        onNewChat={createNewSession}
      />

      {/* ─── Premium Command Strip ─────────────────────────────────────────── */}
      <div className="shrink-0 relative z-20">
        {/* Thin accent line at top */}
        <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />

        <div className="flex items-center h-11 px-2 sm:px-3 gap-1 bg-black/40 backdrop-blur-xl border-b border-white/[0.06]">

          {/* ── Persona Trigger ────────────────────────────────────────────── */}
          <div className="relative">
            <button
              id="persona-trigger"
              onClick={() => { setShowPersonaMenu((p) => !p); setShowSessionMenu(false); }}
              className={`group flex items-center gap-1.5 h-7 pl-2 pr-2.5 rounded-lg transition-all duration-150 text-[11px] font-semibold tracking-wide select-none ${
                showPersonaMenu
                  ? "bg-white/10 text-white"
                  : "text-zinc-400 hover:text-white hover:bg-white/6"
              }`}
            >
              <span className="text-[13px] leading-none">{currentPersona.icon}</span>
              <span className="hidden sm:inline">{currentPersona.name}</span>
              <span className={`hidden sm:inline text-[9px] font-mono px-1 py-px rounded leading-none border ${currentPersona.accent}`}>
                {currentPersona.badge}
              </span>
              <ChevronDown className={`h-3 w-3 text-zinc-500 transition-transform duration-200 ${showPersonaMenu ? "rotate-180" : ""}`} />
            </button>

            {showPersonaMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowPersonaMenu(false)} />
                <div className="absolute left-0 top-[calc(100%+6px)] w-[260px] rounded-xl border border-white/10 bg-[#0d0d12] shadow-[0_8px_48px_rgba(0,0,0,0.8)] ring-1 ring-black/50 z-50 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="px-3 pt-2.5 pb-1.5 border-b border-white/[0.06]">
                    <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">Agent personality</p>
                  </div>
                  <div className="p-1.5 space-y-px">
                    {PERSONAS.map((p) => {
                      const active = selectedPersona === p.id;
                      return (
                        <button
                          key={p.id}
                          onClick={() => { setSelectedPersona(p.id); setShowPersonaMenu(false); toast.success(`Switched to ${p.name}`); }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-all duration-100 group ${
                            active ? "bg-white/10" : "hover:bg-white/5"
                          }`}
                        >
                          <div className={`h-7 w-7 rounded-lg flex items-center justify-center text-sm shrink-0 transition ${active ? "bg-white/10" : "bg-white/5 group-hover:bg-white/8"}`}>
                            {p.icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-xs font-semibold ${active ? "text-white" : "text-zinc-300 group-hover:text-white"} transition`}>
                                {p.name}
                              </span>
                              <span className={`text-[9px] font-mono px-1 rounded border leading-4 ${p.accent}`}>{p.badge}</span>
                            </div>
                            <p className="text-[10px] text-zinc-500 mt-0.5 truncate">{p.description}</p>
                          </div>
                          {active && <div className="h-1.5 w-1.5 rounded-full bg-white shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Separator */}
          <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

          {/* ── Session Switcher ───────────────────────────────────────────── */}
          <div className="relative flex-1 min-w-0 flex justify-center">
            <button
              id="session-trigger"
              onClick={() => { setShowSessionMenu((p) => !p); setShowPersonaMenu(false); }}
              className={`flex items-center gap-1.5 h-7 px-2.5 rounded-lg transition-all duration-150 text-[11px] max-w-[220px] sm:max-w-xs ${
                showSessionMenu
                  ? "bg-white/8 text-white"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <MessagesSquare className="h-3 w-3 shrink-0 text-zinc-500" />
              <span className="truncate font-medium">
                {sessions.find((s) => s._id === currentSessionId)?.title || "New conversation"}
              </span>
              <ChevronDown className={`h-3 w-3 text-zinc-600 shrink-0 transition-transform duration-200 ${showSessionMenu ? "rotate-180" : ""}`} />
            </button>

            {showSessionMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowSessionMenu(false)} />
                <div className="absolute left-1/2 -translate-x-1/2 top-[calc(100%+6px)] w-72 rounded-xl border border-white/10 bg-[#0d0d12] shadow-[0_8px_48px_rgba(0,0,0,0.8)] ring-1 ring-black/50 z-50 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="flex items-center justify-between px-3 pt-2.5 pb-2 border-b border-white/[0.06]">
                    <p className="text-[10px] font-semibold text-zinc-500 uppercase tracking-widest">Chat history</p>
                    <button
                      onClick={createNewSession}
                      className="flex items-center gap-1 text-[11px] text-white/70 hover:text-white font-medium bg-white/8 hover:bg-white/12 px-2 py-1 rounded-md transition"
                    >
                      <Plus className="h-3 w-3" />
                      <span>New chat</span>
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto p-1.5 space-y-px">
                    {sessions.length === 0 ? (
                      <div className="py-6 text-center">
                        <MessagesSquare className="h-5 w-5 text-zinc-700 mx-auto mb-1.5" />
                        <p className="text-[11px] text-zinc-600">No saved chats yet</p>
                      </div>
                    ) : (
                      sessions.map((s) => {
                        const active = currentSessionId === s._id;
                        return (
                          <div
                            key={s._id}
                            onClick={() => loadSession(s._id)}
                            className={`group flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition ${
                              active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              {active && <div className="h-1.5 w-1.5 rounded-full bg-white/60 shrink-0" />}
                              <span className="text-[11px] truncate">{s.title}</span>
                            </div>
                            <button
                              onClick={(e) => deleteSession(s._id, e)}
                              className="opacity-0 group-hover:opacity-100 ml-2 p-1 rounded text-zinc-600 hover:text-red-400 transition shrink-0"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Separator */}
          <div className="w-px h-4 bg-white/[0.08] mx-0.5" />

          {/* ── Right Actions ──────────────────────────────────────────────── */}
          <div className="flex items-center gap-0.5 sm:gap-1">
            <button
              onClick={() => {
                setHistoryDrawerTab("chats");
                setShowHistoryDrawer(true);
              }}
              title="View previous conversations"
              className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-medium border transition-all duration-150 ${showHistoryDrawer && historyDrawerTab === "chats" ? "bg-white/12 border-white/20 text-white" : "text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 border-white/10"}`}
            >
              <MessagesSquare className="h-3.5 w-3.5 text-sky-400 group-hover:text-sky-300 transition" />
              <span className="hidden md:inline">Previous Chats ({sessions.length})</span>
            </button>

            <button
              onClick={createNewSession}
              title="Start a new chat conversation"
              className="group flex items-center gap-1.5 h-7 px-2 rounded-lg text-[11px] font-medium text-zinc-400 hover:text-white hover:bg-white/6 border border-white/5 transition-all duration-150"
            >
              <Plus className="h-3.5 w-3.5 text-zinc-400 group-hover:text-white transition" />
              <span className="hidden sm:inline">New Chat</span>
            </button>

            <button
              onClick={() => setShowMemoryModal(true)}
              title="Manage agent memory"
              className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-medium transition-all duration-150 ${showMemoryModal ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white hover:bg-white/6"}`}
            >
              <Brain className="h-3.5 w-3.5 text-purple-400/70 group-hover:text-purple-300 transition" />
              <span className="hidden sm:inline">Memory</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowPermissions((open) => !open)}
                title="Configure agent permissions"
                aria-expanded={showPermissions}
                className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-medium transition-all duration-150 ${showPermissions ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white hover:bg-white/6"}`}
              >
                <Settings2 className="h-3.5 w-3.5 text-zinc-500" />
                <span className="hidden sm:inline">Permissions</span>
              </button>
              {showPermissions && (
                <>
                  <button className="fixed inset-0 z-40 cursor-default" aria-label="Close permissions" onClick={() => setShowPermissions(false)} />
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 rounded-xl border border-white/10 bg-[#101015] p-3 shadow-2xl">
                    <p className="text-xs font-semibold text-white">Agent permissions</p>
                    <p className="mt-1 mb-3 text-[10px] leading-relaxed text-zinc-500">Allowed changes still need your approval for each request.</p>
                    {([
                      ["allowPageChanges", "Create and edit pages"],
                      ["allowCalendarChanges", "Create and edit events"],
                      ["allowEventDeletion", "Delete calendar events"],
                      ["allowMemoryWrites", "Save facts to agent memory"],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="flex items-center justify-between gap-3 border-t border-white/[0.06] py-2.5 text-[11px] text-zinc-300">
                        <span>{label}</span>
                        <input
                          type="checkbox"
                          checked={agentPermissions[key]}
                          disabled={permissionsBusy}
                          onChange={(event) => void updateAgentPermission(key, event.target.checked)}
                          className="h-4 w-4 accent-indigo-400"
                        />
                      </label>
                    ))}
                    <p className="mt-1 text-[10px] text-zinc-600">Settings apply to your workspace account and default to off.</p>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => {
                setHistoryDrawerTab("actions");
                setShowHistoryDrawer(true);
              }}
              title="View action history"
              className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-medium transition-all duration-150 ${showHistoryDrawer && historyDrawerTab === "actions" ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white hover:bg-white/6"}`}
            >
              <History className="h-3.5 w-3.5 text-zinc-500 group-hover:text-zinc-300 transition" />
              <span className="hidden sm:inline">Actions</span>
            </button>
          </div>

        </div>
        {/* Bottom separator */}
        <div className="h-px w-full bg-gradient-to-r from-transparent via-white/[0.04] to-transparent" />
      </div>


      {/* Messages Thread or Welcome Hero */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 sm:py-8 scrollbar-thin scrollbar-thumb-white/10 relative z-10">
        {showWelcome ? (
          <div
            className="flex flex-col items-center justify-center min-h-[470px] max-w-3xl mx-auto text-center py-5"
          >

            {/* Bot Logo — untouched */}
            <div className="mb-7 relative flex flex-col items-center justify-center">
              <AnimatedBotLogo size="lg" state={botState} showStatusBadge={true} />
            </div>

            {/* ── Premium Gradient Headline ── */}
            <h1 className="text-[2rem] sm:text-[2.5rem] font-bold tracking-[-0.03em] leading-[1.15] bg-gradient-to-b from-white via-white/90 to-zinc-400 bg-clip-text text-transparent">
              What would you like to move forward today?
            </h1>
            <p className="text-zinc-300 text-[13px] sm:text-sm mt-3 max-w-sm leading-relaxed font-normal tracking-wide">
              Search your workspace, shape ideas into pages, plan meetings, or research a topic with sources.
            </p>

            {/* ── Keyboard-shortcut style Chips ── */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 mt-6">
              {QUICK_CHIPS.map((chip, index) => {
                const copy = WELCOME_QUICK_CHIP_COPY[index];
                return (
                <button
                  key={chip.label}
                  onClick={() => { setInput(copy.text); inputRef.current?.focus(); }}
                  className="group flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-transparent hover:bg-white/5 border border-white/[0.1] hover:border-white/20 transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                >
                  <span>{copy.label}</span>
                  <ArrowUpRight className="h-3 w-3 opacity-0 transition group-hover:opacity-70" />
                </button>
                );
              })}
            </div>

            {/* ── Premium Skill Cards ── */}
            <div className="w-full mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-left">
              {AGENT_SKILLS.map((skill, i) => {
                const Icon = skill.icon;
                // Subtle per-card accent colors
                const accents = [
                  "group-hover:text-sky-300 group-hover:bg-sky-500/8 group-hover:border-sky-500/20",
                  "group-hover:text-violet-300 group-hover:bg-violet-500/8 group-hover:border-violet-500/20",
                  "group-hover:text-emerald-300 group-hover:bg-emerald-500/8 group-hover:border-emerald-500/20",
                  "group-hover:text-amber-300 group-hover:bg-amber-500/8 group-hover:border-amber-500/20",
                  "group-hover:text-rose-300 group-hover:bg-rose-500/8 group-hover:border-rose-500/20",
                  "group-hover:text-cyan-300 group-hover:bg-cyan-500/8 group-hover:border-cyan-500/20",
                ];
                const iconAccents = [
                  "group-hover:text-sky-400",
                  "group-hover:text-violet-400",
                  "group-hover:text-emerald-400",
                  "group-hover:text-amber-400",
                  "group-hover:text-rose-400",
                  "group-hover:text-cyan-400",
                ];
                const accent = accents[i % accents.length];
                const iconAccent = iconAccents[i % iconAccents.length];
                return (
                  <button
                    key={skill.id}
                    onClick={() => { setInput(skill.samplePrompt); inputRef.current?.focus(); }}
                    className={`group flex flex-col gap-3 p-4 rounded-xl border border-white/[0.1] bg-white/[0.035] hover:bg-white/[0.055] ${accent} transition-all duration-200 text-left active:scale-[0.985] relative overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40`}
                  >
                    {/* Subtle glow on hover */}
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(255,255,255,0.04),transparent)]" />

                    <div className="flex items-start justify-between">
                      <div className={`h-8 w-8 rounded-lg bg-white/5 border border-white/[0.08] flex items-center justify-center text-zinc-400 ${iconAccent} transition-colors shrink-0`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 text-zinc-500 group-hover:text-zinc-300 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
                    </div>

                    <div>
                      <p className="text-[11px] font-mono text-zinc-400 mb-1">{skill.label}</p>
                      <span className="text-sm font-semibold text-zinc-100 group-hover:text-white transition-colors block leading-snug">
                        {skill.title}
                      </span>
                      <p className="text-xs text-zinc-400 mt-1 leading-relaxed line-clamp-2">
                        {skill.description}
                      </p>
                      <p className="mt-2 text-[11px] font-medium text-zinc-400 transition-colors group-hover:text-zinc-200">Use this prompt →</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {sessions.length > 0 && (
              <div className="mt-6 w-full border-t border-white/[0.06] pt-4 text-left">
                <div className="mb-2 flex items-center justify-between px-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-600">Continue recent work</p>
                  <button onClick={() => { setHistoryDrawerTab("chats"); setShowHistoryDrawer(true); }} className="text-[11px] font-medium text-zinc-500 hover:text-zinc-200">View all</button>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {sessions.slice(0, 3).map((session) => (
                    <button key={session._id} onClick={() => loadSession(session._id)} className="group flex min-w-0 items-center gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-left transition hover:border-white/[0.13] hover:bg-white/[0.05]">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/[0.06] text-sky-400"><MessagesSquare className="h-3.5 w-3.5" /></div>
                      <div className="min-w-0"><p className="truncate text-[11px] font-medium text-zinc-400 group-hover:text-zinc-100">{session.title}</p><p className="mt-0.5 text-[10px] text-zinc-700">Resume conversation</p></div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 pb-6">
            {messages.map((msg, idx) =>
              msg.role === "user" ? (
                <UserMessage key={msg.id} msg={msg} />
              ) : (
                <AssistantMessage
                  key={msg.id}
                  msg={msg}
                  personaName={currentPersona.name}
                  onOpenMemory={() => setShowMemoryModal(true)}
                  onRetry={() => retryFromIndex(idx)}
                  onSaveAsPage={saveResponseAsPage}
                />
              )
            )}
            {isLoading && !openingChat && <AgentProgressIndicator mode={activeMode} personaName={currentPersona.name} />}
            <div ref={scrollRef} />
          </div>
        )}
      </div>


      {/* Notion Agent Floating Command Input Bar */}
      <div
        className={`shrink-0 max-w-3xl mx-auto w-full px-4 pb-4 ${showWelcome ? "pt-2" : "pt-1"}`}
      >
        {isLimitReached ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-white/8 border border-white/12 flex items-center justify-center text-white shrink-0">
                <Lock className="h-4.5 w-4.5" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Free message limit reached (3/3)</p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Upgrade to Pro for unlimited Notion Agent, calendar actions, and deep search.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPricing(true)}
                className="px-4 py-2 rounded-xl bg-white text-black font-bold text-xs hover:bg-zinc-200 transition active:scale-95 shrink-0"
              >
                Upgrade to Pro
              </button>
            </div>
          </div>
        ) : (
          <div className="relative">
            {/* Slash Command Autocomplete Box */}
            {showSlashMenu && filteredSkills.length > 0 && (
              <div className="absolute bottom-full mb-2 left-0 right-0 rounded-xl border border-white/[0.08] bg-[#0c0c10]/98 backdrop-blur-2xl shadow-[0_-4px_48px_rgba(0,0,0,0.7)] ring-1 ring-black/60 z-50 overflow-hidden animate-in fade-in slide-in-from-bottom-1 duration-100">
                {/* Header */}
                <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.05]">
                  <span className="text-[10px] font-semibold text-zinc-600 uppercase tracking-widest">Agent skills</span>
                  <span className="text-[10px] font-mono text-zinc-700">↑↓ navigate · ↵ select · esc</span>
                </div>

                {/* Results */}
                <div className="max-h-[240px] overflow-y-auto py-1 no-scrollbar">
                  {filteredSkills.map((skill, idx) => {
                    const Icon = skill.icon;
                    const isSelected = idx === slashIndex;
                    return (
                      <button
                        ref={isSelected ? activeSkillRef : undefined}
                        key={skill.id}
                        type="button"
                        onClick={() => applySkill(skill)}
                        className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors duration-75 ${
                          isSelected ? "bg-white/8" : "hover:bg-white/4"
                        }`}
                      >
                        {/* Icon */}
                        <div className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isSelected ? "bg-white/10 text-white" : "bg-white/4 text-zinc-500"
                        }`}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>

                        {/* Text */}
                        <div className="flex-1 min-w-0 flex items-center gap-2.5">
                          <span className={`font-mono text-[12px] font-semibold shrink-0 ${isSelected ? "text-white" : "text-zinc-400"}`}>
                            {skill.label}
                          </span>
                          <span className={`text-[11px] truncate ${isSelected ? "text-zinc-300" : "text-zinc-600"}`}>
                            {skill.title}
                          </span>
                        </div>

                        {/* Category + tab hint */}
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] text-zinc-700 font-medium hidden sm:inline">{skill.category}</span>
                          {isSelected && (
                            <kbd className="px-1.5 py-px rounded bg-white/8 border border-white/10 text-zinc-500 font-mono text-[10px]">⇥</kbd>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}


            {/* ── Input capsule ── */}
            <div className="rounded-2xl border border-white/[0.14] bg-[#0c0c11]/98 backdrop-blur-2xl shadow-[0_2px_40px_rgba(0,0,0,0.6)] focus-within:border-white/30 focus-within:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_2px_40px_rgba(0,0,0,0.6)] transition-all duration-200">

              {showWelcome && (
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-300"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />Ready to work with your workspace</span>
                  {showShortcuts && <span className="hidden text-[11px] text-zinc-400 sm:inline">Select a skill to give the Agent the right context</span>}
                </div>
              )}

              {/* ── Tool chips row ── */}
              <div className={`flex items-center gap-1.5 px-3 ${showShortcuts ? "border-b border-white/[0.06] py-2" : "pt-1"}`}>
                <button
                  type="button"
                  aria-expanded={showShortcuts}
                  aria-controls="agent-shortcuts"
                  title={showShortcuts ? "Hide shortcuts" : "Show shortcuts"}
                  onClick={toggleShortcuts}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-zinc-400 hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
                >
                  <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 motion-safe:transition-transform ${showShortcuts ? "" : "-rotate-90"}`} />
                  Shortcuts
                </button>
                <div id="agent-shortcuts" className={showShortcuts ? "flex min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar" : "hidden"}>
                {AGENT_SKILLS.map((skill) => {
                  const Icon = skill.icon;
                  const isSelected = selectedSkills.includes(skill.id);
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      onClick={() => toggleSkill(skill.id)}
                      className={`inline-flex min-h-8 items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition shrink-0 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 ${
                        isSelected
                          ? "bg-white/90 text-zinc-950 shadow-sm"
                          : "text-zinc-300 hover:text-white hover:bg-white/8"
                      }`}
                      title={skill.title}
                    >
                      <Icon className={`h-3 w-3 shrink-0 ${isSelected ? "text-zinc-900" : ""}`} />
                      <span>{skill.label}</span>
                    </button>
                  );
                })}
                </div>
              </div>

              {/* Active tool blocks */}
              {selectedSkills.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 px-3 pt-2 animate-in fade-in slide-in-from-top-1 duration-150">
                  {selectedSkills.map((skillId) => {
                    const skill = AGENT_SKILLS.find((s) => s.id === skillId);
                    if (!skill) return null;
                    const Icon = skill.icon;
                    return (
                      <span key={skill.id} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md bg-white/8 border border-white/12 text-zinc-300 text-[11px] font-mono">
                        <Icon className="h-3 w-3 text-indigo-400 shrink-0" />
                        <span>{skill.label}</span>
                        <button type="button" onClick={() => removeSkill(skill.id)} className="ml-0.5 h-3.5 w-3.5 rounded flex items-center justify-center hover:bg-white/15 text-zinc-600 hover:text-white transition">
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* ── Textarea ── */}
              <label className={`mx-3 mb-1 inline-flex min-h-7 items-center gap-2 rounded-lg px-2 text-[11px] ${Object.values(agentPermissions).some(Boolean) ? "text-zinc-300" : "text-zinc-600"}`}>
                <input
                  type="checkbox"
                  checked={confirmActions}
                  disabled={!Object.values(agentPermissions).some(Boolean) || isLoading}
                  onChange={(event) => setConfirmActions(event.target.checked)}
                  className="h-3.5 w-3.5 accent-indigo-400"
                />
                <ShieldCheck className="h-3.5 w-3.5" />
                Confirm agent changes for this request
                {!Object.values(agentPermissions).some(Boolean) && <span className="text-zinc-600">(enable a permission above first)</span>}
              </label>
              <textarea
                ref={inputRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Ask about your workspace, plan work, or draft a page…"
                rows={1}
                disabled={isLoading}
                className="w-full resize-none bg-transparent text-base text-white placeholder:text-zinc-400 outline-none leading-relaxed max-h-[180px] disabled:opacity-40 font-normal px-4 pt-4 pb-3"
                style={{ minHeight: "64px" }}
              />

              {/* ── Bottom action row ── */}
              <div className="flex items-center justify-between gap-2 px-3 pb-3 pt-1.5">
                {/* Mode toggles */}
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="mr-0.5 hidden text-[10px] font-semibold uppercase tracking-wide text-zinc-500 sm:inline">Mode</span>
                  <button
                    type="button"
                    aria-pressed={activeMode === "deepsearch"}
                    aria-label="DeepSearch mode: search workspace and web more thoroughly"
                    onClick={() => setActiveMode((curr) => (curr === "deepsearch" ? "fast" : "deepsearch"))}
                    className={`flex min-h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 ${
                      activeMode === "deepsearch"
                        ? "agent-mode-pill agent-mode-pill--deep text-white"
                        : "text-zinc-300 hover:text-white hover:bg-white/8"
                    }`}
                    title="Deep search queries workspace & web thoroughly"
                  >
                    <Search className="relative z-10 h-3 w-3" />
                    <span className="relative z-10">DeepSearch</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={activeMode === "think"}
                    aria-label="Think mode: use extended reasoning"
                    onClick={() => setActiveMode((curr) => (curr === "think" ? "fast" : "think"))}
                    className={`flex min-h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 ${
                      activeMode === "think"
                        ? "agent-mode-pill agent-mode-pill--think text-white"
                        : "text-zinc-300 hover:text-white hover:bg-white/8"
                    }`}
                    title="Reason step-by-step before answering"
                  >
                    <Cpu className="relative z-10 h-3 w-3" />
                    <span className="relative z-10">Think</span>
                  </button>
                </div>

                {/* Send controls */}
                <div className="flex items-center gap-1.5">
                  {isListening ? (
                    <button type="button" onClick={toggleVoice} aria-label="Stop voice input" title="Stop voice input" className="flex min-h-8 items-center gap-1 px-2 rounded-lg bg-red-500/15 text-red-300 border border-red-500/25 text-[11px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70">
                      <span className="flex items-center gap-px h-3">
                        <span className="w-0.5 h-1.5 bg-red-400 animate-pulse rounded-full" />
                        <span className="w-0.5 h-3 bg-red-400 animate-pulse delay-75 rounded-full" />
                        <span className="w-0.5 h-2 bg-red-400 animate-pulse delay-150 rounded-full" />
                      </span>
                      <MicOff className="h-3 w-3 ml-0.5" />
                    </button>
                  ) : (
                    <button type="button" onClick={toggleVoice} aria-label="Start voice input" title="Start voice input" className="h-8 w-8 flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/8 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70">
                      <Mic className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {isLoading ? (
                    <button
                      type="button"
                      onClick={stopGeneration}
                      aria-label="Stop generating"
                      className="h-8 w-8 rounded-lg bg-red-500/90 hover:bg-red-500 text-white flex items-center justify-center transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                      title="Stop generating"
                    >
                      <Square className="h-3 w-3 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => sendMessage(input)}
                      disabled={!canSubmitAgentPrompt(input, selectedSkills.length, isLoading)}
                      aria-label="Send message"
                      className="h-9 w-9 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white flex items-center justify-center transition disabled:bg-white/10 disabled:text-zinc-500 disabled:cursor-not-allowed active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                      title="Send (Enter)"
                    >
                      <Send className="h-3.5 w-3.5 ml-px" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Keyboard hints ── */}
        <div className="flex items-center justify-between mt-2 px-1">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-[10px] text-zinc-400">
              <kbd className="px-1.5 py-px rounded bg-white/5 border border-white/10 text-zinc-300 font-mono text-[10px]">↵</kbd>
              <span>send</span>
            </span>
            <span className="text-zinc-800">·</span>
            <span className="flex items-center gap-1 text-[10px] text-zinc-400">
              <kbd className="px-1.5 py-px rounded bg-white/5 border border-white/10 text-zinc-300 font-mono text-[10px]">⇧↵</kbd>
              <span>newline</span>
            </span>
          </div>

          {plan === "free" && (
            <span className="flex items-center gap-1 text-[10px] text-zinc-400">
              <Zap className="h-3 w-3 text-amber-500/70" />
              <span>{remainingFree}/{FREE_LIMIT} free</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
