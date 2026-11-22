<script setup lang="ts">
import { ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab = 'overview' | 'details' | 'analysis' | 'recommendations' | 'help'
const tab = ref<Tab>('overview')
const tabs = [
  { id: 'overview' as Tab, l: "Vue d'ensemble", icon: 'pi-gauge' },
  { id: 'details' as Tab, l: 'Détails', b: 5, icon: 'pi-database' },
  { id: 'analysis' as Tab, l: 'Analyse', icon: 'pi-chart-bar' },
  { id: 'recommendations' as Tab, l: 'Recommandations', icon: 'pi-chart-line' },
  { id: 'help' as Tab, l: 'Aide', icon: 'pi-book' },
]
const showDetail = ref(false)
const detailTs = ref('SYSTEM')
function openDetail(name: string) { detailTs.value = name; showDetail.value = true; tab.value = 'details' }
const ts = [
  { name: 'SYSTEM', type: 'Système', pct: 99.21, alloc: '370.00 MB', used: '367.06 MB', free: '2.94 MB', auto: '32767.64 GB', state: 'watch' },
  { name: 'SYSAUX', type: 'Système', pct: 87.29, alloc: '960.00 MB', used: '837.94 MB', free: '122.06 MB', auto: '32767.06 GB', state: 'watch' },
  { name: 'TEMP', type: 'Temporaire', pct: 99.72, alloc: '17.08 GB', used: '17.03 GB', free: '51.20 MB', auto: '14.92 GB', state: 'temp' },
  { name: 'UNDOTBS1', type: 'Système', pct: 16.4, alloc: '210.00 MB', used: '34.44 MB', free: '175.56 MB', auto: '32767.79 GB', state: 'ok' },
  { name: 'USERS', type: 'Utilisateur', pct: 0, alloc: '170.00 MB', used: '0.00 MB', free: '170.00 MB', auto: '32767.83 GB', state: 'ok' },
]
</script>

<template>
  <SupervisionDetailShell active-id="capacite" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})"
    @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel">
      <div><h2 class="intro-title">Capacité Oracle</h2><p class="intro-sub">Gestion intelligente de l'espace disque et des tablespaces</p></div>
      <div class="intro-right"><div class="score-badge"><div class="sb-label">Score de Capacité</div><div class="sb-value">99%</div></div><button class="ghost-btn" disabled><i class="pi pi-file-excel"></i><span>CSV</span></button><button class="ghost-btn" disabled><i class="pi pi-file-pdf"></i><span>PDF</span></button></div>
    </section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Tablespaces à surveiller</div><span class="kpi-tag warn">Surveiller</span></div><div class="kpi-main-row"><div class="kpi-value">2</div><div class="kpi-icon-box amber"><i class="pi pi-exclamation-triangle"></i></div></div><div class="kpi-sub">Surveillance requise</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Utilisation totale</div><span class="kpi-tag warn">Surveiller</span></div><div class="kpi-main-row"><div class="kpi-value">97.2%</div><div class="kpi-icon-box amber"><i class="pi pi-chart-pie"></i></div></div><div class="kpi-sub">18.24 GB / 18.76 GB</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Protection autoextend</div><span class="kpi-tag good">Protection complète</span></div><div class="kpi-main-row"><div class="kpi-value">5/5</div><div class="kpi-icon-box green"><i class="pi pi-shield"></i></div></div><div class="kpi-sub">Protection complète</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Espace libre</div><span class="kpi-tag warn">Surveiller</span></div><div class="kpi-main-row"><div class="kpi-value sm">522.24 MB</div><div class="kpi-icon-box amber"><i class="pi pi-database"></i></div></div><div class="kpi-sub">2.8% disponible</div></article>
    </div></section>

    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist">
        <button v-for="x in tabs" :key="x.id" type="button" role="tab" :aria-selected="tab===x.id" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id">
          <i class="pi tab-ico" :class="x.icon"></i><span>{{x.l}}</span><span v-if="x.b" class="tab-badge">{{x.b}}</span>
        </button>
      </div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <div class="alert warn"><i class="pi pi-exclamation-triangle"></i><div><strong>Tablespaces à surveiller</strong><p>2 tablespace(s) en usage élevé (>90 %, ou >85 % pour SYSTEM/SYSAUX) avec autoextend actif. Surveillance recommandée.</p></div></div>
          <div class="two-col">
            <article class="content-card"><div class="card-head"><h3>Distribution de l'utilisation de l'espace</h3></div><div class="donut-wrap"><div class="donut"><div class="donut-center"><strong>97.2%</strong><span>utilisé</span></div></div><div class="donut-legend"><div><i class="lg red"></i>TEMP (Temporaire)</div><div><i class="lg orange"></i>SYSTEM</div><div><i class="lg amber"></i>SYSAUX</div><div><i class="lg green"></i>UNDOTBS1</div><div><i class="lg slate"></i>USERS</div></div></div><div class="legend-row"><span><i class="lg red"></i>Action immédiate</span><span><i class="lg amber"></i>Surveillance (avec autoextend)</span><span><i class="lg orange"></i>Attention</span><span><i class="lg green"></i>Normal</span></div></article>
            <article class="content-card"><div class="card-head"><h3>État des tablespaces</h3></div>
              <div class="ts-group"><div class="ts-group-title warn">Tablespaces à surveiller (autoextend actif) (2)</div>
                <div class="ts-mini" @click="openDetail('SYSTEM')"><div><div class="tsn">SYSTEM</div><div class="tss">Extension auto</div></div><div class="tsr"><strong class="red">99.21% utilisés</strong><span>370.00 MB</span></div></div>
                <div class="ts-mini" @click="openDetail('SYSAUX')"><div><div class="tsn">SYSAUX</div><div class="tss">Extension auto</div></div><div class="tsr"><strong class="amber">87.29% utilisés</strong><span>960.00 MB</span></div></div>
              </div>
              <div class="ts-group"><div class="ts-group-title">Tablespaces Temporaires (1)</div><div class="ts-mini"><div><div class="tsn">TEMP</div><div class="tss">Extension auto</div></div><div class="tsr"><strong class="red">99.72% utilisés</strong><span>17.08 GB</span></div></div></div>
              <div class="ts-group"><div class="ts-group-title">Autres tablespaces</div><div class="ts-mini"><div><div class="tsn">UNDOTBS1</div><div class="tss">Extension auto</div></div><div class="tsr"><strong class="green">16.4% utilisés</strong><span>210.00 MB</span></div></div><div class="ts-mini"><div><div class="tsn">USERS</div><div class="tss">Extension auto</div></div><div class="tsr"><strong class="green">0% utilisés</strong><span>170.00 MB</span></div></div></div>
            </article>
          </div>
        </div>
        <div v-else-if="tab==='details'" class="tab-pane">
          <article class="content-card">
            <div class="card-head row"><h3>Tous les tablespaces</h3><div class="muted">5 / 5</div></div>
            <div class="table-tools"><div class="search-box"><i class="pi pi-search"></i><span>Rechercher</span></div><label class="toggle-fake"><span>Critiques uniquement</span><span class="switch"></span></label></div>
            <div class="table-wrap"><table class="data-table"><thead><tr><th>Tablespace</th><th>Type</th><th>Utilisation</th><th>Alloué</th><th>Utilisé</th><th>Libre</th><th>Extension auto</th></tr></thead><tbody>
