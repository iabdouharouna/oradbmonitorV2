import { computed, ref } from 'vue'

// Préférence d'actualisation — clé et valeurs alignées sur Deynao
// (bundle : `useRefreshPreference`, localStorage["supervision_refresh_mode"]).
export type RefreshMode = 'manual' | '30s' | '1min' | '5min'

const STORAGE_KEY = 'supervision_refresh_mode'
const VALID: RefreshMode[] = ['manual', '30s', '1min', '5min']

function readStored(): RefreshMode {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)
    if (v !== null && (VALID as string[]).includes(v)) return v as RefreshMode
  } catch {
    /* localStorage indisponible : défaut Manuel */
  }
  return 'manual'
}

// État partagé (singleton) : le mode survit à la navigation entre pages.
export const refreshMode = ref<RefreshMode>(readStored())

export function setRefreshMode(m: RefreshMode): void {
  refreshMode.value = m
  try {
    window.localStorage.setItem(STORAGE_KEY, m)
  } catch {
    /* écriture impossible : le mode reste actif pour la session */
  }
}

/** Libellés Deynao : Manuel / 30 s / 1 min / 5 min. */
export const refreshModeLabel = computed(() => {
  switch (refreshMode.value) {
    case '30s': return '30 s'
    case '1min': return '1 min'
    case '5min': return '5 min'
    default: return 'Manuel'
  }
})

/** Intervalle d'auto-actualisation en ms ; null = mode Manuel (aucun timer). */
export const refreshIntervalMs = computed<number | null>(() => {
  switch (refreshMode.value) {
    case '30s': return 30_000
    case '1min': return 60_000
    case '5min': return 300_000
    default: return null
  }
})

/**
 * Âge relatif façon Deynao (`PCe`) : `{s}s` < 60 s, `{min} min` < 60 min, sinon `{h}h`.
 * Retourne null si pas de date.
 */
export function formatAge(from: string | number | Date | null | undefined, now: number = Date.now()): string | null {
  if (from == null || from === '') return null
  const d = from instanceof Date ? from : new Date(from)
  if (Number.isNaN(d.getTime())) return null
  const sec = Math.max(0, Math.floor((now - d.getTime()) / 1000))
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)}h`
}
