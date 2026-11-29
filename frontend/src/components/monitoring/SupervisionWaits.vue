<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import SupervisionWaitsScoreDialog from './SupervisionWaitsScoreDialog.vue'
import SupervisionWaitsOverview from './SupervisionWaitsOverview.vue'
import SupervisionWaitsCurrent from './SupervisionWaitsCurrent.vue'
import SupervisionWaitsHistory from './SupervisionWaitsHistory.vue'
import SupervisionWaitsAnalysis from './SupervisionWaitsAnalysis.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const {
  t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab,
  lastCheck, fmtRelative, envLabel, load, refresh, goNav, waitsData, domainSnapshot,
  dbVersion, uptimeLabel, overviewData
} = d

type Tab = 'overview' | 'current' | 'history' | 'analysis' | 'help'
const tab = ref<Tab>('overview')

const snap = computed(() => domainSnapshot('waits'))
const hasReal = computed(() => snap.value?.status === 'success' && !!waitsData.value)
const waitClasses = computed(() =>
  ((waitsData.value?.wait_classes as any[] | undefined) || []).map((r) => ({
    wait_class: String(r.wait_class ?? ''),
    time_waited_s: Number(r.time_waited_s ?? 0),
    total_waits: Number(r.total_waits ?? 0)
  }))
)
const topEvents = computed(() =>
  ((waitsData.value?.top_events as any[] | undefined) || []).map((r) => ({
    event: String(r.event ?? ''),
    wait_class: String(r.wait_class ?? ''),
    total_waits: Number(r.total_waits ?? 0),
    time_waited_s: Number(r.time_waited_s ?? 0),
    avg_wait_ms: Number(r.avg_wait_ms ?? 0)
  }))
)
const currentWaits = computed(() => (waitsData.value?.current_waits as any[] | undefined) || [])
const ioLatencyMs = computed(() => {
  const v = waitsData.value?.io_latency_ms
  return typeof v === 'number' && Number.isFinite(v) ? v : null
})
const totalWaitS = computed(() => waitClasses.value.reduce((a, b) => a + b.time_waited_s, 0))
function pct(v: number) {
  return totalWaitS.value > 0 ? (v / totalWaitS.value) * 100 : 0
}

// Score d'Attentes (score_domains « Attentes »).
const waitsScore = computed(() => {
  const rows = (overviewData.value?.score_domains ?? []) as Array<Record<string, any>>
  const row = rows.find((r) => r?.name === 'Attentes')
  const score = row?.score
  return typeof score === 'number' && Number.isFinite(score) ? score : null
})
const scoreTone = computed(() => {
  const s = waitsScore.value
  if (s == null) return 'slate'
  return s >= 80 ? 'good' : s >= 60 ? 'warn' : s >= 40 ? 'orange' : 'crit'
})
const hoverStatus = computed(() => {
  const s = waitsScore.value
  if (s == null) return { label: 'Indisponible', tone: 'slate', icon: 'pi-info-circle' }
  if (s >= 80) return { label: 'Excellent', tone: 'green', icon: 'pi-check-circle' }
  if (s >= 60) return { label: 'Bon', tone: 'yellow', icon: 'pi-check-circle' }
  if (s >= 40) return { label: 'Attention', tone: 'orange', icon: 'pi-exclamation-triangle' }
  return { label: 'Critique', tone: 'red', icon: 'pi-exclamation-triangle' }
})

const STATUS_TONE: Record<string, string> = {
  excellent: 'green', good: 'yellow', warning: 'orange', critical: 'red', neutral: 'slate'
}
function statusTone(status: string): string {
  return STATUS_TONE[status] ?? 'slate'
}
interface BreakdownRow {
  key: string; label: string; icon: string
  measured: boolean; score: number | null; maxScore: number | null; status: string
}
const scoreBreakdown = computed<BreakdownRow[]>(() => {
  const domain = (overviewData.value?.domains?.waits ?? null) as Record<string, any> | null
  const details = (domain?.details ?? null) as Record<string, any> | null
  if (!details || typeof details !== 'object') return []
  const defs = [
    { key: 'io_latency', label: 'Latence I/O', icon: 'pi-hdd' },
    { key: 'sessions', label: 'Sessions', icon: 'pi-users' },
    { key: 'classes', label: 'Classes', icon: 'pi-list' }
  ]
  return defs.filter((def) => details[def.key] != null).map((def) => {
    const comp = details[def.key] as Record<string, any>
    const measured = comp.measured !== false && typeof comp.score === 'number'
    return {
      ...def,
      measured,
      score: measured ? Number(comp.score) : null,
      maxScore: measured ? Number(comp.max_score) : null,
      status: measured ? String(comp.status ?? 'neutral') : 'neutral'
    }
  })
})

