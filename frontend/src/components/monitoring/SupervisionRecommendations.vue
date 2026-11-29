<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import SupervisionRecommendationsOverview from './SupervisionRecommendationsOverview.vue'
import SupervisionRecommendationsPlan from './SupervisionRecommendationsPlan.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const {
  t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab,
  lastCheck, fmtRelative, envLabel, load, refresh, goNav, domainSnapshot,
  dbVersion, uptimeLabel, overviewData
} = d

type Tab = 'overview' | 'plan' | 'help'
const tab = ref<Tab>('overview')

const snap = computed(() => domainSnapshot('recommendations'))
const hasReal = computed(() => snap.value?.status === 'success')
const payload = computed(() => (snap.value?.payload as any) || {})
const recommendations = computed(() => (payload.value.recommendations as any[] | undefined) || [])
const findings = computed(() => (payload.value.findings as any[] | undefined) || [])
const warnings = computed(() => (payload.value.warnings as any[] | undefined) || [])

// Pas de score pour ce domaine (hors VIEW_WEIGHTS) — hero sans bloc score.
const scoreTone = ref('slate')  // domaine non scoré
const totalItems = computed(() =>
  (hasReal.value ? recommendations.value.length + findings.value.length + warnings.value.length : null))
function prioCount(p: string): number {
  return recommendations.value.filter((r) =>
    String(r.priority || r.severity || '').toLowerCase() === p).length
}

// Hero KPI×4 (maquette15 — statiques, Total items remplace le score).
const kpis = computed(() => {
  const immediate = prioCount('high') + prioCount('critique') + prioCount('urgent')
  const priority = prioCount('medium') + prioCount('prioritaire')
  const watch = prioCount('watch') + prioCount('surveillance')
  const optimize = prioCount('low') + prioCount('optimisation')
  const total = totalItems.value
  return [
    { label: 'Total items', value: total != null ? String(total) : '—', badge: 'Info', tone: 'slate',
      sub: 'Findings + recommandations + warnings', title: '' },
    { label: 'Action immédiate', value: hasReal.value ? String(immediate) : '—',
      badge: !hasReal.value ? '—' : immediate === 0 ? 'Optimal' : 'Action requise',
      tone: !hasReal.value ? 'slate' : immediate === 0 ? 'good' : 'crit',
      sub: !hasReal.value ? '' : immediate === 0 ? 'Aucune action urgente' : `${immediate} action(s) urgente(s)`, title: '' },
    { label: 'Action prioritaire', value: hasReal.value ? String(priority) : '—',
      badge: !hasReal.value ? '—' : priority > 0 ? 'À planifier' : 'Optimal',
      tone: !hasReal.value ? 'slate' : priority > 0 ? 'warn' : 'good',
      sub: !hasReal.value ? '' : priority === 0 ? 'Aucune action prioritaire' : `${priority} action(s) à organiser`, title: '' },
    { label: 'Surveillance', value: hasReal.value ? String(watch) : '—',
      badge: !hasReal.value ? '—' : watch > 0 ? 'Surveiller' : 'Optimal',
      tone: !hasReal.value ? 'slate' : watch > 0 ? 'warn' : 'good',
      sub: !hasReal.value ? '' : watch === 0 ? 'Rien à observer' : `${watch} élément(s) à observer`, title: '' },
    { label: 'Optimisation', value: hasReal.value ? String(optimize) : '—',
      badge: !hasReal.value ? '—' : optimize > 0 ? 'À considérer' : 'Optimal',
      tone: !hasReal.value ? 'slate' : optimize > 0 ? 'slate' : 'good',
      sub: !hasReal.value ? '' : optimize === 0 ? 'Rien à optimiser' : `${optimize} opportunité(s)`, title: '' }
  ]
})

const tabs = [
  { id: 'overview' as Tab, l: "Vue d'ensemble", i: 'pi-chart-pie', title: "Synthèse des recommandations" },
  { id: 'plan' as Tab, l: "Plan d'action", i: 'pi-tasks', title: "Plan d'action transverse" },
  { id: 'help' as Tab, l: 'Aide', i: 'pi-book', title: 'Guide des recommandations' }
]
</script>

