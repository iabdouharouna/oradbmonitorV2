// Deynao tablespace classifier (bundle `zJ`) — pure port for the capacity hero KPIs.
//
// TEMP tablespaces are never classified. The remaining rules depend on the
// MAXSIZE margin (`space_remaining_mb`, in MB) and growth ability (`can_grow`)
// collected from dba_data_files; when those fields are absent the matching
// clauses are skipped exactly like Deynao's `typeof` guards.

export interface ClassifiableTablespace {
  name?: string | null
  used_pct?: number | null
  /** 'YES'/'NO' from dba_data_files.autoextensible (our collector). */
  auto?: string | null
  space_remaining_mb?: number | null
  can_grow?: boolean | null
}

export interface TspaceClass {
  critical: boolean
  monitoring: boolean
  attention: boolean
}

const NORMAL: TspaceClass = { critical: false, monitoring: false, attention: false }

export function classifyTablespace(t: ClassifiableTablespace): TspaceClass {
  const name = (t.name ?? '').toUpperCase()
  if (name.startsWith('TEMP')) return NORMAL

  const isSystem = name === 'SYSTEM' || name === 'SYSAUX'
  const pct = t.used_pct || 0
  const autoextend = String(t.auto ?? '').toUpperCase() === 'YES'
  const hasRemaining = typeof t.space_remaining_mb === 'number'
  const hasCanGrow = typeof t.can_grow === 'boolean'
  const remainingGb = hasRemaining ? (t.space_remaining_mb as number) / 1024 : 0
  const canGrow = t.can_grow === true
  const lowMargin = hasRemaining && remainingGb < 2 && pct > 85

  if (
    lowMargin ||
    (pct > 85 && !autoextend) ||
    (pct > 85 && hasCanGrow && !canGrow) ||
    (pct > 95 && (!autoextend || (hasCanGrow && !canGrow) || (hasRemaining && remainingGb < 2)))
  ) {
    return { critical: true, monitoring: false, attention: false }
  }
  if (
    (pct > 90 && autoextend && hasCanGrow && canGrow && hasRemaining && remainingGb >= 2) ||
    (isSystem && pct > 85) ||
    (pct > 90 && (!hasRemaining || !hasCanGrow))
  ) {
    return { critical: false, monitoring: true, attention: false }
  }
  return { critical: false, monitoring: false, attention: pct > 80 && pct <= 90 }
}
