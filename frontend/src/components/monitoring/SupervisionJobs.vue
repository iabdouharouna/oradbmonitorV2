<script setup lang="ts">
import { ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab='overview'|'timeline'|'analysis'|'all'|'help'
const tab = ref<Tab>('overview')
const allFilter = ref('all')
const allJobs = [
  {
    "name": "BSLN_MAINTAIN_STATS_JOB",
    "owner": "SYS",
    "type": "Oracle interne",
    "cls": "DEFAULT_JOB_CLASS",
    "state": "Planifié",
    "next": "À la demande",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "CACHE_MAINT_JOB$$",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "DEFAULT_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "CLEANUP_NON_EXIST_OBJ",
    "owner": "SYS",
    "type": "PLSQL_BLOCK",
    "cls": "SCHED$_LOG_ON_ERRORS_CLASS",
    "state": "Planifié",
    "next": "À la demande",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "CLEANUP_ONLINE_IND_BUILD",
    "owner": "SYS",
    "type": "PLSQL_BLOCK",
    "cls": "SCHED$_LOG_ON_ERRORS_CLASS",
    "state": "Planifié",
    "next": "À la demande",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "CLEANUP_ONLINE_PMO",
    "owner": "SYS",
    "type": "PLSQL_BLOCK",
    "cls": "SCHED$_LOG_ON_ERRORS_CLASS",
    "state": "Planifié",
    "next": "À la demande",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "CLEANUP_TAB_IOT_PMO",
    "owner": "SYS",
    "type": "PLSQL_BLOCK",
    "cls": "SCHED$_LOG_ON_ERRORS_CLASS",
    "state": "Planifié",
    "next": "À la demande",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "CLEANUP_TOBE_DROPPED_IDX",
    "owner": "SYS",
    "type": "PLSQL_BLOCK",
    "cls": "SCHED$_LOG_ON_ERRORS_CLASS",
    "state": "Planifié",
    "next": "À la demande",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "CLEANUP_TRANSIENT_PKG",
    "owner": "SYS",
    "type": "PLSQL_BLOCK",
    "cls": "SCHED$_LOG_ON_ERRORS_CLASS",
    "state": "Planifié",
    "next": "À la demande",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "CLEANUP_TRANSIENT_TYPE",
    "owner": "SYS",
    "type": "PLSQL_BLOCK",
    "cls": "SCHED$_LOG_ON_ERRORS_CLASS",
    "state": "Planifié",
    "next": "À la demande",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "FILE_WATCHER",
    "owner": "SYS",
    "type": "Oracle interne",
    "cls": "SCHED$_LOG_ON_ERRORS_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "HM_CREATE_OFFLINE_DICTIONARY",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "DEFAULT_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "LOAD_OPATCH_INVENTORY",
    "owner": "SYS",
    "type": "PLSQL_BLOCK",
    "cls": "DEFAULT_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "OBJNUM_REUSE_MAINTAIN_JOB$$",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "DEFAULT_JOB_CLASS",
    "state": "Planifié",
    "next": "Planification interne",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "ORA$_ATSK_ADVPURGE",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "ORA$AUTOTASK_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "ORA$_ATSK_AUTOSTS",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "ORA$AUTOTASK_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "ORA$_ATSK_EVTPRG",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "ORA$AUTOTASK_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "ORA$_ATSK_IVFIBGGENT",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "ORA$AUTOTASK_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "ORA$_ATSK_IVFIBGSCHT",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "ORA$AUTOTASK_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "ORA$_ATSK_SMPURGE",
    "owner": "SYS",
    "type": "STORED_PROCEDURE",
    "cls": "ORA$AUTOTASK_JOB_CLASS",
    "state": "Désactivé",
    "next": "Désactivé",
    "dur": "-",
    "fail": 0
  },
  {
    "name": "ORA$AUTOTASK_CLEAN",
    "owner": "SYS",
    "type": "Oracle interne",
    "cls": "ORA$AUTOTASK_JOB_CLASS",
    "state": "Planifié",
    "next": "Planification interne",
    "dur": "-",
    "fail": 0
  }
]
</script>
<template>
  <SupervisionDetailShell active-id="jobs" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Jobs Oracle planifiés</h2><p class="intro-sub">Gestion et supervision des tâches automatisées</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Score des Jobs</div><div class="sb-value">100%</div></div></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Jobs applicatifs</div><span class="kpi-tag info">0</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box slate"><i class="pi pi-briefcase"></i></div></div><div class="kpi-sub">Source : DBA_SCHEDULER_JOBS (hors système) — + 24 jobs système (onglet Avancé)</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Actifs</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box slate"><i class="pi pi-play"></i></div></div><div class="kpi-sub">Aucun job applicatif</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">En échec</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box slate"><i class="pi pi-times-circle"></i></div></div><div class="kpi-sub">Aucun échec actuellement</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Taux succès</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value sm">N/A</div><div class="kpi-icon-box slate"><i class="pi pi-chart-line"></i></div></div><div class="kpi-sub">Aucune exécution sur 7 jours</div></article>
    </div></section>
    <div class="info-strip panel"><i class="pi pi-info-circle"></i><span>Cet écran affiche uniquement les jobs applicatifs. 24 jobs système détectés → <button class="link-inline" @click="tab='all'">Onglet Avancé</button></span></div>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble',i:'pi-chart-pie'},{id:'timeline',l:'Chronologie',i:'pi-history'},{id:'analysis',l:'Analyse',i:'pi-chart-bar'},{id:'all',l:'Avancé',i:'pi-list'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <article class="content-card"><div class="empty-big"><i class="pi pi-calendar"></i><h3>Aucun job applicatif configuré</h3><p>Cette base ne contient aucun job planifié hors système (SYS/SYSTEM). Les jobs système sont visibles dans l'onglet Avancé.</p></div>
            <h4 class="sub-title">Tous les jobs <span class="count-pill">0 jobs</span></h4>
            <div class="empty-panel"><p><strong>Aucun job configuré</strong><br/>Aucun job planifié n'a été trouvé (hors comptes système)</p></div>
            <div class="alert info mt16"><i class="pi pi-info-circle"></i><div><strong>Information</strong><p>Consultez l'onglet <button class="link-inline" @click="tab='all'">Avancé</button> pour voir les jobs système. 24 jobs système détectés dans cette base.</p></div></div>
            <div class="tip-box"><strong>Astuce :</strong> Les jobs Oracle automatisent les tâches critiques (sauvegardes, statistiques, purges). Un job SCHEDULED est planifié, RUNNING est en cours d'exécution, BROKEN a été désactivé par Oracle après échecs répétés — il ne redémarrera jamais seul.</div>
            <div class="muted mt12">Source : DBA_SCHEDULER_JOBS + DBA_SCHEDULER_JOB_RUN_DETAILS — Jobs applicatifs (hors comptes système)</div>
          </article>
        </div>
        <div v-else-if="tab==='timeline'" class="tab-pane">
          <article class="content-card"><div class="card-head"><h3>Chronologie</h3><p>Exécutions récentes des jobs</p></div><div class="empty-panel"><i class="pi pi-history"></i><p>Aucun job configuré dans cette base de données.</p></div></article>
        </div>
        <div v-else-if="tab==='analysis'" class="tab-pane">
          <article class="content-card"><div class="card-head"><h3>Classement par durée d'exécution</h3><p>Top 10 des jobs les plus longs — durée moyenne sur 7 jours (source : DBA_SCHEDULER_JOB_RUN_DETAILS)</p></div><div class="empty-panel"><p>Aucune durée d'exécution enregistrée sur les 7 derniers jours</p></div></article>
          <article class="content-card mt16"><div class="card-head"><h3>Échecs par job</h3><p>Historique des 7 derniers jours</p></div><div class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Aucun échec détecté sur les 7 derniers jours</strong></div></div></article>
          <article class="content-card mt16"><div class="card-head"><h3>Jobs à surveiller</h3><p>État courant — échecs, retards, BROKEN</p></div><div class="empty-panel"><p>Aucun job problématique</p></div></article>
          <article class="content-card mt16"><div class="card-head"><h3>Distribution horaire des exécutions</h3><p>Nombre d'exécutions par tranche horaire sur 7 jours</p></div><div class="empty-panel"><p>Aucun historique disponible</p></div></article>
          <article class="content-card mt16"><div class="card-head"><h3>Recommandations</h3></div><div class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Aucun job applicatif</strong><p>Cette base ne contient aucun job planifié à superviser</p></div></div></article>
        </div>
        <div v-else-if="tab==='all'" class="tab-pane">
          <article class="content-card"><div class="card-head row"><div><h3>Vue exhaustive — Tous les jobs Oracle</h3><p>Système + applicatifs. Source : DBA_SCHEDULER_JOBS, V$PARAMETER.</p></div><div class="muted">Capacité 0 / 4</div></div>
            <div class="sum-strip"><span><strong>24 jobs</strong> : 0 applicatifs · 24 système</span><span>12 actifs · 12 désactivés</span></div>
            <div class="filters"><button v-for="f in [['all','Tous'],['active','Actifs'],['disabled','Désactivés'],['failed','Avec échecs']]" :key="f[0]" type="button" :class="['filter-btn',{active:allFilter===f[0]}]" @click="allFilter=f[0]">{{f[1]}}</button></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Nom du job</th><th>Propriétaire</th><th>Type</th><th>Classe</th><th>État</th><th>Prochaine exécution</th><th>Durée moy.</th><th>Échecs</th></tr></thead><tbody>
              <tr v-for="j in allJobs.filter(j=>allFilter==='all' || (allFilter==='disabled'&&j.state==='Désactivé') || (allFilter==='active'&&j.state!=='Désactivé') || (allFilter==='failed'&&j.fail>0))" :key="j.name"><td><strong>{{j.name}}</strong></td><td>{{j.owner}}</td><td>{{j.type}}</td><td>{{j.cls}}</td><td><span class="badge" :class="j.state==='Désactivé'?'warn':'info'">{{j.state}}</span></td><td>{{j.next}}</td><td>{{j.dur}}</td><td>{{j.fail}}</td></tr>
            </tbody></table></div>
            <div class="muted mt12">Affichage 1-{{Math.min(allJobs.length,24)}} sur {{allJobs.length}} jobs</div>
          </article>
        </div>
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