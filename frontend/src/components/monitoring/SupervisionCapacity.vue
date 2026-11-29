<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import SupervisionCapacityScoreDialog from './SupervisionCapacityScoreDialog.vue'
import SupervisionCapacityOverview from './SupervisionCapacityOverview.vue'
import SupervisionCapacityDetails from './SupervisionCapacityDetails.vue'
import SupervisionCapacityAnalysis from './SupervisionCapacityAnalysis.vue'
import SupervisionCapacityRecommendations from './SupervisionCapacityRecommendations.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import { classifyTablespace } from '@/utils/capacityClassify'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav, capacityData, domainSnapshot, dbVersion, uptimeLabel, overviewData } = d
type Tab = 'overview' | 'details' | 'analysis' | 'recommendations' | 'help'
const tab = ref<Tab>('overview')
const tabs = computed(() => [
  { id: 'overview' as Tab, l: "Vue d'ensemble", icon: 'pi-gauge' },
  { id: 'details' as Tab, l: 'Détails', b: tablespaces.value.length, icon: 'pi-database' },
  { id: 'analysis' as Tab, l: 'Analyse', icon: 'pi-chart-bar' },
  { id: 'recommendations' as Tab, l: 'Recommandations', icon: 'pi-chart-line' },
  { id: 'help' as Tab, l: 'Aide', icon: 'pi-book' },
])
const showDetail = ref(false)
const selected = ref<any | null>(null)

const capSnap = computed(() => domainSnapshot('capacity'))
const hasReal = computed(() => capSnap.value?.status === 'success' && !!capacityData.value)

function n(v: unknown, digits = 2) {
  const num = Number(v ?? 0)
  return Number.isFinite(num) ? num.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits }) : '—'
}
function mbLabel(v: unknown) {
  const mb = Number(v ?? 0)
  if (!Number.isFinite(mb)) return '—'
  if (mb >= 1024) return `${n(mb / 1024, 2)} GB`
  return `${n(mb, 2)} MB`
}

const tablespaces = computed(() => {
  const rows = (capacityData.value?.tablespaces as any[] | undefined) ?? []
  return rows.map((r) => {
    const name = String(r.name ?? '')
    const pct = Number(r.used_pct ?? 0)
    const type = name.toUpperCase().includes('TEMP') ? 'Temporaire' : ['SYSTEM', 'SYSAUX', 'UNDOTBS1'].includes(name.toUpperCase()) ? 'Système' : 'Utilisateur'
    const state = pct >= 95 ? 'crit' : pct >= 85 ? 'watch' : 'ok'
    return {
      ...r,
      name,
      type,
      pct,
      size_mb: Number(r.size_mb ?? 0),
      used_mb: Number(r.used_mb ?? 0),
      free_mb: Number(r.free_mb ?? 0),
      auto: String(r.autoextensible ?? '—'),
      state,
    }
  })
})

const summary = computed(() => {
  const s = (capacityData.value?.summary as any) ?? {}
  const total = Number(s.total_size_mb ?? 0)
  const used = Number(s.total_used_mb ?? 0)
  const free = Number(s.total_free_mb ?? Math.max(total - used, 0))
  const pct = Number(s.total_used_pct ?? (total ? (used / total) * 100 : 0))
  const watch = tablespaces.value.filter(t => t.pct >= 85).length
  const autoYes = tablespaces.value.filter(t => String(t.auto).toUpperCase() === 'YES').length
  return { total, used, free, pct, watch, autoYes, count: tablespaces.value.length }
})

function openDetail(ts: any) { selected.value = ts; showDetail.value = true }

// --- Hero card (maquette 03_supervision_view.htm) ---
const capacityScore = computed(() => {
  const rows = (overviewData.value?.score_domains ?? []) as Array<Record<string, any>>
  const row = rows.find((r) => r.name === 'Capacité')
  const score = row?.score
  return typeof score === 'number' && Number.isFinite(score) ? score : null
})
// Deynao score bands: ≥80 excellent, ≥60 good, ≥40 warning, else critical.
const scoreTone = computed(() => {
  const s = capacityScore.value
  if (s == null) return 'slate'
  return s >= 80 ? 'good' : s >= 60 ? 'warn' : s >= 40 ? 'orange' : 'crit'
})

// Deynao zJ classification (bundle) — critical / monitoring counts drive the KPIs.
const critCount = computed(() => tablespaces.value.filter((t) => classifyTablespace(t).critical).length)
const monCount = computed(() => tablespaces.value.filter((t) => classifyTablespace(t).monitoring).length)
const hasCritical = computed(() => critCount.value > 0)
const autoComplete = computed(() => summary.value.count > 0 && summary.value.autoYes === summary.value.count)
// Deynao uses (100 - usage%) for the free-space tone and sub-label.
const remainingPct = computed(() => 100 - summary.value.pct)

const criticalTooltip = computed(
  () => `${critCount.value} tablespace(s) critiques : marge <2GB, sans autoextend, ou proches MAXSIZE. Action immédiate requise.`
)
const monitoringTooltip = computed(
  () => `${monCount.value} tablespace(s) à surveiller : usage élevé (>90 %, ou >85 % pour SYSTEM/SYSAUX) avec autoextend actif et marge ≥2 Go. Pas d'urgence.`
)
const ALL_GOOD_TOOLTIP = 'Tous les tablespaces sont en bon état (<90% utilisé).'
const TOTAL_USAGE_TOOLTIP =
  "Utilisation moyenne de l'espace disque Oracle. Reflète la consommation globale de tous les tablespaces."