const scoreVisible = ref(false)

// Hero KPI×4 (maquette06 — cliquables, tooltips bundle).
const PROBLEM_CLASSES = ['Concurrency', 'Configuration', 'Application']
const waitingCount = computed(() => currentWaits.value.length)
const criticalCount = computed(() =>
  currentWaits.value.filter((w) => Number(w.seconds_in_wait ?? 0) > 60).length
)
const problemClassCount = computed(() =>
  PROBLEM_CLASSES.filter((name) => {
    const row = waitClasses.value.find((c) => c.wait_class === name)
    return row != null && row.time_waited_s > 0 && pct(row.time_waited_s) >= 5
  }).length
)
const kpis = computed(() => {
  const io = ioLatencyMs.value
  return [
    {
      id: 'current' as Tab,
      origin: 'Instantané',
      label: 'Sessions en attente',
      value: hasReal.value ? String(waitingCount.value) : '—',
      badge: !hasReal.value ? '—' : criticalCount.value > 0 ? 'Action requise' : waitingCount.value > 0 ? 'À surveiller' : 'Optimal',
      tone: !hasReal.value ? 'slate' : criticalCount.value > 0 ? 'crit' : waitingCount.value > 0 ? 'warn' : 'good',
      sub: !hasReal.value ? '' : waitingCount.value === 0 ? 'Aucune session bloquée' : `${waitingCount.value} session(s) en attente active`,
      title: "Nombre de sessions Oracle actuellement en attente d'une ressource (disque, verrou, réseau...)"
    },
    {
      id: 'current' as Tab,
      origin: 'Instantané',
      label: 'Attentes critiques',
      value: hasReal.value ? String(criticalCount.value) : '—',
      badge: !hasReal.value ? '—' : criticalCount.value > 0 ? 'Action requise' : 'Optimal',
      tone: !hasReal.value ? 'slate' : criticalCount.value > 0 ? 'crit' : 'good',
      sub: !hasReal.value ? '' : criticalCount.value === 0 ? 'Aucune session bloquée' : `${criticalCount.value} bloquée(s) >60s`,
      title: 'Sessions bloquées depuis plus de 60 secondes - Action urgente requise'
    },
    {
      id: 'history' as Tab,
      origin: 'Depuis le démarrage',
      label: 'Latence I/O',
      value: io != null ? `${Math.round(io * 100) / 100}ms` : '—',
      badge: io == null ? '—' : io <= 5 ? 'Optimal' : io <= 10 ? 'Attention' : 'Critique',
      tone: io == null ? 'slate' : io <= 5 ? 'good' : io <= 10 ? 'warn' : 'crit',
      sub: io == null ? '' : 'Excellent (< 5 ms) · Seuil Oracle OLTP : 10 ms',
      title: "Latence moyenne I/O (événements User I/O / System I/O) — pratique industrie Oracle : règle des 10 ms"
    },
    {
      id: 'analysis' as Tab,
      origin: 'Depuis le démarrage',
      label: 'Classes problématiques',
      value: hasReal.value ? String(problemClassCount.value) : '—',
      badge: !hasReal.value ? '—' : problemClassCount.value === 0 ? 'Optimal' : 'À surveiller',
      tone: !hasReal.value ? 'slate' : problemClassCount.value === 0 ? 'good' : 'warn',
      sub: !hasReal.value ? '' : problemClassCount.value === 0 ? 'Toutes les classes normales' : `${problemClassCount.value} classe(s) à surveiller`,
      title: "Classes d'attente causant des ralentissements significatifs (Concurrency, Configuration, Application)"
    }
  ]
})
function gotoKpi(id: Tab) {
  tab.value = id
}

