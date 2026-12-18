import { PageContainer } from "@/components/content/page-container";

/** Shared skeleton loading state for dashboard routes. */
export default function DashboardLoading() {
  return (
    <PageContainer>
      <div className="grid gap-6 animate-pulse" aria-busy="true" aria-label="Loading page content">
        <div className="grid gap-2">
          <div className="h-3 w-24 rounded-full bg-[var(--surface-muted)]" />
          <div className="h-8 w-56 rounded-xl bg-[var(--surface-muted)]" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-[var(--surface-muted)]" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-32 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]" />
          <div className="h-32 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]" />
          <div className="h-32 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] sm:col-span-2 lg:col-span-1" />
        </div>

        <div className="h-64 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]" />
      </div>
    </PageContainer>
  );
}