<tr><td><strong>TEMP</strong></td><td>Temporaire</td><td><span class="usage-bad">99.72%</span></td><td>17.08 GB</td><td>17.03 GB</td><td>51.20 MB</td><td><span class="badge warn">14.92 GB</span></td></tr>
<tr><td><strong>SYSTEM</strong></td><td>Système</td><td><span class="usage-bad">99.21%</span></td><td>370.00 MB</td><td>367.06 MB</td><td>2.94 MB</td><td><span class="badge warn">32767.64 GB</span></td></tr>
<tr><td><strong>SYSAUX</strong></td><td>Système</td><td><span class="usage-warn">87.29%</span></td><td>960.00 MB</td><td>837.94 MB</td><td>122.06 MB</td><td><span class="badge warn">32767.06 GB</span></td></tr>
<tr><td><strong>UNDOTBS1</strong></td><td>Système</td><td><span class="usage-ok">16.4%</span></td><td>210.00 MB</td><td>34.44 MB</td><td>175.56 MB</td><td><span class="badge warn">32767.79 GB</span></td></tr>
<tr><td><strong>USERS</strong></td><td>Utilisateur</td><td><span class="usage-ok">0%</span></td><td>170.00 MB</td><td>0.00 MB</td><td>170.00 MB</td><td><span class="badge warn">32767.83 GB</span></td></tr>
</tbody></table></div>
            <div class="table-foot">Affichage de 5 sur 5 tablespaces <span>Total alloué: 18.76 GB | Total utilisé: 18.24 GB</span></div>
          </article>

          <div v-if="showDetail" class="detail-overlay" @click.self="showDetail=false">
            <div class="detail-modal" role="dialog" aria-modal="true" aria-label="Détails tablespace">
              <div class="detail-modal-head"><div class="dmh-left"><div class="dmh-ico"><i class="pi pi-database"></i></div><div><h3>Détails</h3><p>{{detailTs}}</p></div></div><button class="dmh-close" @click="showDetail=false" aria-label="Fermer"><i class="pi pi-times"></i></button></div>
              <div class="detail-modal-body">
                <div class="detail-status-row"><div class="status-left"><i class="pi pi-eye"></i><div><span class="slabel">Statut</span><strong class="amber">Surveillance</strong></div></div><div class="status-chip"><i class="pi pi-exclamation-triangle"></i>99.2% utilisé</div></div>
                <div class="usage-block"><div class="ub-top"><span>Utilisation</span><strong>99.2%</strong></div><div class="ub-bar"><div style="width:99.2%"></div></div></div>
                <div class="detail-grid">
                  <div class="detail-kv blue"><span>Espace utilisé</span><strong>367.06</strong><small>MB</small></div><div class="detail-kv green"><span>Espace libre</span><strong>2.94</strong><small>MB</small></div><div class="detail-kv slate"><span>Taille allouée</span><strong>370.00</strong><small>MB</small></div><div class="detail-kv green2"><span>Extension auto</span><strong>✓</strong><small>Activée</small></div>
                </div>
                <div class="expand-card"><div class="expand-head"><i class="pi pi-bolt"></i><span>Détails de l'extension automatique</span></div><div class="detail-grid two"><div class="detail-kv"><span>MAXSIZE</span><strong>32768.00 GB</strong></div><div class="detail-kv"><span>Croissance totale disponible</span><strong class="green">32767.64 GB</strong></div></div></div>
                <div class="expand-card"><div class="expand-head"><i class="pi pi-database"></i><span>Fichiers du tablespace (1)</span></div>
                  <div class="file-box"><div class="file-name"><span class="fnum">1</span><span class="fname">/opt/oracle/oradata/FREE/FREEPDB1/system01.dbf</span><span class="ok">✓ Disponible</span></div><div class="detail-grid four"><div class="detail-kv"><span>Taille actuelle</span><strong>369.66 MB</strong></div><div class="detail-kv"><span>MAXSIZE</span><strong>32768.00 GB</strong></div><div class="detail-kv"><span>Extension auto</span><strong class="green">✓ Activée</strong></div><div class="detail-kv"><span>Utilisation</span><strong class="red">99.5%</strong></div></div></div>
                </div>
                <div class="expand-card"><div class="expand-head"><i class="pi pi-code"></i><span>Commandes SQL recommandées</span><span class="count">1</span></div>
                  <div class="sql-note warn"><strong>Exemples de commandes SQL à adapter</strong><p>Ces commandes sont des modèles génériques. Remplacez les chemins et valeurs selon votre environnement avant exécution.</p></div>
                  <div class="sql-block"><div class="sql-title">Ajouter un nouveau datafile</div><div class="sql-desc">Distribue la charge sur plusieurs fichiers et augmente la capacité totale</div><pre>-- Ajout d'un nouveau datafile avec autoextend
