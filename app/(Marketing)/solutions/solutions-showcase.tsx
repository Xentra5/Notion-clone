"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Code2,
  Rocket,
  Palette,
  Bot,
  Users2,
  GitPullRequest,
  CheckCircle2,
  Clock,
  Sparkles,
  Database,
  ChevronRight,
} from "lucide-react";

type Discipline = "eng" | "product" | "design" | "ops" | "hr";

interface DisciplineData {
  id: Discipline;
  label: string;
  tag: string;
  headline: string;
  subheadline: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  stats: { label: string; value: string }[];
}

const disciplines: DisciplineData[] = [
  {
    id: "eng",
    label: "Engineering",
    tag: "ENG-WORKSPACE",
    headline: "From technical spec to Kanban board in one page",
    subheadline:
      "Write architecture decision records (ADRs) with runnable code blocks, Mermaid diagrams, KaTeX math, page revisions, and Kanban tracking.",
    badgeBg: "bg-emerald-50",
    badgeText: "text-emerald-700",
    badgeBorder: "border-emerald-200",
    stats: [
      { label: "Block types", value: "20+" },
      { label: "Tree lookup", value: "O(1)" },
      { label: "Code runner", value: "In-browser" },
    ],
  },
  {
    id: "product",
    label: "Product Management",
    tag: "PRD-WORKSPACE",
    headline: "Specs, tasks, and roadmaps organized together",
    subheadline:
      "Draft PRDs with inline AI and Ghostwriter, organize priorities in My Tasks and Library views, and track milestones in the Calendar.",
    badgeBg: "bg-blue-50",
    badgeText: "text-blue-700",
    badgeBorder: "border-blue-200",
    stats: [
      { label: "Workspace views", value: "6 apps" },
      { label: "AI drafting", value: "Inline" },
      { label: "Doc revisions", value: "Built-in" },
    ],
  },
  {
    id: "design",
    label: "Design & Brand",
    tag: "DESIGN-SYSTEM",
    headline: "Typography presets, embeds, and freehand whiteboard",
    subheadline:
      "Switch pages between 4 fonts, embed live Figma, CodePen, and Loom links via Smart Embed, sketch on the Whiteboard, and pick from 33 tech logos.",
    badgeBg: "bg-purple-50",
    badgeText: "text-purple-700",
    badgeBorder: "border-purple-200",
    stats: [
      { label: "Page font presets", value: "4 fonts" },
      { label: "Tech logos", value: "33 SVGs" },
      { label: "Custom icons", value: "37 Lucide" },
    ],
  },
  {
    id: "ops",
    label: "Operations & AI",
    tag: "OPS-AI-WORKSPACE",
    headline: "Tool-calling AI Agent & live meeting summaries",
    subheadline:
      "Run the LangChain + Gemini Agent to search workspace notes via ChromaDB, look up live web info, manage calendar events, and save structured pages.",
    badgeBg: "bg-amber-50",
    badgeText: "text-amber-800",
    badgeBorder: "border-amber-200",
    stats: [
      { label: "Agent tools", value: "10 tools" },
      { label: "RAG store", value: "ChromaDB" },
      { label: "Meeting notes", value: "Live AI" },
    ],
  },
  {
    id: "hr",
    label: "People & HR",
    tag: "PEOPLE-OPS",
    headline: "Onboarding guides and shared docs teams can maintain",
    subheadline:
      "Build interactive checklist pages, organize SOPs and guides in the Library, share via invite links, and collaborate with live presence cursors.",
    badgeBg: "bg-rose-50",
    badgeText: "text-rose-700",
    badgeBorder: "border-rose-200",
    stats: [
      { label: "Access levels", value: "3 tiers" },
      { label: "Collaboration", value: "Live SSE" },
      { label: "Templates", value: "Built-in" },
    ],
  },
];

