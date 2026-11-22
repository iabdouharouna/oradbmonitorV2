<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import spfileData from '@/data/spfileParams.json'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab='overview'|'analysis'|'audit'|'help'
const tab = ref<Tab>('overview')
const spfileOpen = ref(false)
const spfileTab = ref<'overview'|'params'|'critical'|'pedagogy'>('overview')
const categories = [
  {id:'system',label:'Système',count:3,size:'39 MB',state:'OK',files:[{n:'spfileFREE.ora',p:'/opt/oracle/product/26ai/dbhomeFree/dbs/spfileFREE.ora',s:'5.5 MB',st:'OK'},{n:'control01.ctl',p:'/opt/oracle/oradata/FREE/control01.ctl',s:'17.9 MB',st:'OK'},{n:'control02.ctl',p:'/opt/oracle/oradata/FREE/control02.ctl',s:'17.9 MB',st:'OK'}]},
  {id:'data',label:'Données',count:4,size:'1.7 GB',state:'OK',files:[{n:'system01.dbf',p:'/opt/oracle/oradata/FREE/FREEPDB1/system01.dbf',s:'370 MB',st:'OK'},{n:'sysaux01.dbf',p:'/opt/oracle/oradata/FREE/FREEPDB1/sysaux01.dbf',s:'960 MB',st:'OK'},{n:'undotbs01.dbf',p:'/opt/oracle/oradata/FREE/FREEPDB1/undotbs01.dbf',s:'210 MB',st:'OK'},{n:'users01.dbf',p:'/opt/oracle/oradata/FREE/FREEPDB1/users01.dbf',s:'170 MB',st:'OK'}]},
  {id:'redo',label:'Journaux',count:3,size:'600 MB',state:'OK',files:[{n:'redo01.log',p:'/opt/oracle/oradata/FREE/redo01.log',s:'200 MB',st:'OK'},{n:'redo02.log',p:'/opt/oracle/oradata/FREE/redo02.log',s:'200 MB',st:'OK'},{n:'redo03.log',p:'/opt/oracle/oradata/FREE/redo03.log',s:'200 MB',st:'OK'}]},
  {id:'temp',label:'Temporaires',count:1,size:'17.1 GB',state:'OK',files:[{n:'temp01.dbf',p:'/opt/oracle/oradata/FREE/FREEPDB1/temp01.dbf',s:'17.1 GB',st:'OK'}]},
]
const selectedCat = ref(categories[0])
function openCat(c:any){ selectedCat.value=c; tab.value='analysis' }

type SpParam = { name: string; value: string; isdefault: boolean; desc: string; cat: string }
const spfileParams = (spfileData as any).params as SpParam[]
const paramCats = (spfileData as any).categories as {n:string;v:number}[]
const spfileTotal = (spfileData as any).total as number
const spfileModifiedCount = (spfileData as any).modified as number
const spfileDefaultCount = spfileTotal - spfileModifiedCount

const paramSearch = ref('')
const paramFilter = ref<'all'|'modified'|'default'>('all')
const paramCatFilter = ref('all')
const paramPage = ref(1)
const paramPageSize = 50
const filteredParams = computed(() => {
  const q = paramSearch.value.trim().toLowerCase()
  return spfileParams.filter(p => {
    if (paramFilter.value === 'modified' && p.isdefault) return false
    if (paramFilter.value === 'default' && !p.isdefault) return false
    if (paramCatFilter.value !== 'all' && p.cat !== paramCatFilter.value) return false
    if (!q) return true
    return p.name.toLowerCase().includes(q) || p.value.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q) || p.cat.toLowerCase().includes(q)
  })
})
const paramTotalPages = computed(() => Math.max(1, Math.ceil(filteredParams.value.length / paramPageSize)))
const pagedParams = computed(() => filteredParams.value.slice((paramPage.value - 1) * paramPageSize, paramPage.value * paramPageSize))
watch([paramSearch, paramFilter, paramCatFilter], () => { paramPage.value = 1 })
watch(spfileOpen, (v) => { if (v) { paramPage.value = 1; paramSearch.value = ''; paramFilter.value = 'all'; paramCatFilter.value = 'all'; spfileTab.value = 'overview' } })