ALTER TABLESPACE SYSTEM
  ADD DATAFILE '&lt;new_datafile_path&gt;' SIZE 5G
  AUTOEXTEND ON NEXT 1G MAXSIZE 49152G;</pre></div>
                  <div class="sql-note info"><strong>Valeurs indicatives :</strong><p>Les pourcentages d'extension (+30%, +15%, +5%) sont calculés automatiquement selon la taille du tablespace. Ajustez-les en fonction de votre croissance réelle et de votre espace disque disponible.</p></div>
                </div>
                <div class="sql-note warn"><strong>Surveillance recommandée</strong><p>Ce tablespace est en usage élevé (au-delà de son seuil de surveillance) mais dispose encore de 32767.64 GB grâce à l'extension automatique. Surveillez la croissance et planifiez une extension préventive.</p></div>
              </div>
              <div class="detail-modal-foot"><button class="close-btn" @click="showDetail=false">Fermer</button></div>
            </div>
          </div>
        </div>

        <div v-else-if="tab==='analysis'" class="tab-pane">
          <div class="two-col">
            <article class="content-card"><div class="card-head"><h3>Répartition de l'espace</h3><p>Par type de tablespace</p></div>
              <div class="alloc-row"><div class="alloc-top"><span>Espace système</span><strong>98.2% utilisé</strong></div><div class="big-bar"><div style="width:98.2%"></div></div><div class="alloc-sub">18.24 GB sur 18.59 GB</div></div>
              <div class="alloc-row"><div class="alloc-top"><span>Espace utilisateur</span><strong>0.0% utilisé</strong></div><div class="big-bar green"><div style="width:0%"></div></div><div class="alloc-sub">0.00 MB sur 170.00 MB</div></div>
            </article>
            <article class="content-card"><div class="card-head"><h3>Top 10 tablespaces par taille</h3></div><div class="top-list">
              <div v-for="(r,i) in ts" :key="r.name" class="top-row"><span class="rank">#{{i+1}}</span><span class="tn">{{r.name}}</span><span class="tv">{{r.used}} / {{r.alloc}}</span><div class="mini-bar flex1"><div :style="{width:r.pct+'%'}" :class="r.state"></div></div></div>
            </div></article>
          </div>
          <article class="content-card mt16"><div class="card-head"><h3>Analyse de croissance</h3><p>Analyse basée sur l'utilisation actuelle et la configuration autoextend.</p></div>
            <div class="ts-group"><div class="ts-group-title warn">Tablespaces à surveiller (autoextend actif) (2)</div><div class="grow-row"><strong>SYSTEM</strong><span class="ok">✓ Autoextend actif</span><span class="red">99.2%</span><p>32767.64 GB encore disponible grâce à l'autoextend. Surveiller la croissance et planifier une extension future.</p></div><div class="grow-row"><strong>SYSAUX</strong><span class="ok">✓ Autoextend actif</span><span class="amber">87.3%</span><p>32767.06 GB encore disponible grâce à l'autoextend. Surveiller la croissance et planifier une extension future.</p></div></div>
            <div class="alert info mt12"><i class="pi pi-info-circle"></i><div><strong>Recommandation globale</strong><p>2 tablespace(s) en surveillance : autoextend actif et marge disponible. L'échéancier détaillé par tablespace est dans l'onglet Recommandations.</p></div></div>
          </article>
        </div>

        <div v-else-if="tab==='recommendations'" class="tab-pane">
          <div class="reco-headline"><h3>Analyse de vos 5 tablespaces</h3></div>
          <div class="reco-summary"><div class="rs"><strong>0</strong><span>actions urgentes</span></div><div class="rs warn"><strong>2</strong><span>surveillances</span></div><div class="rs"><strong>0</strong><span>préventives</span></div></div>
          <div class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Situation sous contrôle.</strong><p>2 tablespace(s) nécessitent une surveillance régulière.</p></div></div>
          <h4 class="sub-title">Surveillance renforcée (avec autoextend actif)</h4>
          <article class="reco-card" v-for="(r,idx) in [{n:'SYSTEM',pct:'99.21%',margin:'32767.64 GB',max:'32768.00 GB',used:'367.06 MB',alloc:'370.00 MB',sql:`-- Ajout d'un nouveau datafile avec autoextend\nALTER TABLESPACE SYSTEM\n  ADD DATAFILE '<new_datafile_path>' SIZE 5G\n  AUTOEXTEND ON NEXT 1G MAXSIZE 49152G;`},{n:'SYSAUX',pct:'87.29%',margin:'32767.06 GB',max:'32768.00 GB',used:'837.94 MB',alloc:'960.00 MB',sql:`-- Redimensionnement d'un datafile existant\nALTER DATABASE DATAFILE '<datafile_path>' RESIZE 2G;` }]" :key="r.n">
            <div class="reco-top"><div><span class="reco-num">{{idx+1}}.</span><h5>Surveiller {{r.n}}</h5></div><span class="kpi-tag warn">Surveillance</span></div>
            <div class="reco-meta"><span>Effort: Faible</span><span>Risque: Moyen</span><span>Délai : Revue annuelle</span><span class="reco-margin">{{r.margin}}</span></div>
            <p>Utilisation actuelle : {{r.pct}} • Marge avant MAXSIZE : {{r.margin}} ✓ Autoextend</p>
            <div class="plan-box"><div class="plan-title">Plan de surveillance:</div><ul><li>Surveillance annuelle suffisante - Marge très confortable</li><li>Vérifier l'espace disque disponible sur le serveur</li></ul></div>
            <button class="link-btn" @click="detailTs=r.n; showDetail=true">Voir les détails (Pourquoi, Conséquences, SQL)</button>
          </article>
          <div class="muted mt12">Pour plus d'informations sur la gestion de l'espace et les bonnes pratiques, consultez l'onglet <button class="link-inline" @click="tab='help'">Aide</button>.</div>
        </div>

        <div v-else class="tab-pane"><SupervisionHelpGuide domain="capacity" title="Guide de Gestion de l'Espace Oracle" /></div>
      </div>
    </section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;margin-bottom:0;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}
