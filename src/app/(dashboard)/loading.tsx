import { PageContainer } from "@/components/content/page-container";

/** Shared shimmer skeleton loading state for dashboard routes. */
export default function DashboardLoading() {
  return (
    <PageContainer>
      <div className="grid gap-6" aria-busy="true" aria-label="Loading page content">
        <div className="grid gap-2.5">
          <div className="h-3 w-24 rounded-full bg-[var(--surface-muted)] animate-pulse" />
          <div className="h-8 w-60 rounded-xl bg-[var(--surface-muted)] animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-[var(--surface-muted)] animate-pulse" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="flex items-center gap-3.5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="h-11 w-11 shrink-0 rounded-xl bg-[var(--surface-muted)] animate-pulse" />
              <div className="grid flex-1 gap-2">
                <div className="h-3 w-20 rounded bg-[var(--surface-muted)] animate-pulse" />
                <div className="h-6 w-14 rounded-md bg-[var(--surface-muted)] animate-pulse" />
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="h-64 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
          <div className="h-64 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
        </div>
      </div>
    </PageContainer>
  );
}
