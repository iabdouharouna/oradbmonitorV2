<script setup lang="ts">
// A3 — onglet « Sessions longues » (maquette07_supervision_view3).
// États : (a) collecte absente (hasReal=false) → carte minimale « Aucune
// donnée collectée. » (le parent affiche déjà son alerte) ; (b) vide →
// état vide bundle/maquette (carte verte centrée, textes FR verbatim) ;
// (c) lignes présentes → tableau Utilisateur/SID/Durée/Programme/SQL
// actuel/Événement/Risque (structure déduite : la maquette ne capture que
// l'état vide).
// Anti-fabrication : données = props uniquement, « — » si absente ;
// criticité dérivée localement (le payload long_sessions[] n'expose ni
// V$SESSION.TYPE ni champ risque) :
//   duration_s > 24h → very_long ; programme absent/« UNKNOWN » →
//   long_unknown (proxy « type inconnu » documenté) ; sinon → « Session
//   longue » (durée > 1h, seuil du collecteur).
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  longSessions: Array<Record<string, any>>
}>()

/** Durée > 24h → criticité very_long (barème bundle). */
const VERY_LONG_S = 24 * 3600

interface Risk {
  key: 'very_long' | 'long_unknown' | 'long'
  label: string
  tone: string
}

/** Ligne pré-formatée du tableau (aucune donnée fabriquée). */
interface Row {
  key: string
  user: string
  sid: string
  dur: string
  logon: string
  program: string
  sql: string
  event: string
  risk: Risk
}

/** Valeur cellule : « — » si absente (règle anti-fabrication). */
function txt(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

/** duration_s → format lisible s/min/h (ex. : « 45s », « 2min 5s », « 1h 3min »). */
function fmtDur(v: unknown): string {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) return '—'
  if (n >= 3600) {
    const h = Math.floor(n / 3600)
    const m = Math.floor((n % 3600) / 60)
    return m > 0 ? `${h}h ${m}min` : `${h}h`
  }
  if (n >= 60) {
    const m = Math.floor(n / 60)
    const s = Math.round(n % 60)
    return s > 0 ? `${m}min ${s}s` : `${m}min`
  }
  return `${Math.round(n)}s`
}

/** Criticité (textes bundle) : very_long > long_unknown > long. */
function riskOf(row: Record<string, any>): Risk {
  const d = Number(row?.duration_s)
  if (Number.isFinite(d) && d > VERY_LONG_S) {
    return { key: 'very_long', label: 'Session très longue (>24h) - Vérification requise', tone: 'bad' }
  }
  const program = String(row?.program ?? '').trim().toLowerCase()
  if (program === '' || program === 'unknown') {
    return { key: 'long_unknown', label: 'Session longue de type inconnu - Analyse recommandée', tone: 'warn' }
  }
  return { key: 'long', label: 'Session longue', tone: 'info' }
}

/** Tableau formaté (ordre du payload préservé — tri côté collecteur). */
const rows = computed<Row[]>(() =>
  (props.longSessions ?? []).map((r, i) => ({
    key: `${txt(r?.sid)}|${txt(r?.serial)}|${i}`,
    user: txt(r?.username),
    sid: txt(r?.sid),
    dur: fmtDur(r?.duration_s),
    logon: txt(r?.logon_time),
    program: txt(r?.program),
    sql: txt(r?.sql_id),
    event: txt(r?.event),
    risk: riskOf(r)
  }))
)
</script>

<template>
  <div class="tab-pane">
    <!-- (a) Collecte absente : carte minimale (convention A1/A2) -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-clock" aria-hidden="true"></i>Sessions de longue durée</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <!-- (b) État vide — bundle + maquette : textes FR verbatim -->
    <article v-else-if="rows.length === 0" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-clock" aria-hidden="true"></i>Sessions de longue durée</h3>
      </div>
      <div class="empty-card">
        <div class="empty-inner">
          <i class="pi pi-check-circle empty-icon" aria-hidden="true"></i>
          <p class="empty-title">Aucune session longue détectée</p>
          <p class="empty-text">
            Toutes les sessions ont une durée normale. C'est optimal pour les performances.
          </p>
          <p class="empty-source">Source : V$SESSION — Sessions utilisateur > 1 heure</p>
        </div>
      </div>
    </article>

    <!-- (c) État non vide : tableau (structure déduite de la capture) -->
    <article v-else class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-clock" aria-hidden="true"></i>Sessions de longue durée</h3>
        <p>{{ rows.length }} session(s) > 1h.</p>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Utilisateur</th>
              <th>SID</th>
              <th>Durée</th>
              <th>Programme</th>
              <th>SQL actuel</th>
              <th>Événement</th>
              <th>Risque</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in rows" :key="r.key">
              <td>{{ r.user }}</td>
              <td>{{ r.sid }}</td>
              <td :title="r.logon">{{ r.dur }}</td>
              <td>{{ r.program }}</td>
              <td class="mono">{{ r.sql }}</td>
              <td>{{ r.event }}</td>
              <td><span class="badge" :class="r.risk.tone">{{ r.risk.label }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="card-source">Source : V$SESSION — Sessions utilisateur > 1 heure</p>
    </article>
  </div>
</template>

<style scoped>
/* Carte (classe canonique) */
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}
.card-head h3{margin:0;display:flex;align-items:center;gap:.5rem;font-size:1.2rem;color:#111827}
.card-head h3 i{color:#6b7280}
.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.muted{color:#6b7280;font-size:.85rem}

/* État vide (maquette07_view3 : border-green-200, py-16, icône green-500) */
.empty-card{background:#fff;border:1px solid #bbf7d0;border-radius:.5rem;box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px -1px rgba(0,0,0,.1);padding:4rem 1rem}
.empty-inner{text-align:center}
.empty-icon{display:block;width:3.5rem;height:3.5rem;margin:0 auto .75rem;font-size:3.5rem;line-height:3.5rem;color:#22c55e}
.empty-title{margin:0;font-size:1.125rem;font-weight:600;color:#14532d}
.empty-text{max-width:32rem;margin:.5rem auto 0;font-size:.875rem;line-height:1.5;color:#4b5563}
.empty-source{margin:1rem 0 0;font-size:.75rem;color:#9ca3af}

/* Tableau (classes canoniques du projet) */
.table-wrap{overflow:auto;max-height:52vh}
.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table tbody tr:hover{background:#f9fafb}
.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;vertical-align:top}
.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb;position:sticky;top:0;z-index:1}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.8rem}

/* Badge risque (ton par criticité) */
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700;line-height:1.4}
.badge.bad{background:#fef2f2;color:#dc2626}
.badge.warn{background:#fffbeb;color:#b45309}
.badge.info{background:#eff6ff;color:#2563eb}

/* Source sous le tableau (texte verbatim maquette) */
.card-source{margin:1rem 0 0;font-size:.75rem;color:#9ca3af}

@media (max-width:640px){
  .content-card{padding:1rem}
  .empty-card{padding:2.5rem .75rem}
}
</style>
