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
    <main aria-label="Loading workspace" aria-busy="true" className="mx-auto w-full max-w-6xl space-y-8 px-5 py-8">
      <div className="space-y-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div key={item} className="space-y-4 rounded-2xl border border-border p-5">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="mt-6 h-20 w-full rounded-xl" />
          </div>
        ))}
      </div>
      <div className="space-y-3 rounded-2xl border border-border p-5">
        <Skeleton className="h-5 w-40" />
        {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-12 w-full rounded-lg" />)}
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
