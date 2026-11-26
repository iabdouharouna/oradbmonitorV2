<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav, domainSnapshot, dbVersion, uptimeLabel } = d
type Tab = 'overview'|'jobs'|'help'
const tab = ref<Tab>('overview')
const snap = computed(() => domainSnapshot('jobs'))
const hasReal = computed(() => snap.value?.status === 'success')
const payload = computed(() => (snap.value?.payload as any) || {})
const summary = computed(() => payload.value.summary || {})
const jobs = computed(() => (payload.value.jobs as any[] || []))
</script>
<template>
  <SupervisionDetailShell active-id="jobs" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck" :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load" @refresh="refresh(['connectivity','instance','jobs'])" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Jobs Oracle Scheduler</h2><p class="intro-sub">Suivi des jobs DBA_SCHEDULER_JOBS</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Jobs en échec</div><div class="sb-value" :class="(summary.broken_jobs||0)+(summary.failed_jobs||0)>0?'bad':'ok'">{{ hasReal ? (Number(summary.broken_jobs||0)+Number(summary.failed_jobs||0)) : '—' }}</div></div></div></section>
    <div v-if="!hasReal" class="alert info panel" style="margin-bottom:1rem"><i class="pi pi-info-circle"></i><div><strong>Données jobs non collectées</strong><p>{{ snap?.error ? String((snap.error as any).message || snap.error) : 'Lancez une actualisation.' }}</p></div></div>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Total jobs</div><span class="kpi-tag info">Réel</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? summary.total_jobs : '—' }}</div><div class="kpi-icon-box slate"><i class="pi pi-calendar"></i></div></div><div class="kpi-sub">hors owners système</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Activés</div><span class="kpi-tag good">Réel</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? summary.enabled_jobs : '—' }}</div><div class="kpi-icon-box green"><i class="pi pi-check-circle"></i></div></div><div class="kpi-sub">enabled=TRUE</div></article>
      <article class="kpi-card" :class="(summary.broken_jobs||0)>0?'tone-red':'tone-green'"><div class="kpi-top"><div class="kpi-label">Broken</div><span class="kpi-tag" :class="(summary.broken_jobs||0)>0?'danger':'good'">Réel</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? summary.broken_jobs : '—' }}</div><div class="kpi-icon-box" :class="(summary.broken_jobs||0)>0?'red':'green'"><i class="pi pi-exclamation-triangle"></i></div></div><div class="kpi-sub">état BROKEN</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">En cours</div><span class="kpi-tag info">Réel</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? summary.running_jobs : '—' }}</div><div class="kpi-icon-box slate"><i class="pi pi-play"></i></div></div><div class="kpi-sub">état RUNNING</div></article>
    </div></section>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble',i:'pi-chart-pie'},{id:'jobs',l:'Jobs',i:'pi-list'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Résumé</h3><p>Dernière collecte: {{ fmtRelative(snap?.collected_at as string) }}</p></div>
          <div v-if="hasReal" class="kv-grid two"><div class="kv"><span>Total</span><strong>{{summary.total_jobs}}</strong></div><div class="kv"><span>Enabled</span><strong>{{summary.enabled_jobs}}</strong></div><div class="kv"><span>Running</span><strong>{{summary.running_jobs}}</strong></div><div class="kv"><span>Broken</span><strong>{{summary.broken_jobs}}</strong></div><div class="kv"><span>Failed</span><strong>{{summary.failed_jobs}}</strong></div></div>
          <div v-else class="muted">Aucune donnée collectée.</div>
        </article></div>
        <div v-else-if="tab==='jobs'" class="tab-pane"><article class="content-card"><div class="card-head row"><div><h3>Jobs scheduler</h3><p>{{ jobs.length }} job(s)</p></div></div>
          <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>
          <div v-else class="table-wrap"><table class="data-table"><thead><tr><th>Owner</th><th>Job</th><th>Type</th><th>Enabled</th><th>State</th><th>Last start</th><th>Next run</th><th>Failures</th></tr></thead><tbody>
            <tr v-for="j in jobs" :key="j.owner+j.job_name"><td>{{j.owner}}</td><td><strong>{{j.job_name}}</strong></td><td>{{j.job_type}}</td><td>{{j.enabled}}</td><td><span class="badge" :class="['BROKEN','FAILED'].includes(j.state)?'danger':'good'">{{j.state}}</span></td><td>{{j.last_start_date||'—'}}</td><td>{{j.next_run_date||'—'}}</td><td>{{j.failure_count}}</td></tr>
          </tbody></table></div>
        </article></div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="jobs" title="Guide des Jobs Oracle" /></div>
      </div>
    </section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}
