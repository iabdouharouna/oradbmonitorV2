<script setup lang="ts">
import { computed, ref } from 'vue'
import Dialog from 'primevue/dialog'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import processesData from '@/data/processesList.json'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab = 'overview'|'system'|'user'|'help'
const tab = ref<Tab>('overview')
const essentialOnly = ref(false)
const detail = ref<any|null>(null)
const processRows = (processesData as string[][]).slice(1)
const processes = processRows.map(r=>({name:r[0],state:r[1],mem:r[2],dur:r[3],desc:r[4],tag: /PMON|SMON|LGWR|DBW0|CKPT/.test(r[0])?'Essentiel': /MMON|MMNL/.test(r[0])?'Monitoring': /ARC/.test(r[0])?'Archivage': /RECO/.test(r[0])?'Récupération':'Système', pct:''}))
const filtered = computed(() => essentialOnly.value ? processes.filter(p=>p.tag==='Essentiel') : processes)
</script>
<template>
  <SupervisionDetailShell active-id="processus" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Processus Oracle</h2><p class="intro-sub">Monitoring et analyse des processus Oracle</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Score des Processus</div><div class="sb-value">100%</div></div></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Slots processus</div><span class="kpi-tag good">Optimal</span></div><div class="kpi-main-row"><div class="kpi-value">93/200</div><div class="kpi-icon-box green"><i class="pi pi-server"></i></div></div><div class="kpi-sub">46.5% utilisé</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Processus essentiels</div><span class="kpi-tag good">Opérationnel</span></div><div class="kpi-main-row"><div class="kpi-value">5/5</div><div class="kpi-icon-box green"><i class="pi pi-check-circle"></i></div></div><div class="kpi-sub">PMON, SMON, LGWR, DBW0, CKPT</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Empreinte mémoire</div><span class="kpi-tag good">Optimal</span></div><div class="kpi-main-row"><div class="kpi-value sm">428 MB</div><div class="kpi-icon-box green"><i class="pi pi-chart-bar"></i></div></div><div class="kpi-sub">83.7% de PGA_AGGREGATE_TARGET (512 MB)</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Processus utilisateur</div><span class="kpi-tag info">Aucun</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box slate"><i class="pi pi-users"></i></div></div><div class="kpi-sub">Aucun processus utilisateur connecté</div></article>
    </div></section>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble',i:'pi-chart-pie'},{id:'system',l:'Processus système',i:'pi-server'},{id:'user',l:'Processus utilisateur',i:'pi-users'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <div class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Tous les processus sont opérationnels — Aucune action requise</strong><p>100% — Excellent</p></div></div>
          <p class="muted mb16">12 processus détectés dont 5/5 essentiels — supervision à distance</p>
          <div class="two-col">
            <article class="content-card"><div class="card-head"><h3>Contexte technique</h3></div>
              <div class="list"><div class="list-item"><div><strong>Mode de connexion</strong><p>Supervision à distance</p></div><span class="muted">oradbmon interroge la base en lecture seule via le protocole Oracle Net, sans agent sur le serveur.</span></div>
              <div class="list-item"><div><strong>Source des données</strong><p>Vues Oracle standard</p></div><span class="muted">V$SESSION, V$PROCESS · 49ms</span></div>
              <div class="list-item"><div><strong>Accès aux données</strong></div><span class="muted">✓ Métriques système Oracle ✓ Sans agent sur le serveur</span></div></div>
            </article>
            <article class="content-card"><div class="card-head"><h3>Processus système</h3></div>
              <div class="big-stat"><strong>12</strong><span>Mém. 134 MB</span></div><p class="muted">12 en service</p><p class="muted">Moteurs internes de la base (écriture, maintenance, journalisation...)</p>
              <div class="divider"></div><h4 class="sub-title">Processus utilisateur</h4><div class="big-stat"><strong>0</strong><span>aucune</span></div><p class="muted">Normal en supervision à distance — seul oradbmon est connecté</p>
            </article>
          </div>
          <article class="content-card mt16"><div class="card-head"><h3>Processus essentiels</h3><p>5/5 opérationnels</p></div><div class="essential-grid"><div class="essential" v-for="p in processes.filter(x=>x.tag==='Essentiel')" :key="p.name"><div class="e-ico"><i class="pi pi-check"></i></div><div><strong>{{p.name}}</strong><span>{{ {PMON:'Nettoyage processus',SMON:'Maintenance système',LGWR:'Écriture des journaux',DBW0:'Écriture des données',CKPT:'Points de contrôle'}[p.name] }}</span></div></div></div></article>
        </div>
        <div v-else-if="tab==='system'" class="tab-pane">
          <article class="content-card"><div class="card-head row"><div><h3>Processus système</h3><p>12 processus</p></div><div class="head-controls"><span class="muted">Mém. 134 MB (Moy. 11 MB/proc.) · Mode supervision à distance · 49ms</span><label class="toggle"><input type="checkbox" v-model="essentialOnly"><span>Essentiels uniquement</span></label></div></div>
            <div class="alert info"><i class="pi pi-info-circle"></i><div><strong>Processus ARC multiples</strong><p>Chaque processus ARC visible correspond à une session d'archivage active. Plusieurs processus ARC peuvent coexister pour améliorer les performances d'archivage.</p></div></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Nom</th><th>Statut</th><th>Mémoire (MB)</th><th>Durée</th><th>Détails</th></tr></thead><tbody>
              <tr v-for="(p,i) in filtered" :key="p.name+i"><td><div class="proc-name"><strong>{{p.name}}</strong><span class="badge" :class="p.tag==='Essentiel'?'good':'info'">{{p.tag}}</span></div><p class="proc-desc">{{p.desc}}</p></td><td><span class="badge good">{{p.state}}</span></td><td><strong>{{p.mem}}</strong><div class="muted">{{p.pct}}</div></td><td>{{p.dur}}</td><td><button class="ghost-btn sm" @click="detail=p">Voir</button></td></tr>
            </tbody></table></div>
            <div class="table-foot">Source: V$PROCESS / V$SESSION (lecture seule) · Temps de collecte: 49ms</div>
          </article>
        </div>
        <div v-else-if="tab==='user'" class="tab-pane">
          <article class="content-card"><div class="empty-big"><i class="pi pi-users"></i><h3>Aucune session utilisateur détectée</h3><p>Aucune session applicative n'est active sur cette base pour le moment. Le nombre de sessions visibles dépend de l'activité de la base et de vos privilèges de lecture, pas du poste depuis lequel oradbmon se connecte.</p></div>
            <h4 class="sub-title">Pourquoi 0 session ?</h4>
            <ul class="bullets"><li>Aucune application n'est connectée à la base en ce moment</li><li>Les connexions de supervision oradbmon sont automatiquement exclues du tableau pour ne pas fausser le diagnostic métier</li><li>Selon vos privilèges, certaines sessions applicatives peuvent ne pas être visibles</li></ul>
            <div class="info-strip"><span>12 sessions détectées → 12 système, 0 applicative(s)</span><span>Mode : supervision à distance · 12 processus système actifs</span><button class="ghost-btn sm" @click="tab='system'">Voir les processus système</button></div>
          </article>
        </div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="processes" title="Guide des Processus Oracle" /></div>
      </div>
    </section>
    <Dialog v-model:visible="detail" modal header="Détail processus" :style="{width:'min(640px,94vw)'}"><div v-if="detail" class="detail-dialog"><div class="kv-grid two"><div class="kv"><span>Nom</span><strong>{{detail.name}}</strong></div><div class="kv"><span>Type</span><strong>{{detail.tag}}</strong></div><div class="kv"><span>Statut</span><strong>{{detail.state}}</strong></div><div class="kv"><span>Mémoire</span><strong>{{detail.mem}}</strong></div></div><p class="muted mt12">{{detail.desc}}</p></div></Dialog>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}
