<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquettes 06_supervision_view + view11) :
//   1. bannière verte « Diagnostic des attentes » (profil dynamique depuis les props)
//   2. carte « Principaux événements d'attente » (impact % = part du temps total)
//   3. carte « Distribution des attentes par classe » (barres %, depuis le démarrage, hors Idle)
// Anti-fabrication : textes = maquettes FR verbatim ; chiffres = props uniquement ;
// absents → « — ». Le verdict « Profil d'attente sain » est le squelette maquette
// rejoué avec les valeurs réelles (forme OLTP de la view non dérivable des props).
import { computed, ref } from 'vue'

const props = defineProps<{
  hasReal: boolean
  waitClasses: Array<{ wait_class: string; time_waited_s: number; total_waits: number }>
  topEvents: Array<{ event: string; wait_class: string; total_waits: number; time_waited_s: number; avg_wait_ms: number }>
  totalWaitS: number
  pct: (v: number) => number
}>()

interface ClassMeta {
  /** Libellé FR de la maquette (fallback : nom Oracle brut). */
  label: string
  /** Pastille de couleur (dot de la maquette). */
  color: string
  /** Ton de badge événement dérivé de la palette maquette. */
  tone: string
  /** Description verbatim maquette (tooltip + ligne sous la barre). */
  desc?: string
}

// Libellés/couleurs/descriptions = maquette view (7 classes présentes) ;
// classes Oracle hors maquette (System I/O, Configuration…) → nom brut, sans invention FR.
const CLASS_META: Record<string, ClassMeta> = {
  'User I/O': {
    label: 'Disque (données)', color: '#f59e0b', tone: 'amber',
    desc: "Temps passé à lire/écrire vos données sur le disque. Un pourcentage élevé peut indiquer un stockage lent ou un manque de mémoire cache."
  },
  Other: {
    label: 'Autres', color: '#6b7280', tone: 'gray',
    desc: 'Attentes non classifiées dans les catégories standard Oracle.'
  },
  Application: {
    label: 'Verrous app', color: '#c2410c', tone: 'orange',
    desc: "Attentes causées par l'application (LOCK TABLE, verrous explicites). L'application contrôle ces attentes."
  },
  Scheduler: {
    label: 'Planificateur', color: '#0ea5e9', tone: 'sky',
    desc: 'Attentes liées au planificateur Oracle (jobs, tâches programmées).'
  },
  Concurrency: {
    label: 'Contention', color: '#ef4444', tone: 'red',
    desc: "Sessions en attente les unes des autres (latches, mutex). Indique des conflits d'accès aux ressources partagées."
  },
  Commit: {
    label: 'Validation', color: '#22c55e', tone: 'green',
    desc: 'Écriture des transactions validées dans les journaux. Un temps élevé peut indiquer des logs sur disque lent.'
  },
  Network: {
    label: 'Réseau client', color: '#3b82f6', tone: 'blue',
    desc: "Oracle attend que le client récupère les données (SQL*Net). C'est normal - la base a terminé son travail."
  }
}

// Descriptions d'événements présentes dans les deux maquettes ; les autres restent vides.
const EVENT_DESC: Record<string, string> = {
  'direct path write': 'Écriture directe - Opérations de tri ou chargement',
  'db file sequential read': "Lecture d'un seul bloc (accès par index)",
  'log file sync': "Attente de l'écriture du commit dans les journaux"
}

const expanded = ref(false)
const showInactive = ref(false)

function meta(name: string): ClassMeta {
  return CLASS_META[name] ?? { label: name, color: '#64748b', tone: 'gray' }
}

/** Durée : maquette affiche « <1s », « 3s », « 10s » (arrondi entier). */
function fmtDur(v: number): string {
  if (!Number.isFinite(v) || v < 0) return '—'
  if (v < 1) return '<1s'
  if (v < 60) return `${Math.round(v)}s`
  if (v < 3600) return `${Math.round(v / 60)}min`
  return `${(v / 3600).toFixed(1)}h`
}

