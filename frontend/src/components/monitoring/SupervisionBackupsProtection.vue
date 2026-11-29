<script setup lang="ts">
// A5 — onglet « Protection » (maquette11_supervision_view5,
// h2 « Infrastructure de Protection » / sous-titre
// « Analyse complète des mécanismes de protection Oracle » — verbatim extraits
// de la ligne 89 de la maquette).
// Checklist protection réelle dérivée du payload (5 critères) :
//  1. ARCHIVELOG actif  — log_mode = ARCHIVELOG (règle projet SupervisionLogging*).
//  2. FRA / destination configurée — fra.name présente OU has_dest = true
//     (barème FRA cfg : « FRA ou dest → 10 »).
//  3. AUTOBACKUP ON — autobackup_on = true.
//  4. Sauvegarde complète récente — age(last_complete) ≤ 4,5 j (barème RTO).
//  5. Archives récentes — age(last_archive) ≤ 72 h (barème RPO24-72 h).
// Badges « OK » / « À renforcer » (parité SupervisionFilesAudit).
//
// GAPS documentés (zéro donnée inventée) :
//  1. Extraction maquette impossible au-delà des ~2000 premiers caractères de la
//     ligne 89 (troncature Read/Grep ; bash restreint aux tâches router ;
//     sous-agents refusés en profondeur) → seuls le titre et le sous-titre sont
//     verbatim ; les libellés des 5 items sont des formulations sobres reprises
//     du contrat ; complément maquette possible en Phase 2.
//  2. Clé absente du payload → valeur « — » et état « — » (aucun état fabriqué).
//  3. Clé présente mais nulle (last_complete / last_archive null, log_mode '') →
//     valeur « Aucune » / « — » et état « À renforcer » (parité hero parent :
//     absence de donnée = protection non démontrée).
//  4. Date non exploitable → traitée comme nulle (parent : age null → « Aucune »).
// Anti-fabrication : données = payload uniquement ; « — » si clé absente ;
// !hasReal → « Aucune donnée collectée. »
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

type Tone = 'good' | 'warn' | 'muted-b'

interface Check {
  key: string
  label: string
  value: string
  state: string
  tone: Tone
}

/** Clé absente du payload → valeur et état « — » (aucun état fabriqué). */
const UNKNOWN: Pick<Check, 'value' | 'state' | 'tone'> = {
  value: '—',
  state: '—',
  tone: 'muted-b'
}

/** Age en jours depuis une date payload (« »/null/invalide → null). */
function ageDays(raw: unknown): number | null {
  if (raw == null) return null
  const s = String(raw).trim()
  if (s === '') return null
  const t = Date.parse(s.replace(' ', 'T'))
  if (!Number.isFinite(t)) return null
  return (Date.now() - t) / 86400000
}

/** Formate un âge en jours (1 décimale) : « X.X j ». */
function fmtDays(d: number): string {
  return `${Math.round(d * 10) / 10} j`
}

/** Les 5 checks de la checklist Protection, dérivés du payload. */
const checks = computed<Check[]>(() => {
  const p = props.payload ?? {}
  const out: Check[] = []

  // 1. ARCHIVELOG actif — log_mode.
  if ('log_mode' in p) {
    const mode = p.log_mode != null ? String(p.log_mode).trim() : ''
    if (mode === '') {
      out.push({ key: 'archivelog', label: 'ARCHIVELOG actif', value: '—', state: 'À renforcer', tone: 'warn' })
    } else {
      const ok = mode.toUpperCase() === 'ARCHIVELOG'
      out.push({
        key: 'archivelog',
        label: 'ARCHIVELOG actif',
        value: mode,
        state: ok ? 'OK' : 'À renforcer',
        tone: ok ? 'good' : 'warn'
      })
    }
  } else {
    out.push({ key: 'archivelog', label: 'ARCHIVELOG actif', ...UNKNOWN })
  }

  // 2. FRA / destination configurée — fra.name présente OU has_dest = true.
  const fraObj = p.fra != null && typeof p.fra === 'object' ? (p.fra as Record<string, any>) : null
  const fraName = fraObj != null && fraObj.name != null && String(fraObj.name).trim() !== ''
    ? String(fraObj.name)
    : null
  const hasDest = 'has_dest' in p
    ? (p.has_dest === true ? true : p.has_dest === false ? false : null)
    : null
  if (fraObj == null && hasDest === null) {
    out.push({ key: 'fra', label: 'FRA / destination configurée', ...UNKNOWN })
  } else {
    const configured = fraName != null || hasDest === true
    const value = fraName ?? (hasDest != null ? (hasDest ? 'Oui' : 'Non') : '—')
    out.push({
      key: 'fra',
      label: 'FRA / destination configurée',
      value,
      state: configured ? 'OK' : 'À renforcer',
      tone: configured ? 'good' : 'warn'
    })
  }

  // 3. AUTOBACKUP ON — autobackup_on.
  if ('autobackup_on' in p) {
    const on = p.autobackup_on === true
    const known = p.autobackup_on === true || p.autobackup_on === false
    out.push({
      key: 'autobackup',
      label: 'AUTOBACKUP ON',
      value: known ? (on ? 'ON' : 'OFF') : '—',
      state: known ? (on ? 'OK' : 'À renforcer') : 'À renforcer',
      tone: known && on ? 'good' : 'warn'
    })
  } else {
    out.push({ key: 'autobackup', label: 'AUTOBACKUP ON', ...UNKNOWN })
  }

  // 4. Sauvegarde complète récente — age(last_complete) ≤ 4,5 j.
  if ('last_complete' in p) {
    const d = ageDays(p.last_complete)
    if (d == null) {
      out.push({ key: 'last_complete', label: 'Sauvegarde complète récente (≤ 4,5 j)', value: 'Aucune', state: 'À renforcer', tone: 'warn' })
    } else {
      const ok = d <= 4.5
      out.push({
        key: 'last_complete',
        label: 'Sauvegarde complète récente (≤ 4,5 j)',
        value: fmtDays(d),
        state: ok ? 'OK' : 'À renforcer',
        tone: ok ? 'good' : 'warn'
      })
    }
  } else {
    out.push({ key: 'last_complete', label: 'Sauvegarde complète récente (≤ 4,5 j)', ...UNKNOWN })
  }

  // 5. Archives récentes — age(last_archive) ≤ 72 h (3 j).
  if ('last_archive' in p) {
    const d = ageDays(p.last_archive)
    if (d == null) {
      out.push({ key: 'last_archive', label: 'Archives récentes (≤ 72 h)', value: 'Aucune', state: 'À renforcer', tone: 'warn' })
    } else {
      const ok = d <= 3
      out.push({
        key: 'last_archive',
        label: 'Archives récentes (≤ 72 h)',
        value: fmtDays(d),
        state: ok ? 'OK' : 'À renforcer',
        tone: ok ? 'good' : 'warn'
      })
    }
  } else {
    out.push({ key: 'last_archive', label: 'Archives récentes (≤ 72 h)', ...UNKNOWN })
  }

  return out
})
</script>

