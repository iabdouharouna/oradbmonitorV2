<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav, domainSnapshot, dbVersion, uptimeLabel } = d
type Tab='overview'|'invalid'|'help'
const tab = ref<Tab>('overview')
const snap = computed(() => domainSnapshot('objects'))
const hasReal = computed(() => snap.value?.status === 'success')
const payload = computed(() => (snap.value?.payload as any) || {})
const summaryRows = computed(() => (payload.value.summary as any[] || []))
const invalid = computed(() => (payload.value.invalid_objects as any[] || []))

type Obj = { name:string; owner:string; type:string; status:string }
const schemas = [
  {name:'SYS',type:'Système',tables:2041,indexes:2383,views:8145,procs:1953,syns:51,size:'875.4 MB',rows:'1 918 062',invalid:0,mod7d:'1 333'},
  {name:'AUDSYS',type:'Système',tables:1,indexes:4,views:6,procs:6,syns:0,size:'141.4 MB',rows:'8 925',invalid:0,mod7d:'37'},
  {name:'XDB',type:'Système',tables:35,indexes:363,views:8,procs:112,syns:0,size:'86.6 MB',rows:'766',invalid:0,mod7d:'0'},
  {name:'MDSYS',type:'Système',tables:148,indexes:215,views:101,procs:439,syns:0,size:'74.7 MB',rows:'56 316',invalid:0,mod7d:'0'},
  {name:'RCD',type:'Utilisateur',tables:52,indexes:0,views:0,procs:0,syns:0,size:'38.1 MB',rows:'230 871',invalid:0,mod7d:'0'},
  {name:'BAASSYS',type:'Système',tables:0,indexes:0,views:0,procs:0,syns:0,size:'-',rows:'-',invalid:0,mod7d:'0'},
  {name:'DGPDB_INT',type:'Système',tables:0,indexes:0,views:0,procs:0,syns:0,size:'-',rows:'-',invalid:0,mod7d:'0'},
  {name:'GGSHAREDCAP',type:'Système',tables:0,indexes:0,views:0,procs:0,syns:0,size:'-',rows:'-',invalid:0,mod7d:'0'},
  {name:'MONITOR',type:'Utilisateur',tables:0,indexes:0,views:0,procs:0,syns:0,size:'-',rows:'-',invalid:0,mod7d:'0'},
  {name:'PDBADMIN',type:'Utilisateur',tables:0,indexes:0,views:0,procs:0,syns:0,size:'-',rows:'-',invalid:0,mod7d:'0'},
  {name:'SCHEMA_A',type:'Utilisateur',tables:0,indexes:0,views:0,procs:0,syns:0,size:'-',rows:'-',invalid:0,mod7d:'0'},
]

</script>
<template>
  <SupervisionDetailShell active-id="objets" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck" :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load" @refresh="refresh(['connectivity','instance','objects'])" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Objets Oracle</h2><p class="intro-sub">Résumé objets et invalides depuis DBA_OBJECTS</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Invalides</div><div class="sb-value" :class="invalid.length>0?'warn':'ok'">{{ hasReal ? invalid.length : '—' }}</div></div></div></section>
    <div v-if="!hasReal" class="alert info panel" style="margin-bottom:1rem"><i class="pi pi-info-circle"></i><div><strong>Données objets non collectées</strong><p>{{ snap?.error ? String((snap.error as any).message || snap.error) : 'Lancez une actualisation.' }}</p></div></div>
    <section class="perf-tabs panel"><div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Résumé',i:'pi-chart-pie'},{id:'invalid',l:'Invalides',i:'pi-exclamation-triangle'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane"><article class="content-card"><div class="card-head row"><div><h3>Résumé par owner/type/statut</h3><p>{{ summaryRows.length }} lignes</p></div></div><div v-if="!hasReal" class="muted">Aucune donnée collectée.</div><div v-else class="table-wrap"><table class="data-table"><thead><tr><th>Owner</th><th>Type</th><th>Status</th><th>Count</th></tr></thead><tbody><tr v-for="(r,i) in summaryRows" :key="i"><td>{{r.owner}}</td><td>{{r.object_type}}</td><td>{{r.status}}</td><td>{{r.object_count}}</td></tr></tbody></table></div></article></div>
        <div v-else-if="tab==='invalid'" class="tab-pane"><article class="content-card"><div class="card-head row"><div><h3>Objets invalides</h3><p>{{ invalid.length }} objet(s)</p></div></div><div v-if="!hasReal" class="muted">Aucune donnée collectée.</div><div v-else-if="invalid.length===0" class="empty-panel"><i class="pi pi-check-circle"></i><p>Aucun objet invalide détecté.</p></div><div v-else class="table-wrap"><table class="data-table"><thead><tr><th>Owner</th><th>Nom</th><th>Type</th><th>Status</th><th>Dernier DDL</th></tr></thead><tbody><tr v-for="(r,i) in invalid" :key="i"><td>{{r.owner}}</td><td>{{r.object_name}}</td><td>{{r.object_type}}</td><td><span class="badge danger">{{r.status}}</span></td><td>{{r.last_ddl_time||'—'}}</td></tr></tbody></table></div></article></div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="objects" title="Guide des Objets Oracle" /></div>
      </div></section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#818cf8,#6366f1);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.intro-right{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1}.sb-value.warn{color:#d97706}.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:42px;padding:0 1rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.95rem;font-weight:600}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}.kpi-card.tone-amber{background:linear-gradient(180deg,#fffdf5,#fff7ed);border-color:#fde68a}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.info{background:rgba(255,255,255,.75);color:#475569}.kpi-tag.warn{background:rgba(255,255,255,.75);color:#b45309}.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.6rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.slate{color:#64748b}.kpi-icon-box.amber{color:#d97706}.kpi-sub{font-size:.82rem;color:#6b7280}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-content{padding:1.5rem}.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}.card-head h3{margin:0;font-size:1.2rem;color:#111827}
