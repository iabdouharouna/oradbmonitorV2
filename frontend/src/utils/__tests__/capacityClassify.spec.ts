import { describe, expect, it } from 'vitest'
import { classifyTablespace } from '../capacityClassify'

describe('classifyTablespace (Deynao zJ port)', () => {
  it('never classifies TEMP tablespaces', () => {
    expect(classifyTablespace({ name: 'TEMP', used_pct: 100 })).toEqual({
      critical: false,
      monitoring: false,
      attention: false,
    })
    expect(classifyTablespace({ name: 'TEMP2', used_pct: 97 })).toEqual({
      critical: false,
      monitoring: false,
      attention: false,
    })
  })

  it('classifies SYSTEM/SYSAUX above 85% as monitoring when protected', () => {
    const cls = classifyTablespace({
      name: 'SYSTEM',
      used_pct: 97.12,
      auto: 'YES',
      space_remaining_mb: 33_554_000,
      can_grow: true,
    })
    expect(cls).toEqual({ critical: false, monitoring: true, attention: false })
    // 86% SYSTEM is monitoring too (system rule), a USERS at 86% is not.
    expect(classifyTablespace({ name: 'SYSAUX', used_pct: 86, auto: 'YES', space_remaining_mb: 5000, can_grow: true }).monitoring).toBe(true)
    expect(classifyTablespace({ name: 'USERS', used_pct: 86, auto: 'YES', space_remaining_mb: 5000, can_grow: true })).toEqual({
      critical: false,
      monitoring: false,
      attention: true,
    })
  })

  it('flags high usage without autoextend as critical', () => {
    const cls = classifyTablespace({ name: 'USERS', used_pct: 86, auto: 'NO', space_remaining_mb: 0, can_grow: false })
    expect(cls.critical).toBe(true)
  })

  it('flags low MAXSIZE margin (>85% with <2 GB remaining) as critical', () => {
    const cls = classifyTablespace({ name: 'USERS', used_pct: 90, auto: 'YES', space_remaining_mb: 1024, can_grow: true })
    expect(cls.critical).toBe(true)
  })

  it('flags autoextend-at-max (cannot grow) above 85% as critical', () => {
    const cls = classifyTablespace({ name: 'USERS', used_pct: 90, auto: 'YES', space_remaining_mb: 50_000, can_grow: false })
    expect(cls.critical).toBe(true)
  })

  it('classifies protected >90% tablespaces with margin as monitoring', () => {
    const cls = classifyTablespace({ name: 'USERS', used_pct: 91, auto: 'YES', space_remaining_mb: 20_480, can_grow: true })
    expect(cls).toEqual({ critical: false, monitoring: true, attention: false })
  })

  it('classifies 80-90% as attention', () => {
    const cls = classifyTablespace({ name: 'USERS', used_pct: 85.5, auto: 'YES', space_remaining_mb: 20_480, can_grow: true })
    expect(cls).toEqual({ critical: false, monitoring: false, attention: true })
  })

  it('falls back to the typeof guards when margin fields are absent', () => {
    // no space_remaining/can_grow: system rule still applies, >90% falls into
    // monitoring via the "no margin data" clause, mid usage stays attention.
    expect(classifyTablespace({ name: 'SYSTEM', used_pct: 86, auto: 'YES' }).monitoring).toBe(true)
    expect(classifyTablespace({ name: 'USERS', used_pct: 91, auto: 'YES' }).monitoring).toBe(true)
    expect(classifyTablespace({ name: 'USERS', used_pct: 86, auto: 'YES' }).attention).toBe(true)
    expect(classifyTablespace({ name: 'USERS', used_pct: 50, auto: 'YES' })).toEqual({
      critical: false,
      monitoring: false,
      attention: false,
    })
  })

  it('treats a missing used_pct as zero (normal)', () => {
    expect(classifyTablespace({ name: 'USERS' }).critical).toBe(false)
    expect(classifyTablespace({ name: 'USERS', used_pct: null }).attention).toBe(false)
  })
})
