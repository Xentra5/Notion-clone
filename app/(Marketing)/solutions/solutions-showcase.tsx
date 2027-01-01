"use client";

import { useState } from "react";
import {
  BookOpenText,
  CalendarDays,
  Check,
  ChevronDown,
  Circle,
  Columns3,
  FileText,
  Plus,
  Sparkles,
} from "lucide-react";

const views = [
  { id: "docs", label: "Write", icon: BookOpenText },
  { id: "projects", label: "Track", icon: Columns3 },
  { id: "ai", label: "Ask AI", icon: Sparkles },
  { id: "calendar", label: "Plan", icon: CalendarDays },
] as const;

type ViewId = (typeof views)[number]["id"];

const viewCopy: Record<ViewId, { title: string; summary: string }> = {
  docs: {
    title: "Project notes",
    summary: "A shared page for decisions, updates, and next steps.",
  },
  projects: {
    title: "Launch checklist",
    summary: "Keep tasks moving and see what still needs attention.",
  },
  ai: {
    title: "Workspace assistant",
    summary: "Draft, summarize, or ask a question about your work.",
  },
  calendar: {
    title: "Team calendar",
    summary: "Keep upcoming plans and project events in view.",
  },
};

export function SolutionsShowcase() {
  const [activeView, setActiveView] = useState<ViewId>("docs");
  const current = viewCopy[activeView];

  return (
    <div className="rounded-[16px] border border-neutral-200 bg-white p-2 shadow-[0_18px_55px_-36px_rgba(15,23,42,0.35)] sm:p-3">
      <div className="flex items-center gap-2 border-b border-neutral-100 px-3 pb-3 pt-2 sm:px-4">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]" />
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]" />
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]" />
        <div className="ml-3 flex h-8 min-w-0 flex-1 items-center rounded-md bg-neutral-50 px-3 text-[13px] text-neutral-500">
          Team workspace
        </div>
      </div>

      <div className="grid min-h-[340px] grid-cols-[108px_minmax(0,1fr)] sm:min-h-[390px] sm:grid-cols-[150px_minmax(0,1fr)]">
        <aside className="border-r border-neutral-100 px-2 py-4 sm:px-3">
          <div className="mb-4 truncate px-2 text-[13px] font-semibold text-neutral-800">Acme Studio</div>
          <div className="space-y-1">
            {views.map((view) => {
              const Icon = view.icon;
              const selected = view.id === activeView;
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveView(view.id)}
                  className={`flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2383e2] ${
                    selected ? "bg-blue-50 text-[#176fc1]" : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{view.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="min-w-0 px-3 py-5 sm:px-6 sm:py-7">
          <div key={activeView} className="notion-fade-up">
            <div className="flex items-center gap-2 text-[13px] text-neutral-500">
              <span>Workspace</span><span aria-hidden="true">/</span><span>{current.title}</span>
            </div>
            <div className="mt-5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-[24px] font-semibold tracking-[-0.035em] text-neutral-950 sm:text-[30px]">{current.title}</h2>
                <p className="mt-2 max-w-[390px] text-[14px] leading-6 text-neutral-600">{current.summary}</p>
              </div>
              <button type="button" aria-label="More page options" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2383e2]">
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>

            {activeView === "docs" && <DocumentPreview />}
            {activeView === "projects" && <ProjectPreview />}
            {activeView === "ai" && <AiPreview />}
            {activeView === "calendar" && <CalendarPreview />}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-neutral-100 px-3 py-3 text-[13px] text-neutral-500 sm:px-4">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        A workspace shaped around your team
      </div>
    </div>
  );
}

function DocumentPreview() {
  return (
    <div className="mt-6 space-y-4">
      <div className="h-2.5 w-[72%] rounded-full bg-neutral-100" />
      <div className="h-2.5 w-[91%] rounded-full bg-neutral-100" />
      <div className="h-2.5 w-[84%] rounded-full bg-neutral-100" />
      <div className="mt-6 rounded-lg border border-neutral-200 bg-[#fbfbfa] p-4 sm:p-5">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-neutral-800">
          <FileText className="h-4 w-4 text-[#2383e2]" /> Decisions
        </div>
        <p className="mt-2 text-[14px] leading-6 text-neutral-600">
          Keep the brief, meeting notes, and follow-up work together on this page.
        </p>
      </div>
      <div className="flex items-center gap-2 text-[13px] font-medium text-[#176fc1]">
        <Plus className="h-4 w-4" /> Add a block
      </div>
    </div>
  );
}

function ProjectPreview() {
  const columns = [
    { name: "To do", items: ["Review customer notes", "Write project brief"] },
    { name: "In progress", items: ["Prepare launch plan"] },
    { name: "Done", items: ["Create team page"] },
  ];
  return (
    <div className="mt-6 grid gap-2 sm:grid-cols-3 sm:gap-3">
      {columns.map((column) => (
        <div key={column.name} className="rounded-lg bg-neutral-50 p-2.5 sm:p-3">
          <div className="mb-2 flex items-center gap-2 px-1 text-[13px] font-medium text-neutral-700">
            <Circle className="h-3 w-3 text-neutral-400" />{column.name}
          </div>
          <div className="space-y-2">
            {column.items.map((item) => (
              <div key={item} className="rounded-md border border-neutral-200 bg-white p-2.5 text-[13px] leading-5 text-neutral-700">{item}</div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function AiPreview() {
  return (
    <div className="mt-6 rounded-lg border border-neutral-200 bg-[#fbfbfa] p-4 sm:p-5">
      <div className="flex items-center gap-2 text-[14px] font-medium text-neutral-800">
        <Sparkles className="h-4 w-4 text-[#7c5ce7]" /> Ask about this workspace
      </div>
      <div className="mt-4 rounded-md border border-neutral-200 bg-white px-3 py-2.5 text-[13px] text-neutral-500">
        Summarize the latest project decisions…
      </div>
      <div className="mt-4 space-y-2.5">
        <div className="h-2.5 w-[91%] rounded-full bg-neutral-200" />
        <div className="h-2.5 w-[84%] rounded-full bg-neutral-200" />
        <div className="h-2.5 w-[68%] rounded-full bg-neutral-200" />
      </div>
      <p className="mt-4 text-[13px] leading-5 text-neutral-600">Draft, summarize, and work with information from your pages.</p>
    </div>
  );
}

function CalendarPreview() {
  const events = [
    { day: "10:00", title: "Project check-in", color: "bg-blue-100 text-blue-800" },
    { day: "13:30", title: "Review the brief", color: "bg-amber-100 text-amber-800" },
    { day: "15:00", title: "Team planning", color: "bg-emerald-100 text-emerald-800" },
  ];
  return (
    <div className="mt-6 rounded-lg border border-neutral-200 p-3 sm:p-4">
      <div className="flex items-center gap-2 border-b border-neutral-100 pb-3 text-[14px] font-medium text-neutral-800">
        <CalendarDays className="h-4 w-4 text-[#2383e2]" /> Today
      </div>
      <div className="mt-2 divide-y divide-neutral-100">
        {events.map((event) => (
          <div key={event.title} className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-3 py-2.5">
            <span className="text-[13px] text-neutral-500">{event.day}</span>
            <span className={`rounded-md px-3 py-2 text-[13px] font-medium ${event.color}`}>{event.title}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2 text-[13px] font-medium text-[#176fc1]"><Plus className="h-4 w-4" /> Add an event</div>
    </div>
  );
}