const tabs = [
  { id: 'overview' as Tab, l: "Vue d'ensemble", i: 'pi-chart-pie', title: "Résumé des performances d'attente" },
  { id: 'current' as Tab, l: 'En direct', i: 'pi-bolt', title: "Sessions actuellement en attente" },
  { id: 'history' as Tab, l: 'Historique', i: 'pi-history', title: 'Évolution des attentes dans le temps' },
  { id: 'analysis' as Tab, l: 'Analyse', i: 'pi-chart-line', title: 'Recommandations et insights' },
  { id: 'help' as Tab, l: 'Aide', i: 'pi-book', title: 'Guide complet pour comprendre les attentes' }
]
</script>

<template>
  <SupervisionDetailShell
    active-id="attentes"
    :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab"
    :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load"
    @refresh="refresh(['connectivity', 'instance', 'waits'])"
    @go-nav="goNav($event)"
    @back="d.router.push({ name: 'supervision' })"
    @update:score-dialog-visible="scoreDialogVisible = $event"
    @update:score-hover="scoreHover = $event"
    @update:score-tab="scoreTab = $event"
  >
    <!-- Hero card (maquette06 : bande violette + score + exports + KPI×4) -->
    <section class="wt-hero">
      <div class="wh-strip" :class="`t-${scoreTone}`"></div>
      <div class="wh-body">
        <div class="wh-head">
          <div class="wh-head-text">
            <h2 class="wh-title"><i class="pi pi-clock" aria-hidden="true"></i>Événements d'attente Oracle</h2>
            <p class="wh-sub">Analyse des temps d'attente et goulots d'étranglement</p>
          </div>
          <div class="wh-actions">
            <div class="wh-score-wrap">
              <button type="button" class="wh-score" aria-label="Score d'Attentes — voir le détail" @click="scoreVisible = true">
                <span class="wh-score-label">Score d'Attentes<i class="pi pi-question-circle" aria-hidden="true"></i></span>
                <span class="wh-score-value" :class="`t-${scoreTone}`">{{ waitsScore != null ? `${waitsScore}%` : '—' }}</span>
              </button>
              <div class="wh-score-hover" role="tooltip">
                <div class="wsh-head">
                  <div class="wsh-score-block">
                    <div class="wsh-score-row">
                      <span class="wsh-score" :class="`t-${hoverStatus.tone}`">{{ waitsScore != null ? `${waitsScore}%` : '—' }}</span>
                      <i class="pi" :class="[hoverStatus.icon, `t-${hoverStatus.tone}`]" :aria-label="hoverStatus.label"></i>
                    </div>
                    <p class="wsh-label">Score d'Attentes</p>
                  </div>
                  <span class="wsh-pill" :class="`t-${hoverStatus.tone}`">{{ hoverStatus.label }}</span>
                </div>
                <p class="wsh-explain">
                  Ce score mesure la pression d'attente de votre base via3 composantes : latence I/O,
                  sessions en attente et classes problématiques.
                </p>
                <div v-if="scoreBreakdown.length" class="wsh-breakdown">
                  <p class="wsh-bd-title">Décomposition</p>
                  <div v-for="row in scoreBreakdown" :key="row.key" class="wsh-bd-row">
                    <span class="wsh-bd-label">
                      <i class="pi" :class="[row.icon, `t-${statusTone(row.status)}`]" aria-hidden="true"></i>
                      {{ row.label }}
                    </span>
                    <strong v-if="row.measured" :class="`t-${statusTone(row.status)}`">{{ row.score }}/{{ row.maxScore }}</strong>
                    <strong v-else class="t-slate">Non mesuré</strong>
                  </div>
                </div>
                <div class="wsh-divider"></div>
                <button type="button" class="wsh-learn" @click="scoreVisible = true">
                  <i class="pi pi-question-circle" aria-hidden="true"></i>
                  <span>Comment est-il calculé ?</span>
                </button>
                <p class="wsh-note">Score recalculé à chaque actualisation</p>
              </div>
            </div>
            <button type="button" class="wh-btn green" title="Exporter les données d'attente en CSV" disabled>
              <i class="pi pi-file-excel" aria-hidden="true"></i><span>CSV</span>
            </button>
            <button type="button" class="wh-btn red" title="Générer un rapport PDF d'attente" disabled>
              <i class="pi pi-file-pdf" aria-hidden="true"></i><span>PDF</span>
            </button>
            <button type="button" class="wh-btn" title="Actualiser les données" :disabled="refreshing" @click="refresh(['connectivity', 'instance', 'waits'])">
              <i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }" aria-hidden="true"></i><span>Actualiser</span>
            </button>
          </div>
        </div>

        <div class="wh-kpi-grid">
          <button
            v-for="k in kpis" :key="k.label" type="button"
            class="wh-kpi" :class="`tone-${k.tone}`" :title="k.title"
            @click="gotoKpi(k.id)"
          >
            <div class="wh-kpi-top">
              <span class="wh-kpi-origin">{{ k.origin }}</span>
              <span class="wh-kpi-badge" :class="`t-${k.tone}`">{{ k.badge }}</span>
            </div>
            <span class="wh-kpi-label">{{ k.label }}</span>
            <div class="wh-kpi-mid">
              <span class="wh-kpi-value" :class="`t-${k.tone}`">{{ k.value }}</span>
            </div>
            <p v-if="k.sub" class="wh-kpi-sub">{{ k.sub }}</p>
          </button>
        </div>
      </div>
    </section>

    <div v-if="!hasReal" class="alert info panel">
      <i class="pi pi-info-circle"></i>
      <div>
        <strong>Données attentes non collectées</strong>
        <p>Lancez une actualisation pour collecter les attentes réelles. {{ snap?.error ? `Dernière erreur: ${String((snap.error as any).message || snap.error)}` : '' }}</p>
      </div>
    </div>

    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist">
        <button
          v-for="x in tabs" :key="x.id" type="button" :title="x.title"
          :class="['tab-btn', { active: tab === x.id }]" @click="tab = x.id"
        >
          <i class="pi tab-ico" :class="x.i"></i><span>{{ x.l }}</span>
        </button>
      </div>
      <div class="tab-content">
        <SupervisionWaitsOverview
          v-if="tab === 'overview'"
          :has-real="hasReal" :wait-classes="waitClasses" :top-events="topEvents"
          :total-wait-s="totalWaitS" :pct="pct"
        />
        <SupervisionWaitsCurrent
          v-else-if="tab === 'current'"
          :has-real="hasReal" :current-waits="currentWaits"
        />
        <SupervisionWaitsHistory
          v-else-if="tab === 'history'"
          :has-real="hasReal" :top-events="topEvents" :wait-classes="waitClasses"
          :total-wait-s="totalWaitS" :pct="pct"
        />
        <SupervisionWaitsAnalysis
          v-else-if="tab === 'analysis'"
          :has-real="hasReal" :wait-classes="waitClasses" :top-events="topEvents"
          :pct="pct" :problem-class-count="problemClassCount"
        />
        <div v-else class="tab-pane">
          <SupervisionHelpGuide domain="waits" title="Guide des Événements d'Attente Oracle" />
        </div>
      </div>
    </section>

    <SupervisionWaitsScoreDialog v-model:visible="scoreVisible" :score="waitsScore" />
  </SupervisionDetailShell>