const AUTOEXTEND_TOOLTIP =
  'Nombre de tablespaces avec extension automatique. Affiche l\'espace total encore disponible pour grandir.'
const FREE_SPACE_TOOLTIP =
  'Espace disque disponible pour croissance future. Indicateur critique pour anticiper les besoins de stockage.'

const kpi1 = computed(() => {
  if (critCount.value > 0) {
    return { label: 'Espaces critiques', value: String(critCount.value), sub: 'Action immédiate requise', tone: 'red', badge: 'Critique', tooltip: criticalTooltip.value }
  }
  if (monCount.value > 0) {
    return { label: 'Tablespaces à surveiller', value: String(monCount.value), sub: 'Surveillance requise', tone: 'orange', badge: 'Surveiller', tooltip: monitoringTooltip.value }
  }
  return { label: 'Espaces critiques', value: '0', sub: 'Tout va bien', tone: 'green', badge: 'OK', tooltip: ALL_GOOD_TOOLTIP }
})
const kpi2 = computed(() => {
  const pctVal = summary.value.pct
  const tone = hasCritical.value ? 'red' : monCount.value > 0 ? 'orange' : pctVal >= 80 ? 'yellow' : 'green'
  const badge = hasCritical.value ? 'Critique' : monCount.value > 0 || pctVal >= 80 ? 'Surveiller' : 'Normal'
  const tooltip = critCount.value === 0 && monCount.value > 0 ? monitoringTooltip.value : TOTAL_USAGE_TOOLTIP
  return { tone, badge, tooltip }
})
const kpi3 = computed(() => ({
  complete: autoComplete.value,
  tone: autoComplete.value ? 'green' : 'yellow',
  badge: autoComplete.value ? 'Protection complète' : 'Protection partielle',
  tooltip: AUTOEXTEND_TOOLTIP
}))
const kpi4 = computed(() => {
  const remaining = remainingPct.value
  const tone = hasCritical.value ? 'red' : monCount.value > 0 ? 'orange' : remaining < 20 ? 'yellow' : 'green'
  const badge = hasCritical.value ? 'Critique' : monCount.value > 0 || remaining < 20 ? 'Surveiller' : 'Normal'
  const tooltip = critCount.value === 0 && monCount.value > 0 ? monitoringTooltip.value : FREE_SPACE_TOOLTIP
  return { tone, badge, tooltip }
})

