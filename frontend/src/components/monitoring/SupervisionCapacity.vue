<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav, capacityData, domainSnapshot, dbVersion, uptimeLabel } = d
type Tab = 'overview' | 'details' | 'analysis' | 'recommendations' | 'help'
const tab = ref<Tab>('overview')
const tabs = computed(() => [
  { id: 'overview' as Tab, l: "Vue d'ensemble", icon: 'pi-gauge' },
  { id: 'details' as Tab, l: 'Détails', b: tablespaces.value.length, icon: 'pi-database' },
  { id: 'analysis' as Tab, l: 'Analyse', icon: 'pi-chart-bar' },
  { id: 'recommendations' as Tab, l: 'Recommandations', icon: 'pi-chart-line' },
  { id: 'help' as Tab, l: 'Aide', icon: 'pi-book' },
])
const showDetail = ref(false)
const selected = ref<any | null>(null)

const capSnap = computed(() => domainSnapshot('capacity'))
const hasReal = computed(() => capSnap.value?.status === 'success' && !!capacityData.value)

function n(v: unknown, digits = 2) {
  const num = Number(v ?? 0)
  return Number.isFinite(num) ? num.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits }) : '—'
}
function mbLabel(v: unknown) {
  const mb = Number(v ?? 0)
  if (!Number.isFinite(mb)) return '—'
  if (mb >= 1024) return `${n(mb / 1024, 2)} GB`
  return `${n(mb, 2)} MB`
}

const tablespaces = computed(() => {
  const rows = (capacityData.value?.tablespaces as any[] | undefined) ?? []
  return rows.map((r) => {
    const name = String(r.name ?? '')
    const pct = Number(r.used_pct ?? 0)
    const type = name.toUpperCase().includes('TEMP') ? 'Temporaire' : ['SYSTEM', 'SYSAUX', 'UNDOTBS1'].includes(name.toUpperCase()) ? 'Système' : 'Utilisateur'
    const state = pct >= 95 ? 'crit' : pct >= 85 ? 'watch' : 'ok'
    return {
      ...r,
      name,
      type,
      pct,
      size_mb: Number(r.size_mb ?? 0),
      used_mb: Number(r.used_mb ?? 0),
      free_mb: Number(r.free_mb ?? 0),
      auto: String(r.autoextensible ?? '—'),
      state,
    }
  })
})

const summary = computed(() => {
  const s = (capacityData.value?.summary as any) ?? {}
  const total = Number(s.total_size_mb ?? 0)
  const used = Number(s.total_used_mb ?? 0)
  const free = Number(s.total_free_mb ?? Math.max(total - used, 0))
  const pct = Number(s.total_used_pct ?? (total ? (used / total) * 100 : 0))
  const watch = tablespaces.value.filter(t => t.pct >= 85).length
  const autoYes = tablespaces.value.filter(t => String(t.auto).toUpperCase() === 'YES').length
  return { total, used, free, pct, watch, autoYes, count: tablespaces.value.length }
})

function openDetail(ts: any) { selected.value = ts; showDetail.value = true }
</script>