const criticalNames = ['audit_trail','cursor_sharing','db_recovery_file_dest_size','open_cursors','optimizer_mode','pga_aggregate_target','processes','sessions','sga_target','undo_retention']
const criticalParams = computed(() => criticalNames.map(n => spfileParams.find(p => p.name === n)).filter(Boolean) as SpParam[])
const maxCat = computed(() => Math.max(1, ...paramCats.map(c => c.v)))
</script>
<template>
  <SupervisionDetailShell active-id="fichiers" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Fichiers Critiques Oracle</h2><p class="intro-sub">Infrastructure fichiers critiques Oracle : SPFILE, control files, redo logs, datafiles</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Score des Fichiers</div><div class="sb-value warn">85%</div></div><button class="ghost-btn" disabled><i class="pi pi-file-excel"></i><span>CSV</span></button><button class="ghost-btn" disabled><i class="pi pi-file-pdf"></i><span>PDF</span></button></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-green clickable" @click="spfileOpen=true"><div class="kpi-top"><div class="kpi-label">SPFILE</div><span class="kpi-tag good">Optimal</span></div><div class="kpi-main-row"><div class="kpi-value sm">✓</div><div class="kpi-icon-box green"><i class="pi pi-cog"></i></div></div><div class="kpi-sub">Config persistante — cliquer pour voir</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Control Files</div><span class="kpi-tag warn">À renforcer</span></div><div class="kpi-main-row"><div class="kpi-value">2</div><div class="kpi-icon-box amber"><i class="pi pi-shield"></i></div></div><div class="kpi-sub">Recommandé ≥3</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Groupes Redo</div><span class="kpi-tag warn">Surveiller</span></div><div class="kpi-main-row"><div class="kpi-value">3</div><div class="kpi-icon-box amber"><i class="pi pi-sync"></i></div></div><div class="kpi-sub">Non multiplexé</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Autoextend</div><span class="kpi-tag good">Protection complète</span></div><div class="kpi-main-row"><div class="kpi-value">100%</div><div class="kpi-icon-box green"><i class="pi pi-check-circle"></i></div></div><div class="kpi-sub">4/4 fichiers</div></article>
    </div></section>
    <div class="info-strip panel"><span><strong>Info Data Files</strong> 4 · 1.7 GB</span><span><strong>Robustesse</strong> Moyenne</span></div>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble',i:'pi-chart-pie'},{id:'analysis',l:'Analyse détaillée',i:'pi-search'},{id:'audit',l:'Audit Configuration',i:'pi-verified'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <article class="content-card"><div class="card-head"><h3>Distribution des fichiers critiques</h3><p>Données (4) · Journaux (3) · Système (3) · Temporaires (1)</p></div>
            <div class="dist-grid"><div class="dist-card" v-for="c in categories" :key="c.id"><div class="dist-top"><strong>{{c.label}}</strong><span class="badge good">{{c.state}}</span></div><div class="dist-stats"><div><span>{{c.count}}</span><small>fichiers</small></div><div><span>{{c.size}}</span><small>taille</small></div></div><button class="link-btn" @click="openCat(c)">Analyse détaillée →</button></div></div>
          </article>
        </div>
        <div v-else-if="tab==='analysis'" class="tab-pane">
          <div class="two-col">
            <article class="content-card"><div class="card-head"><h3>Catégories</h3></div><div class="list"><button v-for="c in categories" :key="c.id" type="button" class="list-btn" :class="{active:selectedCat.id===c.id}" @click="selectedCat=c"><span><strong>{{c.label}}</strong><small>{{c.count}} fichiers · {{c.size}}</small></span><span class="badge good">{{c.state}}</span></button></div></article>
            <article class="content-card"><div class="card-head row"><h3>{{selectedCat.label}} — fichiers</h3><span class="muted">{{selectedCat.count}} fichiers</span></div><div class="file-list"><div class="file-row" v-for="f in selectedCat.files" :key="f.p"><i class="pi pi-file"></i><div class="file-meta"><strong>{{f.n}}</strong><small>{{f.p}}</small></div><span class="fsize">{{f.s}}</span><span class="badge good">{{f.st}}</span></div></div></article>
          </div>
        </div>
        <div v-else-if="tab==='audit'" class="tab-pane">
          <article class="content-card"><div class="card-head"><h3>Audit de Configuration Oracle</h3><p>4 critères scorés + 1 contrôle complémentaire non scoré</p></div>
            <div class="audit-score"><strong>85%</strong><span>2 critères optimaux, 2 à renforcer</span></div>
            <div class="audit-grid">
              <div class="audit-item"><div class="audit-top"><strong>SPFILE</strong><span class="badge good">25/25</span></div><p>Configuration Oracle persistante</p><div class="audit-meta">1 / 1 recommandé</div></div>
              <div class="audit-item warn"><div class="audit-top"><strong>Control Files</strong><span class="badge warn">15/25</span></div><p>Redondance assurée sur 1 disque(s)</p><div class="audit-meta">2 fichiers / ≥3 recommandé</div></div>
              <div class="audit-item warn"><div class="audit-top"><strong>Configuration REDO</strong><span class="badge warn">20/25</span></div><p>Risque de contention lors des switches</p><div class="audit-meta">3 × 1 groupes × membres / ≥3 × ≥2 recommandé</div></div>
              <div class="audit-item"><div class="audit-top"><strong>Autoextend Datafiles</strong><span class="badge good">25/25</span></div><p>Protection ORA-01653 complète</p><div class="audit-meta">100% (4/4) / 100% recommandé</div></div>
            </div>
            <div class="audit-item info mt16"><div class="audit-top"><strong>Répartition Disques</strong><span class="badge info">Info</span></div><p>Tous fichiers sur un seul disque</p><div class="audit-meta">opt 1 disques / ≥2 recommandé</div></div>
            <h4 class="sub-title">Contexte de volumétrie</h4><div class="kv-grid four"><div class="kv"><span>Fichiers Oracle</span><strong>11</strong></div><div class="kv"><span>Espace utilisé</span><strong>1.7 GB</strong></div><div class="kv"><span>Capacité max</span><strong>131072 GB</strong></div><div class="kv"><span>Disques utilisés</span><strong>1</strong></div></div>
          </article>
        </div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="files" title="Guide des Fichiers Oracle" /></div>
      </div>
    </section>

    <Dialog v-model:visible="spfileOpen" modal header="Paramètres de l'Instance Oracle" :style="{width:'min(1100px,96vw)'}">
      <div class="spfile-head"><div><strong>Configuration SPFILE - Lecture seule</strong><p class="muted">Le SPFILE (Server Parameter File) est le fichier binaire contenant tous les paramètres de configuration de votre instance Oracle. Contrairement au PFILE (fichier texte), le SPFILE peut être modifié dynamiquement sans redémarrage de la base.</p></div></div>
      <div class="spfile-stats"><div class="ss"><strong>{{ spfileTotal }}</strong><span>Paramètres totaux</span></div><div class="ss"><strong>{{ spfileModifiedCount }}</strong><span>Paramètres modifiés</span></div><div class="ss"><strong>{{ spfileDefaultCount }}</strong><span>Valeurs par défaut</span></div></div>
      <div class="tab-bar inner"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble'},{id:'params',l:'Paramètres'},{id:'critical',l:'Paramètres critiques'},{id:'pedagogy',l:'Pédagogie'}]" :key="x.id" type="button" :class="['tab-btn',{active:spfileTab===x.id}]" @click="spfileTab=x.id as any">{{x.l}}</button></div>

      <div v-if="spfileTab==='overview'" class="mt12">
        <div class="two-col">
          <article class="content-card mini"><div class="card-head"><h3>Répartition par catégorie</h3></div>
            <div class="cat-bars"><div v-for="c in paramCats" :key="c.n" class="cat-bar"><span>{{c.n}}</span><div class="bar"><div :style="{width:(c.v/maxCat*100)+'%'}"></div></div><strong>{{c.v}}</strong></div></div>
          </article>
          <article class="content-card mini"><div class="card-head"><h3>Points clés</h3></div>
            <ul class="bullets"><li>Données lues depuis V$PARAMETER à chaque ouverture</li><li>Lecture seule - Aucun impact sur la base</li><li>Paramètres modifiés mis en évidence</li><li>Commandes SQL copiables</li></ul>
            <div class="mt12 muted">Affichage exhaustif : {{ spfileTotal }} paramètres extraits de la maquette SPFILE.</div>
          </article>
        </div>
      </div>

      <div v-else-if="spfileTab==='params'" class="mt12">
        <div class="filter-row">
          <input v-model="paramSearch" class="filter-input" type="text" placeholder="Rechercher un paramètre, valeur, description..." />
          <select v-model="paramFilter" class="filter-select"><option value="all">Tous</option><option value="modified">Modifiés</option><option value="default">Défaut</option></select>
          <select v-model="paramCatFilter" class="filter-select"><option value="all">Toutes catégories</option><option v-for="c in paramCats" :key="c.n" :value="c.n">{{c.n}} ({{c.v}})</option></select>
          <span class="muted">{{ filteredParams.length }} / {{ spfileTotal }}</span>
        </div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Paramètre</th><th>Valeur</th><th>État</th><th>Catégorie</th><th>Description</th></tr></thead><tbody>
          <tr v-for="p in pagedParams" :key="p.name">
            <td><strong class="mono">{{p.name}}</strong></td>
            <td class="mono">{{p.value || 'NULL'}}</td>
            <td><span class="badge" :class="p.isdefault?'info':'warn'">{{p.isdefault?'Défaut':'Modifié'}}</span></td>
            <td>{{p.cat}}</td>
            <td>{{p.desc}}</td>
          </tr>
        </tbody></table></div>
        <div class="pager">
          <button class="ghost-btn sm" :disabled="paramPage<=1" @click="paramPage--">Précédent</button>
          <span class="muted">Page {{paramPage}} / {{paramTotalPages}}</span>
          <button class="ghost-btn sm" :disabled="paramPage>=paramTotalPages" @click="paramPage++">Suivant</button>
          <span class="muted">Lecture seule - Données depuis V$PARAMETER</span>
        </div>
      </div>

      <div v-else-if="spfileTab==='critical'" class="mt12"><article class="content-card mini"><div class="card-head"><h3>Paramètres Oracle Critiques</h3><p>Ces paramètres ont un impact significatif sur les performances, la stabilité et la sécurité de votre instance Oracle. oradbmon fournit des explications pédagogiques pour vous aider à comprendre leur rôle.</p></div>
        <div class="crit-list"><div class="crit-item" v-for="p in criticalParams" :key="p.name"><div class="crit-top"><strong>{{p.name}}</strong><span class="badge" :class="p.isdefault?'info':'warn'">{{p.isdefault?'Défaut':'Modifié'}}</span></div><p>{{p.desc}}</p><div class="crit-val">Valeur actuelle: {{p.value}}</div></div></div>
        <div class="tip-box mt12"><strong>Bonnes pratiques</strong><ul class="bullets"><li>Documentez chaque modification de paramètre</li><li>Utilisez SCOPE=BOTH pour persister les changements</li><li>Testez les changements en environnement de recette</li><li>Créez un PFILE de sauvegarde avant modifications critiques</li></ul></div>
      </article></div>

      <div v-else class="mt12"><article class="content-card mini"><div class="card-head"><h3>Pédagogie — SPFILE</h3></div><div class="gbody"><p>Le SPFILE permet de modifier les paramètres Oracle de façon persistante. Privilégiez les changements traçables et validez l'impact avant modification en production. Utilisez <code>SHOW PARAMETER</code>, <code>ALTER SYSTEM ... SCOPE=BOTH</code>, et conservez un PFILE de secours.</p></div>
        <div class="tip-box mt12"><strong>Bonnes pratiques</strong><ul class="bullets"><li>Documentez chaque modification de paramètre</li><li>Utilisez SCOPE=BOTH pour persister les changements</li><li>Testez les changements en environnement de recette</li><li>Créez un PFILE de sauvegarde avant modifications critiques</li></ul></div>
      </article></div>
    </Dialog>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#60a5fa,#2563eb);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.intro-right{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1}.sb-value.warn{color:#d97706}