// Deynao navigation: card1/3 → overview (+scroll target), cards 2/4 → analysis.
function gotoTab(target: Tab, elementId?: string) {
  tab.value = target
  if (elementId) {
    setTimeout(() => document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
  }
}

// --- Hover card on "Score de Capacité" (Deynao G6e / maquette view12) ---
const attCount = computed(() => tablespaces.value.filter((t) => classifyTablespace(t).attention).length)
// Deynao "good" = used_pct <= 80 over all rows (TEMP included).
const goodCount = computed(() => tablespaces.value.filter((t) => t.pct <= 80).length)
const capacityCapped = computed(() => {
  const breakdown = (overviewData.value?.global_health?.breakdown ?? []) as Array<Record<string, any>>
  return breakdown.find((row) => row?.view === 'capacity')?.verdict_capped_attention === true
})
const hoverStatus = computed(() => {
  const s = capacityScore.value
  if (s == null) return { label: 'Indisponible', tone: 'slate', icon: 'pi-info-circle' }
  // Deynao bands: a capped verdict drops Excellent/Bon down to Attention.
  if (s >= 80 && !capacityCapped.value) return { label: 'Excellent', tone: 'green', icon: 'pi-check-circle' }
  if (s >= 60 && !capacityCapped.value) return { label: 'Bon', tone: 'yellow', icon: 'pi-check-circle' }
  if (s >= 40) return { label: 'Attention', tone: 'orange', icon: 'pi-exclamation-triangle' }
  return { label: 'Critique', tone: 'red', icon: 'pi-exclamation-triangle' }
})
const hoverBreakdownVisible = computed(
  () => critCount.value + monCount.value + attCount.value + goodCount.value > 0
)

// Capacity score modal (replaces the global-health modal on this page).
const capScoreVisible = ref(false)
const criticalNames = computed(() =>
  tablespaces.value.filter((t) => classifyTablespace(t).critical).map((t) => t.name)
)
const capacityDetails = computed(() => {
  const breakdown = (overviewData.value?.global_health?.breakdown ?? []) as Array<Record<string, any>>
  const row = breakdown.find((item) => item?.view === 'capacity')
  return Array.isArray(row?.details) ? (row.details as Array<Record<string, any>>) : []
})
</script>

<template>
  <SupervisionDetailShell active-id="capacite" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck" :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load" @refresh="refresh(['connectivity','instance','capacity'])" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})"
    @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="cap-hero">
      <div class="cap-strip" :class="`t-${scoreTone}`"></div>
      <div class="cap-body">
        <div class="cap-head">
          <div class="cap-head-text">
            <h2 class="cap-title"><i class="pi pi-server" aria-hidden="true"></i>Capacité Oracle</h2>
            <p class="cap-sub">Gestion intelligente de l'espace disque et des tablespaces</p>
          </div>
          <div class="cap-actions">
            <div class="cap-score-wrap">
              <button type="button" class="cap-score" aria-label="Score de Capacité — voir le détail" @click="capScoreVisible = true">
                <span class="cap-score-label">Score de Capacité<i class="pi pi-question-circle" aria-hidden="true"></i></span>
                <span class="cap-score-value" :class="`t-${scoreTone}`">{{ capacityScore != null ? `${capacityScore}%` : '—' }}</span>
              </button>
              <div class="cap-score-hover" role="tooltip">
                <div class="csh-head">
                  <div class="csh-score-block">
                    <div class="csh-score-row">
                      <span class="csh-score" :class="`t-${hoverStatus.tone}`">{{ capacityScore != null ? `${capacityScore}%` : '—' }}</span>
                      <i class="pi" :class="[hoverStatus.icon, `t-${hoverStatus.tone}`]" :aria-label="hoverStatus.label"></i>
                    </div>
                    <p class="csh-label">Score de Capacité</p>
                  </div>
                  <span class="csh-pill" :class="`t-${hoverStatus.tone}`">{{ hoverStatus.label }}</span>
                </div>
                <p class="csh-explain">Ce score évalue la capacité de vos tablespaces selon leur utilisation, criticité et possibilité d'extension.</p>
                <div v-if="capacityCapped" class="csh-capped">
                  <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
                  <span>Verdict plafonné à « Attention » : {{ critCount }} tablespace(s) réellement critique(s), l'écriture de nouvelles données peut être bloquée à court terme.</span>
                </div>
                <div v-if="hoverBreakdownVisible" class="csh-breakdown">
                  <p class="csh-bd-title">Répartition</p>
                  <div v-if="critCount > 0" class="csh-bd-row">
                    <span class="csh-bd-label"><i class="pi pi-exclamation-triangle c-red" aria-hidden="true"></i>Tablespaces critiques</span>
                    <strong class="t-red">{{ critCount }}</strong>
                  </div>
                  <div v-if="monCount > 0" class="csh-bd-row">
                    <span class="csh-bd-label"><i class="pi pi-exclamation-circle c-orange" aria-hidden="true"></i>Tablespaces en surveillance</span>
                    <strong class="t-orange">{{ monCount }}</strong>
                  </div>
                  <div v-if="attCount > 0" class="csh-bd-row">
                    <span class="csh-bd-label"><i class="pi pi-exclamation-circle c-yellow" aria-hidden="true"></i>Tablespaces attention</span>
                    <strong class="t-yellow">{{ attCount }}</strong>
                  </div>
                  <div v-if="goodCount > 0" class="csh-bd-row">
                    <span class="csh-bd-label"><i class="pi pi-check-circle c-green" aria-hidden="true"></i>Tablespaces OK</span>
                    <strong class="t-green">{{ goodCount }}</strong>
                  </div>
                </div>
                <div class="csh-divider"></div>
                <button type="button" class="csh-learn" @click="capScoreVisible = true">
                  <i class="pi pi-question-circle" aria-hidden="true"></i>
                  <span>Comment est-il calculé ?</span>
                </button>
                <p class="csh-note">Score recalculé à chaque actualisation</p>
              </div>
            </div>
            <button type="button" class="ghost-btn" disabled><i class="pi pi-file-excel"></i><span>CSV</span></button>
            <button type="button" class="ghost-btn" disabled><i class="pi pi-file-pdf"></i><span>PDF</span></button>
            <button type="button" class="cap-refresh" title="Actualiser les données de capacité" :disabled="refreshing" @click="refresh(['connectivity','instance','capacity'])">
              <i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }" aria-hidden="true"></i>
            </button>
          </div>
        </div>

        <div class="cap-kpis">
          <button type="button" class="cap-kpi" :class="kpi1.tone" :title="kpi1.tooltip" @click="gotoTab('overview', 'critical-tablespaces')">
            <div class="cap-kpi-row1"><i class="pi pi-exclamation-circle" aria-hidden="true"></i></div>
            <div class="cap-kpi-row2"><span class="cap-kpi-label">{{ kpi1.label }}</span><span class="cap-kpi-badge">{{ kpi1.badge }}</span></div>
            <p class="cap-kpi-value">{{ hasReal ? kpi1.value : '—' }}</p>
            <p class="cap-kpi-sub">{{ kpi1.sub }}</p>
          </button>

          <button type="button" class="cap-kpi" :class="kpi2.tone" :title="kpi2.tooltip" @click="gotoTab('analysis')">
            <div class="cap-kpi-row1">
              <i class="pi pi-chart-pie" aria-hidden="true"></i>
              <span class="cap-kpi-bar"><span :style="{ width: hasReal ? `${summary.pct}%` : '0%' }"></span></span>
            </div>
            <div class="cap-kpi-row2"><span class="cap-kpi-label">Utilisation totale</span><span class="cap-kpi-badge">{{ kpi2.badge }}</span></div>
            <p class="cap-kpi-value">{{ hasReal ? `${summary.pct.toFixed(1)}%` : '—' }}</p>
            <p class="cap-kpi-sub">{{ hasReal ? `${mbLabel(summary.used)} / ${mbLabel(summary.total)}` : '—' }}</p>
          </button>

          <button type="button" class="cap-kpi" :class="kpi3.tone" :title="kpi3.tooltip" @click="gotoTab('overview', 'autoextend-section')">
            <div class="cap-kpi-row1"><i class="pi pi-bolt" aria-hidden="true"></i></div>
            <div class="cap-kpi-row2"><span class="cap-kpi-label">Protection autoextend</span><span class="cap-kpi-badge">{{ kpi3.badge }}</span></div>
            <p class="cap-kpi-value">{{ hasReal ? `${summary.autoYes}/${summary.count}` : '—' }}</p>
            <p class="cap-kpi-sub">{{ hasReal ? kpi3.badge : '—' }}</p>
          </button>

          <button type="button" class="cap-kpi" :class="kpi4.tone" :title="kpi4.tooltip" @click="gotoTab('analysis')">
            <div class="cap-kpi-row1"><i class="pi pi-server" aria-hidden="true"></i></div>
            <div class="cap-kpi-row2"><span class="cap-kpi-label">Espace libre</span><span class="cap-kpi-badge">{{ kpi4.badge }}</span></div>
            <p class="cap-kpi-value">{{ hasReal ? mbLabel(summary.free) : '—' }}</p>
            <p class="cap-kpi-sub">{{ hasReal ? `${remainingPct.toFixed(1)}% disponible` : '—' }}</p>
          </button>
        </div>
      </div>
    </section>

    <div v-if="!hasReal" class="alert info panel" style="margin-bottom:1rem"><i class="pi pi-info-circle"></i><div><strong>Données capacité non collectées</strong><p>Lancez une actualisation pour collecter les tablespaces réels depuis Oracle. {{ capSnap?.error ? `Dernière erreur: ${String((capSnap.error as any).message || capSnap.error)}` : '' }}</p></div></div>

    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist">
        <button v-for="x in tabs" :key="x.id" type="button" role="tab" :aria-selected="tab===x.id" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id">
          <i class="pi tab-ico" :class="x.icon"></i><span>{{x.l}}</span><span v-if="x.b" class="tab-badge">{{x.b}}</span>
        </button>
      </div>
      <div class="tab-content">
        <SupervisionCapacityOverview
          v-if="tab === 'overview'"
          :has-real="hasReal"
          :summary="summary"
          :tablespaces="tablespaces"
          :mon-count="monCount"
          @select="openDetail"
        />
        <SupervisionCapacityDetails
          v-else-if="tab === 'details'"
          :has-real="hasReal"
          :summary="summary"
          :tablespaces="tablespaces"
          @select="openDetail"
        />
        <SupervisionCapacityAnalysis
          v-else-if="tab === 'analysis'"
          :has-real="hasReal"
          :tablespaces="tablespaces"
        />
        <SupervisionCapacityRecommendations
          v-else-if="tab === 'recommendations'"
          :has-real="hasReal"
          :tablespaces="tablespaces"
        />
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="capacity" title="Guide de Gestion de l'Espace Oracle" /></div>
      </div>

      <div v-if="showDetail && selected" class="detail-overlay" @click.self="showDetail = false">
        <div class="detail-modal" role="dialog" aria-modal="true" aria-label="Détails tablespace">
          <div class="detail-modal-head">
            <div class="dmh-left">
              <div class="dmh-ico"><i class="pi pi-database"></i></div>
              <div><h3>Détails</h3><p>{{ selected.name }}</p></div>
            </div>
            <button class="dmh-close" @click="showDetail = false" aria-label="Fermer"><i class="pi pi-times"></i></button>
          </div>
          <div class="detail-modal-body">
            <div class="detail-status-row">
              <div class="status-left"><i class="pi pi-eye"></i><div><span class="slabel">Utilisation</span><strong :class="selected.pct >= 95 ? 'red' : selected.pct >= 85 ? 'amber' : 'green'">{{ n(selected.pct, 2) }}%</strong></div></div>
              <div class="status-chip"><i class="pi pi-database"></i>{{ selected.type }}</div>
            </div>
            <div class="usage-block">
              <div class="ub-top"><span>Utilisation</span><strong>{{ n(selected.pct, 2) }}%</strong></div>
              <div class="ub-bar"><div :style="{ width: Math.min(selected.pct, 100) + '%' }"></div></div>
            </div>
            <div class="detail-grid">
              <div class="detail-kv blue"><span>Espace utilisé</span><strong>{{ mbLabel(selected.used_mb) }}</strong></div>
              <div class="detail-kv green"><span>Espace libre</span><strong>{{ mbLabel(selected.free_mb) }}</strong></div>
              <div class="detail-kv slate"><span>Taille</span><strong>{{ mbLabel(selected.size_mb) }}</strong></div>
              <div class="detail-kv green2"><span>Extension auto</span><strong>{{ selected.auto }}</strong></div>
            </div>
            <div class="sql-note info"><strong>Source réelle</strong><p>Données collectées depuis les vues Oracle (`DBA_DATA_FILES`, `DBA_FREE_SPACE`, `DBA_TEMP_FILES`, `DBA_TEMP_FREE_SPACE`) lors de la dernière actualisation.</p></div>
          </div>
          <div class="detail-modal-foot"><button class="close-btn" @click="showDetail = false">Fermer</button></div>
        </div>
      </div>
    </section>
    <SupervisionCapacityScoreDialog
      v-model:visible="capScoreVisible"
      :score="capacityScore"
      :capped="capacityCapped"
      :critical-names="criticalNames"
      :breakdown="{ critical: critCount, monitoring: monCount, attention: attCount, good: goodCount }"
      :details="capacityDetails"
    />
  </SupervisionDetailShell>
