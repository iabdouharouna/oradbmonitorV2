<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import SupervisionProcessesScoreDialog from './SupervisionProcessesScoreDialog.vue'
import SupervisionProcessesOverview from './SupervisionProcessesOverview.vue'
import SupervisionProcessesSystem from './SupervisionProcessesSystem.vue'
import SupervisionProcessesUser from './SupervisionProcessesUser.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import {
  ESSENTIAL_PROCESSES,
  essentialPresentCount,
  isEssentialProcess,
  totalProcessMemoryMb,
  type ProcessRow
} from '@/utils/processFormat'

const d = useSupervisionDetail()
const {
  t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab,
  lastCheck, fmtRelative, envLabel, load, refresh, goNav, sessionsData,
  domainSnapshot, dbVersion, uptimeLabel, overviewData
} = d

type Tab = 'overview' | 'system' | 'user' | 'help'
const tab = ref<Tab>('overview')

const snap = computed(() => domainSnapshot('sessions'))
const hasReal = computed(() => snap.value?.status === 'success' && !!sessionsData.value)
const summary = computed(() => (sessionsData.value?.summary as Record<string, any>) || {})
const activeSessions = computed(() =>
  ((sessionsData.value?.active_sessions as any[]) || []).map((r) => ({
    sid: r.sid,
    serial: r.serial ?? r['serial#'],
    username: r.username || '—',
    status: r.status || '—',
    osuser: r.osuser || '—',
    machine: r.machine || '—',
    program: r.program || '—',
    module: r.module || '—',
    sql_id: r.sql_id || '—',
    event: r.event || '—',
    wait_class: r.wait_class || '—',
    seconds_in_wait: r.seconds_in_wait ?? '—',
    logon_time: r.logon_time || '—'
  }))
)
const total = computed(() => Number(summary.value.total_sessions ?? 0))
const active = computed(() => Number(summary.value.active_sessions ?? 0))

// Background processes (collector: sessions payload → background_processes).
const systemProcesses = computed(
  () => ((sessionsData.value?.background_processes as ProcessRow[] | undefined) ?? [])
)
const systemSummary = computed(() => {
  const rows = systemProcesses.value
  const memoryMb = totalProcessMemoryMb(rows)
  return {
    count: rows.length,
    memoryMb,
    avgMb: rows.length ? memoryMb / rows.length : 0,
    essential: essentialPresentCount(rows),
    essentialTotal: ESSENTIAL_PROCESSES.length
  }
})
const essentialPresent = computed(() =>
  systemProcesses.value.filter((p) => isEssentialProcess(p.name)).map((p) => p.name)
)

// Page-level KPI grid (maquette: hero → KPI2×2 → tabs).
const slotsMax = computed(() => Number(summary.value.max_processes ?? 0))
const slotsUsed = computed(() => systemSummary.value.count + total.value)
const slotsPct = computed(() => (slotsMax.value > 0 ? (slotsUsed.value / slotsMax.value) * 100 : 0))
const pgaTargetMb = computed(() => {
  const bytes = Number(summary.value.pga_aggregate_target ?? 0)
  return bytes > 0 ? bytes / 1048576 : 0
})
const memPct = computed(() =>
  pgaTargetMb.value > 0 ? (systemSummary.value.memoryMb / pgaTargetMb.value) * 100 : 0
)
const userTotal = computed(() => total.value)

function slotsBadge(pct: number): { label: string; tone: string } {
  if (pct <= 70) return { label: 'Optimal', tone: 'good' }
  if (pct < 90) return { label: 'Attention', tone: 'warn' }
  return { label: 'Critique', tone: 'crit' }
}
function memBadge(pct: number): { label: string; tone: string } {
  if (pct <= 100) return { label: 'Optimal', tone: 'good' }
  if (pct < 150) return { label: 'Attention', tone: 'warn' }
  return { label: 'Critique', tone: 'crit' }
}
const slots = computed(() => slotsBadge(slotsPct.value))
const mem = computed(() => memBadge(memPct.value))
const essBadge = computed(() =>
  systemSummary.value.essential === systemSummary.value.essentialTotal
    ? { label: 'Opérationnel', tone: 'good' }
    : { label: 'Attention', tone: 'warn' }
)