.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#34d399,#10b981);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.intro-right{display:flex;align-items:center}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:linear-gradient(180deg,#f8fafc,#eef2f6);min-height:140px}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600;background:rgba(255,255,255,.75);color:#475569}
.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.5rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center;color:#64748b}.kpi-icon-box i{font-size:1.5rem}.kpi-sub{font-size:.82rem;color:#6b7280}
.info-strip{display:flex;gap:.6rem;align-items:center;padding:.8rem 1rem;color:#1e40af;background:#eff6ff;border-color:#bfdbfe;margin-bottom:1rem;font-size:.86rem}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}
.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.empty-big{text-align:center;padding:1.5rem 1rem}.empty-big i{font-size:2.5rem;color:#9ca3af}.empty-big h3{margin:.75rem 0 .5rem;color:#374151}.empty-big p{max-width:760px;margin:0 auto;color:#6b7280;line-height:1.6}
.empty-panel{min-height:110px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;color:#9ca3af;border:1px dashed #e5e7eb;border-radius:.6rem;background:#fafafa;text-align:center;padding:1rem}.empty-panel i{font-size:1.6rem;color:#22c55e}.empty-panel p{margin:0;font-size:.86rem;color:#6b7280}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid}.alert.ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.alert p{margin:.2rem 0 0;font-size:.86rem;line-height:1.5}
.sub-title{margin:1.25rem 0 .65rem;font-size:.88rem;color:#374151;font-weight:700}.count-pill{display:inline-flex;align-items:center;justify-content:center;padding:0 .45rem;height:22px;border-radius:999px;background:#f3f4f6;color:#6b7280;font-size:.75rem;margin-left:.35rem}
.tip-box{margin-top:1rem;padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;font-size:.84rem;color:#4b5563;line-height:1.6}
.sum-strip{display:flex;justify-content:space-between;gap:1rem;padding:.75rem 1rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.6rem;margin-bottom:1rem;font-size:.84rem;color:#374151}
.filters{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}.filter-btn{padding:.45rem .8rem;border:1px solid #d1d5db;background:#fff;border-radius:.5rem;font-size:.82rem;color:#4b5563;cursor:pointer}.filter-btn.active{background:#fff7ed;border-color:#fdba74;color:#c2410c;font-weight:700}
.table-wrap{overflow:auto}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;white-space:nowrap}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.info{background:#eff6ff;color:#2563eb}.badge.warn{background:#fffbeb;color:#b45309}
.link-inline{background:none;border:0;color:#2563eb;font-weight:600;padding:0;cursor:pointer;text-decoration:underline}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center}
.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px;background:#ecfdf5;color:#15803d}.gbody{padding:1rem}.glossary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gterm{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb}.gterm dt{font-weight:700;color:#1f2937;font-size:.84rem;margin-bottom:.2rem}.gterm dd{margin:0;color:#6b7280;font-size:.8rem;line-height:1.5}
.muted{color:#6b7280;font-size:.82rem}.mt12{margin-top:.75rem}.mt16{margin-top:1rem}
@media (max-width:1200px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.toc-grid,.glossary{grid-template-columns:1fr}}
@media (max-width:640px){.kpi-cards{grid-template-columns:1fr}.page-intro{flex-direction:column}}
</style>