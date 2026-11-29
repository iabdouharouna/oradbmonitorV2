// Shared formatting helpers for the Capacity page panes.
// Created once in Phase 0 of the tab extraction — pane components import these
// read-only; they are not edited by the per-tab work.

export interface TspaceRow {
  name: string
  type: string
  pct: number
  size_mb: number
  used_mb: number
  free_mb: number
  auto: string
  state: 'crit' | 'watch' | 'ok'
  [key: string]: unknown
}

/** Locale number with fixed fraction digits; "—" for missing values. */
export function n(value: unknown, digits = 2): string {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num)) return '—'
  return num.toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits
  })
}

/** Human size label from megabytes (MB → GB above 1024). */
export function mbLabel(value: unknown): string {
  const mb = Number(value ?? 0)
  if (!Number.isFinite(mb)) return '—'
  if (mb >= 1024) return `${n(mb / 1024, 2)} GB`
  return `${n(mb, 2)} MB`
}