.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:42px;padding:0 1rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.95rem;font-weight:600;cursor:pointer}
.ghost-btn.sm{height:34px;padding:0 .75rem;font-size:.82rem}
.ghost-btn:disabled{opacity:.5;cursor:not-allowed}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.clickable{cursor:pointer}.kpi-card.tone-green{background:linear-gradient(180deg,#f3fbf5,#eaf7ee);border-color:#cfe3d2}.kpi-card.tone-amber{background:linear-gradient(180deg,#fffdf5,#fff7ed);border-color:#fde68a}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.good{background:rgba(255,255,255,.75);color:#15803d}.kpi-tag.warn{background:rgba(255,255,255,.75);color:#b45309}.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.6rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.green{color:#22c55e}.kpi-icon-box.amber{color:#d97706}.kpi-sub{font-size:.82rem;color:#6b7280}
.info-strip{display:flex;gap:1.5rem;padding:.8rem 1rem;margin-bottom:1rem;font-size:.84rem;color:#374151;background:#f8fafc}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-bar.inner{padding:0;margin-top:.5rem;border:1px solid #e5e7eb;border-radius:.5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}
.content-card{padding:1.5rem}.content-card.mini{padding:1rem}.card-head{margin-bottom:1rem}.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.dist-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem}.dist-card{padding:1rem;border:1px solid #e5e7eb;border-radius:.65rem;background:#f9fafb}.dist-top{display:flex;justify-content:space-between;gap:.5rem;align-items:center;margin-bottom:.75rem}.dist-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:.75rem;margin-bottom:.75rem}.dist-stats span{display:block;font-size:1.15rem;font-weight:700;color:#111827}.dist-stats small{font-size:.74rem;color:#6b7280}.link-btn{background:none;border:0;color:#2563eb;font-weight:600;cursor:pointer;padding:0;font-size:.84rem}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.good{background:#ecfdf5;color:#15803d}.badge.warn{background:#fffbeb;color:#b45309}.badge.info{background:#eff6ff;color:#2563eb}
.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.list{display:flex;flex-direction:column;gap:.5rem}.list-btn{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:.85rem 1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;cursor:pointer;text-align:left}.list-btn.active{border-color:#93c5fd;background:#eff6ff}.list-btn strong{display:block;color:#111827}.list-btn small{display:block;color:#6b7280;font-size:.76rem;margin-top:.15rem}
.file-list{display:flex;flex-direction:column;gap:.5rem}.file-row{display:grid;grid-template-columns:18px 1fr auto auto;gap:.6rem;align-items:center;padding:.7rem .8rem;border:1px solid #edf2f7;border-radius:.5rem;background:#f9fafb;font-size:.82rem;color:#374151}.file-row i{color:#64748b}.file-meta strong{display:block;font-size:.82rem;color:#111827}.file-meta small{display:block;font-size:.74rem;color:#6b7280;word-break:break-all}.fsize{font-size:.78rem;color:#6b7280;white-space:nowrap}
.audit-score{display:flex;align-items:baseline;gap:.75rem;margin-bottom:1rem}.audit-score strong{font-size:2.2rem;color:#d97706}.audit-score span{color:#6b7280;font-size:.88rem}.audit-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.audit-item{padding:1rem;border:1px solid #d1fae5;background:#f0fdf4;border-radius:.65rem}.audit-item.warn{border-color:#fde68a;background:#fffbeb}.audit-item.info{border-color:#bfdbfe;background:#eff6ff}.audit-top{display:flex;justify-content:space-between;gap:.5rem;align-items:center;margin-bottom:.35rem}.audit-top strong{color:#111827}.audit-item p{margin:0;color:#4b5563;font-size:.84rem}.audit-meta{margin-top:.45rem;font-size:.76rem;color:#6b7280}
.sub-title{margin:1.25rem 0 .65rem;font-size:.88rem;color:#374151;font-weight:700}.kv-grid{display:grid;gap:.75rem}.kv-grid.four{grid-template-columns:repeat(4,minmax(0,1fr))}.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem}.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}.kv strong{font-size:.88rem;color:#111827}.mt12{margin-top:.75rem}.mt16{margin-top:1rem}.muted{color:#6b7280;font-size:.82rem}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center}
.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px;background:#ecfdf5;color:#15803d}.gbody{padding:1rem;font-size:.88rem;color:#4b5563;line-height:1.65}.gbody p{margin:0}.glossary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gterm{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb}.gterm dt{font-weight:700;color:#1f2937;font-size:.84rem;margin-bottom:.2rem}.gterm dd{margin:0;color:#6b7280;font-size:.8rem;line-height:1.5}
.table-wrap{overflow:auto;max-height:52vh}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;vertical-align:top}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb;position:sticky;top:0;z-index:1}
.filter-row{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin-bottom:.75rem}.filter-input,.filter-select{height:38px;border:1px solid #d1d5db;border-radius:.5rem;padding:0 .75rem;font-size:.84rem;background:#fff}.filter-input{min-width:280px;flex:1}.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.8rem}.pager{display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;margin-top:.75rem}
.spfile-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:.75rem;margin:.75rem 0}.ss{padding:.85rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;text-align:center}.ss strong{display:block;font-size:1.4rem;color:#111827}.ss span{font-size:.78rem;color:#6b7280}
.cat-bars{display:flex;flex-direction:column;gap:.45rem}.cat-bar{display:grid;grid-template-columns:110px 1fr 40px;gap:.5rem;align-items:center;font-size:.8rem}.cat-bar .bar{height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden}.cat-bar .bar div{height:100%;background:#3b82f6}.cat-bar strong{text-align:right;color:#374151}
.bullets{margin:0;padding-left:1.2rem;color:#4b5563;line-height:1.8;font-size:.84rem}.crit-list{display:flex;flex-direction:column;gap:.65rem}.crit-item{padding:.85rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.crit-top{display:flex;justify-content:space-between;gap:.5rem;align-items:center;margin-bottom:.25rem}.crit-top strong{color:#111827}.crit-item p{margin:0;font-size:.82rem;color:#4b5563;line-height:1.5}.crit-val{margin-top:.35rem;font-size:.78rem;color:#6b7280;font-weight:600}.tip-box{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.tip-box strong{display:block;margin-bottom:.35rem;color:#111827}
@media (max-width:1200px){.kpi-cards,.dist-grid,.kv-grid.four{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.two-col,.audit-grid,.toc-grid,.glossary{grid-template-columns:1fr}}
@media (max-width:640px){.kpi-cards,.dist-grid,.kv-grid.four,.spfile-stats{grid-template-columns:1fr}.page-intro{flex-direction:column}.intro-right{justify-content:flex-start}.score-badge{text-align:left}}
</style>