<script setup lang="ts">
import { ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab='overview'|'chains'|'long'|'analysis'|'help'
const tab = ref<Tab>('overview')
const lockTypes = [
  {code:'KT',label:'Verrou interne Oracle (type KT) — non documenté publiquement, transitoire et généralement sans impact',n:3,p:'42.9%'},
  {code:'RD',label:'Verrou interne Oracle (type RD) — non documenté publiquement, transitoire et généralement sans impact',n:1,p:'14.3%'},
  {code:'RS',label:'Reclaimable Space — Verrou interne de gestion d\'espace récupérable',n:1,p:'14.3%'},
  {code:'XR',label:'Quiesce / Force Logging — Verrou d\'administration Oracle (mise en quiescence, force logging)',n:1,p:'14.3%'},
  {code:'CF',label:'Control File Lock — Verrou sur le fichier de contrôle Oracle (métadonnées de la base)',n:1,p:'14.3%'},
]
</script>
<template>
  <SupervisionDetailShell active-id="verrous" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Gestion des Verrous Oracle</h2><p class="intro-sub">Analyse des blocages, sessions longues et contentions</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Score des Verrous</div><div class="sb-value">100%</div></div></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Sessions bloquantes</div><span class="kpi-tag good">Optimal</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box green"><i class="pi pi-lock-open"></i></div></div><div class="kpi-sub">Aucun blocage</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Deadlocks</div><span class="kpi-tag good">Optimal</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box green"><i class="pi pi-ban"></i></div></div><div class="kpi-sub">Aucun deadlock</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Sessions longues</div><span class="kpi-tag good">Optimal</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box green"><i class="pi pi-clock"></i></div></div><div class="kpi-sub">Seuil de surveillance : > 1h</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Verrous totaux</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value">7</div><div class="kpi-icon-box slate"><i class="pi pi-lock"></i></div></div><div class="kpi-sub">Verrous Oracle actifs observés</div></article>
    </div></section>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble',i:'pi-chart-pie'},{id:'chains',l:'Chaînes de blocage',i:'pi-sitemap'},{id:'long',l:'Sessions longues',i:'pi-clock'},{id:'analysis',l:'Analyse & Actions',i:'pi-bolt'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <div class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Diagnostic des verrous</strong><p>Aucune contention détectée. 7 verrou(x) Oracle actif(s) — activité transactionnelle normale. Aucun blocage actif.</p></div></div>
          <article class="content-card"><div class="card-head"><h3>Distribution des types de verrous</h3><p>Instantané</p></div>
            <div class="lock-list">
              <div class="lock-row" v-for="l in lockTypes" :key="l.code"><div class="lr-left"><strong>{{l.code}}</strong><span>{{l.label}}</span></div><div class="lr-mid"><div class="bar"><div :style="{width:l.p}"></div></div></div><div class="lr-right"><strong>{{l.n}} verrou(x)</strong><span>{{l.p}}</span></div></div>
            </div>
            <div class="tip-box mt16"><strong>Astuce :</strong> Les verrous sont normaux en Oracle — ils protègent l'intégrité des données. Seuls les blocages prolongés ou les deadlocks nécessitent une intervention.</div>
            <div class="muted mt12">Source : V$LOCK + V$SESSION — Tous les types de verrous Oracle actifs</div>
          </article>
        </div>
        <div v-else-if="tab==='chains'" class="tab-pane">
          <article class="content-card"><div class="card-head"><h3>Chaînes de blocage</h3></div><div class="empty-panel"><i class="pi pi-lock-open"></i><p><strong>Aucune chaîne de blocage</strong><br/>Toutes les transactions s'exécutent sans contention. Source : V$SESSION (blocking_session)</p></div></article>
        </div>
        <div v-else-if="tab==='long'" class="tab-pane">
          <article class="content-card"><div class="card-head"><h3>Sessions longues</h3><p>Seuil de surveillance : > 1h</p></div><div class="empty-panel"><i class="pi pi-clock"></i><p><strong>Aucune session longue détectée</strong><br/>Toutes les sessions ont une durée normale. Source : V$SESSION — Sessions utilisateur > 1 heure</p></div></article>
        </div>
        <div v-else-if="tab==='analysis'" class="tab-pane">
          <article class="content-card"><div class="card-head"><h3>Aucune contention détectée</h3><p>Le système de verrouillage fonctionne normalement. Aucun blocage actif.</p></div>
            <h4 class="sub-title">Indicateurs</h4>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Indicateur</th><th>Valeur</th><th>Niveau</th></tr></thead><tbody>
<tr><td>Chaînes de blocage</td><td><strong>Aucune</strong></td><td><span class='badge good'>Normal</span></td></tr>
<tr><td>Deadlocks</td><td><strong>Aucun</strong></td><td><span class='badge good'>Normal</span></td></tr>
<tr><td>Sessions bloquantes</td><td><strong>Aucune</strong></td><td><span class='badge good'>Normal</span></td></tr>
<tr><td>Sessions longues (> 1h)</td><td><strong>Aucune</strong></td><td><span class='badge good'>Normal</span></td></tr>
<tr><td>Verrous actifs</td><td><strong>7 verrou(x)</strong></td><td><span class='badge good'>Normal</span></td></tr>
              </tbody></table></div>
          </article>
        </div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="locks" title="Guide des Verrous Oracle" /></div>
      </div>
    </section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}
