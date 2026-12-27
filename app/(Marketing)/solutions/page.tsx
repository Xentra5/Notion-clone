import React from "react";
import Link from "next/link";
import { Navbar } from "../_components/navbar";
import { Footer } from "../_components/footer";
import { Button } from "@/components/ui/button";
import { SolutionsShowcase } from "./solutions-showcase";
import { ScrollReveal } from "./solutions-motion";
import {
  ArrowRight,
  GitPullRequest,
  Check,
  X,
  FileCode,
  Users,
  Database,
  Terminal,
} from "lucide-react";

export const metadata = {
  title: "Solutions by Discipline | Notion",
  description:
    "Explore workspaces for Engineering, Product, Design, Operations, and People teams. Unify docs, Kanban boards, diagrams, calendar, and AI agents in one workspace.",
};

export default function SolutionsPage() {
  const deepDives = [
    {
      role: "Engineering & Product",
      roleCode: "ENG-PRD",
      headline: "Specs, diagrams, and runnable code inside every page",
      desc: "Keep technical specs, architecture decision records, and sprint boards together in one editor. Write Mermaid diagrams, KaTeX math, runnable code snippets, and track changes with page revisions.",
      features: [
        "In-browser code execution, Mermaid diagrams, and KaTeX equations",
        "Architecture Decision Records (ADRs) with saved page revisions",
        "AI Agent page drafting backed by workspace RAG search",
      ],
      previewSnippet: {
        type: "code",
        title: "lib/models/page.ts — Materialized Path",
        content:
          "// Single-query ancestor resolution & subtree lookups\nexport async function resolveAncestors(parentPageId: string | null) {\n  if (!parentPageId) return [];\n  const parent = await Page.findById(parentPageId).select(\"ancestors\").lean();\n  return [...(parent?.ancestors ?? []), parentPageId];\n}",
      },
    },
    {
      role: "Operations & AI",
      roleCode: "OPS-AI",
      headline: "AI Agent tools and live meeting notes without extra setup",
      desc: "Use the built-in LangChain + Gemini AI Agent to search workspace pages via ChromaDB, run live web research, manage calendar events, create structured documents, and summarize meeting transcripts.",
      features: [
        "Tool-calling AI Agent for pages, calendar events, memory, and web search",
        "AI Meeting Notes with structured summaries, decisions, and action items",
        "Ghostwriter autocomplete and inline Ask AI formatting menu",
      ],
      previewSnippet: {
        type: "brief",
        title: "AI Agent Tool Trace (Live Capabilities)",
        content:
          "Tools: search_workspace (ChromaDB) · web_search (DuckDuckGo) · create_page · update_page · list_pages · create/update/delete_calendar_event · remember_fact",
      },
    },
    {
      role: "Cross-Functional",
      roleCode: "BLOCKS-UI",
      headline: "Rich blocks, boards, and shared schedules in one place",
      desc: "Organize projects with the exact block types each team needs — Kanban boards and tables inside documents, a freehand whiteboard, smart embeds, plus dedicated Library, Tasks, Templates, and Calendar views.",
      features: [
        "20+ blocks including Kanban, Table, Code, Whiteboard, Mermaid, and Math",
        "Dedicated Calendar, My Tasks, Library, and Templates workspace views",
        "Word count, reading time, and collapsible heading outline in every doc",
      ],
      previewSnippet: {
        type: "views",
        title: "Workspace Views & Block Palette",
        content:
          "Blocks: [Kanban Board] · [Table] · [Whiteboard] · [Diagram] · [Math] · [Smart Embed]  |  Apps: [Calendar] · [Tasks] · [Library] · [Templates]",
      },
    },
    {
      role: "Security & Access",
      roleCode: "SEC-AUTH",
      headline: "Practical security guardrails built into every route",
      desc: "Protect user workspaces with OAuth and hashed password authentication, server-verified page access levels, invite links, per-IP rate limiting, internal service authentication, and AI prompt/output guardrails.",
      features: [
        "Google OAuth, GitHub OAuth, and Email/Password auth (bcryptjs)",
        "Private, Workspace, and Public page permissions with invite acceptance",
        "AI prompt guardrails, secret redaction, rate limiting, and RAG_INTERNAL_SECRET",
      ],
      previewSnippet: {
        type: "compliance",
        title: "Implemented Security Controls",
        content:
          "NextAuth JWT Sessions · timingSafeEqual Internal Auth · Server-verified Page Access · Prompt Injection & Credential Redaction · Per-IP Rate Limiting",
      },
    },
  ];

  const comparisons = [
    {
      capability: "Information Model",
      fragmented: "Split across separate docs, boards, notes, and chat apps",
      notion: "Nested MongoDB pages with 20+ structured block types",
    },
    {
      capability: "Docs & Visuals",
      fragmented: "Switch tabs for diagrams, math, code snippets, and sketches",
      notion: "Mermaid, KaTeX, runnable code, and Whiteboard inside the page",
    },
    {
      capability: "AI Assistance",
      fragmented: "Generic chat widgets with no workspace context",
      notion: "Context-aware Gemini Agent with ChromaDB RAG & tool calling",
    },
    {
      capability: "Plans & Payments",
      fragmented: "Multiple separate subscriptions across docs, AI, and boards",
      notion: "Unified workspace plans powered by Stripe & Razorpay",
    },
  ];

  return (
    <main className="relative min-h-screen bg-white text-[#050505] overflow-x-hidden selection:bg-blue-100 selection:text-blue-900">
      <Navbar />

      {/* Hero Section */}
      <section className="mx-auto max-w-[1160px] px-5 sm:px-6 pt-14 sm:pt-20 pb-10 text-left sm:text-center">
        <div className="notion-fade-up inline-flex items-center gap-2 px-3 py-1 rounded-[6px] bg-neutral-100 border border-neutral-200 text-[12px] font-mono font-medium text-neutral-700">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0078df] opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0078df]" />
          </span>
          <span>All-in-One AI Workspace</span>
        </div>

        <h1
          className="notion-fade-up mt-4 text-[34px] sm:text-[52px] lg:text-[58px] font-bold tracking-tight text-neutral-950 leading-[1.12] opacity-0"
          style={{ animationDelay: "60ms" }}
        >
          One workspace for every discipline.
        </h1>

        <p
          className="notion-fade-up mx-auto mt-4 max-w-2xl text-base sm:text-lg text-neutral-600 leading-relaxed font-normal opacity-0"
          style={{ animationDelay: "120ms" }}
        >
          Engineering specs, product plans, design notes, calendar events, and AI meeting
          summaries — organized together inside a block-based document workspace.
        </p>

        <div
          className="notion-fade-up mt-7 flex flex-wrap sm:justify-center items-center gap-3 opacity-0"
          style={{ animationDelay: "180ms" }}
        >
          <Link href="/dashboard">
            <Button className="notion-press group h-10 px-5 rounded-[6px] bg-[#0078df] hover:bg-[#006dcc] text-white text-sm font-semibold transition-all duration-160 shadow-2xs cursor-pointer">
              Explore workspaces{" "}
              <ArrowRight className="ml-1.5 h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Button>
          </Link>
          <Link href="/request-demo">
            <Button
              variant="outline"
              className="notion-press h-10 px-5 rounded-[6px] border-neutral-300 hover:bg-neutral-100 text-neutral-800 text-sm font-medium transition-all duration-160 cursor-pointer"
            >
              Talk to Sales
            </Button>
          </Link>
        </div>
      </section>

      {/* Section 2: Interactive Live Workstation Showcase */}
      <section className="mx-auto max-w-[1160px] px-5 sm:px-6 py-6 sm:py-10">
        <ScrollReveal delayMs={80}>
          <SolutionsShowcase />
        </ScrollReveal>
      </section>

      {/* Section 3: Deep Dives (Structured Asymmetric 2x2 Grid) */}
      <section className="mx-auto max-w-[1160px] px-5 sm:px-6 py-14 sm:py-20 border-t border-neutral-200">
        <ScrollReveal className="max-w-xl">
          <span className="text-xs font-mono font-semibold uppercase text-neutral-500">
            System Capabilities
          </span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
            Built for how high-velocity teams build.
          </h2>
          <p className="mt-2 text-sm text-neutral-600">
            Every feature in Notion is built around a single premise: structured data should live
            inside your documents, not inside closed silos.
          </p>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          {deepDives.map((item, idx) => (
            <ScrollReveal key={idx} delayMs={idx * 70} className="h-full">
              <div className="notion-card-interactive h-full rounded-[12px] border border-neutral-200 bg-[#fbfbfa] p-6 sm:p-7 flex flex-col justify-between hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-sm transition-transform duration-200">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded-[4px] bg-white border border-neutral-200 text-neutral-700">
                      {item.roleCode}
                    </span>
                    <span className="text-xs font-mono text-neutral-500">{item.role}</span>
                  </div>

                  <h3 className="mt-3 text-lg sm:text-xl font-bold text-neutral-950 leading-snug">
                    {item.headline}
                  </h3>
                  <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                    {item.desc}
                  </p>

                  <ul className="mt-4 space-y-2">
                    {item.features.map((f, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-xs text-neutral-700"
                      >
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4 border-t border-neutral-200">
                  <div className="text-[11px] font-mono text-neutral-500 mb-1.5 flex items-center justify-between">
                    <span>{item.previewSnippet.title}</span>
                    <Terminal className="h-3 w-3" />
                  </div>
                  <div className="p-3 rounded-[6px] bg-white border border-neutral-200 font-mono text-[11px] text-neutral-800 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                    {item.previewSnippet.content}
                  </div>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Section 4: Tool Consolidation Matrix */}
      <section className="mx-auto max-w-[1160px] px-5 sm:px-6 py-14 sm:py-20 border-t border-neutral-200">
        <ScrollReveal className="text-left sm:text-center max-w-2xl mx-auto">
          <span className="text-xs font-mono font-semibold uppercase text-neutral-500">
            Stack Consolidation
          </span>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
            Replace four fragmented subscriptions with one system.
          </h2>
          <p className="mt-2 text-sm text-neutral-600">
            Stop paying per-seat fees across Jira, Confluence, Asana, and Google Workspace just to keep
            teams out of sync.
          </p>
        </ScrollReveal>

        <ScrollReveal delayMs={80} className="mt-10 overflow-x-auto rounded-[12px] border border-neutral-200 bg-white">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-[#fbfbfa] text-neutral-600 font-mono text-xs">
                <th className="py-3 px-4 font-semibold">Workflow Metric</th>
                <th className="py-3 px-4 font-semibold text-rose-700">
                  Fragmented Stack (Jira + Confluence + Asana + Docs)
                </th>
                <th className="py-3 px-4 font-semibold text-[#0078df]">
                  Notion Unified System
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {comparisons.map((c, idx) => (
                <tr key={idx} className="transition-colors duration-150 hover:bg-neutral-50/70">
                  <td className="py-3.5 px-4 font-medium text-neutral-900">
                    {c.capability}
                  </td>
                  <td className="py-3.5 px-4 text-neutral-600 flex items-center gap-2">
                    <X className="h-4 w-4 text-rose-500 shrink-0" />
                    <span>{c.fragmented}</span>
                  </td>
                  <td className="py-3.5 px-4 font-medium text-neutral-900">
                    <div className="flex items-center gap-2 text-emerald-700">
                      <Check className="h-4 w-4 shrink-0" />
                      <span className="text-neutral-900">{c.notion}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollReveal>
      </section>

      {/* Section 5: Minimal Editorial Bottom CTA */}
      <section className="mx-auto max-w-[1160px] px-5 sm:px-6 py-16 sm:py-24 border-t border-neutral-200">
        <ScrollReveal>
          <div className="notion-card-interactive rounded-[14px] bg-[#fbfbfa] border border-neutral-200 p-8 sm:p-14 text-center hover:border-neutral-300 hover:shadow-sm">
            <span className="text-xs font-mono font-semibold uppercase text-neutral-500">
              Start Today
            </span>
            <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-neutral-950">
              Set up your team&apos;s workspace in minutes.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-neutral-600">
              Start from the built-in Templates catalog or create a custom page with blocks,
              boards, diagrams, and AI tools.
            </p>

            <div className="mt-8 flex flex-wrap justify-center items-center gap-3">
              <Link href="/dashboard">
                <Button className="notion-press group h-10 px-6 rounded-[6px] bg-[#0078df] hover:bg-[#006dcc] text-white text-sm font-semibold transition-all duration-160 shadow-2xs cursor-pointer">
                  Launch template{" "}
                  <ArrowRight className="ml-1.5 h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Button>
              </Link>
              <Link href="/request-demo">
                <Button
                  variant="outline"
                  className="notion-press h-10 px-6 rounded-[6px] border-neutral-300 hover:bg-neutral-100 text-neutral-800 text-sm font-medium transition-all duration-160 cursor-pointer"
                >
                  Schedule an enterprise demo
                </Button>
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <Footer />
    </main>
  );
}