<template>
  <SupervisionDetailShell
    active-id="recommandations"
    :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab"
    :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load"
    @refresh="refresh(['connectivity', 'instance', 'recommendations'])"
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
            <h2 class="lh-title"><i class="pi pi-tasks" aria-hidden="true"></i>Recommandations Oracle</h2>
            <p class="lh-sub">Plan d'action transverse — constats détectés par les analyses oradbmon</p>
          </div>
          <div class="lh-actions">
            
            <button type="button" class="lh-btn green" title="Exporter les données de recommandations en CSV" disabled>
              <i class="pi pi-file-excel" aria-hidden="true"></i><span>CSV</span>
            </button>
            <button type="button" class="lh-btn red" title="Générer un rapport PDF de recommandations" disabled>
              <i class="pi pi-file-pdf" aria-hidden="true"></i><span>PDF</span>
            </button>
            <button type="button" class="lh-btn" title="Actualiser les données" :disabled="refreshing" @click="refresh(['connectivity', 'instance', 'recommendations'])">
              <i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }" aria-hidden="true"></i><span>Actualiser</span>
            </button>
          </div>
        </div>

        <div class="lh-kpi-grid">
          <button
            v-for="k in kpis" :key="k.label" type="button"
            class="lh-kpi" :class="`tone-${k.tone}`" :title="k.title"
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
        <SupervisionRecommendationsOverview
          v-if="tab === 'overview'"
          :has-real="hasReal" :payload="payload"
          :recommendations="recommendations" :findings="findings" :warnings="warnings"
        />
        <SupervisionRecommendationsPlan
          v-else-if="tab === 'plan'"
          :has-real="hasReal" :recommendations="recommendations" :findings="findings" :warnings="warnings"
        />
        <div v-else class="tab-pane">
          <SupervisionHelpGuide domain="recommendations" title="Guide des Recommandations" />
        </div>
      </div>
    </section>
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
.lh-strip.t-crit{background:linear-gradient(to right,#60a5fa,#2563eb)}
.lh-strip.t-slate{background:linear-gradient(to right,#94a3b8,#64748b)}
.lh-body{padding:1.5rem}
.lh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1.5rem;flex-wrap:wrap}
.lh-head-text{min-width:0}
.lh-title{margin:0;display:flex;align-items:center;gap:.75rem;font-size:1.875rem;font-weight:700;color:#111827;line-height:1.15}
.lh-title i{color:#2563eb;font-size:1.75rem}
.lh-sub{margin:.25rem 0 0;color:#4b5563;font-size:1rem}
.lh-actions{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
.lh-score-wrap{position:relative}
.lh-score{display:flex;flex-direction:column;align-items:flex-end;gap:.25rem;appearance:none;border:0;background:transparent;padding:0;cursor:pointer;transition:opacity .15s}
.lh-score:hover{opacity:.8}
.lh-score-label{display:inline-flex;align-items:center;gap:.35rem;font-size:.875rem;color:#6b7280}
.lh-score-label i{font-size:.75rem;opacity:.6}
.lh-score-value{font-size:2.25rem;font-weight:700;line-height:1;color:#2563eb}
.lh-score-value.t-good{color:#16a34a}.lh-score-value.t-warn{color:#ca8a04}.lh-score-value.t-orange{color:#ea580c}.lh-score-value.t-crit{color:#2563eb}.lh-score-value.t-slate{color:#64748b}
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
.lsh-score.t-green{color:#16a34a}.lsh-score.t-yellow{color:#ca8a04}.lsh-score.t-orange{color:#ea580c}.lsh-score.t-red{color:#2563eb}.lsh-score.t-slate{color:#64748b}
.lsh-score-row i{font-size:1rem}
.lsh-score-row i.t-green{color:#16a34a}.lsh-score-row i.t-yellow{color:#ca8a04}.lsh-score-row i.t-orange{color:#ea580c}.lsh-score-row i.t-red{color:#2563eb}.lsh-score-row i.t-slate{color:#64748b}
.lsh-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.lsh-pill{display:inline-flex;align-items:center;padding:.25rem .625rem;border:1px solid;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.lsh-pill.t-green{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.lsh-pill.t-yellow{background:#fefce8;border-color:#fde047;color:#ca8a04}
.lsh-pill.t-orange{background:#fff7ed;border-color:#fed7aa;color:#ea580c}
.lsh-pill.t-red{background:#fef2f2;border-color:#fecaca;color:#2563eb}
.lsh-pill.t-slate{background:#f8fafc;border-color:#e2e8f0;color:#64748b}
.lsh-explain{margin:0 0 .625rem;font-size:.75rem;color:#374155;line-height:1.5}
.lsh-breakdown{display:flex;flex-direction:column;gap:.375rem;margin-bottom:.75rem}
.lsh-bd-title{margin:0;font-size:.75rem;font-weight:600;color:#4b5563;text-transform:uppercase;letter-spacing:.02em}
.lsh-bd-row{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:.75rem}
.lsh-bd-label{display:inline-flex;align-items:center;gap:.375rem;color:#374155}
.lsh-bd-label i{font-size:.875rem}
.lsh-bd-label i.t-green{color:#16a34a}.lsh-bd-label i.t-yellow{color:#ca8a04}.lsh-bd-label i.t-orange{color:#ea580c}.lsh-bd-label i.t-red{color:#2563eb}.lsh-bd-label i.t-slate{color:#94a3b8}
.lsh-bd-row strong{font-size:.75rem;white-space:nowrap}
.lsh-bd-row strong.t-green{color:#16a34a}.lsh-bd-row strong.t-yellow{color:#ca8a04}.lsh-bd-row strong.t-orange{color:#ea580c}.lsh-bd-row strong.t-red{color:#2563eb}.lsh-bd-row strong.t-slate{color:#9ca3af}
.lsh-divider{height:1px;background:#e5e7eb;margin:.625rem 0}
.lsh-learn{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;padding:.625rem .75rem;border:0;border-radius:.5rem;background:linear-gradient(to right,#60a5fa,#2563eb);color:#fff;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:filter .15s}
.lsh-learn:hover{filter:brightness(.95)}
.lsh-note{margin:.5rem 0 0;font-size:.75rem;color:#9ca3af;text-align:center;font-style:italic}
/* KPI×4 cliquables */
.lh-kpi-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-top:1.5rem}
.lh-kpi{display:block;width:100%;text-align:left;padding:1rem;border:1px solid #e5e7eb;border-radius:.75rem;background:#f9fafb;font:inherit;color:inherit;cursor:pointer;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}
.lh-kpi.lh-kpi:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.lh-kpi:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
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
.lh-kpi-value.t-good{color:#16a34a}.lh-kpi-value.t-warn{color:#ca8a04}.lh-kpi-value.t-crit{color:#2563eb}.lh-kpi-value.t-slate{color:#6b7280}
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
