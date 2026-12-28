import type { HTMLAttributes } from "react";

type SkeletonProps = HTMLAttributes<HTMLDivElement>;

export function Skeleton({ className = "", ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`motion-safe:animate-pulse rounded-md bg-muted ${className}`}
      {...props}
    />
  );
}

export function DashboardSkeleton() {
  return (
    <main aria-label="Loading page" aria-busy="true" className="flex-1 overflow-y-auto bg-background">
      <div className="mx-auto max-w-[880px] px-5 pb-60 pt-8 sm:px-10 sm:pt-12 lg:px-16">
        <Skeleton className="mb-8 h-56 w-full rounded-none sm:h-72" />
        <div className="mb-8 space-y-4">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-12 w-3/4 max-w-lg" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-4 w-full max-w-2xl" />
          <Skeleton className="h-4 w-11/12 max-w-2xl" />
          <Skeleton className="mt-8 h-7 w-2/5 max-w-sm" />
          <Skeleton className="h-4 w-full max-w-2xl" />
          <Skeleton className="h-4 w-10/12 max-w-2xl" />
          <Skeleton className="mt-8 h-7 w-1/3 max-w-xs" />
          <Skeleton className="h-4 w-full max-w-2xl" />
        </div>
      </div>
    </main>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div role="status" aria-label="Loading workspace" aria-busy="true" className="flex h-screen w-screen overflow-hidden bg-background">
      <aside className="hidden w-60 shrink-0 flex-col gap-5 border-r border-border bg-sidebar p-4 md:flex">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-8 w-full rounded-lg" />
        <div className="space-y-3 pt-2">
          {[0, 1, 2, 3, 4, 5, 6].map((item) => (
            <Skeleton key={item} className="h-4 w-full" />
          ))}
        </div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-border px-4">
          <Skeleton className="h-4 w-40" />
          <div className="flex gap-2">
            {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-7 w-7 rounded-md" />)}
          </div>
        </header>
        <DashboardSkeleton />
      </section>
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <main aria-label="Loading calendar" aria-busy="true" className="flex h-full flex-1 flex-col overflow-hidden bg-background">
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-foreground/[0.06] px-5 py-3">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-16 rounded-lg" />
          <Skeleton className="h-8 w-16 rounded-lg" />
          <Skeleton className="h-5 w-36" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-40 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-[auto_repeat(5,minmax(0,1fr))]">
        {Array.from({ length: 42 }, (_, item) => (
          <div key={item} className="min-h-20 border-b border-r border-foreground/[0.05] p-2">
            {item < 7 ? <Skeleton className="mx-auto h-3 w-10" /> : <Skeleton className="h-4 w-6 rounded-full" />}
            {item % 3 === 1 && <Skeleton className="mt-5 h-5 w-full rounded" />}
            {item % 5 === 2 && <Skeleton className="mt-2 h-5 w-4/5 rounded" />}
          </div>
        ))}
      </div>
    </main>
  );
}

type UtilitySkeletonType = "Library" | "Tasks" | "Templates" | "Help";

export function UtilitySkeleton({ type }: { type: UtilitySkeletonType }) {
  if (type === "Help") {
    return (
      <main aria-label="Loading help center" aria-busy="true" className="flex h-full flex-1 flex-col overflow-hidden bg-background">
        <header className="shrink-0 border-b border-border bg-card/60 px-6 py-4">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-8 rounded-lg" />
              <Skeleton className="h-5 w-32" />
            </div>
            <Skeleton className="h-9 w-48 rounded-lg" />
          </div>
        </header>
        <div className="mx-auto w-full max-w-6xl flex-1 space-y-7 overflow-hidden px-6 py-8">
          <div className="flex gap-2 border-b border-border pb-3">
            {[0, 1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-8 w-20 rounded-lg" />)}
          </div>
          <Skeleton className="h-10 w-2/3 max-w-lg" />
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-4 rounded-2xl border border-border p-5">
                <Skeleton className="h-9 w-9 rounded-lg" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ))}
          </div>
          <div className="space-y-3">
            {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-14 w-full rounded-xl" />)}
          </div>
        </div>
      </main>
    );
  }

  const headings: Record<Exclude<UtilitySkeletonType, "Help">, string> = {
    Library: "Loading library",
    Tasks: "Loading tasks",
    Templates: "Loading templates",
  };

  return (
    <main aria-label={headings[type]} aria-busy="true" className="flex-1 overflow-y-auto bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-5 py-7 sm:px-8 sm:py-10">
        <Skeleton className="mb-7 h-7 w-36" />
        <header className="mb-8 flex items-start gap-3.5 border-b border-border pb-7">
          <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
        </header>
        {type === "Library" && (
          <>
            <div className="mb-5 flex flex-col justify-between gap-3 lg:flex-row">
              <Skeleton className="h-10 w-full max-w-md rounded-lg" />
              <div className="flex gap-2"><Skeleton className="h-10 w-32 rounded-lg" /><Skeleton className="h-10 w-36 rounded-lg" /></div>
            </div>
            <div className="mb-7 flex gap-2">
              {[0, 1, 2, 3, 4].map((item) => <Skeleton key={item} className="h-7 w-16 rounded-full" />)}
            </div>
            <div className="mb-4 flex items-center justify-between">
              <div className="space-y-2"><Skeleton className="h-5 w-36" /><Skeleton className="h-4 w-48" /></div>
              <Skeleton className="h-4 w-52" />
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className="space-y-4 rounded-xl border border-border p-5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-6 h-5 w-3/4" />
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-5/6" />
                </div>
              ))}
            </div>
            <Skeleton className="mt-10 h-28 w-full rounded-2xl" />
          </>
        )}
        {type === "Tasks" && (
          <>
            <div className="flex flex-col gap-3 rounded-2xl border border-border p-4 sm:flex-row">
              <Skeleton className="h-11 min-w-0 flex-1 rounded-lg" />
              <Skeleton className="h-11 w-36 rounded-lg" />
              <Skeleton className="h-11 w-36 rounded-lg" />
              <Skeleton className="h-11 w-28 rounded-lg" />
            </div>
            <div className="mt-8 space-y-3">
              <div className="flex items-center justify-between"><Skeleton className="h-5 w-20" /><Skeleton className="h-4 w-8" /></div>
              <div className="space-y-3 rounded-xl border border-border p-4">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="flex items-center gap-3 border-b border-border pb-3 last:border-0 last:pb-0">
                    <Skeleton className="h-5 w-5 rounded-md" />
                    <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        {type === "Templates" && (
          <>
            <Skeleton className="mb-7 h-10 w-full max-w-xl rounded-lg" />
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="overflow-hidden rounded-2xl border border-border">
                  <Skeleton className="h-24 w-full rounded-none" />
                  <div className="space-y-4 p-5">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-9 w-full rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export function AgentSkeleton() {
  return (
    <main aria-label="Loading agent" aria-busy="true" className="flex h-full min-h-0 flex-col bg-[#09090d] p-4 sm:p-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <Skeleton className="h-8 w-40 bg-white/10" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-24 bg-white/10" />
          <Skeleton className="h-8 w-20 bg-white/10" />
          <Skeleton className="h-8 w-16 bg-white/10" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-5 py-10">
        <Skeleton className="h-8 w-72 max-w-full bg-white/10" />
        <Skeleton className="h-4 w-96 max-w-full bg-white/10" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-20 rounded-xl bg-white/10" />)}
        </div>
      </div>
      <Skeleton className="mx-auto h-14 w-full max-w-3xl rounded-2xl bg-white/10" />
    </main>
  );
}

export function MarketingSkeleton() {
  return (
    <main aria-label="Loading page" aria-busy="true" className="mx-auto w-full max-w-6xl space-y-12 px-5 py-8">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-32" />
        <div className="flex gap-3"><Skeleton className="h-8 w-16" /><Skeleton className="h-8 w-20" /></div>
      </div>
      <section className="mx-auto flex max-w-3xl flex-col items-center gap-4 py-16">
        <Skeleton className="h-12 w-3/4" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="mt-3 h-11 w-36 rounded-xl" />
      </section>
      <div className="grid gap-5 md:grid-cols-3">
        {[0, 1, 2].map((item) => <Skeleton key={item} className="h-64 rounded-2xl" />)}
      </div>
    </main>
  );
}

export function AuthSkeleton() {
  return (
    <main aria-label="Loading account form" aria-busy="true" className="flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-7">
        <Skeleton className="mx-auto h-10 w-10 rounded-xl" />
        <Skeleton className="mx-auto h-7 w-48" />
        <Skeleton className="mx-auto h-4 w-64 max-w-full" />
        <Skeleton className="h-11 w-full rounded-lg" />
        <Skeleton className="h-11 w-full rounded-lg" />
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
    </main>
  );
}