.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#60a5fa,#3b82f6);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800;letter-spacing:-.02em}.intro-sub{margin:.45rem 0 0;color:#4b5563}.intro-right{display:flex;align-items:center;gap:.75rem}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.tone-green{background:linear-gradient(180deg,#f3fbf5,#eaf7ee);border-color:#cfe3d2}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}
.kpi-top{display:flex;justify-content:space-between;gap:.5rem;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.good{background:rgba(255,255,255,.75);color:#15803d}.kpi-tag.info{background:rgba(255,255,255,.75);color:#475569}
.kpi-main-row{display:flex;justify-content:space-between;gap:.75rem}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.7rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.green{color:#22c55e}.kpi-icon-box.slate{color:#64748b}.kpi-sub{font-size:.82rem;color:#6b7280}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin-bottom:1rem}.alert.ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.alert p{margin:.2rem 0 0;font-size:.86rem}
.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.list{display:flex;flex-direction:column;gap:.75rem}.list-item{padding:.85rem;border:1px solid #edf2f7;border-radius:.55rem;background:#f9fafb}.list-item strong{display:block;color:#111827}.list-item p,.muted{margin:.15rem 0 0;color:#6b7280;font-size:.82rem}.mb16{margin-bottom:1rem}.mt16{margin-top:1rem}.mt12{margin-top:.75rem}
.big-stat{display:flex;align-items:baseline;gap:.5rem}.big-stat strong{font-size:2rem;color:#111827}.big-stat span{color:#6b7280;font-size:.85rem}.divider{height:1px;background:#edf2f7;margin:1rem 0}.sub-title{margin:1rem 0 .65rem;font-size:.88rem;color:#374151;font-weight:700}
.essential-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.75rem}.essential{padding:.85rem;border:1px solid #d1fae5;background:#f0fdf4;border-radius:.6rem;display:flex;gap:.65rem}.e-ico{width:28px;height:28px;border-radius:999px;background:#22c55e;color:#fff;display:grid;place-items:center;flex-shrink:0;font-size:.75rem}.essential strong{display:block;font-size:.9rem;color:#166534}.essential span{font-size:.75rem;color:#4b5563}
.table-wrap{overflow:auto}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.8rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;vertical-align:top}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb}
.proc-name{display:flex;align-items:center;gap:.45rem;margin-bottom:.25rem}.proc-desc{margin:0;color:#6b7280;font-size:.78rem;line-height:1.45;max-width:520px}.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.good{background:#ecfdf5;color:#15803d}.badge.info{background:#eff6ff;color:#2563eb}
.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:34px;padding:0 .75rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.82rem;font-weight:600}.head-controls{display:flex;align-items:center;gap:1rem;flex-wrap:wrap;justify-content:flex-end}.toggle{display:inline-flex;align-items:center;gap:.45rem;font-size:.82rem;color:#4b5563}.table-foot{margin-top:.75rem;font-size:.78rem;color:#6b7280}
.empty-big{text-align:center;padding:2rem 1rem}.empty-big i{font-size:2.5rem;color:#9ca3af}.empty-big h3{margin:.75rem 0 .5rem;color:#374151}.empty-big p{max-width:760px;margin:0 auto;color:#6b7280;line-height:1.6}.bullets{margin:.5rem 0 1rem;padding-left:1.2rem;color:#4b5563;line-height:1.7}.info-strip{display:flex;gap:1rem;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:1rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.6rem;font-size:.84rem;color:#4b5563}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center}
.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px}.glevel.beg{background:#ecfdf5;color:#15803d}.gbody{padding:1rem}.glossary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gterm{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb}.gterm dt{font-weight:700;color:#1f2937;font-size:.84rem;margin-bottom:.2rem}.gterm dd{margin:0;color:#6b7280;font-size:.8rem;line-height:1.5}
.kv-grid{display:grid;gap:.75rem}.kv-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem}.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}.kv strong{font-size:.88rem;color:#111827}
@media (max-width:1200px){.kpi-cards,.essential-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.two-col,.toc-grid,.glossary{grid-template-columns:1fr}}
@media (max-width:640px){.kpi-cards,.kv-grid.two{grid-template-columns:1fr}.page-intro{flex-direction:column}.intro-right{justify-content:flex-start}.score-badge{text-align:left}}
</style>