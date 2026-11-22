<script setup lang="ts">
import { computed, ref } from 'vue'
import Dialog from 'primevue/dialog'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import alertsData from '@/data/oracleAlerts.json'
const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab='overview'|'detail'|'actions'|'config'|'help'
const tab = ref<Tab>('overview')
const selected = ref<any|null>(null)
const viewMode = ref<'chrono'|'group'>('chrono')
type Alert = { code:string; sub:string; date:string; occ:number; sev:string; msg:string }
const alerts = alertsData as Alert[]
const filter = ref('all')
const filtered = computed(()=> filter.value==='all'?alerts:alerts.filter(a=>a.sub===filter.value))
const groups = computed(() => {
  const map = new Map<string, any>()
  for (const a of filtered.value) {
    const k = a.code + '||' + a.sub
    const g = map.get(k) || { code:a.code, sub:a.sub, sev:a.sev, occ:0, count:0, last:a.date, sample:a.msg }
    g.occ += a.occ; g.count += 1; if (a.date > g.last) { g.last = a.date; g.sample = a.msg }
    map.set(k,g)
  }
  return Array.from(map.values()).sort((a,b)=>b.occ-a.occ)
})
</script>
<template>
  <SupervisionDetailShell active-id="alertes-oracle" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Alertes Oracle</h2><p class="intro-sub">Surveillance des erreurs et alertes instance Oracle</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Score des Alertes</div><div class="sb-value">97%</div></div></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Période d'analyse</div><span class="kpi-tag info">24h</span></div><div class="kpi-main-row"><div class="kpi-value sm">24h</div><div class="kpi-icon-box slate"><i class="pi pi-clock"></i></div></div><div class="kpi-sub">Fenêtre glissante</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Total alertes</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value">6</div><div class="kpi-icon-box slate"><i class="pi pi-bell"></i></div></div><div class="kpi-sub">Groupes affichés</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Alertes critiques</div><span class="kpi-tag good">RAS</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box green"><i class="pi pi-check-circle"></i></div></div><div class="kpi-sub">Aucune critique</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Warnings/info</div><span class="kpi-tag warn">Info</span></div><div class="kpi-main-row"><div class="kpi-value">6</div><div class="kpi-icon-box amber"><i class="pi pi-info-circle"></i></div></div><div class="kpi-sub">Sévérité prioritaire: info</div></article>
    </div></section>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble'},{id:'detail',l:'Analyse détaillée',i:'pi-search'},{id:'actions',l:'Actions Recommandées',i:'pi-bolt'},{id:'config',l:'Configuration',i:'pi-cog'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <div class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Diagnostic alertes</strong><p>Posture saine — 12 alerte(s) d'information uniquement sur les 24 dernières heures. Aucune intervention requise. Aucune alerte critique sur la période.</p></div></div>
          <div class="period-strip"><span class="ps-label">Période d'analyse</span><span class="chip active">24h</span><span class="chip">7j</span><span class="chip">30j</span><span class="muted">Sur 617 occurrences brutes</span></div>
          <div class="two-col">
            <article class="content-card"><div class="card-head"><h3>Alertes récentes 12/12</h3></div><div class="list"><button v-for="a in alerts" :key="a.sub+a.date" type="button" class="list-btn" @click="selected=a"><span><strong>{{a.code}} · {{a.sub}}</strong><small>{{a.date}} · {{a.msg}}</small></span><span class="badge info">Info</span></button></div></article>
            <article class="content-card"><div class="card-head"><h3>Codes observés (Top 6)</h3><p>Trié par impact (sévérité × occurrences brutes)</p></div><div class="list"><div class="list-item" v-for="(a,i) in alerts" :key="i"><span>{{i+1}}. {{a.code}} · {{a.sub}}</span><strong>{{a.occ}} occ. ({{i===0?'98%':i===1?'1.1%':i===2?'0.5%':'0.2%'}}) {{i<3? (i===0?'3 alertes uniques':'1 alerte unique') : '1 alerte unique'}}</strong></div></div><div class="muted mt12">Périmètre : V$DIAG_ALERT_EXT (vue dynamique Oracle native), période les 24 dernières heures. Aucune licence Diagnostic Pack requise.</div></article>
          </div>
        </div>
        <div v-else-if="tab==='detail'" class="tab-pane">
          <article class="content-card"><div class="card-head row"><div><h3>Analyse détaillée des alertes</h3><p>Sévérité prioritaire : 12 alertes d'information</p></div><select class="search" v-model="filter"><option value="all">Tous les codes Oracle (12)</option><option v-for="a in alerts" :key="a.sub" :value="a.sub">{{a.sub}}</option></select></div>
            <div class="view-toggle">
              <button type="button" class="chip" :class="{active:viewMode==='chrono'}" @click="viewMode='chrono'">Vue chronologique</button>
              <button type="button" class="chip" :class="{active:viewMode==='group'}" @click="viewMode='group'">Vue groupée</button>
              <span class="muted">{{ filtered.length }} alertes uniques affichées · {{ groups.length }} groupes affichés</span>
            </div>
            <div v-if="viewMode==='chrono'" class="table-wrap"><table class="data-table"><thead><tr><th>Code</th><th>Sous-catégorie</th><th>Date</th><th>Occ.</th><th>Message</th></tr></thead><tbody><tr v-for="a in filtered" :key="a.sub+a.date+a.msg" class="clickable" @click="selected=a"><td><span class="badge info">{{a.code}}</span></td><td>{{a.sub}}</td><td>{{a.date}}</td><td>{{a.occ}}</td><td class="msg">{{a.msg}}</td></tr></tbody></table></div>
            <div v-else class="table-wrap"><table class="data-table"><thead><tr><th>Code</th><th>Sous-catégorie</th><th>Groupes/alertes</th><th>Occurrences</th><th>Dernière date</th><th>Échantillon</th></tr></thead><tbody><tr v-for="g in groups" :key="g.code+g.sub" class="clickable" @click="selected={...g,date:g.last,msg:g.sample}"><td><span class="badge info">{{g.code}}</span></td><td>{{g.sub}}</td><td>{{g.count}}</td><td>{{g.occ}}</td><td>{{g.last}}</td><td class="msg">{{g.sample}}</td></tr></tbody></table></div>
          </article>
        </div>
        <div v-else-if="tab==='actions'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Actions recommandées</h3><p>0 action identifiée sur 12 groupes · 24 dernières heures</p></div><div class="empty-panel"><i class="pi pi-check-circle"></i><p>Aucune action spécifique requise. Aucune erreur Oracle nécessitant une intervention sur la période sélectionnée.</p></div><div class="tip-box mt16"><strong>Conseil :</strong> Consultez l'onglet Analyse détaillée pour explorer les alertes et comprendre leur contexte.</div></article></div>
        <div v-else-if="tab==='config'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Configuration du module Alertes</h3><p>Source : V$DIAG_ALERT_EXT · Instance: FREE</p></div><div class="kv-grid two"><div class="kv"><span>Chemin complet</span><strong>/opt/oracle/diag/rdbms/free/FREE/trace/alert_free.log</strong></div><div class="kv"><span>Nom du fichier</span><strong>alert_free.log</strong></div><div class="kv"><span>Plateforme détectée</span><strong>Linux/Unix</strong></div><div class="kv"><span>Méthode de détection</span><strong>V$DIAG_INFO (Diag Alert)</strong></div></div><h4 class="sub-title">Filtres et seuils par défaut</h4><div class="kv-grid two"><div class="kv"><span>Période défaut</span><strong>24 dernières heures</strong></div><div class="kv"><span>Sévérités générant actions</span><strong>Critique, Avertissement</strong></div></div></article></div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="oracle_alerts" title="Guide des Alertes Oracle" /></div>
      </div>
    </section>
    <Dialog v-model:visible="selected" modal :header="selected ? `${selected.code} · ${selected.sub}` : 'Alerte'" :style="{width:'min(760px,95vw)'}"><div v-if="selected"><div class="kv-grid two"><div class="kv"><span>Date</span><strong>{{selected.date}}</strong></div><div class="kv"><span>Occurrences</span><strong>{{selected.occ}}</strong></div></div><div class="msg-box mt12">{{selected.msg}}</div></div></Dialog>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#f97316,#ea580c);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.tone-green{background:linear-gradient(180deg,#f3fbf5,#eaf7ee);border-color:#cfe3d2}.kpi-card.tone-amber{background:linear-gradient(180deg,#fffdf5,#fff7ed);border-color:#fde68a}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.good{background:rgba(255,255,255,.75);color:#15803d}.kpi-tag.warn{background:rgba(255,255,255,.75);color:#b45309}.kpi-tag.info{background:rgba(255,255,255,.75);color:#475569}.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.5rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.green{color:#22c55e}.kpi-icon-box.amber{color:#d97706}.kpi-icon-box.slate{color:#64748b}.kpi-sub{font-size:.82rem;color:#6b7280}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #bbf7d0;background:#f0fdf4;color:#166534;margin-bottom:1rem}.alert p{margin:.2rem 0 0;font-size:.86rem}.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
