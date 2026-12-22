import "server-only";

/** Returns an ISO timestamp for a rolling server-side time window. */
export function getHoursAgoIso(hours: number): string {
  const safeHours = Number.isFinite(hours) ? Math.min(Math.max(hours, 0), 24 * 30) : 24;
  return new Date(Date.now() - safeHours * 60 * 60 * 1000).toISOString();
}
