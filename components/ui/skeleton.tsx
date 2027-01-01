import type { HTMLAttributes } from "react";

type SkeletonProps = HTMLAttributes<HTMLDivElement>;

export function Skeleton({ className = "", ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`workspace-skeleton rounded-md bg-skeleton ${className}`}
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
      <aside className="hidden w-64 shrink-0 flex-col gap-5 border-r border-border bg-sidebar p-4 md:flex">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-8 w-full rounded-lg" />
        <div className="space-y-3 pt-2">
          {[0, 1, 2, 3, 4, 5, 6].map((item) => (
            <Skeleton key={item} className="h-4 w-full" />
          ))}
        </div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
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
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-toolbar px-3 py-3">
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
      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-[auto_repeat(6,minmax(0,1fr))]">
        {Array.from({ length: 49 }, (_, item) => (
          <div key={item} className="min-h-20 border-b border-r border-foreground/[0.05] p-2">
            {item < 7 ? <Skeleton className="mx-auto h-3 w-10" /> : <Skeleton className="h-7 w-7 rounded-full" />}
            {item % 3 === 1 && <Skeleton className="mt-2 h-6 w-full rounded" />}
            {item % 5 === 2 && <Skeleton className="mt-1 h-6 w-4/5 rounded" />}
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
    <main aria-label="Loading agent" aria-busy="true" className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-border px-4">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-7 w-36" />
      </div>
      <div className="mx-auto flex w-full max-w-[796px] flex-1 flex-col items-center justify-center gap-5 overflow-hidden px-[18px]">
        <Skeleton className="size-[68px] rounded-full" />
        <Skeleton className="h-10 w-96 max-w-full" />
        <Skeleton className="mt-2 h-32 w-full rounded-3xl" />
        <div className="flex w-full flex-wrap justify-center gap-2">
          {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-10 w-36 rounded-full" />)}
        </div>
      </div>
    </main>
  );
}

export function MarketingSkeleton() {
  return (
    <main aria-label="Loading page" aria-busy="true" className="min-h-screen w-full bg-background text-foreground">
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-10">
        <header className="flex h-16 items-center justify-between border-b border-border sm:h-20">
          <Skeleton className="h-8 w-9 rounded-lg sm:w-32" />
          <div className="hidden items-center gap-5 lg:flex">
            {[0, 1, 2, 3, 4, 5].map((item) => <Skeleton key={item} className="h-4 w-16" />)}
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="hidden h-9 w-20 rounded-lg sm:block" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </header>

        <section className="grid items-center gap-9 border-b border-border py-12 sm:py-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:py-20">
          <div className="space-y-5">
            <Skeleton className="h-7 w-44 rounded-full" />
            <div className="space-y-3 pt-2">
              <Skeleton className="h-10 w-[92%] sm:h-12" />
              <Skeleton className="h-10 w-[78%] sm:h-12" />
            </div>
            <div className="space-y-2 pt-1">
              <Skeleton className="h-4 w-full max-w-md" />
              <Skeleton className="h-4 w-[84%] max-w-sm" />
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Skeleton className="h-11 w-44 rounded-lg" />
              <Skeleton className="h-10 w-36 rounded-lg" />
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              {[0, 1, 2].map((item) => <Skeleton key={item} className="h-4 w-28" />)}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-2 shadow-sm sm:p-3">
            <div className="flex items-center gap-2 border-b border-border px-3 pb-3 pt-2">
              {[0, 1, 2].map((item) => <Skeleton key={item} className="h-2.5 w-2.5 rounded-full" />)}
              <Skeleton className="ml-3 h-8 flex-1 rounded-md" />
            </div>
            <div className="grid min-h-[300px] grid-cols-[92px_minmax(0,1fr)] sm:min-h-[340px] sm:grid-cols-[128px_minmax(0,1fr)]">
              <div className="space-y-3 border-r border-border p-3">
                <Skeleton className="h-4 w-20" />
                {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-9 w-full rounded-md" />)}
              </div>
              <div className="space-y-4 p-4 sm:p-6">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-8 w-3/4 max-w-xs" />
                <Skeleton className="h-4 w-full max-w-sm" />
                <Skeleton className="mt-5 h-24 w-full rounded-lg" />
                <Skeleton className="h-4 w-28" />
              </div>
            </div>
            <div className="border-t border-border px-3 py-3 sm:px-4">
              <Skeleton className="h-4 w-52" />
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16">
          <div className="space-y-3">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-8 w-[85%] max-w-xl sm:h-10" />
            <Skeleton className="h-4 w-full max-w-lg" />
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="rounded-xl border border-border bg-card p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-9 w-9 rounded-lg" />
                </div>
                <Skeleton className="mt-6 h-6 w-[88%]" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-4/5" />
                <div className="mt-6 space-y-3 border-t border-border pt-5">
                  {[0, 1, 2].map((line) => <Skeleton key={line} className="h-4 w-[82%]" />)}
                </div>
              </div>
            ))}
          </div>
        </section>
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