// Score des Processus (score_domains, libellé « Processus »).
const processScore = computed(() => {
  const rows = (overviewData.value?.score_domains ?? []) as Array<Record<string, any>>
  const row = rows.find((r) => r?.name === 'Processus')
  const score = row?.score
  return typeof score === 'number' && Number.isFinite(score) ? score : null
})
// Deynao score bands (same as the capacity hero).
const scoreTone = computed(() => {
  const s = processScore.value
  if (s == null) return 'slate'
  return s >= 80 ? 'good' : s >= 60 ? 'warn' : s >= 40 ? 'orange' : 'crit'
})

// Hover card status (bundle: score_modal.status + score_unavailable_label).
const hoverStatus = computed(() => {
  const s = processScore.value
  if (s == null) return { label: 'Indisponible', tone: 'slate', icon: 'pi-info-circle' }
  if (s >= 80) return { label: 'Excellent', tone: 'green', icon: 'pi-check-circle' }
  if (s >= 60) return { label: 'Bon', tone: 'yellow', icon: 'pi-check-circle' }
  if (s >= 40) return { label: 'Attention', tone: 'orange', icon: 'pi-exclamation-triangle' }
  return { label: 'Critique', tone: 'red', icon: 'pi-exclamation-triangle' }
})

// Décomposition du score (bundle: tooltip_breakdown) — details renvoyés par
// score_processes (parity.py) : critical_processes / availability / memory_efficiency.
const STATUS_TONE: Record<string, string> = {
  excellent: 'green', good: 'yellow', warning: 'orange', critical: 'red', neutral: 'slate'
}
function statusTone(status: string): string {
  return STATUS_TONE[status] ?? 'slate'
}
interface BreakdownRow {
  key: string
  label: string
  icon: string
  measured: boolean
  score: number | null
  maxScore: number | null
  status: string
}
const processBreakdown = computed<BreakdownRow[]>(() => {
  const domain = (overviewData.value?.domains?.processes ?? null) as Record<string, any> | null
  const details = (domain?.details ?? null) as Record<string, any> | null
  if (!details || typeof details !== 'object') return []
  const defs = [
    { key: 'critical_processes', label: 'Processus essentiels', icon: 'pi-shield' },
    { key: 'availability', label: 'Slots processus', icon: 'pi-gauge' },
    { key: 'memory_efficiency', label: 'Mémoire PGA', icon: 'pi-microchip' }
  ]
  return defs
    .filter((def) => details[def.key] != null)
    .map((def) => {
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

const tabs = [
  { id: 'overview' as Tab, l: "Vue d'ensemble", i: 'pi-chart-pie' },
  { id: 'system' as Tab, l: 'Processus système', i: 'pi-server' },
  { id: 'user' as Tab, l: 'Processus utilisateur', i: 'pi-users' },
  { id: 'help' as Tab, l: 'Aide', i: 'pi-book' }
]
</script>

<template>
  <SupervisionDetailShell
    active-id="processus"
    :target="target"
    :latest="latest"
    :ui="ui"
    :t="t"
    :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible"
    :score-hover="scoreHover"
    :score-tab="scoreTab"
    :fmt-relative="fmtRelative"
    :env-label="envLabel"
    :last-check="lastCheck"
    :db-version="dbVersion"
    :uptime-label="uptimeLabel"
    @load="load"
    @refresh="refresh(['connectivity', 'instance', 'sessions'])"
    @go-nav="goNav($event)"
    @back="d.router.push({ name: 'supervision' })"
    @update:score-dialog-visible="scoreDialogVisible = $event"
    @update:score-hover="scoreHover = $event"
    @update:score-tab="scoreTab = $event"
  >
    <!-- Hero card (maquette 04_supervision_view) : title row + KPI grid inside -->
    <section class="proc-hero">
      <div class="ph-strip" :class="`t-${scoreTone}`"></div>
      <div class="ph-body">
        <div class="ph-head">
          <div class="ph-head-text">
            <h2 class="ph-title"><i class="pi pi-database" aria-hidden="true"></i>Processus Oracle</h2>
            <p class="ph-sub">Monitoring et analyse des processus Oracle</p>
          </div>
          <div class="ph-actions">
            <div class="ph-score-wrap">
              <button type="button" class="ph-score" aria-label="Score des Processus — voir le détail" @click="scoreVisible = true">
                <span class="ph-score-label">Score des Processus<i class="pi pi-question-circle" aria-hidden="true"></i></span>
                <span class="ph-score-value" :class="`t-${scoreTone}`">{{ processScore != null ? `${processScore}%` : '—' }}</span>
              </button>
              <!-- Hover tooltip (bundle: score_tooltip card, openDelay 200 ms) -->
              <div class="ph-score-hover" role="tooltip">
                <div class="psh-head">
                  <div class="psh-score-block">
                    <div class="psh-score-row">
                      <span class="psh-score" :class="`t-${hoverStatus.tone}`">{{ processScore != null ? `${processScore}%` : '—' }}</span>
                      <i class="pi" :class="[hoverStatus.icon, `t-${hoverStatus.tone}`]" :aria-label="hoverStatus.label"></i>
                    </div>
                    <p class="psh-label">Score Processus</p>
                  </div>
                  <span class="psh-pill" :class="`t-${hoverStatus.tone}`">{{ hoverStatus.label }}</span>
                </div>
                <p class="psh-explain">
                  Ce score évalue la santé de vos processus Oracle selon trois critères : présence des
                  processus essentiels, utilisation des slots et efficacité mémoire PGA.
                </p>
                <div v-if="processBreakdown.length" class="psh-breakdown">
                  <p class="psh-bd-title">Décomposition</p>
                  <div v-for="row in processBreakdown" :key="row.key" class="psh-bd-row">
                    <span class="psh-bd-label">
                      <i class="pi" :class="[row.icon, `t-${statusTone(row.status)}`]" aria-hidden="true"></i>
                      {{ row.label }}
                    </span>
                    <strong v-if="row.measured" :class="`t-${statusTone(row.status)}`">
                      {{ row.score }}/{{ row.maxScore }}
                    </strong>
                    <strong v-else class="t-slate">Non mesuré</strong>
                  </div>
                </div>
                <div class="psh-divider"></div>
                <button type="button" class="psh-learn" @click="scoreVisible = true">
                  <i class="pi pi-question-circle" aria-hidden="true"></i>
                  <span>Comment est-il calculé ?</span>
                </button>
                <p class="psh-note">Score recalculé à chaque actualisation</p>
              </div>
            </div>
            <button type="button" class="ph-icon green" title="Exporter les données des processus en CSV" disabled>
              <i class="pi pi-file-excel" aria-hidden="true"></i>
            </button>
            <button type="button" class="ph-icon red" title="Générer un rapport PDF des processus" disabled>
              <i class="pi pi-file-pdf" aria-hidden="true"></i>
            </button>
            <button type="button" class="ph-icon" title="Actualiser les données des processus" :disabled="refreshing" @click="refresh(['connectivity', 'instance', 'sessions'])">
              <i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }" aria-hidden="true"></i>
            </button>
          </div>
        </div>
        <!-- KPI grid inside the hero card (maquette: p-6 → grid-cols-2 gap-4) -->
        <section v-if="hasReal" class="kpi-grid">
      <article class="kpi-card" :class="`tone-${slots.tone}`">
        <div class="kpi-top">
          <span class="kpi-label">Slots processus</span>
          <span class="kpi-chip" :class="`tone-${slots.tone}`">{{ slots.label }}</span>
        </div>
        <p class="kpi-value" :class="`tone-${slots.tone}`">{{ slotsUsed }}/{{ slotsMax || '—' }}</p>
        <p class="kpi-sub">{{ slotsMax > 0 ? `${Math.round(slotsPct * 10) / 10}% utilisé` : '—' }}</p>
      </article>
      <article class="kpi-card" :class="`tone-${essBadge.tone}`">
        <div class="kpi-top">
          <span class="kpi-label">Processus essentiels</span>
          <span class="kpi-chip" :class="`tone-${essBadge.tone}`">{{ essBadge.label }}</span>
        </div>
        <p class="kpi-value" :class="`tone-${essBadge.tone}`">{{ systemSummary.essential }}/{{ systemSummary.essentialTotal }}</p>
        <p class="kpi-sub">{{ ESSENTIAL_PROCESSES.join(', ') }}</p>
      </article>
      <article class="kpi-card" :class="`tone-${mem.tone}`">
        <div class="kpi-top">
          <span class="kpi-label">Empreinte mémoire</span>
          <span class="kpi-chip" :class="`tone-${mem.tone}`">{{ mem.label }}</span>
        </div>
        <p class="kpi-value" :class="`tone-${mem.tone}`">{{ Math.round(systemSummary.memoryMb) }} MB</p>
        <p class="kpi-sub">
          {{ pgaTargetMb > 0
            ? `${Math.round(memPct * 10) / 10}% de PGA_AGGREGATE_TARGET (${Math.round(pgaTargetMb)} MB)`
            : 'PGA_AGGREGATE_TARGET —' }}
        </p>
      </article>
      <article class="kpi-card" :class="userTotal > 0 ? 'tone-good' : 'tone-neutral'">
        <div class="kpi-top">
          <span class="kpi-label">Processus utilisateur</span>
          <span class="kpi-chip" :class="userTotal > 0 ? 'tone-good' : 'tone-neutral'">
            {{ userTotal > 0 ? `${userTotal} connecté(s)` : 'Aucun' }}
          </span>
        </div>
        <p class="kpi-value" :class="userTotal > 0 ? 'tone-good' : 'tone-neutral'">{{ userTotal }}</p>
        <p class="kpi-sub">
          {{ userTotal > 0 ? `${userTotal} session(s) applicative(s) connectée(s)` : 'Aucun processus utilisateur connecté' }}
        </p>
      </article>
        </section>
      </div>
    </section>

    <div v-if="!hasReal" class="alert info panel" style="margin-bottom:1rem">
      <i class="pi pi-info-circle"></i>
      <div>
        <strong>Données sessions non collectées</strong>
        <p>Lancez une actualisation pour collecter les sessions réelles. {{ snap?.error ? `Dernière erreur: ${String((snap.error as any).message || snap.error)}` : '' }}</p>
      </div>
    </div>

    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist">
        <button
          v-for="x in tabs"
          :key="x.id"
          type="button"
          :class="['tab-btn', { active: tab === x.id }]"
          @click="tab = x.id"
        >
          <i class="pi tab-ico" :class="x.i"></i><span>{{ x.l }}</span>
        </button>
      </div>
      <div class="tab-content">
        <SupervisionProcessesOverview
          v-if="tab === 'overview'"
          :has-real="hasReal"
          :system-summary="systemSummary"
          :user-count="active"
          :score="processScore"
          :essential-present="essentialPresent"
          @goto="tab = $event"
        />
        <SupervisionProcessesSystem
          v-else-if="tab === 'system'"
          :has-real="hasReal"
          :processes="systemProcesses"
          :summary="systemSummary"
        />
        <SupervisionProcessesUser
          v-else-if="tab === 'user'"
          :has-real="hasReal"
          :summary="summary"
          :sessions="activeSessions"
        />
        <div v-else class="tab-pane">
          <SupervisionHelpGuide domain="processes" title="Guide des Processus Oracle" />
        </div>
      </div>
    </section>

    <SupervisionProcessesScoreDialog
      v-model:visible="scoreVisible"
      :score="processScore"
    />
  </SupervisionDetailShell>
</template>

<style scoped>
.panel{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
/* Hero card (maquette 04_supervision_view) — overflow:visible pour ne pas
   couper le tooltip de score (Deynao rend le tooltip en portal) */
.proc-hero{background:#fff;border:1px solid #e5e7eb;border-radius:.75rem;box-shadow:0 4px 10px rgba(15,23,42,.08);margin-bottom:1.5rem;position:relative;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.proc-hero.proc-hero:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.ph-strip{height:.5rem;transition:background .2s;border-radius:.75rem .75rem 0 0}
.ph-strip.t-good{background:linear-gradient(to right,#4ade80,#16a34a)}
.ph-strip.t-warn{background:linear-gradient(to right,#facc15,#ca8a04)}
.ph-strip.t-orange{background:linear-gradient(to right,#fb923c,#ea580c)}
.ph-strip.t-crit{background:linear-gradient(to right,#f87171,#dc2626)}
.ph-strip.t-slate{background:linear-gradient(to right,#94a3b8,#64748b)}
.ph-body{padding:1.5rem}
.ph-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1.5rem;flex-wrap:wrap}
.ph-head-text{min-width:0}
.ph-title{margin:0;display:flex;align-items:center;gap:.75rem;font-size:1.875rem;font-weight:700;color:#111827;line-height:1.15}
.ph-title i{color:#ea580c;font-size:1.75rem}
.ph-sub{margin:.25rem 0 0;color:#4b5563;font-size:1rem}
.ph-actions{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
.ph-score{display:flex;flex-direction:column;align-items:flex-end;gap:.25rem;appearance:none;border:0;background:transparent;padding:0;cursor:pointer;transition:opacity .15s}
.ph-score:hover{opacity:.8}
.ph-score-label{display:inline-flex;align-items:center;gap:.35rem;font-size:.875rem;color:#6b7280}
.ph-score-label i{font-size:.75rem;opacity:.6}
.ph-score-value{font-size:2.25rem;font-weight:700;line-height:1;color:#16a34a}
.ph-score-value.t-good{color:#16a34a}
.ph-score-value.t-warn{color:#ca8a04}
.ph-score-value.t-orange{color:#ea580c}
.ph-score-value.t-crit{color:#dc2626}
.ph-score-value.t-slate{color:#64748b}
.ph-icon{display:grid;place-items:center;width:2.5rem;height:2.5rem;appearance:none;border:1px solid #e5e7eb;background:#fff;border-radius:.5rem;color:#374151;cursor:pointer;transition:all .15s}
.ph-icon:hover:not(:disabled){background:#f9fafb}
.ph-icon:disabled{opacity:.4;cursor:not-allowed}
.ph-icon.green{color:#16a34a;border-color:#bbf7d0}
.ph-icon.green:hover:not(:disabled){background:#f0fdf4}
.ph-icon.red{color:#dc2626;border-color:#fecaca}
.ph-icon.red:hover:not(:disabled){background:#fef2f2}
/* Score hover tooltip (pattern cap-score-hover, texts du bundle Deynao) */
.ph-score-wrap{position:relative}
.ph-score-hover{position:absolute;top:calc(100% + .5rem);right:0;width:18rem;padding:.875rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 20px 25px -5px rgba(0,0,0,.1),0 8px 10px -6px rgba(0,0,0,.1);z-index:60;text-align:left;opacity:0;visibility:hidden;transition:opacity .15s ease .2s,visibility .15s ease .2s;pointer-events:none}
.ph-score-wrap:hover .ph-score-hover{opacity:1;visibility:visible;pointer-events:auto}
.psh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.625rem}
.psh-score-block{min-width:0}
.psh-score-row{display:flex;align-items:center;gap:.5rem}
.psh-score{font-size:1.5rem;font-weight:700;line-height:1.1}
.psh-score.t-green{color:#16a34a}.psh-score.t-yellow{color:#ca8a04}.psh-score.t-orange{color:#ea580c}.psh-score.t-red{color:#dc2626}.psh-score.t-slate{color:#64748b}
.psh-score-row i{font-size:1rem}
.psh-score-row i.t-green{color:#16a34a}
.psh-score-row i.t-yellow{color:#ca8a04}
.psh-score-row i.t-orange{color:#ea580c}
.psh-score-row i.t-red{color:#dc2626}
.psh-score-row i.t-slate{color:#64748b}
.psh-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.psh-pill{display:inline-flex;align-items:center;padding:.25rem .625rem;border:1px solid;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.psh-pill.t-green{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.psh-pill.t-yellow{background:#fefce8;border-color:#fde047;color:#ca8a04}
.psh-pill.t-orange{background:#fff7ed;border-color:#fed7aa;color:#ea580c}
.psh-pill.t-red{background:#fef2f2;border-color:#fecaca;color:#dc2626}
.psh-pill.t-slate{background:#f8fafc;border-color:#e2e8f0;color:#64748b}
.psh-explain{margin:0 0 .625rem;font-size:.75rem;color:#374155;line-height:1.5}
.psh-breakdown{display:flex;flex-direction:column;gap:.375rem;margin-bottom:.75rem}
.psh-bd-title{margin:0;font-size:.75rem;font-weight:600;color:#4b5563;text-transform:uppercase;letter-spacing:.02em}
.psh-bd-row{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:.75rem}
.psh-bd-label{display:inline-flex;align-items:center;gap:.375rem;color:#374155}
.psh-bd-label i{font-size:.875rem}
.psh-bd-label i.t-green{color:#16a34a}
.psh-bd-label i.t-yellow{color:#ca8a04}
.psh-bd-label i.t-orange{color:#ea580c}
.psh-bd-label i.t-red{color:#dc2626}
.psh-bd-label i.t-slate{color:#94a3b8}
.psh-bd-row strong{font-size:.75rem;white-space:nowrap}
.psh-bd-row strong.t-green{color:#16a34a}
.psh-bd-row strong.t-yellow{color:#ca8a04}
.psh-bd-row strong.t-orange{color:#ea580c}
.psh-bd-row strong.t-red{color:#dc2626}
.psh-bd-row strong.t-slate{color:#9ca3af}
.psh-divider{height:1px;background:#e5e7eb;margin:.625rem 0}
.psh-learn{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;padding:.625rem .75rem;border:0;border-radius:.5rem;background:linear-gradient(to right,#f97316,#ea580c);color:#fff;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:filter .15s}
.psh-learn:hover{filter:brightness(.95)}
.psh-learn i{transition:transform .2s}
.psh-learn:hover i{transform:rotate(12deg)}
.psh-note{margin:.5rem 0 0;font-size:.75rem;color:#9ca3af;text-align:center;font-style:italic}
/* KPI grid inside the hero card (maquette: mb-6 → grid-cols-2 gap-4) */
.kpi-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-top:1.5rem}
.kpi-card{padding:1rem;border:1px solid #e5e7eb;border-radius:.75rem;background:#f9fafb;box-shadow:0 1px 2px rgba(15,23,42,.03);transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}
.kpi-card.tone-good{background:#f0fdf4;border-color:#bbf7d0}
.kpi-card.tone-warn{background:#fefce8;border-color:#fde047}
.kpi-card.tone-crit{background:#fef2f2;border-color:#fecaca}
.kpi-card.tone-neutral{background:#f9fafb;border-color:#e5e7eb}
.kpi-card.kpi-card:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.kpi-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.5rem}
.kpi-label{font-size:.8rem;font-weight:500;color:#4b5563}
.kpi-chip{font-size:.625rem;font-weight:600;padding:.15rem .5rem;border-radius:.375rem;white-space:nowrap}
.kpi-chip.tone-good{background:rgba(255,255,255,.7);color:#15803d}
.kpi-chip.tone-warn{background:rgba(255,255,255,.7);color:#a16207}
.kpi-chip.tone-crit{background:rgba(255,255,255,.7);color:#b91c1c}
.kpi-chip.tone-neutral{background:#fff;color:#6b7280;border:1px solid #e5e7eb}
.kpi-value{margin:0;font-size:1.5rem;font-weight:700;line-height:1.1;color:#16a34a}
.kpi-value.tone-good{color:#16a34a}
.kpi-value.tone-warn{color:#ca8a04}
.kpi-value.tone-crit{color:#dc2626}
.kpi-value.tone-neutral{color:#6b7280}
.kpi-sub{margin:.3rem 0 0;font-size:.75rem;color:#6b7280}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin-bottom:1rem}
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
  .ph-head{flex-direction:column}
  .ph-score{align-items:flex-start}
  .kpi-grid{grid-template-columns:1fr}
}
</style>
