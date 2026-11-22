<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import licData from '@/data/licenceComponents.json'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab='overview'|'options'|'details'|'findings'|'help'
const tab = ref<Tab>('overview')

type Row = string[]
const compRows = (licData as Row[]).slice(1)
const compHeaders = (licData as Row[])[0] || []
const compQ = ref(''); const compPage = ref(1); const pageSize = 15
const filteredComps = computed(() => compRows.filter(r => {
  const q = compQ.value.trim().toLowerCase()
  if (!q) return true
  return r.join(' ').toLowerCase().includes(q)
}))
const compPages = computed(() => Math.max(1, Math.ceil(filteredComps.value.length / pageSize)))
const pagedComps = computed(() => filteredComps.value.slice((compPage.value-1)*pageSize, compPage.value*pageSize))
watch(compQ, () => { compPage.value = 1 })

const paidOptions = ['Advanced Analytics','Advanced Compression','In-Memory Column Store','OLAP','Partitioning','Spatial']
const constats = [
  {sev:'À vérifier',title:'Usage observé : Oracle Multitenant',desc:'Usage détecté à confirmer contractuellement.',type:'Usage'},
  {sev:'À vérifier',title:'6 options payantes présentes dans V$OPTION',desc:'Options détectées techniquement ; vérifier droit d\'usage/licence.',type:'Option'},
  {sev:'À vérifier',title:'Management Packs configurés : Diagnostics Pack + Tuning Pack',desc:'CONTROL_MANAGEMENT_PACK_ACCESS à vérifier selon contrat.',type:'Pack'},
  {sev:'Info',title:'Composants installés détectés',desc:'27 composants retournés par le dictionnaire technique.',type:'Technique'},
  {sev:'Info',title:'Domaine informatif',desc:'Constats techniques, pas verdicts contractuels. Validation avec Oracle/revendeur requise.',type:'Conformité'},
]
</script>
<template>
  <SupervisionDetailShell active-id="licences" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Exposition Licences Oracle</h2><p class="intro-sub">Visibilité informative sur l'utilisation des options/packs</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Indice vigilance</div><div class="sb-value info">42%</div></div></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Édition observée</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value sm">23ai</div><div class="kpi-icon-box slate"><i class="pi pi-database"></i></div></div><div class="kpi-sub">Version 23.26.3.0.0 · Inférée depuis V$OPTION</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Options payantes</div><span class="kpi-tag warn">À vérifier</span></div><div class="kpi-main-row"><div class="kpi-value">6</div><div class="kpi-icon-box amber"><i class="pi pi-list"></i></div></div><div class="kpi-sub">6 options payantes sur 9 vérifiées</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Packs à vérifier</div><span class="kpi-tag warn">Attention</span></div><div class="kpi-main-row"><div class="kpi-value">2</div><div class="kpi-icon-box amber"><i class="pi pi-box"></i></div></div><div class="kpi-sub">Diagnostics Pack + Tuning Pack configurés</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Couverture d'analyse</div><span class="kpi-tag info">Partielle</span></div><div class="kpi-main-row"><div class="kpi-value sm">MVP</div><div class="kpi-icon-box slate"><i class="pi pi-search"></i></div></div><div class="kpi-sub">1 utilisateur + 2 système</div></article>
    </div></section>
    <div class="alert info-strip"><i class="pi pi-info-circle"></i><div><strong>Domaine informatif (non comptabilisé dans le score global).</strong><p>Les informations ci-dessous sont indicatives et doivent être vérifiées contractuellement avec Oracle.</p></div></div>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble'},{id:'options',l:'Options & Packs',i:'pi-box'},{id:'details',l:'Détails techniques',i:'pi-cog'},{id:'findings',l:'Constats',i:'pi-exclamation-triangle'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane"><div class="alert warn"><i class="pi pi-exclamation-triangle"></i><div><strong>Diagnostic licence</strong><p>Indice technique — validation contractuelle non couverte. À confirmer avec votre contrat Oracle ou votre revendeur.</p></div></div><div class="two-col"><article class="content-card"><div class="card-head"><h3>Synthèse licence</h3><p>7/7 sources</p></div><div class="kv-grid two"><div class="kv"><span>Édition</span><strong>Enterprise Edition (23.26.3.0.0)</strong></div><div class="kv"><span>Accès Management Packs</span><strong>DIAGNOSTIC+TUNING</strong></div><div class="kv"><span>Usages payants utilisateur</span><strong>1</strong></div><div class="kv"><span>Infrastructure CPU</span><strong>8 cœurs / 1 socket</strong></div></div><div class="muted mt12">Source : V$VERSION, V$OPTION, V$PARAMETER, V$OSSTAT</div></article><article class="content-card"><div class="card-head"><h3>Options payantes détectées <span class="count-pill">{{paidOptions.length}}</span></h3></div><div class="list"><div class="list-item" v-for="x in paidOptions" :key="x"><span>{{x}}</span><span class="badge warn">Présent</span></div></div></article></div><article class="content-card mt16"><div class="card-head"><h3>Constats</h3></div><div class="alert warn"><i class="pi pi-exclamation-triangle"></i><div><strong>5 constats : 1 à vérifier en priorité</strong><p>2 à vérifier · 2 informatifs. Vérifiez l'usage réel des packs Diagnostics/Tuning et la conformité contractuelle.</p></div></div></article></div>
        <div v-else-if="tab==='options'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Options Oracle V$OPTION — disponibilité technique</h3><p>Options payantes détectées et packs Management. Vérification contractuelle requise.</p></div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th>Option/Pack</th><th>Type</th><th>État</th><th>Commentaire</th></tr></thead><tbody>
            <tr v-for="o in paidOptions" :key="o"><td><strong>{{o}}</strong></td><td>Option</td><td><span class="badge warn">Présent</span></td><td>À valider contractuellement (V$OPTION)</td></tr>
            <tr><td><strong>Diagnostics Pack</strong></td><td>Pack</td><td><span class="badge warn">Configuré</span></td><td>Vérifier CONTROL_MANAGEMENT_PACK_ACCESS</td></tr>
            <tr><td><strong>Tuning Pack</strong></td><td>Pack</td><td><span class="badge warn">Configuré</span></td><td>Dépend Diagnostics Pack</td></tr>
          </tbody></table></div></article></div>
        <div v-else-if="tab==='details'" class="tab-pane"><article class="content-card"><div class="card-head row"><div><h3>Détails techniques — composants</h3><p>{{ filteredComps.length }} / {{ compRows.length }} composants</p></div></div>
          <div class="filter-row"><input v-model="compQ" class="filter-input" placeholder="Rechercher un composant, version, statut..." /></div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th v-for="h in compHeaders" :key="h">{{h}}</th></tr></thead><tbody><tr v-for="(r,i) in pagedComps" :key="i+r[0]"><td><strong>{{r[0]}}</strong></td><td>{{r[1]}}</td><td><span class="badge" :class="r[2]==='VALID'?'good':'warn'">{{r[2]}}</span></td></tr></tbody></table></div>
          <div class="pager"><button class="ghost-btn sm" :disabled="compPage<=1" @click="compPage--">Précédent</button><span class="muted">Page {{compPage}} / {{compPages}}</span><button class="ghost-btn sm" :disabled="compPage>=compPages" @click="compPage++">Suivant</button></div>
          <div class="muted mt12">Source : DBA_REGISTRY / dictionnaire composants. Mode informatif.</div>
        </article></div>
        <div v-else-if="tab==='findings'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Constats</h3><p>5 constats : 1 à vérifier en priorité · 2 à vérifier · 2 informatifs</p></div>
          <div class="tip-box mb12">Liste des constats techniques identifiés par l'analyse licence. Chaque constat est accompagné d'une recommandation prudente. Ces constats sont des observations techniques, pas des verdicts contractuels.</div>
          <div class="list"><div class="list-item" v-for="c in constats" :key="c.title"><div><strong>{{c.title}}</strong><p class="muted">{{c.desc}}</p><small class="muted">{{c.type}}</small></div><span class="badge" :class="c.sev==='Info'?'info':'warn'">{{c.sev}}</span></div></div>
        </article></div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="licences" title="Guide des Licences Oracle" /></div></div>
    </section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#94a3b8,#64748b);border-radius:.625rem .625rem 0 0}.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#64748b;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}.kpi-card.tone-amber{background:linear-gradient(180deg,#fffdf5,#fff7ed);border-color:#fde68a}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.info{background:rgba(255,255,255,.75);color:#475569}.kpi-tag.warn{background:rgba(255,255,255,.75);color:#b45309}.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.5rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.slate{color:#64748b}.kpi-icon-box.amber{color:#d97706}.kpi-sub{font-size:.82rem;color:#6b7280}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin:0 0 1rem}.alert.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}.info-strip{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.alert p{margin:.2rem 0 0;font-size:.86rem}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
