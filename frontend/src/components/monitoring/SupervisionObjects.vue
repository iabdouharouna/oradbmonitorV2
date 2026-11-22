<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import tablesData from '@/data/objectsTables.json'
import indexesData from '@/data/objectsIndexes.json'
import viewsData from '@/data/objectsViews.json'
import procsData from '@/data/objectsProcedures.json'
import synsData from '@/data/objectsSynonyms.json'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab='overview'|'schemas'|'tables'|'indexes'|'views'|'procedures'|'synonyms'|'others'|'help'
const tab = ref<Tab>('overview')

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

const schemaFilter = ref('')
const filteredSchemas = computed(()=> schemas.filter(s=>!schemaFilter.value || s.name.toLowerCase().includes(schemaFilter.value.toLowerCase()) || s.type.toLowerCase().includes(schemaFilter.value.toLowerCase())))

const ds: Record<string, Obj[]> = {
  tables: tablesData as Obj[], indexes: indexesData as Obj[], views: viewsData as Obj[], procedures: procsData as Obj[], synonyms: synsData as Obj[],
  others: [{name:'DBMS_SCHEDULER',owner:'SYS',type:'PACKAGE',status:'VALID'},{name:'ALERT_QT',owner:'SYS',type:'QUEUE',status:'VALID'},{name:'SCHEDULER$_JOB',owner:'SYS',type:'SEQUENCE',status:'VALID'}]
}
const q = ref(''); const page = ref(1); const pageSize = 25
const cur = computed(() => (ds[tab.value] || []) as Obj[])
const filtered = computed(() => cur.value.filter(o => { const s=q.value.trim().toLowerCase(); return !s || o.name.toLowerCase().includes(s) || o.owner.toLowerCase().includes(s) || o.status.toLowerCase().includes(s) }))
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const paged = computed(() => filtered.value.slice((page.value-1)*pageSize, page.value*pageSize))
watch([tab,q], () => { page.value = 1 })
</script>
<template>
  <SupervisionDetailShell active-id="objets" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Objets de Base Oracle</h2><p class="intro-sub">Inventaire complet des objets Oracle</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Score des Objets</div><div class="sb-value warn">85%</div></div><button class="ghost-btn" disabled><i class="pi pi-file-excel"></i><span>CSV</span></button><button class="ghost-btn" disabled><i class="pi pi-file-pdf"></i><span>PDF</span></button></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Schémas totaux</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value">41</div><div class="kpi-icon-box slate"><i class="pi pi-sitemap"></i></div></div><div class="kpi-sub">11 utilisateur / 30 système</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Tables totales</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value sm">2611</div><div class="kpi-icon-box slate"><i class="pi pi-table"></i></div></div><div class="kpi-sub">dont 88 applicatives</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Index totaux</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value sm">3410</div><div class="kpi-icon-box slate"><i class="pi pi-list"></i></div></div><div class="kpi-sub">dont 68 applicatifs</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Objets invalides</div><span class="kpi-tag warn">Attention</span></div><div class="kpi-main-row"><div class="kpi-value">1</div><div class="kpi-icon-box amber"><i class="pi pi-exclamation-triangle"></i></div></div><div class="kpi-sub">1 applicatifs, 0 système</div></article>
    </div></section>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble'},{id:'schemas',l:'Schémas 41'},{id:'tables',l:'Tables 2611'},{id:'indexes',l:'Index 3410'},{id:'views',l:'Vues 8790'},{id:'procedures',l:'Procédures 2955'},{id:'synonyms',l:'Synonymes 13464'},{id:'others',l:'Autres 38343'},{id:'help',l:'Aide'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab">{{x.l}}</button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <div class="alert warn"><i class="pi pi-exclamation-triangle"></i><div><strong>Diagnostic objets</strong><p>Maintenance globalement maîtrisée, avec un point d'attention : objets applicatifs invalides à vérifier.</p></div></div>
          <article class="content-card"><div class="card-head row"><h3>Synthèse opérationnelle</h3><span class="muted">69 573 objets</span></div>
            <div class="sum-grid"><div class="sum-box"><span>Objets invalides applicatifs</span><strong class="warn-t">1</strong></div><div class="sum-box"><span>Objets invalides système (hors score)</span><strong>0</strong></div><div class="sum-box"><span>Index UNUSABLE</span><strong>0</strong></div><div class="sum-box"><span>Tables sans statistiques</span><strong class="warn-t">11</strong></div><div class="sum-box"><span>Statistiques obsolètes (&gt;90j)</span><strong>0</strong></div><div class="sum-box"><span>Taille des objets (segments)</span><strong>1.3 GB</strong></div></div>
            <div class="muted mt12">Source : DBA_OBJECTS, DBA_INDEXES, DBA_TABLES, DBA_SEGMENTS</div>
          </article>
          <div class="two-col mt16">
            <article class="content-card"><div class="card-head"><h3>Synthèse par schéma</h3><p>Top 5</p></div><div class="schema-list">
              <div class="schema-row" v-for="r in [{n:'SYS',t:'Système',d:'2041 tables · 2383 index · 8145 vues · 1953 proc. · 51 syn.',m:'Taille disque: 875.4 MB • Total lignes: 1 918 062 • Objets invalides: 0 • Modifiés récemment (7j): 1 333'},{n:'AUDSYS',t:'Système',d:'1 tables · 4 index · 6 vues · 6 proc. · 0 syn.',m:'Taille disque: 141.4 MB • Total lignes: 8 925 • Objets invalides: 0 • Modifiés récemment (7j): 37'},{n:'XDB',t:'Système',d:'35 tables · 363 index · 8 vues · 112 proc. · 0 syn.',m:'Taille disque: 86.6 MB • Total lignes: 766 • Objets invalides: 0 • Modifiés récemment (7j): 0'},{n:'MDSYS',t:'Système',d:'148 tables · 215 index · 101 vues · 439 proc. · 0 syn.',m:'Taille disque: 74.7 MB • Total lignes: 56 316 • Objets invalides: 0 • Modifiés récemment (7j): 0'},{n:'RCD',t:'Utilisateur',d:'52 tables · 0 index · 0 vues · 0 proc. · 0 syn.',m:'Taille disque: 38.1 MB • Total lignes: 230 871 • Objets invalides: 0 • Modifiés récemment (7j): 0'}]" :key="r.n">
                <div class="sr-top"><strong>{{r.n}}</strong><span class="badge info">{{r.t}}</span></div><div class="sr-d">{{r.d}}</div><div class="sr-m">{{r.m}}</div>
              </div>
            </div><div class="muted mt12">Comptage par schéma : tables, index, vues, procédures, synonymes. Les objets "Autres" (triggers, types, séquences...) sont disponibles dans l'onglet dédié.</div><div class="tip-box mt12"><strong>Conseil :</strong> Commencez par l'onglet Procédures pour localiser les objets invalides et planifier une recompilation.</div></article>
            <article class="content-card"><div class="card-head"><h3>Recommandations prioritaires <span class="count-pill">2</span></h3></div>
              <div class="reco"><div><strong>Collecter les statistiques Oracle manquantes</strong><span class="badge warn">Surveillance</span><p class="muted">11 tables (12.5%) n'ont pas de statistiques. L'optimiseur Oracle ne peut pas créer de plans d'exécution efficaces. Programmer la collecte des statistiques (DBMS_STATS.GATHER_SCHEMA_STATS) en heures de faible charge — la collecte peut consommer significativement les ressources I/O et CPU.</p><div class="reco-foot">Gain potentiel sur le score objets : +3% <button class="link-btn">Voir le script SQL</button></div></div></div>
              <div class="reco"><div><strong>Recompiler les objets applicatifs invalides</strong><span class="badge warn">Surveillance</span><p class="muted">1 objets APPLICATIFS sont INVALID (1 vues). Ils ne fonctionneront pas correctement. Programmer la recompilation des objets invalides via UTL_RECOMP en heures de faible charge (la recompilation peut bloquer brièvement les sessions utilisant les objets).</p><div class="reco-foot">Gain potentiel sur le score objets : +5% <button class="link-btn">Voir le script SQL</button></div></div></div>
              <div class="muted mt12">Sources : DBA_TABLES, DBA_INDEXES, DBA_OBJECTS, DBA_SEGMENTS — Aucune licence Diagnostics/Tuning requise</div>
            </article>
          </div>
        </div>
        <div v-else-if="tab==='schemas'" class="tab-pane"><article class="content-card"><div class="card-head row"><div><h3>Schémas</h3><p>{{ filteredSchemas.length }} schémas</p></div><input class="search" v-model="schemaFilter" placeholder="Filtrer un schéma..." /></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Schéma</th><th>Type</th><th>Tables</th><th>Index</th><th>Vues</th><th>Proc.</th><th>Syn.</th><th>Taille</th><th>Invalides</th></tr></thead><tbody><tr v-for="s in filteredSchemas" :key="s.name"><td><strong>{{s.name}}</strong></td><td><span class="badge" :class="s.type==='Système'?'info':'good'">{{s.type}}</span></td><td>{{s.tables}}</td><td>{{s.indexes}}</td><td>{{s.views}}</td><td>{{s.procs}}</td><td>{{s.syns}}</td><td>{{s.size}}</td><td><span class="badge" :class="s.invalid?'warn':'good'">{{s.invalid? s.invalid+' invalide':'✓ 0'}}</span></td></tr></tbody></table></div></article></div>
        <div v-else-if="['tables','indexes','views','procedures','synonyms','others'].includes(tab)" class="tab-pane">
          <article class="content-card"><div class="card-head row"><div><h3>{{ ({tables:'Tables',indexes:'Index',views:'Vues',procedures:'Procédures',synonyms:'Synonymes',others:'Autres objets'} as any)[tab] }}</h3><p>{{ filtered.length }} / {{ cur.length }} objets (extrait maquette, filtrable)</p></div><input class="search" v-model="q" placeholder="Filtrer par nom, owner, statut..." /></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Objet</th><th>Schéma</th><th>Type</th><th>Statut</th></tr></thead><tbody><tr v-for="o in paged" :key="o.owner+'.'+o.name"><td><strong>{{o.name}}</strong></td><td>{{o.owner}}</td><td>{{o.type}}</td><td><span class="badge" :class="o.status==='VALID'?'good':'warn'">{{o.status}}</span></td></tr></tbody></table></div>
            <div class="pager"><button class="ghost-btn sm" :disabled="page<=1" @click="page--">Précédent</button><span class="muted">Page {{page}} / {{pages}}</span><button class="ghost-btn sm" :disabled="page>=pages" @click="page++">Suivant</button></div>
            <div class="muted mt12">Extrait depuis les maquettes UI 10 ({{ ({tables:'view3',indexes:'view4',views:'view5',procedures:'view6',synonyms:'view7',others:'synthèse'} as any)[tab] }}). Listes complètes Oracle peuvent dépasser l'échantillon maquette statique.</div>
          </article>
        </div>
        <div v-else class="tab-pane"><article class="content-card"><div class="card-head"><h3>Aide — Objets Oracle</h3></div><div class="gbody"><p>Surveillez les objets invalides, statistiques obsolètes, index inutilisables et volumétrie par schéma. Recompilez les objets invalides applicatifs après changements de dépendances.</p></div></article></div>
      </div>
    </section>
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