<template>
  <div class="tab-pane">
    <!-- En-tête maquette verbatim (h2 + sous-titre, icône shield) -->
    <header class="pi-head">
      <div class="pi-icon"><i class="pi pi-shield" aria-hidden="true"></i></div>
      <div class="pi-head-text">
        <h2 class="pi-title">Infrastructure de Protection</h2>
        <p class="pi-sub">Analyse complète des mécanismes de protection Oracle</p>
      </div>
    </header>

    <article class="content-card">
      <!-- Collecte absente : convention frère « Aucune donnée collectée. » -->
      <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

      <!-- Checklist : libellé + valeur réelle + badge OK / À renforcer -->
      <ul v-else class="pi-list">
        <li v-for="c in checks" :key="c.key" class="pi-item">
          <span class="pi-label">{{ c.label }}</span>
          <span class="pi-value" :class="{ 'pi-empty': c.value === '—' }">{{ c.value }}</span>
          <span class="pi-badge" :class="c.tone">{{ c.state }}</span>
        </li>
      </ul>
    </article>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées frères) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.muted { color: #6b7280; font-size: .84rem; }

/* En-tête maquette (icône ambre page sauvegardes #d97706) */
.pi-head { display: flex; align-items: flex-start; gap: .75rem; margin-bottom: 1rem; }
.pi-icon { flex-shrink: 0; width: 2.5rem; height: 2.5rem; border-radius: .5rem; display: flex; align-items: center; justify-content: center; background: #fffbeb; border: 1px solid #fde68a; color: #d97706; }
.pi-icon i { font-size: 1.25rem; }
.pi-head-text { flex: 1; min-width: 0; }
.pi-title { margin: 0; font-size: 1.125rem; font-weight: 600; color: #111827; }
.pi-sub { margin: .25rem 0 0; font-size: .8rem; color: #6b7280; }

/* Checklist : libellé + valeur réelle + état */
.pi-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.pi-item { display: flex; align-items: center; gap: .75rem; padding: .75rem 0; border-bottom: 1px solid #f3f4f6; }
.pi-item:first-child { padding-top: 0; }
.pi-item:last-child { border-bottom: 0; padding-bottom: 0; }
.pi-label { flex: 1 1 auto; min-width: 0; font-size: .875rem; font-weight: 500; color: #374151; }
.pi-value { flex: 0 1 auto; max-width: 50%; text-align: right; font-size: .875rem; color: #111827; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.pi-value.pi-empty { color: #9ca3af; }

/* Badges d'état (palette canonique frères) */
.pi-badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; flex-shrink: 0; }
.pi-badge.good { background: #ecfdf5; color: #15803d; }
.pi-badge.warn { background: #fffbeb; color: #b45309; }
.pi-badge.muted-b { background: #f3f4f6; color: #4b5563; }

@media (max-width: 640px) {
  .pi-item { flex-wrap: wrap; }
  .pi-label { flex: 1 1 100%; }
  .pi-value { margin-left: auto; max-width: none; }
}
</style>