.list{display:flex;flex-direction:column;gap:.65rem}.list-item{display:flex;justify-content:space-between;gap:1rem;padding:.8rem 1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700;background:#fffbeb;color:#b45309}
.badge.good{background:#ecfdf5;color:#15803d}.badge.info{background:#eff6ff;color:#2563eb}
.filter-row{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin-bottom:.75rem}.filter-input{height:38px;border:1px solid #d1d5db;border-radius:.5rem;padding:0 .75rem;font-size:.84rem;background:#fff;min-width:280px;flex:1}
.pager{display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;margin-top:.75rem}.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:34px;padding:0 .75rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.82rem;font-weight:600;cursor:pointer}.ghost-btn:disabled{opacity:.5;cursor:not-allowed}
.tip-box{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;font-size:.84rem;color:#4b5563}.mb12{margin-bottom:.75rem}
.list-item p{margin:.2rem 0 0}.list-item small{font-size:.74rem}
.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start}
.table-wrap{overflow:auto;max-height:52vh}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;vertical-align:top}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb;position:sticky;top:0;z-index:1}
.kv-grid{display:grid;gap:.75rem}.kv-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem}.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}.kv strong{font-size:.88rem;color:#111827}.gbody{font-size:.88rem;color:#4b5563;line-height:1.65}.gbody p{margin:0}
.count-pill{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 .4rem;border-radius:999px;background:#fef3c7;color:#92400e;font-size:.75rem;margin-left:.35rem}.mt12{margin-top:.75rem}.mt16{margin-top:1rem}
@media (max-width:1200px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:900px){.two-col{grid-template-columns:1fr}}@media (max-width:640px){.kpi-cards,.kv-grid.two{grid-template-columns:1fr}.page-intro{flex-direction:column}}
</style>
