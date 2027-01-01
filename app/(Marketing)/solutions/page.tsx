import Link from "next/link";
import { Navbar } from "../_components/navbar";
import { Footer } from "../_components/footer";
import { Button } from "@/components/ui/button";
import { SolutionsShowcase } from "./solutions-showcase";
import { ScrollReveal } from "./solutions-motion";
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  Check,
  Database,
  MessageSquareText,
  Sparkles,
} from "lucide-react";

export const metadata = {
  title: "Solutions for Teams | Notion",
  description:
    "Write team knowledge, organize projects, and use AI tools in one collaborative workspace.",
};

const capabilities = [
  {
    icon: BookOpenText,
    eyebrow: "Write it down",
    title: "A home for the work behind the work.",
    description:
      "Create flexible pages for plans, notes, decisions, and guides. Keep related work together and return to earlier revisions when you need them.",
    points: ["Block-based documents", "Templates and page hierarchy", "Comments and revision history"],
  },
  {
    icon: Database,
    eyebrow: "Move work forward",
    title: "See the same project in different ways.",
    description:
      "Organize task cards in a board or table, then use a timeline to get a clearer view of what is coming up.",
    points: ["Kanban boards", "Editable tables", "Timeline and calendar views"],
  },
  {
    icon: Sparkles,
    eyebrow: "Work with context",
    title: "Bring AI into your workspace.",
    description:
      "Draft and refine content, ask questions, and use agent actions alongside your pages. Workspace search with RAG is available when its service is configured.",
    points: ["AI writing and chat", "Agent actions for pages and calendar", "Optional workspace knowledge search"],
  },
];

export default function SolutionsPage() {
  return (
    <main className="min-h-screen overflow-x-hidden bg-white text-[#171717] selection:bg-blue-100 selection:text-blue-900">
      <Navbar />

      <section className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 pb-14 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:px-10 lg:pb-24">
        <div className="max-w-[510px]">
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[13px] font-medium text-neutral-700">
            <span className="h-2 w-2 rounded-full bg-[#2383e2]" />
            One collaborative workspace
          </div>
          <h1 className="mt-6 text-[clamp(2.65rem,5.2vw,4.5rem)] font-bold leading-[1.02] tracking-[-0.055em] text-neutral-950">
            Your docs, projects, and AI tools—together.
          </h1>
          <p className="mt-5 max-w-[470px] text-[17px] leading-7 text-neutral-600 sm:text-[18px]">
            Write team knowledge, track work in boards and timelines, and use AI alongside the pages your team works on.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/dashboard">
              <Button className="notion-press group h-11 rounded-[7px] bg-[#2383e2] px-5 text-[14px] font-semibold text-white shadow-sm transition hover:bg-[#176fc1]">
                Explore the workspace
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Button>
            </Link>
            <Link
              href="#what-you-can-do"
              className="rounded-md px-3 py-2 text-[14px] font-medium text-neutral-700 underline decoration-neutral-300 underline-offset-4 transition hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2383e2] focus-visible:ring-offset-2"
            >
              See what you can do
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-neutral-500">
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" />Pages and templates</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" />Boards and calendar</span>
            <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" />AI tools</span>
          </div>
        </div>

        <ScrollReveal delayMs={80} className="min-w-0">
          <SolutionsShowcase />
        </ScrollReveal>
      </section>

      <section id="what-you-can-do" className="scroll-mt-24 border-t border-neutral-200 bg-[#fbfbfa]">
        <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
          <ScrollReveal className="max-w-[620px]">
            <p className="text-[13px] font-semibold text-[#176fc1]">A flexible way to work</p>
            <h2 className="mt-3 text-[32px] font-bold leading-tight tracking-[-0.04em] text-neutral-950 sm:text-[42px]">
              One space for ideas and the work that follows.
            </h2>
            <p className="mt-4 text-[16px] leading-7 text-neutral-600">
              Start with a page, shape it around your team, and bring planning and collaboration into the same workspace.
            </p>
          </ScrollReveal>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {capabilities.map((item, index) => {
              const Icon = item.icon;
              return (
                <ScrollReveal key={item.eyebrow} delayMs={index * 70} className="h-full">
                  <article className="flex h-full flex-col rounded-[14px] border border-neutral-200 bg-white p-6 sm:p-7">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-medium text-neutral-500">{item.eyebrow}</span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-blue-50 text-[#176fc1]">
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                    </div>
                    <h3 className="mt-6 text-[21px] font-semibold leading-[1.2] tracking-[-0.025em] text-neutral-950">{item.title}</h3>
                    <p className="mt-3 text-[14px] leading-6 text-neutral-600">{item.description}</p>
                    <ul className="mt-6 space-y-3 border-t border-neutral-100 pt-5">
                      {item.points.map((point) => (
                        <li key={point} className="flex items-start gap-2.5 text-[14px] leading-5 text-neutral-700">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <ScrollReveal>
          <div className="grid gap-8 rounded-[16px] border border-neutral-200 bg-white p-7 sm:p-10 md:grid-cols-[1fr_auto] md:items-center">
            <div className="max-w-[650px]">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-neutral-500">
                <MessageSquareText className="h-4 w-4 text-[#176fc1]" />
                Get started your way
              </div>
              <h2 className="mt-3 text-[28px] font-bold leading-tight tracking-[-0.04em] text-neutral-950 sm:text-[36px]">
                Make a workspace that fits your team.
              </h2>
              <p className="mt-3 text-[15px] leading-6 text-neutral-600">
                Begin with a template or an empty page. Add the views and tools that make sense for your work.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard/templates">
                <Button className="notion-press group h-11 rounded-[7px] bg-[#2383e2] px-5 text-[14px] font-semibold text-white transition hover:bg-[#176fc1]">
                  Browse templates <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="outline" className="h-11 rounded-[7px] border-neutral-300 px-5 text-[14px] font-medium text-neutral-800 hover:bg-neutral-50">
                  Open workspace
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