</template>

<style scoped>
.panel{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}

/* Hero card (maquette 03_supervision_view) */
.cap-hero{background:#fff;border:1px solid #e5e7eb;border-radius:.75rem;box-shadow:0 4px 10px rgba(15,23,42,.08);overflow:hidden;margin-bottom:1rem;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.cap-hero.cap-hero:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.cap-strip{height:.5rem;transition:background .2s}
.cap-strip.t-good{background:linear-gradient(to right,#4ade80,#16a34a)}
.cap-strip.t-warn{background:linear-gradient(to right,#facc15,#ca8a04)}
.cap-strip.t-orange{background:linear-gradient(to right,#fb923c,#ea580c)}
.cap-strip.t-crit{background:linear-gradient(to right,#f87171,#dc2626)}
.cap-strip.t-slate{background:linear-gradient(to right,#94a3b8,#64748b)}
.cap-body{padding:1.5rem}
.cap-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1.5rem;margin-bottom:1.5rem;flex-wrap:wrap}
.cap-head-text{min-width:0}
.cap-title{margin:0;display:flex;align-items:center;gap:.75rem;font-size:1.875rem;font-weight:700;color:#111827;line-height:1.15}
.cap-title i{color:#ea580c;font-size:1.75rem}
.cap-sub{margin:.25rem 0 0;color:#4b5563;font-size:1rem}
.cap-actions{display:flex;align-items:center;gap:1rem;flex-wrap:wrap}
.cap-score{display:flex;flex-direction:column;align-items:flex-end;gap:.25rem;appearance:none;border:0;background:transparent;padding:0;cursor:pointer;transition:opacity .15s}
.cap-score:hover{opacity:.8}
.cap-score-wrap{position:relative}
/* Hover card (Deynao G6e, maquette 03_view12) — mouse only,200ms delay */
.cap-score-hover{position:absolute;top:calc(100% + .5rem);right:0;width:18rem;padding:.875rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 20px 25px -5px rgba(0,0,0,.1),0 8px 10px -6px rgba(0,0,0,.1);z-index:60;text-align:left;opacity:0;visibility:hidden;transition:opacity .15s ease .2s,visibility .15s ease .2s;pointer-events:none}
.cap-score-wrap:hover .cap-score-hover{opacity:1;visibility:visible;pointer-events:auto}
.csh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.625rem}
.csh-score-block{min-width:0}
.csh-score-row{display:flex;align-items:center;gap:.5rem}
.csh-score{font-size:1.5rem;font-weight:700;line-height:1.1}
.csh-score.t-green{color:#16a34a}.csh-score.t-yellow{color:#ca8a04}.csh-score.t-orange{color:#ea580c}.csh-score.t-red{color:#dc2626}.csh-score.t-slate{color:#64748b}
.csh-score-row i{font-size:1rem}
.csh-score-row i.t-green{color:#16a34a}
.csh-score-row i.t-yellow{color:#ca8a04}
.csh-score-row i.t-orange{color:#ea580c}
.csh-score-row i.t-red{color:#dc2626}
.csh-score-row i.t-slate{color:#64748b}
.csh-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.csh-pill{display:inline-flex;align-items:center;padding:.25rem .625rem;border:1px solid;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.csh-pill.t-green{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.csh-pill.t-yellow{background:#fefce8;border-color:#fde047;color:#ca8a04}
.csh-pill.t-orange{background:#fff7ed;border-color:#fed7aa;color:#ea580c}
.csh-pill.t-red{background:#fef2f2;border-color:#fecaca;color:#dc2626}
.csh-pill.t-slate{background:#f8fafc;border-color:#e2e8f0;color:#64748b}
.csh-explain{margin:0 0 .625rem;font-size:.75rem;color:#374155;line-height:1.5}
.csh-capped{display:flex;align-items:flex-start;gap:.375rem;margin-bottom:.625rem;padding:.5rem;background:#fff7ed;border:1px solid #fed7aa;border-radius:.25rem;font-size:.75rem;color:#c2410c;line-height:1.45}
.csh-capped i{color:#f97316;margin-top:.125rem;flex-shrink:0}
.csh-breakdown{display:flex;flex-direction:column;gap:.375rem;margin-bottom:.75rem}
.csh-bd-title{margin:0;font-size:.75rem;font-weight:600;color:#4b5563;text-transform:uppercase;letter-spacing:.02em}
.csh-bd-row{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:.75rem}
.csh-bd-label{display:inline-flex;align-items:center;gap:.375rem;color:#374155}
.csh-bd-label i{font-size:.875rem}
.csh-bd-label i.c-red{color:#ef4444}
.csh-bd-label i.c-orange{color:#f97316}
.csh-bd-label i.c-yellow{color:#eab308}
.csh-bd-label i.c-green{color:#22c55e}
.csh-bd-row strong{font-weight:600}
.csh-bd-row strong.t-red{color:#dc2626}
.csh-bd-row strong.t-orange{color:#ea580c}
.csh-bd-row strong.t-yellow{color:#ca8a04}
.csh-bd-row strong.t-green{color:#16a34a}
.csh-divider{height:1px;background:#e5e7eb;margin:.625rem 0}
.csh-learn{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;padding:.625rem .75rem;appearance:none;border:0;border-radius:.5rem;background:linear-gradient(to right,#f97316,#ea580c);color:#fff;font-size:.875rem;font-weight:500;cursor:pointer;transition:all .2s;box-shadow:0 1px 2px rgba(0,0,0,.1)}
.csh-learn:hover{background:linear-gradient(to right,#ea580c,#c2410c)}
.csh-learn i{transition:transform .2s}
.csh-learn:hover i{transform:rotate(12deg)}
.csh-note{margin:.5rem 0 0;font-size:.75rem;color:#9ca3af;text-align:center;font-style:italic}
.cap-score-label{display:inline-flex;align-items:center;gap:.35rem;font-size:.875rem;color:#6b7280}
.cap-score-label i{font-size:.75rem;opacity:.6}
.cap-score-value{font-size:2.25rem;font-weight:700;line-height:1;color:#16a34a}
.cap-score-value.t-good{color:#16a34a}
.cap-score-value.t-warn{color:#ca8a04}
.cap-score-value.t-orange{color:#ea580c}
.cap-score-value.t-crit{color:#dc2626}
.cap-score-value.t-slate{color:#64748b}
.cap-refresh{display:grid;place-items:center;width:42px;height:42px;appearance:none;border:1px solid #e5e7eb;background:#fff;border-radius:.5rem;color:#374151;cursor:pointer;transition:all .15s}
.cap-refresh:hover:not(:disabled){background:#fff7ed;border-color:#fdba74;color:#ea580c}
.cap-refresh:disabled{opacity:.6;cursor:not-allowed}
.cap-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
.cap-kpi{display:flex;flex-direction:column;align-items:stretch;text-align:left;padding:1rem;border-radius:.5rem;border:2px solid;cursor:pointer;font:inherit;background:transparent;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}
.cap-kpi.cap-kpi:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.cap-kpi:focus-visible{outline:2px solid #f97316;outline-offset:2px}
.cap-kpi.orange{background:#fff7ed;border-color:#fed7aa}
.cap-kpi.green{background:#f0fdf4;border-color:#bbf7d0}
.cap-kpi.yellow{background:#fefce8;border-color:#fde047}
.cap-kpi.red{background:#fef2f2;border-color:#fecaca}
.cap-kpi-row1{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.5rem;min-height:1.25rem}
.cap-kpi-row1 i{font-size:1.5rem;line-height:1;opacity:.8}
.cap-kpi.orange .cap-kpi-row1 i{color:#c2410c}
.cap-kpi.green .cap-kpi-row1 i{color:#15803d}
.cap-kpi.yellow .cap-kpi-row1 i{color:#a16207}
.cap-kpi.red .cap-kpi-row1 i{color:#b91c1c}
.cap-kpi-bar{width:4rem;height:.25rem;background:#e5e7eb;border-radius:999px;overflow:hidden;flex-shrink:0;margin-top:.3rem}
.cap-kpi-bar>span{display:block;height:100%;border-radius:999px;transition:width .3s}
.cap-kpi.orange .cap-kpi-bar>span{background:#f97316}
.cap-kpi.green .cap-kpi-bar>span{background:#22c55e}
.cap-kpi.yellow .cap-kpi-bar>span{background:#eab308}
.cap-kpi.red .cap-kpi-bar>span{background:#ef4444}
.cap-kpi-row2{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.25rem}
.cap-kpi-label{font-size:.75rem;font-weight:500;color:#4b5563}
.cap-kpi-badge{font-size:.625rem;font-weight:600;padding:.125rem .5rem;border-radius:.25rem;background:rgba(255,255,255,.6);white-space:nowrap}
.cap-kpi.orange .cap-kpi-badge{color:#c2410c}
.cap-kpi.green .cap-kpi-badge{color:#15803d}
.cap-kpi.yellow .cap-kpi-badge{color:#a16207}
.cap-kpi.red .cap-kpi-badge{color:#b91c1c}
.cap-kpi-value{margin:0;font-size:1.25rem;font-weight:700;line-height:1.25}
.cap-kpi.orange .cap-kpi-value{color:#c2410c}
.cap-kpi.green .cap-kpi-value{color:#15803d}
.cap-kpi.yellow .cap-kpi-value{color:#a16207}
.cap-kpi.red .cap-kpi-value{color:#b91c1c}
.cap-kpi-sub{margin:.25rem 0 0;font-size:.75rem;color:#6b7280}
.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:42px;padding:0 1rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.95rem;font-weight:600}.ghost-btn.sm{height:34px;font-size:.82rem;padding:0 .75rem}
.perf-tabs{overflow:hidden;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.perf-tabs.perf-tabs:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f9fafb;overflow-x:auto}.tab-btn{position:relative;flex:1 1 0;justify-content:center;appearance:none;border:0;background:transparent;padding:1rem 1.5rem;font-size:.875rem;font-weight:500;color:#4b5563;cursor:pointer;display:inline-flex;align-items:center;gap:.5rem;white-space:nowrap;transition:background-color .15s}.tab-btn::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:transparent;transition:background-color .15s}.tab-btn:hover{color:#111827;background:#f3f4f6}.tab-btn.active{color:#ea580c;font-weight:600;background:#fff;box-shadow:0 1px 2px0 rgba(0,0,0,.1)}.tab-btn.active::after{background:#f97316}.tab-ico{font-size:1.1rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-badge{font-size:.72rem;background:#e5e7eb;color:#374151;padding:.1rem .45rem;border-radius:999px;font-weight:700}
.tab-content{padding:1.5rem}.tab-pane{animation:fadeIn .18s ease}@keyframes fadeIn{from{opacity:0}to{opacity:1}}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #e5e7eb;margin-bottom:1rem}.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.alert i{margin-top:.1rem}.alert p{margin:.2rem 0 0;font-size:.86rem;line-height:1.5}.alert strong{font-size:.95rem}.mt16{margin-top:1rem}.mt12{margin-top:.75rem}
.donut-wrap{display:flex;gap:1.5rem;align-items:center}.donut{width:180px;height:180px;border-radius:50%;background:conic-gradient(#ef4444 0 91%,#f59e0b 91% 96%,#eab308 96% 99%,#22c55e 99% 100%);position:relative;flex-shrink:0}.donut::after{content:"";position:absolute;inset:28px;background:#fff;border-radius:50%}.donut-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:1}.donut-center strong{font-size:1.6rem;color:#111827}.donut-center span{font-size:.78rem;color:#6b7280}.donut-legend{display:flex;flex-direction:column;gap:.45rem;font-size:.84rem;color:#4b5563}
.legend-row{display:flex;flex-wrap:wrap;gap:1rem;margin-top:1rem;padding-top:1rem;border-top:1px solid #edf2f7;font-size:.8rem;color:#4b5563}.lg{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:.35rem;vertical-align:middle}.lg.red{background:#ef4444}.lg.orange{background:#f97316}.lg.amber{background:#f59e0b}.lg.green{background:#22c55e}.lg.slate{background:#94a3b8}
.ts-group{margin-bottom:1rem}.ts-group:last-child{margin-bottom:0}.ts-group-title{font-size:.78rem;font-weight:700;color:#6b7280;text-transform:uppercase;margin-bottom:.5rem}.ts-group-title.warn{color:#b45309}.red{color:#dc2626}.amber{color:#d97706}.green{color:#16a34a}
.table-tools{display:flex;justify-content:space-between;gap:1rem;margin-bottom:1rem;align-items:center}.search-box{display:flex;align-items:center;gap:.5rem;padding:.6rem .8rem;border:1px solid #d1d5db;border-radius:.5rem;color:#9ca3af;min-width:240px;font-size:.9rem}.toggle-fake{display:flex;align-items:center;gap:.6rem;font-size:.85rem;color:#374151}.toggle-fake .switch{width:42px;height:24px;border-radius:999px;background:#d1d5db;position:relative}.toggle-fake .switch::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff}
.type-pill{display:inline-flex;padding:.15rem .55rem;border-radius:.35rem;font-size:.75rem;font-weight:600;border:1px solid #e5e7eb;color:#374151;background:#fff}.type-pill.temp{color:#2563eb;border-color:#bfdbfe}.type-pill.sys{color:#4b5563}.type-pill.usr{color:#374151}
.pct-cell{display:flex;align-items:center;gap:.5rem}.pct-cell span.watch{color:#d97706;font-weight:700}.pct-cell span.temp{color:#2563eb;font-weight:700}.pct-cell span.ok{color:#16a34a;font-weight:700}
.auto-pill{display:inline-flex;align-items:center;gap:.35rem;font-size:.78rem;color:#374151}.auto-pill i{color:#16a34a;font-size:.75rem}

.detail-overlay{position:fixed;inset:0;background:rgba(15,23,42,.45);backdrop-filter:blur(2px);z-index:1000;display:flex;align-items:center;justify-content:center;padding:1rem}
.detail-modal{width:min(900px,100%);max-height:90vh;background:#fff;border-radius:.85rem;box-shadow:0 24px 60px rgba(15,23,42,.25);overflow:hidden;display:flex;flex-direction:column}
.detail-modal-head{display:flex;justify-content:space-between;align-items:center;padding:1rem 1.25rem;background:linear-gradient(90deg,#f97316,#ea580c);color:#fff}.dmh-left{display:flex;gap:.75rem;align-items:center}.dmh-ico{width:42px;height:42px;border-radius:.65rem;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:1.2rem}.detail-modal-head h3{margin:0;font-size:1.3rem}.detail-modal-head p{margin:.1rem 0 0;font-size:.85rem;color:#ffedd5}.dmh-close{width:36px;height:36px;border:0;background:rgba(255,255,255,.12);color:#fff;border-radius:.5rem;cursor:pointer}.dmh-close:hover{background:rgba(255,255,255,.2)}
.detail-modal-body{padding:1.25rem;overflow:auto}.detail-modal-foot{padding:1rem 1.25rem;border-top:1px solid #e5e7eb;background:#f9fafb;display:flex;justify-content:flex-end}.close-btn{background:#ea580c;color:#fff;border:0;padding:.65rem 1.2rem;border-radius:.5rem;font-weight:700;cursor:pointer}
.detail-status-row{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1rem}.status-left{display:flex;gap:.65rem;align-items:center}.status-left i{font-size:1.5rem;color:#ea580c}.slabel{display:block;font-size:.78rem;color:#6b7280}.status-left strong{font-size:1.15rem}.status-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.45rem .8rem;border:1px solid #fed7aa;background:#fff7ed;color:#ea580c;border-radius:.45rem;font-size:.82rem;font-weight:600}
.usage-block{margin-bottom:1rem}.ub-top{display:flex;justify-content:space-between;font-size:.85rem;color:#374151;margin-bottom:.35rem;font-weight:600}.ub-bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}.ub-bar div{height:100%;background:#f97316}
.detail-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.75rem;margin-bottom:1rem}.detail-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.detail-grid.four{grid-template-columns:repeat(4,minmax(0,1fr))}.detail-kv{padding:.85rem;background:#f9fafb;border:1px solid #edf2f7;border-radius:.6rem}.detail-kv span{display:block;font-size:.72rem;color:#6b7280;margin-bottom:.2rem;text-transform:uppercase}.detail-kv strong{font-size:1.15rem;color:#111827;display:block}.detail-kv small{font-size:.75rem;color:#6b7280}.detail-kv.blue{background:#eff6ff;border-color:#bfdbfe}.detail-kv.green,.detail-kv.green2{background:#f0fdf4;border-color:#bbf7d0}.detail-kv.slate{background:#f8fafc}
.expand-card{border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1rem;background:#fff}.expand-head{display:flex;align-items:center;gap:.5rem;font-weight:700;color:#374151;font-size:.92rem;margin-bottom:.85rem}.expand-head i{color:#7c3aed}.expand-head .count{margin-left:auto;background:#dbeafe;color:#2563eb;font-size:.72rem;padding:.1rem .45rem;border-radius:999px}
.sub-title{margin:1.25rem 0 .65rem;font-size:.88rem;color:#374151;font-weight:700}
.file-box{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.file-name{font-size:.84rem;color:#374151;margin-bottom:.75rem;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}.file-name .ok{color:#16a34a;font-weight:600;font-size:.78rem;margin-left:auto}.fnum{width:28px;height:28px;border-radius:.4rem;background:#2563eb;color:#fff;display:grid;place-items:center;font-size:.8rem;font-weight:700;flex-shrink:0}.fname{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.78rem;color:#374151;word-break:break-all}
.sql-note{padding:.85rem 1rem;border-radius:.55rem;margin-bottom:.85rem;font-size:.84rem}.sql-note.warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e}.sql-note.info{background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af}.sql-note p{margin:.25rem 0 0}.sql-block{border:1px solid #e5e7eb;border-radius:.55rem;overflow:hidden;margin-bottom:.85rem}.sql-title{padding:.6rem .8rem;background:#f3f4f6;font-size:.84rem;font-weight:700;color:#374151;border-bottom:1px solid #e5e7eb}.sql-desc{padding:.45rem .8rem;background:#f9fafb;font-size:.78rem;color:#6b7280;border-bottom:1px solid #e5e7eb}.sql-block pre{margin:0;padding:.9rem;background:#0f172a;color:#e2e8f0;font-size:.75rem;line-height:1.55;overflow:auto}
.alloc-row{margin-bottom:1rem}.alloc-top{display:flex;justify-content:space-between;font-size:.86rem;color:#374151;margin-bottom:.35rem}.big-bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}.big-bar div{height:100%;background:linear-gradient(90deg,#fb923c,#ef4444)}.big-bar.green div{background:#22c55e}.alloc-sub{font-size:.76rem;color:#6b7280;margin-top:.3rem}.ok{color:#16a34a;font-size:.78rem;font-weight:600;margin-right:.5rem}
.reco-headline h3{margin:0 0 1rem;font-size:1.35rem;color:#111827}.reco-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem;margin-bottom:1rem}.rs{padding:1rem;border:1px solid #e5e7eb;border-radius:.65rem;background:#f9fafb;text-align:center}.rs strong{display:block;font-size:1.6rem;color:#111827}.rs span{font-size:.8rem;color:#6b7280}.rs.warn{background:#fffbeb;border-color:#fde68a}.rs.warn strong{color:#d97706}.link-btn{background:none;border:0;color:#2563eb;font-size:.82rem;font-weight:600;padding:0;cursor:pointer}.link-inline{background:none;border:0;color:#2563eb;font-weight:600;padding:0;cursor:pointer;text-decoration:underline}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center;flex-shrink:0}
.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px}.glevel.beg{background:#ecfdf5;color:#15803d}.gbody{padding:1rem}.glossary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gterm{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb}.gterm dt{font-weight:700;color:#1f2937;font-size:.84rem;margin-bottom:.2rem}.gterm dd{margin:0;color:#6b7280;font-size:.8rem;line-height:1.5}
.gtext{margin:0 0 .85rem;color:#4b5563;font-size:.88rem;line-height:1.65}.gcols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gbox{padding:.85rem;border:1px solid #e5e7eb;border-radius:.55rem;background:#f9fafb}.gbox h5{margin:0 0 .45rem;font-size:.84rem;color:#111827}.gbox ul{margin:0;padding-left:1.1rem;color:#4b5563;font-size:.82rem;line-height:1.6}
@media (max-width:640px){.cap-kpis,.reco-summary,.detail-grid,.detail-grid.two{grid-template-columns:1fr}.cap-head{flex-direction:column}.cap-score{align-items:flex-start}}
@media (max-width:900px){.detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>