.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#fbbf24,#f59e0b);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;line-height:1.1;color:#111827;letter-spacing:-.02em;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563;font-size:1rem}
.intro-right{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap;justify-content:flex-end}.score-badge{text-align:right;margin-right:.5rem}.sb-label{font-size:.9rem;color:#6b7280;margin-bottom:.15rem}.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1;letter-spacing:-.03em}
.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:42px;padding:0 1rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.95rem;font-weight:600}.ghost-btn.sm{height:34px;font-size:.82rem;padding:0 .75rem}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.tone-amber{background:linear-gradient(180deg,#fffdf5,#fff7ed);border-color:#fde68a}.kpi-card.tone-green{background:linear-gradient(180deg,#f3fbf5,#eaf7ee);border-color:#cfe3d2}
.kpi-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563;font-weight:500}.kpi-tag{display:inline-flex;padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.warn{background:rgba(255,255,255,.75);color:#b45309}.kpi-tag.good{background:rgba(255,255,255,.75);color:#15803d}
.kpi-main-row{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.7rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.amber{color:#d97706}.kpi-icon-box.green{color:#22c55e}.kpi-sub{font-size:.82rem;color:#6b7280}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{appearance:none;border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-badge{font-size:.72rem;background:#e5e7eb;color:#374151;padding:.1rem .45rem;border-radius:999px;font-weight:700}
.tab-content{padding:1.5rem}.tab-pane{animation:fadeIn .18s ease}@keyframes fadeIn{from{opacity:0}to{opacity:1}}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #e5e7eb;margin-bottom:1rem}.alert.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.alert.ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.alert i{margin-top:.1rem}.alert p{margin:.2rem 0 0;font-size:.86rem;line-height:1.5}.alert strong{font-size:.95rem}
.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.mt16{margin-top:1rem}.mt12{margin-top:.75rem}
.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.donut-wrap{display:flex;gap:1.5rem;align-items:center}.donut{width:180px;height:180px;border-radius:50%;background:conic-gradient(#ef4444 0 91%,#f59e0b 91% 96%,#eab308 96% 99%,#22c55e 99% 100%);position:relative;flex-shrink:0}.donut::after{content:"";position:absolute;inset:28px;background:#fff;border-radius:50%}.donut-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:1}.donut-center strong{font-size:1.6rem;color:#111827}.donut-center span{font-size:.78rem;color:#6b7280}.donut-legend{display:flex;flex-direction:column;gap:.45rem;font-size:.84rem;color:#4b5563}
.legend-row{display:flex;flex-wrap:wrap;gap:1rem;margin-top:1rem;padding-top:1rem;border-top:1px solid #edf2f7;font-size:.8rem;color:#4b5563}.lg{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:.35rem;vertical-align:middle}.lg.red{background:#ef4444}.lg.orange{background:#f97316}.lg.amber{background:#f59e0b}.lg.green{background:#22c55e}.lg.slate{background:#94a3b8}
.ts-group{margin-bottom:1rem}.ts-group:last-child{margin-bottom:0}.ts-group-title{font-size:.78rem;font-weight:700;color:#6b7280;text-transform:uppercase;margin-bottom:.5rem}.ts-group-title.warn{color:#b45309}
.ts-mini{display:flex;justify-content:space-between;gap:1rem;padding:.7rem .8rem;border:1px solid #e5e7eb;border-radius:.55rem;margin-bottom:.5rem;cursor:pointer}.ts-mini:hover{background:#f9fafb}.tsn{font-weight:700;color:#111827}.tss{font-size:.74rem;color:#6b7280}.tsr{text-align:right}.tsr strong{display:block;font-size:.84rem}.tsr span{font-size:.74rem;color:#6b7280}.red{color:#dc2626}.amber{color:#d97706}.green{color:#16a34a}
.table-tools{display:flex;justify-content:space-between;gap:1rem;margin-bottom:1rem;align-items:center}.search-box{display:flex;align-items:center;gap:.5rem;padding:.6rem .8rem;border:1px solid #d1d5db;border-radius:.5rem;color:#9ca3af;min-width:240px;font-size:.9rem}.toggle-fake{display:flex;align-items:center;gap:.6rem;font-size:.85rem;color:#374151}.toggle-fake .switch{width:42px;height:24px;border-radius:999px;background:#d1d5db;position:relative}.toggle-fake .switch::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff}
.table-wrap{overflow:auto;border:1px solid #e5e7eb;border-radius:.6rem}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.8rem .75rem;border-bottom:1px solid #edf2f7;text-align:left;white-space:nowrap}.data-table th{font-size:.75rem;color:#6b7280;text-transform:none;letter-spacing:0;background:#f9fafb;font-weight:600}.data-table tr.clickable{cursor:pointer}.data-table tr.clickable:hover{background:#f9fafb}.data-table tbody tr:last-child td{border-bottom:0}
.type-pill{display:inline-flex;padding:.15rem .55rem;border-radius:.35rem;font-size:.75rem;font-weight:600;border:1px solid #e5e7eb;color:#374151;background:#fff}.type-pill.temp{color:#2563eb;border-color:#bfdbfe}.type-pill.sys{color:#4b5563}.type-pill.usr{color:#374151}
.pct-cell{display:flex;align-items:center;gap:.5rem}.mini-bar{width:90px;height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden}.mini-bar div{height:100%}.mini-bar div.watch{background:#f59e0b}.mini-bar div.temp{background:#3b82f6}.mini-bar div.ok{background:#22c55e}.mini-bar.flex1{flex:1;width:auto}.pct-cell span.watch{color:#d97706;font-weight:700}.pct-cell span.temp{color:#2563eb;font-weight:700}.pct-cell span.ok{color:#16a34a;font-weight:700}
.auto-pill{display:inline-flex;align-items:center;gap:.35rem;font-size:.78rem;color:#374151}.auto-pill i{color:#16a34a;font-size:.75rem}
.table-foot{display:flex;justify-content:space-between;gap:1rem;margin-top:.75rem;font-size:.78rem;color:#6b7280}

.detail-overlay{position:fixed;inset:0;background:rgba(15,23,42,.45);backdrop-filter:blur(2px);z-index:1000;display:flex;align-items:center;justify-content:center;padding:1rem}
.detail-modal{width:min(900px,100%);max-height:90vh;background:#fff;border-radius:.85rem;box-shadow:0 24px 60px rgba(15,23,42,.25);overflow:hidden;display:flex;flex-direction:column}
.detail-modal-head{display:flex;justify-content:space-between;align-items:center;padding:1rem 1.25rem;background:linear-gradient(90deg,#f97316,#ea580c);color:#fff}.dmh-left{display:flex;gap:.75rem;align-items:center}.dmh-ico{width:42px;height:42px;border-radius:.65rem;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:1.2rem}.detail-modal-head h3{margin:0;font-size:1.3rem}.detail-modal-head p{margin:.1rem 0 0;font-size:.85rem;color:#ffedd5}.dmh-close{width:36px;height:36px;border:0;background:rgba(255,255,255,.12);color:#fff;border-radius:.5rem;cursor:pointer}.dmh-close:hover{background:rgba(255,255,255,.2)}
.detail-modal-body{padding:1.25rem;overflow:auto}.detail-modal-foot{padding:1rem 1.25rem;border-top:1px solid #e5e7eb;background:#f9fafb;display:flex;justify-content:flex-end}.close-btn{background:#ea580c;color:#fff;border:0;padding:.65rem 1.2rem;border-radius:.5rem;font-weight:700;cursor:pointer}
.detail-status-row{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1rem}.status-left{display:flex;gap:.65rem;align-items:center}.status-left i{font-size:1.5rem;color:#ea580c}.slabel{display:block;font-size:.78rem;color:#6b7280}.status-left strong{font-size:1.15rem}.status-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.45rem .8rem;border:1px solid #fed7aa;background:#fff7ed;color:#ea580c;border-radius:.45rem;font-size:.82rem;font-weight:600}
.usage-block{margin-bottom:1rem}.ub-top{display:flex;justify-content:space-between;font-size:.85rem;color:#374151;margin-bottom:.35rem;font-weight:600}.ub-bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}.ub-bar div{height:100%;background:#f97316}
.detail-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.75rem;margin-bottom:1rem}.detail-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.detail-grid.four{grid-template-columns:repeat(4,minmax(0,1fr))}.detail-kv{padding:.85rem;background:#f9fafb;border:1px solid #edf2f7;border-radius:.6rem}.detail-kv span{display:block;font-size:.72rem;color:#6b7280;margin-bottom:.2rem;text-transform:uppercase}.detail-kv strong{font-size:1.15rem;color:#111827;display:block}.detail-kv small{font-size:.75rem;color:#6b7280}.detail-kv.blue{background:#eff6ff;border-color:#bfdbfe}.detail-kv.green,.detail-kv.green2{background:#f0fdf4;border-color:#bbf7d0}.detail-kv.slate{background:#f8fafc}
.expand-card{border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1rem;background:#fff}.expand-head{display:flex;align-items:center;gap:.5rem;font-weight:700;color:#374151;font-size:.92rem;margin-bottom:.85rem}.expand-head i{color:#7c3aed}.expand-head .count{margin-left:auto;background:#dbeafe;color:#2563eb;font-size:.72rem;padding:.1rem .45rem;border-radius:999px}
.sub-title{margin:1.25rem 0 .65rem;font-size:.88rem;color:#374151;font-weight:700}
.file-box{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.file-name{font-size:.84rem;color:#374151;margin-bottom:.75rem;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}.file-name .ok{color:#16a34a;font-weight:600;font-size:.78rem;margin-left:auto}.fnum{width:28px;height:28px;border-radius:.4rem;background:#2563eb;color:#fff;display:grid;place-items:center;font-size:.8rem;font-weight:700;flex-shrink:0}.fname{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.78rem;color:#374151;word-break:break-all}
.sql-note{padding:.85rem 1rem;border-radius:.55rem;margin-bottom:.85rem;font-size:.84rem}.sql-note.warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e}.sql-note.info{background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af}.sql-note p{margin:.25rem 0 0}.sql-block{border:1px solid #e5e7eb;border-radius:.55rem;overflow:hidden;margin-bottom:.85rem}.sql-title{padding:.6rem .8rem;background:#f3f4f6;font-size:.84rem;font-weight:700;color:#374151;border-bottom:1px solid #e5e7eb}.sql-desc{padding:.45rem .8rem;background:#f9fafb;font-size:.78rem;color:#6b7280;border-bottom:1px solid #e5e7eb}.sql-block pre{margin:0;padding:.9rem;background:#0f172a;color:#e2e8f0;font-size:.75rem;line-height:1.55;overflow:auto}
.alloc-row{margin-bottom:1rem}.alloc-top{display:flex;justify-content:space-between;font-size:.86rem;color:#374151;margin-bottom:.35rem}.big-bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}.big-bar div{height:100%;background:linear-gradient(90deg,#fb923c,#ef4444)}.big-bar.green div{background:#22c55e}.alloc-sub{font-size:.76rem;color:#6b7280;margin-top:.3rem}
.top-list{display:flex;flex-direction:column;gap:.6rem}.top-row{display:grid;grid-template-columns:34px 90px 140px 1fr;gap:.6rem;align-items:center;font-size:.82rem}.rank{color:#6b7280;font-weight:700}.tn{font-weight:600;color:#374151}.tv{color:#6b7280;font-size:.76rem;text-align:right}
.grow-row{padding:.8rem 0;border-bottom:1px solid #edf2f7}.grow-row:last-child{border-bottom:0;padding-bottom:0}.grow-row strong{margin-right:.5rem}.grow-row p{margin:.3rem 0 0;font-size:.82rem;color:#6b7280;line-height:1.5}.ok{color:#16a34a;font-size:.78rem;font-weight:600;margin-right:.5rem}
.reco-headline h3{margin:0 0 1rem;font-size:1.35rem;color:#111827}.reco-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem;margin-bottom:1rem}.rs{padding:1rem;border:1px solid #e5e7eb;border-radius:.65rem;background:#f9fafb;text-align:center}.rs strong{display:block;font-size:1.6rem;color:#111827}.rs span{font-size:.8rem;color:#6b7280}.rs.warn{background:#fffbeb;border-color:#fde68a}.rs.warn strong{color:#d97706}
.reco-card{padding:1.15rem;border:1px solid #fde68a;background:#fffbeb;border-radius:.65rem;margin-bottom:.75rem}.reco-top{display:flex;justify-content:space-between;align-items:flex-start;gap:1rem}.reco-top>div{display:flex;gap:.35rem;align-items:center}.reco-num{font-size:1rem;font-weight:700;color:#92400e}.reco-top h5{margin:0;font-size:1rem;color:#92400e}.reco-meta{display:flex;gap:1rem;flex-wrap:wrap;font-size:.76rem;color:#92400e;margin:.45rem 0;align-items:center}.reco-margin{margin-left:auto;font-weight:700;color:#92400e}.reco-card p{margin:.35rem 0;font-size:.84rem;color:#78350f}.plan-box{margin:.65rem 0;padding:.65rem .75rem;background:rgba(255,255,255,.45);border-radius:.5rem}.plan-title{font-size:.82rem;font-weight:700;color:#92400e;margin-bottom:.25rem}.reco-card ul{margin:0;padding-left:1.1rem;font-size:.82rem;color:#78350f;line-height:1.6}.link-btn{background:none;border:0;color:#2563eb;font-size:.82rem;font-weight:600;padding:0;cursor:pointer}.link-inline{background:none;border:0;color:#2563eb;font-weight:600;padding:0;cursor:pointer;text-decoration:underline}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center;flex-shrink:0}
.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px}.glevel.beg{background:#ecfdf5;color:#15803d}.gbody{padding:1rem}.glossary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gterm{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb}.gterm dt{font-weight:700;color:#1f2937;font-size:.84rem;margin-bottom:.2rem}.gterm dd{margin:0;color:#6b7280;font-size:.8rem;line-height:1.5}
.gtext{margin:0 0 .85rem;color:#4b5563;font-size:.88rem;line-height:1.65}.gcols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gbox{padding:.85rem;border:1px solid #e5e7eb;border-radius:.55rem;background:#f9fafb}.gbox h5{margin:0 0 .45rem;font-size:.84rem;color:#111827}.gbox ul{margin:0;padding-left:1.1rem;color:#4b5563;font-size:.82rem;line-height:1.6}
@media (max-width:1200px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.two-col,.glossary,.toc-grid,.detail-grid.four{grid-template-columns:1fr}.detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.top-row{grid-template-columns:34px 80px 1fr;}.top-row .tv{grid-column:2/-1;text-align:left}}
@media (max-width:640px){.kpi-cards,.reco-summary,.detail-grid,.detail-grid.two{grid-template-columns:1fr}.page-intro{flex-direction:column}.intro-right{justify-content:flex-start}.score-badge{text-align:left}}
</style>