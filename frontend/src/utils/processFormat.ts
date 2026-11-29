// Shared types/constants for the Processus page panes.
// Created once in Phase 0 — pane components import these read-only.

/** One row of the background-process list (collector `background_processes`). */
export interface ProcessRow {
  name: string
  pid: number | null
  program: string | null
  /** PGA used by the process, in megabytes. */
  pga_used_mb: number | null
}

/** Deynao's five essential background processes (badge "Essentiel"). */
export const ESSENTIAL_PROCESSES: readonly string[] = [
  'PMON',
  'SMON',
  'LGWR',
  'DBW0',
  'CKPT'
]

export function isEssentialProcess(name: string): boolean {
  return ESSENTIAL_PROCESSES.includes(name.toUpperCase())
}

/** Total PGA of the process list, in MB (0 when unknown). */
export function totalProcessMemoryMb(rows: ProcessRow[]): number {
  return rows.reduce((sum, row) => sum + (row.pga_used_mb ?? 0), 0)
}

/** Count of essential processes present in the list. */
export function essentialPresentCount(rows: ProcessRow[]): number {
  return rows.filter((row) => isEssentialProcess(row.name)).length
}
