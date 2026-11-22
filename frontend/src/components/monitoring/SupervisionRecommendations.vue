<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import domainsData from '@/data/recoDomains.json'
import badgesData from '@/data/recoBadges.json'
const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab='plan'|'domain'|'help'
const tab = ref<Tab>('plan')
const filter = ref('all')
const recos = [
  {sev:'high',label:'Prioritaire',title:'Complexité des mots de passe désactivée',domain:'Sécurité',desc:'Activer la fonction de vérification de complexité des mots de passe (PASSWORD_VERIFY_FUNCTION).'},
  {sev:'high',label:'Prioritaire',title:'Aucune sauvegarde RMAN détectée — Recommandé',domain:'Sauvegardes',desc:'Mettre en place une politique RMAN complète et testée.'},
  {sev:'high',label:'Prioritaire',title:'Sauvegarde des archive logs à configurer',domain:'Sauvegardes',desc:'Planifier BACKUP ARCHIVELOG ALL DELETE INPUT pour sécuriser le RPO.'},
  {sev:'high',label:'Prioritaire',title:'Tablespace système SYSAUX à 87.5% — situation à haut risque',domain:'Capacité',desc:'Surveiller la croissance, vérifier autoextend/MAXSIZE et planifier extension.'},
  {sev:'high',label:'Prioritaire',title:'AUTOBACKUP Controlfile désactivé',domain:'Sauvegardes',desc:'Configurer CONTROLFILE AUTOBACKUP ON dans RMAN.'},
  {sev:'high',label:'Prioritaire',title:'Audit Oracle désactivé',domain:'Sécurité',desc:'Activer AUDIT_TRAIL et auditer les opérations sensibles.'},
  {sev:'medium',label:'À planifier',title:'Configuration REDO non optimale (Oracle MAA)',domain:'Journalisation',desc:'Mettre en place le multiplexage des groupes REDO selon recommandations MAA.'},
  {sev:'medium',label:'À planifier',title:'Redondance des control files insuffisante',domain:'Fichiers',desc:'Ajouter des copies de control file sur disques distincts (≥3 recommandé).'},
  {sev:'medium',label:'À planifier',title:'REDO LOG non multiplexés',domain:'Journalisation',desc:'Ajouter un membre miroir par groupe REDO sur un disque séparé.'},
  {sev:'medium',label:'À planifier',title:'Améliorer la réutilisation du code SQL',domain:'Performance',desc:'Réduire le hard parsing en utilisant des bind variables.'},
  {sev:'medium',label:'À planifier',title:'Recompiler les objets applicatifs invalides',domain:'Objets',desc:'Programmer la recompilation UTL_RECOMP en fenêtre de maintenance.'},
  {sev:'medium',label:'À planifier',title:'Collecter les statistiques Oracle manquantes',domain:'Objets',desc:'Planifier DBMS_STATS.GATHER_SCHEMA_STATS en heures creuses.'},
  {sev:'watch',label:'Surveillance',title:'Optimiser la rétention UNDO',domain:'Journalisation',desc:'Augmenter UNDO_RETENTION à 1800s pour protéger les requêtes longues.'},
  {sev:'watch',label:'Surveillance',title:'2 usages système Oracle observés',domain:'Licences',desc:'Vérifier contractuellement les usages système détectés.'},
  {sev:'watch',label:'Surveillance',title:'6 options payantes présentes dans V$OPTION',domain:'Licences',desc:'Valider contractuellement la présence des options détectées.'},
  {sev:'watch',label:'Surveillance',title:'Infrastructure détectée : 8 cœurs / 1 socket',domain:'Licences',desc:"Confirmer l'alignement avec le contrat Oracle."},
  {sev:'watch',label:'Surveillance',title:'Management Packs configurés : Diagnostics Pack + Tuning Pack',domain:'Licences',desc:'Vérifier CONTROL_MANAGEMENT_PACK_ACCESS et droits de licence.'},
  {sev:'watch',label:'Surveillance',title:'Usage observé : Oracle Multitenant',domain:'Licences',desc:"Confirmer l'usage Multitenant avec l'équipe licence/contrat."},
  {sev:'watch',label:'Surveillance',title:'Tablespace système SYSTEM saturé à 99.21%',domain:'Capacité',desc:'Surveiller la croissance et planifier extension préventive malgré autoextend.'},
]
const filtered = computed(() => filter.value==='all' ? recos : recos.filter(r=>r.sev===filter.value))
const domainRows = computed(() => (domainsData as string[][]).slice(1))
const badgeRows = computed(() => (badgesData as string[][]).slice(1))
</script>
<template>
  <SupervisionDetailShell active-id="recommandations" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Recommandations Oracle</h2><p class="intro-sub">Plan d'action priorisé et recommandations d'optimisation</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Total</div><div class="sb-value info">19</div></div></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-red"><div class="kpi-top"><div class="kpi-label">Action immédiate</div><span class="kpi-tag bad">Critique</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box red"><i class="pi pi-bolt"></i></div></div><div class="kpi-sub">À traiter immédiatement</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Action prioritaire</div><span class="kpi-tag warn">Prioritaire</span></div><div class="kpi-main-row"><div class="kpi-value">6</div><div class="kpi-icon-box amber"><i class="pi pi-exclamation-circle"></i></div></div><div class="kpi-sub">Planification requise</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">À planifier</div><span class="kpi-tag info">Plan</span></div><div class="kpi-main-row"><div class="kpi-value">6</div><div class="kpi-icon-box slate"><i class="pi pi-calendar"></i></div></div><div class="kpi-sub">Amélioration continue</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Surveillance</div><span class="kpi-tag info">Suivi</span></div><div class="kpi-main-row"><div class="kpi-value">7</div><div class="kpi-icon-box slate"><i class="pi pi-eye"></i></div></div><div class="kpi-sub">À surveiller</div></article>
    </div></section>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'plan',l:'Plan d\'action'},{id:'domain',l:'Par domaine',i:'pi-sitemap'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='plan'" class="tab-pane">
          <div class="alert warn"><i class="pi pi-exclamation-triangle"></i><div><strong>Diagnostic du plan d'action</strong><p>6 actions prioritaires identifiées, principalement sur Sauvegardes. À organiser dans une fenêtre de maintenance. Couverture complète : 13/13 vues analysées.</p></div></div>
          <div class="filters"><button v-for="f in [{id:'all',l:`Toutes (${recos.length})`},{id:'critical',l:'Immédiate'},{id:'high',l:'Prioritaire'},{id:'medium',l:'À planifier'},{id:'watch',l:'Surveillance'}]" :key="f.id" type="button" :class="['filter-btn',{active:filter===f.id}]" @click="filter=f.id">{{f.l}}</button></div>
          <article class="reco-card" v-for="r in filtered" :key="r.title" :class="r.sev"><div class="reco-top"><h3>{{r.title}}</h3><span class="badge" :class="r.sev">{{r.label}}</span></div><div class="reco-meta"><span class="domain">Source : {{r.domain}}</span></div><p>{{r.desc}}</p><button class="ghost-btn sm" disabled>Voir les détails</button></article>
        </div>
        <div v-else-if="tab==='domain'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Synthèse par domaine</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th v-for="h in (domainsData as string[][])[0]" :key="h">{{h}}</th></tr></thead><tbody><tr v-for="r in domainRows" :key="r[0]"><td><strong>{{r[0]}}</strong></td><td>{{r[1]}}</td><td>{{r[2]}}</td><td>{{r[3]}}</td><td>{{r[4]}}</td><td>{{r[5]}}</td><td class="muted">{{r[6]}}</td></tr></tbody></table></div></article>
          <article class="content-card mt16"><div class="card-head"><h3>Comprendre les badges</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th v-for="h in (badgesData as string[][])[0]" :key="h">{{h}}</th></tr></thead><tbody><tr v-for="r in badgeRows" :key="r[0]"><td><strong>{{r[0]}}</strong></td><td>{{r[1]}}</td><td>{{r[2]}}</td><td>{{r[3]}}</td></tr></tbody></table></div></article>
        </div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="recommendations" title="Guide des Recommandations" /></div>
      </div>
    </section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card,.reco-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#fb923c,#f97316);border-radius:.625rem .625rem 0 0}.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#f97316;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.tone-red{background:linear-gradient(180deg,#fff5f5,#fef2f2);border-color:#fecaca}.kpi-card.tone-amber{background:linear-gradient(180deg,#fffdf5,#fff7ed);border-color:#fde68a}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.bad{background:rgba(255,255,255,.75);color:#dc2626}.kpi-tag.warn{background:rgba(255,255,255,.75);color:#b45309}.kpi-tag.info{background:rgba(255,255,255,.75);color:#475569}.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.red{color:#ef4444}.kpi-icon-box.amber{color:#d97706}.kpi-icon-box.slate{color:#64748b}.kpi-sub{font-size:.82rem;color:#6b7280}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}
.filters{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}.filter-btn{padding:.5rem .85rem;border:1px solid #d1d5db;background:#fff;border-radius:.5rem;font-size:.84rem;color:#4b5563;cursor:pointer}.filter-btn.active{background:#fff7ed;border-color:#fdba74;color:#c2410c;font-weight:700}
.reco-card{padding:1rem;margin-bottom:.75rem}.reco-card.critical{border-color:#fecaca;background:#fff5f5}.reco-card.high{border-color:#fde68a;background:#fffbeb}.reco-card.medium,.reco-card.watch{background:#f9fafb}.reco-top{display:flex;justify-content:space-between;gap:1rem;align-items:center}.reco-top h3{margin:0;font-size:1rem;color:#111827}.reco-meta{margin:.35rem 0;font-size:.78rem;color:#6b7280}.reco-card p{margin:.35rem 0 .75rem;font-size:.84rem;color:#4b5563;line-height:1.5}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.critical{background:#fef2f2;color:#dc2626}.badge.high{background:#fffbeb;color:#b45309}.badge.medium{background:#eff6ff;color:#2563eb}.badge.watch{background:#f3f4f6;color:#475569}
.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:34px;padding:0 .75rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.82rem;font-weight:600}
.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.table-wrap{overflow:auto}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb}
.gbody{font-size:.88rem;color:#4b5563;line-height:1.65}.gbody p{margin:0}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #fde68a;background:#fffbeb;color:#92400e;margin-bottom:1rem}.alert p{margin:.2rem 0 0;font-size:.86rem}
.muted{color:#6b7280;font-size:.78rem}
@media (max-width:1200px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:640px){.kpi-cards{grid-template-columns:1fr}.page-intro{flex-direction:column}}
</style>