.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.table-wrap{overflow:auto;max-height:52vh}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;vertical-align:top}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb;position:sticky;top:0;z-index:1}
.pager{display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;margin-top:.75rem}.ghost-btn.sm{display:inline-flex;align-items:center;height:34px;padding:0 .75rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.82rem;font-weight:600;cursor:pointer}.ghost-btn.sm:disabled{opacity:.5;cursor:not-allowed}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.good{background:#ecfdf5;color:#15803d}.badge.warn{background:#fffbeb;color:#b45309}.reco{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start;padding:.85rem 1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;margin-bottom:.65rem}.reco strong{display:block;color:#111827;margin-bottom:.15rem}.muted{color:#6b7280;font-size:.82rem;margin:0}.search{height:38px;border:1px solid #d1d5db;border-radius:.5rem;padding:0 .75rem;font-size:.88rem;min-width:240px}
.gbody{font-size:.88rem;color:#4b5563;line-height:1.65}.gbody p{margin:0}
.badge.info{background:#eff6ff;color:#2563eb}
.reco .muted{margin:.35rem 0 0}
.reco-foot{margin-top:.5rem;font-size:.78rem;color:#92400e;display:flex;justify-content:space-between;gap:1rem;align-items:center}
.link-btn{background:none;border:0;color:#2563eb;font-weight:600;cursor:pointer;padding:0;font-size:.78rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #fde68a;background:#fffbeb;color:#92400e;margin-bottom:1rem}.alert p{margin:.2rem 0 0;font-size:.86rem}
.sum-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem}.sum-box{padding:.85rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.sum-box span{display:block;font-size:.76rem;color:#6b7280;margin-bottom:.2rem}.sum-box strong{font-size:1.2rem;color:#111827}.warn-t{color:#d97706}
.schema-row{padding:.85rem 0;border-bottom:1px solid #edf2f7}.schema-row:last-child{border-bottom:0}.sr-top{display:flex;gap:.5rem;align-items:center;margin-bottom:.2rem}.sr-top strong{color:#111827}.sr-d{font-size:.8rem;color:#374151}.sr-m{font-size:.75rem;color:#6b7280;margin-top:.2rem;line-height:1.45}
.tip-box{padding:.85rem 1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;font-size:.82rem;color:#4b5563}
.count-pill{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 .4rem;border-radius:999px;background:#fef3c7;color:#92400e;font-size:.75rem;margin-left:.35rem}.mt12{margin-top:.75rem}.mt16{margin-top:1rem}
@media (max-width:1200px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:900px){.two-col{grid-template-columns:1fr}}@media (max-width:640px){.kpi-cards{grid-template-columns:1fr}.page-intro{flex-direction:column}.intro-right{justify-content:flex-start}.score-badge{text-align:left}.search{min-width:0;width:100%}}
</style>