<template>
  <SupervisionDetailShell active-id="capacite" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck" :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load" @refresh="refresh(['connectivity','instance','capacity'])" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})"
    @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel">
      <div><h2 class="intro-title">Capacité Oracle</h2><p class="intro-sub">Gestion intelligente de l'espace disque et des tablespaces</p></div>
      <div class="intro-right"><div class="score-badge"><div class="sb-label">Tablespaces</div><div class="sb-value" :class="hasReal ? 'ok' : ''">{{ hasReal ? summary.count : '—' }}</div></div><button class="ghost-btn" disabled><i class="pi pi-file-excel"></i><span>CSV</span></button><button class="ghost-btn" disabled><i class="pi pi-file-pdf"></i><span>PDF</span></button></div>
    </section>

    <div v-if="!hasReal" class="alert info panel" style="margin-bottom:1rem"><i class="pi pi-info-circle"></i><div><strong>Données capacité non collectées</strong><p>Lancez une actualisation pour collecter les tablespaces réels depuis Oracle. {{ capSnap?.error ? `Dernière erreur: ${String((capSnap.error as any).message || capSnap.error)}` : '' }}</p></div></div>

    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card" :class="summary.watch>0?'tone-amber':'tone-green'"><div class="kpi-top"><div class="kpi-label">Tablespaces à surveiller</div><span class="kpi-tag" :class="summary.watch>0?'warn':'good'">{{ summary.watch>0?'Surveiller':'OK' }}</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? summary.watch : '—' }}</div><div class="kpi-icon-box" :class="summary.watch>0?'amber':'green'"><i class="pi pi-exclamation-triangle"></i></div></div><div class="kpi-sub">Seuil &gt;= 85%</div></article>
      <article class="kpi-card" :class="summary.pct>=85?'tone-amber':'tone-green'"><div class="kpi-top"><div class="kpi-label">Utilisation totale</div><span class="kpi-tag" :class="summary.pct>=85?'warn':'good'">{{ summary.pct>=85?'Surveiller':'OK' }}</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? n(summary.pct,1)+'%' : '—' }}</div><div class="kpi-icon-box" :class="summary.pct>=85?'amber':'green'"><i class="pi pi-chart-pie"></i></div></div><div class="kpi-sub">{{ hasReal ? `${mbLabel(summary.used)} / ${mbLabel(summary.total)}` : '—' }}</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Protection autoextend</div><span class="kpi-tag good">Info</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? `${summary.autoYes}/${summary.count}` : '—' }}</div><div class="kpi-icon-box green"><i class="pi pi-shield"></i></div></div><div class="kpi-sub">Datafiles autoextensibles</div></article>
      <article class="kpi-card" :class="summary.total && (summary.free/summary.total*100)<15?'tone-amber':'tone-green'"><div class="kpi-top"><div class="kpi-label">Espace libre</div><span class="kpi-tag" :class="summary.total && (summary.free/summary.total*100)<15?'warn':'good'">{{ hasReal ? n(summary.total?(summary.free/summary.total*100):0,1)+'%' : '—' }}</span></div><div class="kpi-main-row"><div class="kpi-value sm">{{ hasReal ? mbLabel(summary.free) : '—' }}</div><div class="kpi-icon-box" :class="summary.total && (summary.free/summary.total*100)<15?'amber':'green'"><i class="pi pi-database"></i></div></div><div class="kpi-sub">Disponible</div></article>
    </div></section>

    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist">
        <button v-for="x in tabs" :key="x.id" type="button" role="tab" :aria-selected="tab===x.id" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id">
          <i class="pi tab-ico" :class="x.icon"></i><span>{{x.l}}</span><span v-if="x.b" class="tab-badge">{{x.b}}</span>
        </button>
      </div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <div v-if="hasReal && summary.watch>0" class="alert warn"><i class="pi pi-exclamation-triangle"></i><div><strong>Tablespaces à surveiller</strong><p>{{ summary.watch }} tablespace(s) au-dessus du seuil de surveillance (85%). Vérifiez la croissance et l'autoextend.</p></div></div>
          <div v-else-if="hasReal" class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Capacité globale saine</strong><p>Aucun tablespace au-dessus du seuil de surveillance détecté lors de la dernière collecte.</p></div></div>
          <div class="two-col">
            <article class="content-card"><div class="card-head"><h3>État global</h3></div>
              <div class="big-metrics" v-if="hasReal">
                <div class="bm"><span>Utilisé</span><strong>{{ n(summary.pct,2) }}%</strong></div>
                <div class="bm"><span>Taille totale</span><strong>{{ mbLabel(summary.total) }}</strong></div>
                <div class="bm"><span>Utilisé</span><strong>{{ mbLabel(summary.used) }}</strong></div>
                <div class="bm"><span>Libre</span><strong>{{ mbLabel(summary.free) }}</strong></div>
              </div>
              <div v-else class="muted">Aucune donnée collectée.</div>
            </article>
            <article class="content-card"><div class="card-head"><h3>Tablespaces critiques/surveillés</h3></div>
              <div v-if="hasReal">
                <div class="ts-mini" v-for="ts in tablespaces.filter(t=>t.pct>=85).slice(0,8)" :key="ts.name" @click="openDetail(ts)">
                  <div><div class="tsn">{{ ts.name }}</div><div class="tss">{{ ts.type }} · Autoextend {{ ts.auto }}</div></div>
                  <div class="tsr"><strong :class="ts.pct>=95?'red':'amber'">{{ n(ts.pct,2) }}% utilisés</strong><span>{{ mbLabel(ts.size_mb) }}</span></div>
                </div>
                <div v-if="tablespaces.filter(t=>t.pct>=85).length===0" class="muted">Aucun tablespace en surveillance.</div>
              </div>
              <div v-else class="muted">—</div>
            </article>
          </div>
        </div>

        <div v-else-if="tab==='details'" class="tab-pane">
          <article class="content-card">
            <div class="card-head row"><h3>Tous les tablespaces</h3><div class="muted">{{ tablespaces.length }} / {{ tablespaces.length }}</div></div>
            <div class="table-wrap" v-if="hasReal"><table class="data-table"><thead><tr><th>Tablespace</th><th>Type</th><th>Utilisation</th><th>Taille</th><th>Utilisé</th><th>Libre</th><th>Extension auto</th></tr></thead><tbody>
              <tr v-for="ts in tablespaces" :key="ts.name" class="clickable" @click="openDetail(ts)">
                <td><strong>{{ ts.name }}</strong></td><td>{{ ts.type }}</td>
                <td><span :class="ts.pct>=95?'usage-bad':ts.pct>=85?'usage-warn':'usage-ok'">{{ n(ts.pct,2) }}%</span></td>
                <td>{{ mbLabel(ts.size_mb) }}</td><td>{{ mbLabel(ts.used_mb) }}</td><td>{{ mbLabel(ts.free_mb) }}</td>
                <td><span class="badge" :class="String(ts.auto).toUpperCase()==='YES'?'warn':'ok'">{{ ts.auto }}</span></td>
              </tr>
            </tbody></table></div>
            <div v-else class="muted">Aucune donnée collectée.</div>
            <div class="table-foot" v-if="hasReal">Affichage de {{ tablespaces.length }} tablespaces <span>Total: {{ mbLabel(summary.total) }} | Utilisé: {{ mbLabel(summary.used) }}</span></div>
          </article>

          <div v-if="showDetail && selected" class="detail-overlay" @click.self="showDetail=false">
            <div class="detail-modal" role="dialog" aria-modal="true" aria-label="Détails tablespace">
              <div class="detail-modal-head"><div class="dmh-left"><div class="dmh-ico"><i class="pi pi-database"></i></div><div><h3>Détails</h3><p>{{ selected.name }}</p></div></div><button class="dmh-close" @click="showDetail=false" aria-label="Fermer"><i class="pi pi-times"></i></button></div>
              <div class="detail-modal-body">
                <div class="detail-status-row"><div class="status-left"><i class="pi pi-eye"></i><div><span class="slabel">Utilisation</span><strong :class="selected.pct>=95?'red':selected.pct>=85?'amber':'green'">{{ n(selected.pct,2) }}%</strong></div></div><div class="status-chip"><i class="pi pi-database"></i>{{ selected.type }}</div></div>
                <div class="usage-block"><div class="ub-top"><span>Utilisation</span><strong>{{ n(selected.pct,2) }}%</strong></div><div class="ub-bar"><div :style="{width: Math.min(selected.pct,100)+'%'}"></div></div></div>
                <div class="detail-grid">
                  <div class="detail-kv blue"><span>Espace utilisé</span><strong>{{ mbLabel(selected.used_mb) }}</strong></div>
                  <div class="detail-kv green"><span>Espace libre</span><strong>{{ mbLabel(selected.free_mb) }}</strong></div>
                  <div class="detail-kv slate"><span>Taille</span><strong>{{ mbLabel(selected.size_mb) }}</strong></div>
                  <div class="detail-kv green2"><span>Extension auto</span><strong>{{ selected.auto }}</strong></div>
                </div>
                <div class="sql-note info"><strong>Source réelle</strong><p>Données collectées depuis les vues Oracle (`DBA_DATA_FILES`, `DBA_FREE_SPACE`, `DBA_TEMP_FILES`, `DBA_TEMP_FREE_SPACE`) lors de la dernière actualisation.</p></div>
              </div>
              <div class="detail-modal-foot"><button class="close-btn" @click="showDetail=false">Fermer</button></div>
            </div>
          </div>
        </div>

        <div v-else-if="tab==='analysis'" class="tab-pane">
          <div class="two-col" v-if="hasReal">
            <article class="content-card"><div class="card-head"><h3>Top tablespaces par utilisation</h3></div><div class="top-list">
              <div v-for="(r,i) in [...tablespaces].sort((a,b)=>b.pct-a.pct).slice(0,10)" :key="r.name" class="top-row"><span class="rank">#{{i+1}}</span><span class="tn">{{r.name}}</span><span class="tv">{{ mbLabel(r.used_mb) }} / {{ mbLabel(r.size_mb) }}</span><div class="mini-bar flex1"><div :style="{width:Math.min(r.pct,100)+'%'}" :class="r.state"></div></div></div>
            </div></article>
            <article class="content-card"><div class="card-head"><h3>Analyse rapide</h3></div>
              <div class="grow-row" v-for="r in tablespaces.filter(t=>t.pct>=85)" :key="r.name"><strong>{{r.name}}</strong><span :class="String(r.auto).toUpperCase()==='YES'?'ok':'red'">Autoextend {{ r.auto }}</span><span :class="r.pct>=95?'red':'amber'">{{ n(r.pct,1) }}%</span><p>Surveiller la croissance et l'espace disque sous-jacent. Marge libre actuelle: {{ mbLabel(r.free_mb) }}.</p></div>
              <div v-if="tablespaces.filter(t=>t.pct>=85).length===0" class="muted">Aucun tablespace en seuil de surveillance.</div>
            </article>
          </div>
          <div v-else class="muted">Aucune donnée collectée.</div>
        </div>

        <div v-else-if="tab==='recommendations'" class="tab-pane">
          <article class="content-card"><div class="card-head"><h3>Recommandations</h3><p>Basées sur les dernières métriques collectées</p></div>
            <div v-if="!hasReal" class="muted">Collectez les métriques de capacité pour générer des recommandations.</div>
            <div v-else>
              <div v-if="tablespaces.filter(t=>t.pct>=95).length===0 && tablespaces.filter(t=>t.pct>=85).length===0" class="alert ok"><i class="pi pi-check-circle"></i><div><strong>Pas d'action immédiate détectée</strong><p>Les tablespaces collectés sont sous les seuils de surveillance.</p></div></div>
              <div v-for="(r,idx) in tablespaces.filter(t=>t.pct>=85)" :key="r.name" class="reco-card">
                <div class="reco-top"><div><span class="reco-num">{{idx+1}}.</span><h5>Surveiller {{r.name}}</h5></div><span class="kpi-tag warn">{{ r.pct>=95 ? 'Prioritaire' : 'Surveillance' }}</span></div>
                <p>Utilisation: {{ n(r.pct,2) }}% · Libre: {{ mbLabel(r.free_mb) }} · Taille: {{ mbLabel(r.size_mb) }} · Autoextend: {{ r.auto }}</p>
              </div>
            </div>
          </article>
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