export function SolutionsShowcase() {
  const [activeTab, setActiveTab] = useState<Discipline>("eng");
  const [engSubView, setEngSubView] = useState<"board" | "adr">("board");

  const current = disciplines.find((d) => d.id === activeTab) || disciplines[0];

  return (
    <div className="w-full">
      {/* Discipline Selector Tabs */}
      <div className="flex items-center justify-start sm:justify-center overflow-x-auto pb-2 scrollbar-none border-b border-neutral-200">
        <div className="inline-flex p-1 bg-neutral-100 rounded-[10px] gap-1 border border-neutral-200/80">
          {disciplines.map((d) => {
            const isActive = d.id === activeTab;
            return (
              <button
                key={d.id}
                onClick={() => setActiveTab(d.id)}
                className={`notion-press flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium rounded-[6px] transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-white text-neutral-900 shadow-xs font-semibold"
                    : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/50"
                }`}
              >
                {d.id === "eng" && <Code2 className="h-3.5 w-3.5 text-emerald-600" />}
                {d.id === "product" && <Rocket className="h-3.5 w-3.5 text-blue-600" />}
                {d.id === "design" && <Palette className="h-3.5 w-3.5 text-purple-600" />}
                {d.id === "ops" && <Bot className="h-3.5 w-3.5 text-amber-600" />}
                {d.id === "hr" && <Users2 className="h-3.5 w-3.5 text-rose-600" />}
                <span>{d.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Showcase Panel */}
      <div className="mt-8 rounded-[14px] border border-neutral-200 bg-white shadow-xs overflow-hidden">
        {/* Discipline Header Bar */}
        <div
          key={`header-${activeTab}`}
          className="notion-fade-up border-b border-neutral-200 bg-[#fbfbfa] px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2.5">
              <span
                className={`px-2 py-0.5 text-[11px] font-mono uppercase font-semibold rounded-[4px] border ${current.badgeBg} ${current.badgeText} ${current.badgeBorder}`}
              >
                {current.tag}
              </span>
              <span className="text-xs text-neutral-500 font-mono">
                workspace://solutions/{current.id}
              </span>
            </div>
            <h2 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-neutral-950">
              {current.headline}
            </h2>
            <p className="mt-1 text-sm text-neutral-600 max-w-2xl">
              {current.subheadline}
            </p>
          </div>

          {/* Stats Badges */}
          <div className="flex items-center gap-4 sm:gap-6 border-t md:border-t-0 pt-3 md:pt-0 border-neutral-200 shrink-0">
            {current.stats.map((st, i) => (
              <div key={i} className="text-left">
                <div className="text-base sm:text-lg font-bold font-mono tracking-tight text-neutral-900">
                  {st.value}
                </div>
                <div className="text-[11px] text-neutral-500 uppercase tracking-wide">
                  {st.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Interactive Workspace Simulation */}
        <div key={`panel-${activeTab}`} className="notion-fade-up p-4 sm:p-6 bg-white">
          {/* 1. ENGINEERING WORKSPACE */}
          {activeTab === "eng" && (
            <div className="space-y-4">
              {/* Internal Tab Bar */}
              <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <button
                    onClick={() => setEngSubView("board")}
                    className={`notion-press px-3 py-1.5 rounded-[6px] transition cursor-pointer ${
                      engSubView === "board"
                        ? "bg-neutral-900 text-white font-semibold"
                        : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                    }`}
                  >
                    Sprint 42 Board
                  </button>
                  <button
                    onClick={() => setEngSubView("adr")}
                    className={`notion-press px-3 py-1.5 rounded-[6px] transition cursor-pointer ${
                      engSubView === "adr"
                        ? "bg-neutral-900 text-white font-semibold"
                        : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                    }`}
                  >
                    ADR-14 Architecture Spec
                  </button>
                </div>
                <div className="hidden sm:flex items-center gap-2 text-[12px] font-mono text-neutral-500">
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  model: lib/models/page.ts
                </div>
              </div>

              {engSubView === "board" ? (
                /* Board View */
                <div key="eng-board" className="notion-fade-up grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  {/* Column 1: In Progress */}
                  <div className="rounded-[8px] bg-[#fbfbfa] p-3 border border-neutral-200">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-200 text-xs font-semibold text-neutral-800">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                        <span>In Progress (2)</span>
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      <div className="p-3 bg-white rounded-[6px] border border-neutral-200 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-xs">
                        <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                          <span>ENG-412</span>
                          <span className="text-amber-700 font-medium">P1 High</span>
                        </div>
                        <h4 className="mt-1 text-[13px] font-medium text-neutral-900 leading-snug">
                          Distributed token bucket rate limiter for API endpoints
                        </h4>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-500">
                          <span className="flex items-center gap-1 font-mono">
                            <GitPullRequest className="h-3 w-3 text-neutral-400" /> lib/ratelimit.ts
                          </span>
                          <span className="font-mono text-neutral-600">API</span>
                        </div>
                      </div>

                      <div className="p-3 bg-white rounded-[6px] border border-neutral-200 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-xs">
                        <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                          <span>ENG-415</span>
                          <span className="text-neutral-500">P2 Med</span>
                        </div>
                        <h4 className="mt-1 text-[13px] font-medium text-neutral-900 leading-snug">
                          L1 in-memory LRU cache with optional L2 Upstash Redis
                        </h4>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-500">
                          <span className="flex items-center gap-1 font-mono">
                            <GitPullRequest className="h-3 w-3 text-neutral-400" /> lib/cache.ts
                          </span>
                          <span className="font-mono text-neutral-600">Cache</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Column 2: In Review */}
                  <div className="rounded-[8px] bg-[#fbfbfa] p-3 border border-neutral-200">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-200 text-xs font-semibold text-neutral-800">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-blue-500" />
                        <span>In Review (1)</span>
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      <div className="p-3 bg-white rounded-[6px] border border-neutral-200 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-xs">
                        <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                          <span>ENG-409</span>
                          <span className="text-emerald-700 font-medium">Ready</span>
                        </div>
                        <h4 className="mt-1 text-[13px] font-medium text-neutral-900 leading-snug">
                          O(1) Materialized Path hierarchy schema migration
                        </h4>
                        <div className="mt-2 flex items-center gap-1 text-[11px] text-neutral-600 font-mono bg-neutral-100 p-1.5 rounded-[4px]">
                          <span>Linked to: ADR-14 (Accepted)</span>
                        </div>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-500">
                          <span className="flex items-center gap-1 font-mono text-blue-600">
                            <GitPullRequest className="h-3 w-3" /> lib/models/page.ts
                          </span>
                          <span className="font-mono">MongoDB</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Column 3: Shipped & Deployed */}
                  <div className="rounded-[8px] bg-[#fbfbfa] p-3 border border-neutral-200">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-200 text-xs font-semibold text-neutral-800">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span>Deployed to Prod (2)</span>
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      <div className="p-3 bg-white rounded-[6px] border border-neutral-200 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-xs">
                        <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                          <span>ENG-398</span>
                          <span className="text-emerald-700 flex items-center gap-1 font-medium">
                            <CheckCircle2 className="h-3 w-3" /> Merged
                          </span>
                        </div>
                        <h4 className="mt-1 text-[13px] font-medium text-neutral-900 leading-snug">
                          Server-verified Private / Workspace / Public access checks
                        </h4>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-neutral-500">
                          <span className="font-mono">lib/page-access.ts</span>
                          <span className="font-mono">Auth</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* ADR Spec View */
                <div key="eng-adr" className="notion-fade-up rounded-[8px] bg-[#fbfbfa] p-5 border border-neutral-200 font-sans">
                  <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                    <div>
                      <span className="text-[11px] font-mono uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-[4px] font-semibold">
                        STATUS: ACCEPTED
                      </span>
                      <h3 className="mt-2 text-lg font-bold text-neutral-900">
                        ADR-14: Distributed Hierarchy Storage via Materialized Paths
                      </h3>
                    </div>
                    <div className="text-right text-xs font-mono text-neutral-500">
                      <div>Source: lib/models/page.ts</div>
                      <div>Schema: PageSchema</div>
                    </div>
                  </div>
                  <div className="mt-4 space-y-3 text-sm text-neutral-700">
                    <p>
                      <strong>Context:</strong> Deeply nested page hierarchies normally require recursive parent walks to query subtrees. Storing the ancestor chain directly on each <code className="font-mono text-xs bg-neutral-200 px-1 py-0.5 rounded">Page</code> document keeps reads simple and indexed.
                    </p>
                    <div className="p-3 bg-white rounded-[6px] border border-neutral-200 font-mono text-xs text-neutral-800">
                      ancestors: [&quot;rootPageId&quot;, &quot;parentPageId&quot;]
                      <br />
                      index: {"{"} ancestors: 1, userId: 1 {"}"} | permission: &quot;Private&quot; | &quot;Workspace&quot; | &quot;Public&quot;
                    </div>
                    <p>
                      <strong>Decision:</strong> Resolve ancestors in a single read with <code className="font-mono text-xs bg-neutral-200 px-1 py-0.5 rounded">resolveAncestors(parentPageId)</code> and query subtrees via <code className="font-mono text-xs bg-neutral-200 px-1 py-0.5 rounded">Page.find(&#123; ancestors: pageId &#125;)</code>, backed by an L1 LRU cache with optional L2 Upstash Redis REST sync.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. PRODUCT MANAGEMENT WORKSPACE */}
          {activeTab === "product" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                <span className="text-xs font-mono font-semibold uppercase text-neutral-500">
                  Workspace Features &amp; Planning Views
                </span>
                <span className="text-xs font-mono text-neutral-500">3 built-in modules</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 text-neutral-500 font-mono">
                      <th className="py-2.5 px-3">Feature</th>
                      <th className="py-2.5 px-3">Used For</th>
                      <th className="py-2.5 px-3">Route / Module</th>
                      <th className="py-2.5 px-3">Persistence</th>
                      <th className="py-2.5 px-3">AI Support</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    <tr className="hover:bg-neutral-50">
                      <td className="py-3 px-3 font-semibold text-neutral-900">
                        Page Sharing &amp; Invite Links
                      </td>
                      <td className="py-3 px-3 text-neutral-600">
                        Private / Workspace / Public access &amp; collaborator invites
                      </td>
                      <td className="py-3 px-3 font-mono text-emerald-700 font-semibold">/invite/accept</td>
                      <td className="py-3 px-3 font-mono text-neutral-500">MongoDB</td>
                      <td className="py-3 px-3 font-mono text-neutral-600">Access-checked</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-[4px] bg-blue-100 text-blue-800 font-mono text-[11px]">
                          Available
                        </span>
                      </td>
                    </tr>
                    <tr className="hover:bg-neutral-50">
                      <td className="py-3 px-3 font-semibold text-neutral-900">
                        Inline Formatting &amp; Ask AI Menu
                      </td>
                      <td className="py-3 px-3 text-neutral-600">
                        Bold, italic, links, colors, and AI rewrite on selected text
                      </td>
                      <td className="py-3 px-3 font-mono text-blue-700 font-semibold">Editor</td>
                      <td className="py-3 px-3 font-mono text-neutral-500">Sanitized HTML</td>
                      <td className="py-3 px-3 font-mono text-neutral-600">Gemini</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-[4px] bg-amber-100 text-amber-800 font-mono text-[11px]">
                          Available
                        </span>
                      </td>
                    </tr>
                    <tr className="hover:bg-neutral-50">
                      <td className="py-3 px-3 font-semibold text-neutral-900">
                        Library, Tasks &amp; Templates
                      </td>
                      <td className="py-3 px-3 text-neutral-600">
                        SOPs, guides, task due dates/priority, and starter templates
                      </td>
                      <td className="py-3 px-3 font-mono text-rose-700 font-semibold">/dashboard/tasks</td>
                      <td className="py-3 px-3 font-mono text-neutral-500">workspaceMeta</td>
                      <td className="py-3 px-3 font-mono text-neutral-600">RAG Indexed</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-[4px] bg-neutral-100 text-neutral-800 font-mono text-[11px]">
                          Available
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. DESIGN & BRAND WORKSPACE */}
          {activeTab === "design" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                <span className="text-xs font-mono font-semibold uppercase text-neutral-500">
                  Actual Theme Fonts &amp; CSS Tokens (globals.css)
                </span>
                <span className="text-xs font-mono text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Tailwind v4 + Google Fonts
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3 rounded-[6px] border border-neutral-200 bg-[#fbfbfa] transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-xs">
                  <div className="h-8 rounded-[4px] bg-[#0078DF] mb-2" />
                  <div className="font-mono text-xs font-semibold text-neutral-900">
                    --font-sans
                  </div>
                  <div className="font-mono text-[11px] text-neutral-500">Plus Jakarta Sans</div>
                </div>

                <div className="p-3 rounded-[6px] border border-neutral-200 bg-[#fbfbfa] transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-xs">
                  <div className="h-8 rounded-[4px] bg-[#111827] mb-2" />
                  <div className="font-mono text-xs font-semibold text-neutral-900">
                    --font-serif
                  </div>
                  <div className="font-mono text-[11px] text-neutral-500">Newsreader</div>
                </div>

                <div className="p-3 rounded-[6px] border border-neutral-200 bg-[#fbfbfa] transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-xs">
                  <div className="h-8 rounded-[4px] bg-[#E5E7EB] mb-2" />
                  <div className="font-mono text-xs font-semibold text-neutral-900">
                    --font-readable
                  </div>
                  <div className="font-mono text-[11px] text-neutral-500">Lexend</div>
                </div>

                <div className="p-3 rounded-[6px] border border-neutral-200 bg-[#fbfbfa] transition-all duration-200 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-xs">
                  <div className="h-8 rounded-[4px] bg-[#15803D] mb-2" />
                  <div className="font-mono text-xs font-semibold text-neutral-900">
                    --font-hand
                  </div>
                  <div className="font-mono text-[11px] text-neutral-500">Caveat (Whiteboard)</div>
                </div>
              </div>

              <div className="p-4 rounded-[6px] border border-neutral-200 bg-white">
                <div className="text-xs font-mono text-neutral-500 mb-2">
                  Design &amp; Embed Capabilities (Built-in)
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button className="notion-press h-9 px-4 rounded-[6px] bg-[#0078DF] text-white text-xs font-semibold">
                    Page Font Switcher
                  </button>
                  <button className="notion-press h-9 px-4 rounded-[6px] bg-neutral-100 text-neutral-900 border border-neutral-300 text-xs font-medium">
                    Smart Figma Embed
                  </button>
                  <button className="notion-press h-9 px-4 rounded-[6px] bg-rose-50 text-rose-700 border border-rose-200 text-xs font-medium">
                    Whiteboard Canvas
                  </button>
                  <span className="text-xs font-mono text-neutral-500 ml-auto">
                    --radius: 0.625rem | Icons: 33 tech logos + 37 Lucide
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 4. OPERATIONS & AI WORKSPACE */}
          {activeTab === "ops" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                <span className="text-xs font-mono font-semibold uppercase text-neutral-500">
                  AI Agent Tool Trace &amp; Guardrails
                </span>
                <span className="text-xs font-mono text-amber-700 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" /> Gemini + LangChain Microservice
                </span>
              </div>

              <div className="rounded-[6px] border border-neutral-200 bg-[#fbfbfa] text-neutral-900 p-4 font-mono text-xs space-y-2">
                <div className="text-neutral-600">
                  [PROMPT] &quot;Search my workspace for launch notes and create a summary page&quot;
                </div>
                <div className="text-emerald-700 font-semibold">
                  [AUTH] Verified X-Rag-Internal-Secret &amp; input guardrails passed
                </div>
                <div className="text-blue-700">
                  [TOOL] search_workspace → ChromaDB vector similarity search (workspace-scoped)
                </div>
                <div className="text-neutral-700 pl-4 border-l-2 border-neutral-300">
                  &gt; Tool actions executed via authenticated Next.js routes:
                  <br />
                  &gt; 1. create_page / update_page (MongoDB + async RAG indexing)
                  <br />
                  &gt; 2. create_calendar_event / list_calendar_events
                  <br />
                  &gt; 3. remember_fact (persistent user memory store)
                </div>
                <div className="text-neutral-500 pt-1">
                  OUTPUT: Scanned for secret redaction; failed tool calls surfaced honestly in trace.
                </div>
              </div>
            </div>
          )}

          {/* 5. PEOPLE & HR WORKSPACE */}
          {activeTab === "hr" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
                <span className="text-xs font-mono font-semibold uppercase text-neutral-500">
                  Onboarding Checklist &amp; Workspace Setup
                </span>
                <span className="text-xs font-mono text-neutral-600">
                  Template Example: New Hire Guide
                </span>
              </div>

              <div className="p-4 rounded-[6px] border border-neutral-200 bg-[#fbfbfa] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-900">
                    First Week Workspace Checklist
                  </span>
                  <span className="font-mono text-neutral-500">75% Complete (3 of 4 done)</span>
                </div>
                <div className="w-full bg-neutral-200 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full w-3/4 rounded-full transition-all duration-700 ease-out" />
                </div>

                <div className="space-y-2 pt-2">
                  <div className="flex items-center gap-2.5 text-xs text-neutral-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="line-through text-neutral-400">
                      Sign in with Google, GitHub, or email/password and accept team invite link
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-neutral-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="line-through text-neutral-400">
                      Browse shared SOPs and guides inside the Library &amp; Templates views
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-neutral-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="line-through text-neutral-400">
                      Capture onboarding syncs using AI Meeting Notes with auto-summaries
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-neutral-900 font-medium">
                    <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>
                      Review assigned items and due dates inside My Tasks and Calendar
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Bar inside preview */}
        <div className="px-6 py-3.5 bg-[#fbfbfa] border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500 font-mono">
          <div className="flex items-center gap-2">
            <Database className="h-3.5 w-3.5" />
            <span>MongoDB-backed pages with Materialized Path hierarchy</span>
          </div>
          <Link
            href="/dashboard"
            className="flex items-center gap-1 text-[#0078df] hover:underline font-semibold"
          >
            <span>Open {current.label} workspace</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