</template>

<style scoped>
.panel{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
/* Hero (maquette06 — bande violette, overflow:visible pour le tooltip) */
.wt-hero{background:#fff;border:1px solid #e5e7eb;border-radius:.75rem;box-shadow:0 4px 10px rgba(15,23,42,.08);margin-bottom:1.5rem;position:relative;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.wt-hero.wt-hero:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.wh-strip{height:.5rem;transition:background .2s;border-radius:.75rem .75rem 0 0}
.wh-strip.t-good{background:linear-gradient(to right,#a78bfa,#7c3aed)}
.wh-strip.t-warn{background:linear-gradient(to right,#facc15,#ca8a04)}
.wh-strip.t-orange{background:linear-gradient(to right,#fb923c,#ea580c)}
.wh-strip.t-crit{background:linear-gradient(to right,#f87171,#dc2626)}
.wh-strip.t-slate{background:linear-gradient(to right,#94a3b8,#64748b)}
.wh-body{padding:1.5rem}
.wh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1.5rem;flex-wrap:wrap}
.wh-head-text{min-width:0}
.wh-title{margin:0;display:flex;align-items:center;gap:.75rem;font-size:1.875rem;font-weight:700;color:#111827;line-height:1.15}
.wh-title i{color:#7c3aed;font-size:1.75rem}
.wh-sub{margin:.25rem 0 0;color:#4b5563;font-size:1rem}
.wh-actions{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
.wh-score-wrap{position:relative}
.wh-score{display:flex;flex-direction:column;align-items:flex-end;gap:.25rem;appearance:none;border:0;background:transparent;padding:0;cursor:pointer;transition:opacity .15s}
.wh-score:hover{opacity:.8}
.wh-score-label{display:inline-flex;align-items:center;gap:.35rem;font-size:.875rem;color:#6b7280}
.wh-score-label i{font-size:.75rem;opacity:.6}
.wh-score-value{font-size:2.25rem;font-weight:700;line-height:1;color:#7c3aed}
.wh-score-value.t-good{color:#16a34a}.wh-score-value.t-warn{color:#ca8a04}.wh-score-value.t-orange{color:#ea580c}.wh-score-value.t-crit{color:#dc2626}.wh-score-value.t-slate{color:#64748b}
.wh-btn{display:inline-flex;align-items:center;gap:.4rem;height:2.25rem;padding:0 .75rem;border:1px solid #e5e7eb;background:#fff;color:#374151;border-radius:.5rem;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:all .15s}
.wh-btn:hover:not(:disabled){background:#f9fafb}
.wh-btn:disabled{opacity:.4;cursor:not-allowed}
.wh-btn.green{color:#15803d;border-color:#86efac;background:#f0fdf4}
.wh-btn.red{color:#b91c1c;border-color:#fecaca;background:#fef2f2}
/* Score hover tooltip */
.wh-score-hover{position:absolute;top:calc(100% + .5rem);right:0;width:18rem;padding:.875rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 20px 25px -5px rgba(0,0,0,.1),0 8px 10px -6px rgba(0,0,0,.1);z-index:60;text-align:left;opacity:0;visibility:hidden;transition:opacity .15s ease .2s,visibility .15s ease .2s;pointer-events:none}
.wh-score-wrap:hover .wh-score-hover{opacity:1;visibility:visible;pointer-events:auto}
.wsh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.625rem}
.wsh-score-block{min-width:0}
.wsh-score-row{display:flex;align-items:center;gap:.5rem}
.wsh-score{font-size:1.5rem;font-weight:700;line-height:1.1}
.wsh-score.t-green{color:#16a34a}.wsh-score.t-yellow{color:#ca8a04}.wsh-score.t-orange{color:#ea580c}.wsh-score.t-red{color:#dc2626}.wsh-score.t-slate{color:#64748b}
.wsh-score-row i{font-size:1rem}
.wsh-score-row i.t-green{color:#16a34a}.wsh-score-row i.t-yellow{color:#ca8a04}.wsh-score-row i.t-orange{color:#ea580c}.wsh-score-row i.t-red{color:#dc2626}.wsh-score-row i.t-slate{color:#64748b}
.wsh-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.wsh-pill{display:inline-flex;align-items:center;padding:.25rem .625rem;border:1px solid;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.wsh-pill.t-green{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.wsh-pill.t-yellow{background:#fefce8;border-color:#fde047;color:#ca8a04}
.wsh-pill.t-orange{background:#fff7ed;border-color:#fed7aa;color:#ea580c}
.wsh-pill.t-red{background:#fef2f2;border-color:#fecaca;color:#dc2626}
.wsh-pill.t-slate{background:#f8fafc;border-color:#e2e8f0;color:#64748b}
.wsh-explain{margin:0 0 .625rem;font-size:.75rem;color:#374155;line-height:1.5}
.wsh-breakdown{display:flex;flex-direction:column;gap:.375rem;margin-bottom:.75rem}
.wsh-bd-title{margin:0;font-size:.75rem;font-weight:600;color:#4b5563;text-transform:uppercase;letter-spacing:.02em}
.wsh-bd-row{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:.75rem}
.wsh-bd-label{display:inline-flex;align-items:center;gap:.375rem;color:#374155}
.wsh-bd-label i{font-size:.875rem}
.wsh-bd-label i.t-green{color:#16a34a}.wsh-bd-label i.t-yellow{color:#ca8a04}.wsh-bd-label i.t-orange{color:#ea580c}.wsh-bd-label i.t-red{color:#dc2626}.wsh-bd-label i.t-slate{color:#94a3b8}
.wsh-bd-row strong{font-size:.75rem;white-space:nowrap}
.wsh-bd-row strong.t-green{color:#16a34a}.wsh-bd-row strong.t-yellow{color:#ca8a04}.wsh-bd-row strong.t-orange{color:#ea580c}.wsh-bd-row strong.t-red{color:#dc2626}.wsh-bd-row strong.t-slate{color:#9ca3af}
.wsh-divider{height:1px;background:#e5e7eb;margin:.625rem 0}
.wsh-learn{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;padding:.625rem .75rem;border:0;border-radius:.5rem;background:linear-gradient(to right,#8b5cf6,#7c3aed);color:#fff;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:filter .15s}
.wsh-learn:hover{filter:brightness(.95)}
.wsh-note{margin:.5rem 0 0;font-size:.75rem;color:#9ca3af;text-align:center;font-style:italic}
/* KPI×4 cliquables */
.wh-kpi-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-top:1.5rem}
.wh-kpi{display:block;width:100%;text-align:left;padding:1rem;border:1px solid #e5e7eb;border-radius:.75rem;background:#f9fafb;font:inherit;color:inherit;cursor:pointer;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}
.wh-kpi.wh-kpi:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.wh-kpi:focus-visible{outline:2px solid #8b5cf6;outline-offset:2px}
.wh-kpi.tone-good{background:#f0fdf4;border-color:#bbf7d0}
.wh-kpi.tone-warn{background:#fffbeb;border-color:#fde68a}
.wh-kpi.tone-crit{background:#fef2f2;border-color:#fecaca}
.wh-kpi.tone-slate{background:#f9fafb;border-color:#e5e7eb}
.wh-kpi-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.35rem}
.wh-kpi-origin{font-size:.625rem;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:#9ca3af}
.wh-kpi-badge{font-size:.625rem;font-weight:600;padding:.15rem .5rem;border-radius:.375rem;white-space:nowrap}
.wh-kpi-badge.t-good{background:rgba(255,255,255,.7);color:#15803d}
.wh-kpi-badge.t-warn{background:rgba(255,255,255,.7);color:#a16207}
.wh-kpi-badge.t-crit{background:rgba(255,255,255,.7);color:#b91c1c}
.wh-kpi-badge.t-slate{background:#fff;color:#6b7280;border:1px solid #e5e7eb}
.wh-kpi-label{display:block;font-size:.8rem;font-weight:500;color:#4b5563;margin-bottom:.35rem}
.wh-kpi-mid{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.wh-kpi-value{font-size:1.5rem;font-weight:700;line-height:1.1;color:#111827}
.wh-kpi-value.t-good{color:#16a34a}.wh-kpi-value.t-warn{color:#ca8a04}.wh-kpi-value.t-crit{color:#dc2626}.wh-kpi-value.t-slate{color:#6b7280}
.wh-kpi-sub{margin:.4rem 0 0;font-size:.72rem;color:#6b7280}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin:0 0 1rem}
.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}
.alert p{margin:.2rem 0 0;font-size:.86rem}
.perf-tabs{overflow:hidden;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.perf-tabs.perf-tabs:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f9fafb;overflow-x:auto}
.tab-btn{position:relative;flex:1 1 0;justify-content:center;appearance:none;border:0;background:transparent;padding:1rem 1.5rem;font-size:.875rem;font-weight:500;color:#4b5563;cursor:pointer;display:inline-flex;align-items:center;gap:.5rem;white-space:nowrap;transition:background-color .15s}
.tab-btn::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:transparent;transition:background-color .15s}.tab-btn:hover{color:#111827;background:#f3f4f6}.tab-btn.active{color:#ea580c;font-weight:600;background:#fff;box-shadow:0 1px 2px0 rgba(0,0,0,.1)}.tab-btn.active::after{background:#f97316}
.tab-ico{font-size:1.1rem;color:#9ca3af}
.tab-btn.active .tab-ico{color:#ea580c}
.tab-content{padding:1.5rem}
.tab-pane{animation:fadeIn .18s ease}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@media (max-width:640px){
  .wh-head{flex-direction:column}
  .wh-score{align-items:flex-start}
  .wh-kpi-grid{grid-template-columns:1fr}
}
</style>