.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#f87171,#ef4444);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;min-height:140px}.kpi-card.tone-green{background:linear-gradient(180deg,#f3fbf5,#eaf7ee);border-color:#cfe3d2}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.good{background:rgba(255,255,255,.75);color:#15803d}.kpi-tag.info{background:rgba(255,255,255,.75);color:#475569}
.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.green{color:#22c55e}.kpi-icon-box.slate{color:#64748b}.kpi-sub{font-size:.82rem;color:#6b7280}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}
.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #bbf7d0;background:#f0fdf4;color:#166534;margin-bottom:1rem}.alert p{margin:.2rem 0 0;font-size:.86rem}
.lock-row{display:grid;grid-template-columns:minmax(0,1fr) 160px 120px;gap:1rem;align-items:center;padding:.8rem 0;border-bottom:1px solid #edf2f7}.lock-row:last-child{border-bottom:0}.lr-left strong{display:block;color:#111827;font-size:.88rem}.lr-left span{display:block;font-size:.76rem;color:#6b7280;line-height:1.45;margin-top:.15rem}.bar{height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden}.bar div{height:100%;background:#ef4444}.lr-right{text-align:right}.lr-right strong{display:block;font-size:.84rem;color:#111827}.lr-right span{font-size:.76rem;color:#6b7280}
.tip-box{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;font-size:.84rem;color:#4b5563;line-height:1.6}
.empty-panel{min-height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;color:#9ca3af;border:1px dashed #e5e7eb;border-radius:.6rem;background:#fafafa;text-align:center;padding:1rem}.empty-panel i{font-size:1.8rem;color:#22c55e}.empty-panel p{margin:0;font-size:.86rem;color:#6b7280}
.sub-title{margin:0 0 .65rem;font-size:.88rem;color:#374151;font-weight:700}.table-wrap{overflow:auto}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.good{background:#ecfdf5;color:#15803d}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center}
.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px;background:#ecfdf5;color:#15803d}.gbody{padding:1rem}.glossary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gterm{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb}.gterm dt{font-weight:700;color:#1f2937;font-size:.84rem;margin-bottom:.2rem}.gterm dd{margin:0;color:#6b7280;font-size:.8rem;line-height:1.5}
.muted{color:#6b7280;font-size:.82rem}.mt12{margin-top:.75rem}.mt16{margin-top:1rem}
@media (max-width:1200px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.lock-row{grid-template-columns:1fr}.lr-right{text-align:left}.toc-grid,.glossary{grid-template-columns:1fr}}
@media (max-width:640px){.kpi-cards{grid-template-columns:1fr}.page-intro{flex-direction:column}}
</style>