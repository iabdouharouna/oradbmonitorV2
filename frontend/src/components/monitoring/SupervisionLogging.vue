<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav, domainSnapshot, dbVersion, uptimeLabel } = d
type Tab = 'overview'|'archivelog'|'redo'|'help'
const tab = ref<Tab>('overview')

const snap = computed(() => domainSnapshot('logging'))
const hasReal = computed(() => snap.value?.status === 'success' || snap.value?.status === 'partial')
const payload = computed(() => (snap.value?.payload as any) || {})
const db = computed(() => payload.value.database || {})
const redo = computed(() => (payload.value.redo as any[] || []))
const redoMembers = computed(() => (payload.value.redo_members as any[] || []))
const arch = computed(() => payload.value.archived_log_stats || {})
const fra = computed(() => payload.value.fra || {})
const switches24h = computed(() => payload.value.switches_24h ?? null)
const warnings = computed(() => (payload.value.warnings as any[] || []))
</script>
<template>
  <SupervisionDetailShell active-id="journalisation" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck" :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load" @refresh="refresh(['connectivity','instance','storage','logging'])" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Journalisation Oracle</h2><p class="intro-sub">Analyse des mécanismes de journalisation et résilience</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Mode log</div><div class="sb-value" :class="{warn: db.log_mode && db.log_mode !== 'ARCHIVELOG'}">{{ hasReal ? (db.log_mode || '—') : '—' }}</div></div></div></section>
    <div v-if="!hasReal" class="alert info panel"><i class="pi pi-info-circle"></i><div><strong>Données journalisation non collectées</strong><p>{{ snap?.error ? String((snap.error as any).message || snap.error) : 'Lancez une actualisation.' }}</p></div></div>
    <div v-if="warnings.length" class="alert warn panel"><i class="pi pi-exclamation-triangle"></i><div><strong>Collecte partielle</strong><p>{{ warnings.map((w:any)=>w.metric+': '+w.message).join(' | ') }}</p></div></div>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Mode Archivelog</div></div><div class="kpi-main-row"><div class="kpi-value sm">{{ hasReal ? (db.log_mode || '—') : '—' }}</div></div><div class="kpi-sub">{{ db.open_mode || '' }}</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Groupes REDO</div></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? redo.length : '—' }}</div></div><div class="kpi-sub">{{ hasReal ? redoMembers.length + ' membres' : '' }}</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Switches 24h</div></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? (switches24h ?? '—') : '—' }}</div></div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">FRA utilisée</div></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal && fra.used_pct != null ? fra.used_pct + '%' : '—' }}</div></div><div class="kpi-sub">{{ fra.used_gb != null ? fra.used_gb + ' / ' + fra.limit_gb + ' GB' : '' }}</div></article>
    </div></section>
    <section class="perf-tabs panel"><div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble'},{id:'archivelog',l:'ARCHIVELOG'},{id:'redo',l:'REDO LOG'},{id:'help',l:'Aide'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab">{{x.l}}</button></div><div class="tab-content">
      <div v-if="tab==='overview'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Résumé</h3></div><div v-if="hasReal" class="kv-grid four"><div class="kv"><span>Log mode</span><strong>{{db.log_mode||'—'}}</strong></div><div class="kv"><span>Database role</span><strong>{{db.database_role||'—'}}</strong></div><div class="kv"><span>Archives (non supprimées)</span><strong>{{arch.archived_count ?? '—'}}</strong></div><div class="kv"><span>Dernière archive</span><strong>{{arch.last_completion_time || '—'}}</strong></div></div><div v-else class="muted">Aucune donnée collectée.</div></article></div>
      <div v-else-if="tab==='archivelog'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>ARCHIVELOG / FRA</h3></div><div v-if="hasReal" class="kv-grid four"><div class="kv"><span>Archives</span><strong>{{arch.archived_count ?? '—'}}</strong></div><div class="kv"><span>Taille moy.</span><strong>{{arch.avg_mb != null ? arch.avg_mb+' MB' : '—'}}</strong></div><div class="kv"><span>Total</span><strong>{{arch.total_gb != null ? arch.total_gb+' GB' : '—'}}</strong></div><div class="kv"><span>FRA</span><strong>{{fra.name || '—'}}</strong></div></div><div v-else class="muted">Aucune donnée collectée.</div></article></div>
      <div v-else-if="tab==='redo'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Groupes REDO</h3></div><div v-if="hasReal" class="table-wrap"><table class="data-table"><thead><tr><th>Group</th><th>Thread</th><th>Seq</th><th>MB</th><th>Members</th><th>Status</th><th>Archived</th></tr></thead><tbody><tr v-for="r in redo" :key="String(r['group#'])"><td>{{r['group#']}}</td><td>{{r['thread#']}}</td><td>{{r['sequence#']}}</td><td>{{r.size_mb}}</td><td>{{r.members}}</td><td>{{r.status}}</td><td>{{r.archived}}</td></tr></tbody></table></div><div v-else class="muted">Aucune donnée collectée.</div><div v-if="redoMembers.length" class="table-wrap mt16"><table class="data-table"><thead><tr><th>Group</th><th>Member</th><th>Status</th></tr></thead><tbody><tr v-for="m in redoMembers" :key="m['group#']+'-'+m.member"><td>{{m['group#']}}</td><td>{{m.member}}</td><td>{{m.status||'—'}}</td></tr></tbody></table></div></article></div>
      <div v-else class="tab-pane"><SupervisionHelpGuide domain="logging" title="Guide de la Journalisation Oracle" /></div>
    </div></section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}
.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#fbbf24,#f59e0b);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:2rem;font-weight:800;color:#16a34a;line-height:1}.sb-value.warn{color:#d97706}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:120px}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}
.kpi-top{margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05}.kpi-value.sm{font-size:1.35rem}.kpi-sub{font-size:.82rem;color:#6b7280;margin-top:.35rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin:0 0 1rem}.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.alert.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}.alert p{margin:.2rem 0 0;font-size:.86rem}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-content{padding:1.5rem}
.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head h3{margin:0;font-size:1.2rem;color:#111827}
.kv-grid{display:grid;gap:.75rem}.kv-grid.four{grid-template-columns:repeat(4,minmax(0,1fr))}.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem}.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}.kv strong{font-size:.88rem;color:#111827}
.table-wrap{overflow:auto}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb}
.muted{color:#6b7280;font-size:.88rem}.mt16{margin-top:1rem}
@media (max-width:1200px){.kpi-cards,.kv-grid.four{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:640px){.kpi-cards,.kv-grid.four{grid-template-columns:1fr}.page-intro{flex-direction:column}}
</style>
