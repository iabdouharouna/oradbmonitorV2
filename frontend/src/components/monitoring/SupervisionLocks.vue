<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import SupervisionLocksScoreDialog from './SupervisionLocksScoreDialog.vue'
import SupervisionLocksOverview from './SupervisionLocksOverview.vue'
import SupervisionLocksChains from './SupervisionLocksChains.vue'
import SupervisionLocksLongSessions from './SupervisionLocksLongSessions.vue'
import SupervisionLocksAnalysis from './SupervisionLocksAnalysis.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const {
  t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab,
  lastCheck, fmtRelative, envLabel, load, refresh, goNav, domainSnapshot,
  dbVersion, uptimeLabel, overviewData
} = d

type Tab = 'overview' | 'chains' | 'long' | 'analysis' | 'help'
const tab = ref<Tab>('overview')

const snap = computed(() => domainSnapshot('locks'))
const hasReal = computed(() => snap.value?.status === 'success')
const payload = computed(() => (snap.value?.payload as any) || {})
const summary = computed(() => payload.value.summary || {})
const blocked = computed(() => (payload.value.blocked_sessions as any[] | undefined) || [])
const lockWaits = computed(() => (payload.value.lock_waits as any[] | undefined) || [])
const longSessions = computed(() => (payload.value.long_sessions as any[] | undefined) || [])
const deadlocksTotal = computed(() => {
  const v = payload.value.deadlocks_total
  return typeof v === 'number' ? v : null
})
const uptimeS = computed(() => {
  const v = payload.value.uptime_s
  return typeof v === 'number' && v > 0 ? v : null
})