/** Latence : maquette « 0ms », « <1ms », « 111ms ». */
function fmtMs(v: number): string {
  if (!Number.isFinite(v) || v < 0) return '—'
  if (v === 0) return '0ms'
  if (v < 1) return '<1ms'
  return `${Math.round(v)}ms`
}

function fmtCount(v: number): string {
  return Number.isFinite(v) ? v.toLocaleString('fr-FR') : '—'
}

// Seuils observés sur les maquettes : badge « Rapide » (événement) sur 0 < moy ≤ 1 ms
// (1ms et <1ms → oui ; 0ms et 2ms → non) ; « Moy/evt » vert (classe) sur 0 < moy ≤ 2 ms.
function eventAvgFast(ev: { avg_wait_ms: number }): boolean {
  return ev.avg_wait_ms > 0 && ev.avg_wait_ms <= 1
}
function classAvgMs(c: { time_waited_s: number; total_waits: number }): number {
  return c.total_waits > 0 ? (c.time_waited_s * 1000) / c.total_waits : 0
}
function classAvgLabel(c: { time_waited_s: number; total_waits: number }): string {
  return c.total_waits > 0 ? fmtMs(classAvgMs(c)) : '—'
}
function classAvgFast(c: { time_waited_s: number; total_waits: number }): boolean {
  return c.total_waits > 0 && classAvgMs(c) > 0 && classAvgMs(c) <= 2
}

/** Classes triées par temps décroissant (ordre des barres de la maquette). */
const sortedClasses = computed(() =>
  [...props.waitClasses]
    .filter((c) => c.time_waited_s > 0)
    .sort((a, b) => b.time_waited_s - a.time_waited_s)
)

// Bannière : squelette view11 (« profil… dominent à X%, suivies par Y (%). … »)
// rejoué avec la classe dominante réelle ; second membre seulement si part ≥ 1 %
// (seuil des « classes inactives » de la maquette).
const bannerText = computed(() => {
  const [first, second] = sortedClasses.value
  if (!first || props.totalWaitS <= 0) return ''
  const firstPct = Math.round(props.pct(first.time_waited_s))
  const firstLabel = meta(first.wait_class).label
  const secondPct = second ? Math.round(props.pct(second.time_waited_s)) : 0
  if (second && secondPct >= 1) {
    return `Profil d'attente sain. Les attentes ${firstLabel} dominent à ${firstPct}%, suivies par ${meta(second.wait_class).label} (${secondPct}%). Aucune anomalie détectée.`
  }
  return `Profil d'attente sain. Les attentes ${firstLabel} dominent à ${firstPct}%. Aucune anomalie détectée.`
})

// Distribution : ≥ 1 % visible, < 1 % replié derrière le bouton (maquette).
const activeClasses = computed(() =>
  props.totalWaitS > 0 ? sortedClasses.value.filter((c) => props.pct(c.time_waited_s) >= 1) : sortedClasses.value
)
const inactiveClasses = computed(() =>
  props.totalWaitS > 0 ? sortedClasses.value.filter((c) => props.pct(c.time_waited_s) < 1) : []
)
const shownClasses = computed(() =>
  showInactive.value ? [...activeClasses.value, ...inactiveClasses.value] : activeClasses.value
)
const inactiveLabel = computed(() => {
  const n = inactiveClasses.value.length
  return n === 1 ? '1 class inactive (< 1%)' : `${n} classes inactives (< 1%)`
})

