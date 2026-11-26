<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav, domainSnapshot, dbVersion, uptimeLabel } = d
type Tab = 'plan'|'help'
const tab = ref<Tab>('plan')

const snap = computed(() => domainSnapshot('recommendations'))
const hasReal = computed(() => snap.value?.status === 'success' || snap.value?.status === 'partial')
const payload = computed(() => (snap.value?.payload as any) || {})
const findings = computed(() => (payload.value.findings as any[] || []))
const recos = computed(() => (payload.value.recommendations as any[] || []))
const warnings = computed(() => (payload.value.warnings as any[] || []))
</script>
<template>
  <SupervisionDetailShell active-id="recommandations" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck" :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load" @refresh="refresh(['connectivity','instance','recommendations'])" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Recommandations Oracle</h2><p class="intro-sub">Recommandations consultatives (ADVISOR) - disponibilité selon privilèges</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Total</div><div class="sb-value info">{{ hasReal ? findings.length + recos.length : '—' }}</div></div></div></section>
    <div v-if="!hasReal" class="alert info panel"><i class="pi pi-info-circle"></i><div><strong>Données recommandations non disponibles</strong><p>{{ snap?.error ? String((snap.error as any).message || snap.error) : 'Lancez une actualisation. Les vues DBA_ADVISOR peuvent nécessiter des privilèges supplémentaires.' }}</p></div></div>
    <div v-if="warnings.length" class="alert warn panel"><i class="pi pi-exclamation-triangle"></i><div><strong>Collecte partielle</strong><p>{{ warnings.map((w:any)=>w.metric+': '+w.message).join(' | ') }}</p></div></div>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Findings</div></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? findings.length : '—' }}</div></div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Recommendations</div></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? recos.length : '—' }}</div></div></article>
    </div></section>
    <section class="perf-tabs panel"><div class="tab-bar" role="tablist"><button v-for="x in [{id:'plan',l:'Plan d\'action'},{id:'help',l:'Aide'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab">{{x.l}}</button></div><div class="tab-content">
      <div v-if="tab==='plan'" class="tab-pane">
        <article class="content-card" v-if="hasReal && (findings.length || recos.length)">
          <div v-if="findings.length" class="card-head"><h3>Findings (7 jours)</h3></div>
          <div class="reco-card" v-for="f in findings" :key="String(f.task_name)+String(f.message)"><div class="reco-top"><h3>{{f.task_name || 'ADVISOR'}}</h3><span class="badge">{{f.type || f.impact_type || 'info'}}</span></div><p>{{f.message}}</p></div>
          <div v-if="recos.length" class="card-head mt16"><h3>Recommendations</h3></div>
          <div class="reco-card" v-for="r in recos" :key="String(r.task_name)+String(r.rank)+String(r.type)"><div class="reco-top"><h3>{{r.task_name || 'ADVISOR'}}</h3><span class="badge">{{r.type || 'reco'}}</span></div><p>Rank: {{r.rank ?? '—'}} · Benefit: {{r.benefit ?? '—'}} {{r.benefit_type || ''}}</p></div>
        </article>
        <article class="content-card" v-else><div class="muted">{{ hasReal ? 'Aucune recommandation ADVISOR trouvée sur les 7 derniers jours.' : 'Aucune donnée collectée. Les vues DBA_ADVISOR peuvent être absentes ou nécessiter des privilèges.' }}</div></article>
      </div>
      <div v-else class="tab-pane"><SupervisionHelpGuide domain="recommendations" title="Guide des Recommandations" /></div>
    </div></section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card,.reco-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}
.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#fb923c,#f97316);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#f97316;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:120px}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-value{font-size:2rem;font-weight:700;color:#111827}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin:0 0 1rem}.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.alert.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}.alert p{margin:.2rem 0 0;font-size:.86rem}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-content{padding:1.5rem}
.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head h3{margin:0;font-size:1.2rem;color:#111827}
.reco-card{padding:1rem;margin-bottom:.75rem;background:#f9fafb}.reco-top{display:flex;justify-content:space-between;gap:1rem;align-items:center}.reco-top h3{margin:0;font-size:1rem;color:#111827}.reco-card p{margin:.35rem 0 0;font-size:.84rem;color:#4b5563}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700;background:#eff6ff;color:#2563eb}
.muted{color:#6b7280;font-size:.88rem}.mt16{margin-top:1rem}
@media (max-width:640px){.kpi-cards{grid-template-columns:1fr}.page-intro{flex-direction:column}}
</style>