// Score des Verrous (score_domains « Verrous »).
const locksScore = computed(() => {
  const rows = (overviewData.value?.score_domains ?? []) as Array<Record<string, any>>
  const row = rows.find((r) => r?.name === 'Verrous')
  const score = row?.score
  return typeof score === 'number' && Number.isFinite(score) ? score : null
})
const scoreTone = computed(() => {
  const s = locksScore.value
  if (s == null) return 'slate'
  return s >= 80 ? 'good' : s >= 60 ? 'warn' : s >= 40 ? 'orange' : 'crit'
})
const hoverStatus = computed(() => {
  const s = locksScore.value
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
  const domain = (overviewData.value?.domains?.locks ?? null) as Record<string, any> | null
  const details = (domain?.details ?? null) as Record<string, any> | null
  if (!details || typeof details !== 'object') return []
  const defs = [
    { key: 'blocking_locks', label: 'Verrous bloquants', icon: 'pi-lock' },
    { key: 'waiting_sessions', label: 'Sessions en attente', icon: 'pi-hourglass' },
    { key: 'deadlocks', label: 'Deadlocks', icon: 'pi-bolt' }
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

// Hero KPI×4 (maquette07).
const blockingCount = computed(() => Number(summary.value.blocking_locks ?? 0))
const kpis = computed(() => [
  {
    id: 'chains' as Tab,
    label: 'Sessions bloquantes',
    value: hasReal.value ? String(blockingCount.value) : '—',
    badge: !hasReal.value ? '—' : blockingCount.value > 0 ? 'Action requise' : 'Optimal',
    tone: !hasReal.value ? 'slate' : blockingCount.value > 0 ? 'crit' : 'good',
    sub: !hasReal.value ? '' : blockingCount.value === 0 ? 'Aucun blocage' : `${blockingCount.value} blocage(s) actif(s)`,
    title: 'Verrous actifs avec BLOCK=1 (V$LOCK)'
  },
  {
    id: 'analysis' as Tab,
    label: 'Deadlocks',
    value: hasReal.value ? String(deadlocksTotal.value ?? '—') : '—',
    badge: !hasReal.value || deadlocksTotal.value == null ? '—' : deadlocksTotal.value === 0 ? 'Optimal' : 'Action requise',
    tone: !hasReal.value || deadlocksTotal.value == null ? 'slate' : deadlocksTotal.value === 0 ? 'good' : 'crit',
    sub: !hasReal.value ? '' : deadlocksTotal.value === 0 ? 'Aucun deadlock' : 'Deadlocks détectés (ORA-00060)',
    title: "Deadlocks cumulés (V$SYSSTAT 'enqueue deadlocks') — Oracle les résout automatiquement (ORA-00060)"
  },
  {
    id: 'long' as Tab,
    label: 'Sessions longues',
    value: hasReal.value ? String(longSessions.value.length) : '—',
    badge: !hasReal.value ? '—' : longSessions.value.length === 0 ? 'Optimal' : 'À surveiller',
    tone: !hasReal.value ? 'slate' : longSessions.value.length === 0 ? 'good' : 'warn',
    sub: 'Seuil de surveillance : > 1h',
    title: 'Sessions utilisateur connectées depuis plus de 1 heure'
  },
  {
    id: 'overview' as Tab,
    label: 'Verrous totaux',
    value: hasReal.value ? String(summary.value.total_locks ?? '—') : '—',
    badge: 'Info',
    tone: 'slate',
    sub: 'Verrous Oracle actifs observés',
    title: "Verrous actifs observés (V$LOCK)"
  }
])
function gotoKpi(id: Tab) {
  tab.value = id
}

const tabs = [
  { id: 'overview' as Tab, l: "Vue d'ensemble", i: 'pi-chart-pie', title: "Vue d'ensemble des verrous et blocages" },
  { id: 'chains' as Tab, l: 'Chaînes de blocage', i: 'pi-link', title: 'Chaînes de blocage actives' },
  { id: 'long' as Tab, l: 'Sessions longues', i: 'pi-clock', title: 'Sessions de longue durée' },
  { id: 'analysis' as Tab, l: 'Analyse & Actions', i: 'pi-chart-line', title: 'Analyse et recommandations' },
  { id: 'help' as Tab, l: 'Aide', i: 'pi-book', title: 'Guide et aide sur les verrous' }
]
</script>

<template>
  <SupervisionDetailShell
    active-id="verrous"
    :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab"
    :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load"
    @refresh="refresh(['connectivity', 'instance', 'locks'])"
    @go-nav="goNav($event)"
    @back="d.router.push({ name: 'supervision' })"
    @update:score-dialog-visible="scoreDialogVisible = $event"
    @update:score-hover="scoreHover = $event"
    @update:score-tab="scoreTab = $event"
  >
    <!-- Hero card (maquette07 : bande rouge + score + exports + KPI×4) -->
    <section class="lk-hero">
      <div class="lh-strip" :class="`t-${scoreTone}`"></div>
      <div class="lh-body">
        <div class="lh-head">
          <div class="lh-head-text">
            <h2 class="lh-title"><i class="pi pi-lock" aria-hidden="true"></i>Gestion des Verrous Oracle</h2>
            <p class="lh-sub">Analyse des blocages, sessions longues et contentions</p>
          </div>
          <div class="lh-actions">
            <div class="lh-score-wrap">
              <button type="button" class="lh-score" aria-label="Score des Verrous — voir le détail" @click="scoreVisible = true">
                <span class="lh-score-label">Score des Verrous<i class="pi pi-question-circle" aria-hidden="true"></i></span>
                <span class="lh-score-value" :class="`t-${scoreTone}`">{{ locksScore != null ? `${locksScore}%` : '—' }}</span>
              </button>
              <div class="lh-score-hover" role="tooltip">
                <div class="lsh-head">
                  <div class="lsh-score-block">
                    <div class="lsh-score-row">
                      <span class="lsh-score" :class="`t-${hoverStatus.tone}`">{{ locksScore != null ? `${locksScore}%` : '—' }}</span>
                      <i class="pi" :class="[hoverStatus.icon, `t-${hoverStatus.tone}`]" :aria-label="hoverStatus.label"></i>
                    </div>
                    <p class="lsh-label">Score des Verrous</p>
                  </div>
                  <span class="lsh-pill" :class="`t-${hoverStatus.tone}`">{{ hoverStatus.label }}</span>
                </div>
                <p class="lsh-explain">
                  Ce score mesure la contention de votre base via3 composantes : verrous bloquants,
                  sessions en attente de verrou et deadlocks.
                </p>
                <div v-if="scoreBreakdown.length" class="lsh-breakdown">
                  <p class="lsh-bd-title">Décomposition</p>
                  <div v-for="row in scoreBreakdown" :key="row.key" class="lsh-bd-row">
                    <span class="lsh-bd-label">
                      <i class="pi" :class="[row.icon, `t-${statusTone(row.status)}`]" aria-hidden="true"></i>
                      {{ row.label }}
                    </span>
                    <strong v-if="row.measured" :class="`t-${statusTone(row.status)}`">{{ row.score }}/{{ row.maxScore }}</strong>
                    <strong v-else class="t-slate">Non mesuré</strong>
                  </div>
                </div>
                <div class="lsh-divider"></div>
                <button type="button" class="lsh-learn" @click="scoreVisible = true">
                  <i class="pi pi-question-circle" aria-hidden="true"></i>
                  <span>Comment est-il calculé ?</span>
                </button>
                <p class="lsh-note">Score recalculé à chaque actualisation</p>
              </div>
            </div>
            <button type="button" class="lh-btn green" title="Exporter les données des verrous en CSV" disabled>
              <i class="pi pi-file-excel" aria-hidden="true"></i><span>CSV</span>
            </button>
            <button type="button" class="lh-btn red" title="Générer un rapport PDF des verrous" disabled>
              <i class="pi pi-file-pdf" aria-hidden="true"></i><span>PDF</span>
            </button>
            <button type="button" class="lh-btn" title="Actualiser les données" :disabled="refreshing" @click="refresh(['connectivity', 'instance', 'locks'])">
              <i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }" aria-hidden="true"></i><span>Actualiser</span>
            </button>
          </div>
        </div>

        <div class="lh-kpi-grid">
          <button
            v-for="k in kpis" :key="k.label" type="button"
            class="lh-kpi" :class="`tone-${k.tone}`" :title="k.title"
            @click="gotoKpi(k.id)"
          >
            <div class="lh-kpi-top">
              <span class="lh-kpi-label">{{ k.label }}</span>
              <span class="lh-kpi-badge" :class="`t-${k.tone}`">{{ k.badge }}</span>
            </div>
            <span class="lh-kpi-value" :class="`t-${k.tone}`">{{ k.value }}</span>
            <p v-if="k.sub" class="lh-kpi-sub">{{ k.sub }}</p>
          </button>
        </div>
      </div>
    </section>

    <div v-if="!hasReal" class="alert info panel">
      <i class="pi pi-info-circle"></i>
      <div>
        <strong>Données verrous non collectées</strong>
        <p>{{ snap?.error ? String((snap.error as any).message || snap.error) : 'Lancez une actualisation.' }}</p>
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
        <SupervisionLocksOverview
          v-if="tab === 'overview'"
          :has-real="hasReal" :summary="summary" :blocked="blocked"
          :long-sessions="longSessions" :deadlocks-total="deadlocksTotal"
          :lock-types="payload.lock_types || []"
        />
        <SupervisionLocksChains
          v-else-if="tab === 'chains'"
          :has-real="hasReal" :blocked="blocked"
        />
        <SupervisionLocksLongSessions
          v-else-if="tab === 'long'"
          :has-real="hasReal" :long-sessions="longSessions"
        />
        <SupervisionLocksAnalysis
          v-else-if="tab === 'analysis'"
          :has-real="hasReal" :summary="summary" :blocked="blocked"
          :lock-waits="lockWaits" :deadlocks-total="deadlocksTotal" :uptime-s="uptimeS"
        />
        <div v-else class="tab-pane">
          <SupervisionHelpGuide domain="locks" title="Guide des Verrous Oracle" />
        </div>
      </div>
    </section>

    <SupervisionLocksScoreDialog v-model:visible="scoreVisible" :score="locksScore" />
  </SupervisionDetailShell>
</template>

<style scoped>
.panel{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
/* Hero (maquette07 — bande rouge, overflow:visible pour le tooltip) */
.lk-hero{background:#fff;border:1px solid #e5e7eb;border-radius:.75rem;box-shadow:0 4px 10px rgba(15,23,42,.08);margin-bottom:1.5rem;position:relative;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.lk-hero.lk-hero:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.lh-strip{height:.5rem;transition:background .2s;border-radius:.75rem .75rem 0 0}
.lh-strip.t-good{background:linear-gradient(to right,#4ade80,#16a34a)}
.lh-strip.t-warn{background:linear-gradient(to right,#facc15,#ca8a04)}
.lh-strip.t-orange{background:linear-gradient(to right,#fb923c,#ea580c)}
.lh-strip.t-crit{background:linear-gradient(to right,#f87171,#dc2626)}
.lh-strip.t-slate{background:linear-gradient(to right,#94a3b8,#64748b)}
.lh-body{padding:1.5rem}
.lh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1.5rem;flex-wrap:wrap}
.lh-head-text{min-width:0}
.lh-title{margin:0;display:flex;align-items:center;gap:.75rem;font-size:1.875rem;font-weight:700;color:#111827;line-height:1.15}
.lh-title i{color:#dc2626;font-size:1.75rem}
.lh-sub{margin:.25rem 0 0;color:#4b5563;font-size:1rem}
.lh-actions{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
.lh-score-wrap{position:relative}
.lh-score{display:flex;flex-direction:column;align-items:flex-end;gap:.25rem;appearance:none;border:0;background:transparent;padding:0;cursor:pointer;transition:opacity .15s}
.lh-score:hover{opacity:.8}
.lh-score-label{display:inline-flex;align-items:center;gap:.35rem;font-size:.875rem;color:#6b7280}
.lh-score-label i{font-size:.75rem;opacity:.6}
.lh-score-value{font-size:2.25rem;font-weight:700;line-height:1;color:#dc2626}
.lh-score-value.t-good{color:#16a34a}.lh-score-value.t-warn{color:#ca8a04}.lh-score-value.t-orange{color:#ea580c}.lh-score-value.t-crit{color:#dc2626}.lh-score-value.t-slate{color:#64748b}
.lh-btn{display:inline-flex;align-items:center;gap:.4rem;height:2.25rem;padding:0 .75rem;border:1px solid #e5e7eb;background:#fff;color:#374151;border-radius:.5rem;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:all .15s}
.lh-btn:hover:not(:disabled){background:#f9fafb}
.lh-btn:disabled{opacity:.4;cursor:not-allowed}
.lh-btn.green{color:#15803d;border-color:#86efac;background:#f0fdf4}
.lh-btn.red{color:#b91c1c;border-color:#fecaca;background:#fef2f2}
/* Score hover tooltip */
.lh-score-hover{position:absolute;top:calc(100% + .5rem);right:0;width:18rem;padding:.875rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 20px 25px -5px rgba(0,0,0,.1),0 8px 10px -6px rgba(0,0,0,.1);z-index:60;text-align:left;opacity:0;visibility:hidden;transition:opacity .15s ease .2s,visibility .15s ease .2s;pointer-events:none}
.lh-score-wrap:hover .lh-score-hover{opacity:1;visibility:visible;pointer-events:auto}
.lsh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.625rem}
.lsh-score-block{min-width:0}
.lsh-score-row{display:flex;align-items:center;gap:.5rem}
.lsh-score{font-size:1.5rem;font-weight:700;line-height:1.1}
.lsh-score.t-green{color:#16a34a}.lsh-score.t-yellow{color:#ca8a04}.lsh-score.t-orange{color:#ea580c}.lsh-score.t-red{color:#dc2626}.lsh-score.t-slate{color:#64748b}
.lsh-score-row i{font-size:1rem}
.lsh-score-row i.t-green{color:#16a34a}.lsh-score-row i.t-yellow{color:#ca8a04}.lsh-score-row i.t-orange{color:#ea580c}.lsh-score-row i.t-red{color:#dc2626}.lsh-score-row i.t-slate{color:#64748b}
.lsh-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.lsh-pill{display:inline-flex;align-items:center;padding:.25rem .625rem;border:1px solid;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.lsh-pill.t-green{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.lsh-pill.t-yellow{background:#fefce8;border-color:#fde047;color:#ca8a04}
.lsh-pill.t-orange{background:#fff7ed;border-color:#fed7aa;color:#ea580c}
.lsh-pill.t-red{background:#fef2f2;border-color:#fecaca;color:#dc2626}
.lsh-pill.t-slate{background:#f8fafc;border-color:#e2e8f0;color:#64748b}
.lsh-explain{margin:0 0 .625rem;font-size:.75rem;color:#374155;line-height:1.5}
.lsh-breakdown{display:flex;flex-direction:column;gap:.375rem;margin-bottom:.75rem}
.lsh-bd-title{margin:0;font-size:.75rem;font-weight:600;color:#4b5563;text-transform:uppercase;letter-spacing:.02em}
.lsh-bd-row{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:.75rem}
.lsh-bd-label{display:inline-flex;align-items:center;gap:.375rem;color:#374155}
.lsh-bd-label i{font-size:.875rem}
.lsh-bd-label i.t-green{color:#16a34a}.lsh-bd-label i.t-yellow{color:#ca8a04}.lsh-bd-label i.t-orange{color:#ea580c}.lsh-bd-label i.t-red{color:#dc2626}.lsh-bd-label i.t-slate{color:#94a3b8}
.lsh-bd-row strong{font-size:.75rem;white-space:nowrap}
.lsh-bd-row strong.t-green{color:#16a34a}.lsh-bd-row strong.t-yellow{color:#ca8a04}.lsh-bd-row strong.t-orange{color:#ea580c}.lsh-bd-row strong.t-red{color:#dc2626}.lsh-bd-row strong.t-slate{color:#9ca3af}
.lsh-divider{height:1px;background:#e5e7eb;margin:.625rem 0}
.lsh-learn{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;padding:.625rem .75rem;border:0;border-radius:.5rem;background:linear-gradient(to right,#ef4444,#dc2626);color:#fff;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:filter .15s}
.lsh-learn:hover{filter:brightness(.95)}
.lsh-note{margin:.5rem 0 0;font-size:.75rem;color:#9ca3af;text-align:center;font-style:italic}
/* KPI×4 cliquables */
.lh-kpi-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-top:1.5rem}
.lh-kpi{display:block;width:100%;text-align:left;padding:1rem;border:1px solid #e5e7eb;border-radius:.75rem;background:#f9fafb;font:inherit;color:inherit;cursor:pointer;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}
.lh-kpi.lh-kpi:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.lh-kpi:focus-visible{outline:2px solid #ef4444;outline-offset:2px}
.lh-kpi.tone-good{background:#f0fdf4;border-color:#bbf7d0}
.lh-kpi.tone-warn{background:#fffbeb;border-color:#fde68a}
.lh-kpi.tone-crit{background:#fef2f2;border-color:#fecaca}
.lh-kpi.tone-slate{background:#f9fafb;border-color:#e5e7eb}
.lh-kpi-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.5rem}
.lh-kpi-label{font-size:.8rem;font-weight:500;color:#4b5563}
.lh-kpi-badge{font-size:.625rem;font-weight:600;padding:.15rem .5rem;border-radius:.375rem;white-space:nowrap}
.lh-kpi-badge.t-good{background:rgba(255,255,255,.7);color:#15803d}
.lh-kpi-badge.t-warn{background:rgba(255,255,255,.7);color:#a16207}
.lh-kpi-badge.t-crit{background:rgba(255,255,255,.7);color:#b91c1c}
.lh-kpi-badge.t-slate{background:#fff;color:#6b7280;border:1px solid #e5e7eb}
.lh-kpi-value{display:block;font-size:1.5rem;font-weight:700;line-height:1.1;color:#111827}
.lh-kpi-value.t-good{color:#16a34a}.lh-kpi-value.t-warn{color:#ca8a04}.lh-kpi-value.t-crit{color:#dc2626}.lh-kpi-value.t-slate{color:#6b7280}
.lh-kpi-sub{margin:.4rem 0 0;font-size:.72rem;color:#6b7280}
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
  .lh-head{flex-direction:column}
  .lh-score{align-items:flex-start}
  .lh-kpi-grid{grid-template-columns:1fr}
}
</style>