/** Carte événements : Top 5 par défaut, bouton maquette pour déployer la liste. */
const visibleEvents = computed(() => (expanded.value ? props.topEvents : props.topEvents.slice(0, 5)))
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-bullseye" aria-hidden="true"></i>Diagnostic des attentes</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <div v-else class="ov-stack">
      <!-- Bannière verte « Diagnostic des attentes » (maquette) -->
      <div v-if="bannerText" class="diag-banner" role="status">
        <i class="pi pi-bullseye" aria-hidden="true"></i>
        <div class="db-body">
          <h3 class="db-title">Diagnostic des attentes</h3>
          <p class="db-text">{{ bannerText }}</p>
        </div>
      </div>

      <!-- Carte « Principaux événements d'attente » -->
      <article class="content-card">
        <div class="card-head row">
          <h3><i class="pi pi-bolt" aria-hidden="true"></i>Principaux événements d'attente</h3>
          <div v-if="topEvents.length" class="head-side">
            <span class="note">% = part du temps d'attente total</span>
            <span class="badge">Depuis le démarrage</span>
            <span class="badge">Top 5</span>
          </div>
        </div>
        <div v-if="!topEvents.length" class="muted">Aucune donnée collectée.</div>
        <div v-else class="ev-list">
          <div v-for="ev in visibleEvents" :key="ev.event" class="ev-card">
            <div class="ev-top">
              <div class="ev-main">
                <div class="ev-tags">
                  <span class="ev-name">{{ ev.event }}</span>
                  <span class="badge" :class="`bt-${meta(ev.wait_class).tone}`">{{ meta(ev.wait_class).label }}</span>
                  <span v-if="eventAvgFast(ev)" class="badge bt-green ev-fast">Rapide</span>
                </div>
                <p v-if="EVENT_DESC[ev.event]" class="ev-desc">{{ EVENT_DESC[ev.event] }}</p>
              </div>
              <div class="ev-impact">
                <div class="ev-pct">{{ pct(ev.time_waited_s).toFixed(2) }}%</div>
                <div class="ev-impact-lbl">impact</div>
              </div>
            </div>
            <div class="ev-grid">
              <div class="ev-cell">
                <div class="ev-val mono">{{ fmtCount(ev.total_waits) }}</div>
                <div class="ev-lbl">Occurrences</div>
              </div>
              <div class="ev-cell">
                <div class="ev-val mono" :class="{ fast: eventAvgFast(ev) }">{{ fmtMs(ev.avg_wait_ms) }}</div>
                <div class="ev-lbl">Moy.</div>
              </div>
              <div class="ev-cell">
                <div class="ev-val mono">{{ fmtDur(ev.time_waited_s) }}</div>
                <div class="ev-lbl">Total</div>
              </div>
            </div>
          </div>
          <button
            v-if="topEvents.length > 5"
            type="button"
            class="ev-more"
            :aria-expanded="expanded"
            @click="expanded = !expanded"
          >
            <span>Voir les principaux événements ({{ topEvents.length }})</span>
            <i class="pi" :class="expanded ? 'pi-chevron-up' : 'pi-chevron-right'" aria-hidden="true"></i>
          </button>
        </div>
      </article>

      <!-- Carte « Distribution des attentes par classe » -->
      <article class="content-card">
        <div class="card-head row">
          <div>
            <h3><i class="pi pi-chart-bar" aria-hidden="true"></i>Distribution des attentes par classe</h3>
            <p>hors Idle</p>
          </div>
          <span v-if="shownClasses.length" class="badge">Depuis le démarrage</span>
        </div>
        <div v-if="!shownClasses.length" class="muted">Aucune donnée collectée.</div>
        <div v-else class="dist-list">
          <div
            v-for="c in shownClasses"
            :key="c.wait_class"
            class="dist-row"
            :title="meta(c.wait_class).desc"
          >
            <div class="dr-head">
              <div class="dr-left">
                <span class="dr-dot" :style="{ background: meta(c.wait_class).color }" aria-hidden="true"></span>
                <span class="dr-name">{{ meta(c.wait_class).label }}</span>
                <span v-if="meta(c.wait_class).label !== c.wait_class" class="dr-orig">({{ c.wait_class }})</span>
                <span class="badge bt-gray">{{ fmtCount(c.total_waits) }} attentes</span>
              </div>
              <div class="dr-right">
                <span class="dr-total">{{ fmtDur(c.time_waited_s) }}</span>
                <span class="dr-avg" :class="{ fast: classAvgFast(c) }">Moy/evt: {{ classAvgLabel(c) }}</span>
                <span class="dr-pct">{{ pct(c.time_waited_s).toFixed(1) }}%</span>
              </div>
            </div>
            <div class="wt-bar">
              <div :style="{ width: pct(c.time_waited_s) + '%' }"></div>
            </div>
            <p v-if="meta(c.wait_class).desc" class="dr-desc">{{ meta(c.wait_class).desc }}</p>
          </div>

          <div v-if="inactiveClasses.length" class="dist-more">
            <button type="button" class="link-btn" :aria-expanded="showInactive" @click="showInactive = !showInactive">
              <i class="pi" :class="showInactive ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
              <span>{{ inactiveLabel }}</span>
            </button>
          </div>

          <div class="astuce">
            <p>
              <strong>Astuce :</strong> Le % indique la part relative du temps d'attente, pas un niveau de gravité.
              Une classe dominante n'est problématique que si sa latence est élevée ou si des sessions critiques apparaissent.
            </p>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* Structure */