.list{display:flex;flex-direction:column;gap:.5rem}.list-btn,.list-item{display:flex;justify-content:space-between;gap:1rem;align-items:center;padding:.8rem 1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.list-btn{cursor:pointer;text-align:left;width:100%}.list-btn:hover{background:#fff}.list-btn strong{display:block;color:#111827;font-size:.86rem}.list-btn small{display:block;color:#6b7280;font-size:.75rem;margin-top:.15rem}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.info{background:#eff6ff;color:#2563eb}.search{height:38px;border:1px solid #d1d5db;border-radius:.5rem;padding:0 .75rem;font-size:.88rem;min-width:260px}
.table-wrap{overflow:auto}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;vertical-align:top}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb}.data-table tr.clickable{cursor:pointer}.data-table tr.clickable:hover{background:#f9fafb}.msg{max-width:420px;color:#4b5563;font-size:.8rem}
.empty-panel{min-height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;color:#9ca3af;border:1px dashed #e5e7eb;border-radius:.6rem;background:#fafafa}.empty-panel i{font-size:1.8rem;color:#22c55e}.empty-panel p{margin:0;font-size:.86rem;color:#6b7280}
.kv-grid{display:grid;gap:.75rem}.kv-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem}.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}.kv strong{font-size:.84rem;color:#111827;word-break:break-word}
.sub-title{margin:1.25rem 0 .65rem;font-size:.88rem;color:#374151;font-weight:700}.mt12{margin-top:.75rem}.msg-box{padding:1rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.6rem;font-size:.84rem;color:#374151;line-height:1.6}.gbody{font-size:.88rem;color:#4b5563;line-height:1.65}.gbody p{margin:0}
.period-strip,.view-toggle{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin-bottom:1rem;font-size:.84rem;color:#374151}.ps-label{font-weight:700;color:#374151}.chip{padding:.25rem .65rem;border:1px solid #d1d5db;border-radius:999px;background:#fff;color:#4b5563;font-size:.78rem;cursor:pointer}.chip.active{background:#fff7ed;border-color:#fdba74;color:#c2410c;font-weight:700}.tip-box{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;font-size:.84rem;color:#4b5563}.mt16{margin-top:1rem}
@media (max-width:1200px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:900px){.two-col{grid-template-columns:1fr}}@media (max-width:640px){.kpi-cards,.kv-grid.two{grid-template-columns:1fr}.page-intro{flex-direction:column}.search{min-width:0;width:100%}}
</style>