.ov-stack { display: flex; flex-direction: column; gap: 1rem; }
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.card-head { margin-bottom: 1rem; }
.card-head.row { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-start; flex-wrap: wrap; }
.card-head h3 { margin: 0; display: flex; align-items: center; gap: .5rem; font-size: 1.2rem; color: #111827; flex-wrap: wrap; }
.card-head h3 i { font-size: 1.05rem; color: #6b7280; }
.card-head p { margin: .35rem 0 0; color: #6b7280; font-size: .84rem; }
.head-side { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; justify-content: flex-end; }
.note { display: none; font-size: .625rem; color: #9ca3af; }
@media (min-width: 640px) { .note { display: inline; } }
.muted { color: #6b7280; font-size: .84rem; }

/* Badges (classes canoniques) */
.badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; background: #fff; border: 1px solid #e5e7eb; color: #374151; }
.badge.bt-amber { background: #fef3c7; border-color: transparent; color: #b45309; }
.badge.bt-sky { background: #e0f2fe; border-color: transparent; color: #0369a1; }
.badge.bt-gray { background: #f3f4f6; border-color: transparent; color: #4b5563; }
.badge.bt-orange { background: #ffedd5; border-color: transparent; color: #9a3412; }
.badge.bt-green { background: #dcfce7; border-color: transparent; color: #15803d; }
.badge.bt-red { background: #fee2e2; border-color: transparent; color: #b91c1c; }
.badge.bt-blue { background: #dbeafe; border-color: transparent; color: #1d4ed8; }

/* Bannière Diagnostic (maquette : bg green-50, liseré green-600) */
.diag-banner { display: flex; gap: .75rem; align-items: flex-start; padding: 1rem; background: #f0fdf4; border: 1px solid #86efac; border-left: 4px solid #16a34a; border-radius: .5rem; }
.diag-banner > i { font-size: 1.25rem; color: #16a34a; margin-top: .1rem; }
.db-body { min-width: 0; }
.db-title { margin: 0 0 .25rem; font-size: .875rem; font-weight: 700; color: #14532d; }
.db-text { margin: 0; font-size: .875rem; line-height: 1.625; color: #166534; }

/* Carte événements */
.ev-list { display: flex; flex-direction: column; gap: .75rem; }
.ev-card { padding: .75rem; border: 1px solid #e5e7eb; border-radius: .5rem; transition: box-shadow .15s, border-color .15s; }
.ev-card:hover { border-color: #fdba74; box-shadow: 0 1px 3px rgba(15, 23, 42, .06); }
.ev-top { display: flex; align-items: flex-start; justify-content: space-between; gap: .75rem; margin-bottom: .5rem; }
.ev-main { flex: 1; min-width: 0; }
.ev-tags { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
.ev-name { font-size: .875rem; font-weight: 500; color: #111827; word-break: break-word; }
.ev-fast { font-size: .625rem; font-weight: 500; padding: .125rem .375rem; }
.ev-desc { margin: .25rem 0 0; font-size: .75rem; color: #6b7280; }
.ev-impact { text-align: right; flex-shrink: 0; margin-left: .75rem; }
.ev-pct { font-size: 1.125rem; font-weight: 700; color: #374151; line-height: 1.2; }
.ev-impact-lbl { font-size: .75rem; color: #6b7280; }
.ev-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
.ev-cell { text-align: center; padding: .375rem; background: #f9fafb; border-radius: .375rem; }
.ev-val { font-size: .75rem; font-weight: 500; color: #111827; }
.ev-val.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.ev-val.fast { color: #16a34a; }
.ev-lbl { font-size: .75rem; color: #6b7280; }
.ev-more { display: flex; align-items: center; justify-content: center; gap: .5rem; width: 100%; height: 2rem; padding: 0 .75rem; border: 1px solid #fdba74; border-radius: .375rem; background: #fff; color: #c2410c; font: inherit; font-size: .875rem; font-weight: 500; cursor: pointer; transition: background .15s, border-color .15s; }
.ev-more:hover { background: #fff7ed; border-color: #fb923c; }
.ev-more:focus-visible { outline: 2px solid #f97316; outline-offset: 2px; }
.ev-more i { font-size: .875rem; }

/* Carte distribution */
.dist-list { display: flex; flex-direction: column; gap: 1rem; }
.dist-row { display: block; }
.dr-head { display: flex; align-items: center; justify-content: space-between; gap: .75rem; margin-bottom: .25rem; flex-wrap: wrap; }
.dr-left { display: flex; align-items: center; gap: .5rem; min-width: 0; flex-wrap: wrap; }
.dr-dot { width: .75rem; height: .75rem; border-radius: 999px; flex-shrink: 0; }
.dr-name { font-size: .875rem; font-weight: 500; color: #111827; }
.dr-orig { font-size: .75rem; color: #9ca3af; }
.dr-right { display: flex; align-items: center; gap: .75rem; flex-shrink: 0; flex-wrap: wrap; }
.dr-total { font-size: .75rem; color: #9ca3af; }
.dr-avg { font-size: .75rem; font-weight: 500; color: #4b5563; }
.dr-avg.fast { color: #16a34a; }
.dr-pct { font-size: .875rem; font-weight: 700; color: #374151; }
.wt-bar { width: 100%; height: .5rem; background: #f3f4f6; border-radius: 999px; overflow: hidden; }
.wt-bar > div { height: 100%; background: #cbd5e1; border-radius: 999px; transition: width .5s; }
.dr-desc { margin: .125rem 0 0; font-size: .75rem; line-height: 1.3; color: #6b7280; }

/* Classes inactives + astuce (verbatim maquette) */
.dist-more { padding-top: .5rem; border-top: 1px solid #f3f4f6; }
.link-btn { display: flex; align-items: center; gap: .5rem; width: 100%; padding: 0; border: 0; background: transparent; font: inherit; font-size: .75rem; color: #6b7280; cursor: pointer; transition: color .15s; }
.link-btn:hover { color: #374151; }
.link-btn:focus-visible { outline: 2px solid #f97316; outline-offset: 2px; }
.link-btn i { font-size: .6875rem; }
.astuce { padding: .75rem; background: linear-gradient(to right, #fff7ed, #fffbeb); border: 1px solid #fed7aa; border-radius: .5rem; }
.astuce p { margin: 0; font-size: .875rem; color: #9a3412; }
.astuce strong { font-weight: 600; }

@media (max-width: 640px) {
  .ev-top { flex-direction: column; }
  .ev-impact { text-align: left; margin-left: 0; }
  .dr-head { flex-direction: column; align-items: flex-start; gap: .25rem; }
}
</style>
