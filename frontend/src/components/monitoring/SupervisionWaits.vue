<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav, waitsData, domainSnapshot, dbVersion, uptimeLabel } = d
type Tab='overview'|'history'|'help'
const tab = ref<Tab>('overview')

const snap = computed(() => domainSnapshot('waits'))
const hasReal = computed(() => snap.value?.status === 'success' && !!waitsData.value)
const waitClasses = computed(() => (waitsData.value?.wait_classes as any[] || []).map(r => ({
  wait_class: String(r.wait_class ?? ''), time_waited_s: Number(r.time_waited_s ?? 0), total_waits: Number(r.total_waits ?? 0)
})))
const topEvents = computed(() => (waitsData.value?.top_events as any[] || []).map(r => ({
  event: String(r.event ?? ''), wait_class: String(r.wait_class ?? ''), total_waits: Number(r.total_waits ?? 0), time_waited_s: Number(r.time_waited_s ?? 0), avg_wait_ms: Number(r.avg_wait_ms ?? 0)
})))
const totalWaitS = computed(() => waitClasses.value.reduce((a,b)=>a + Number(b.time_waited_s||0),0))
function pct(v:number){ return totalWaitS.value>0 ? (v/totalWaitS.value*100) : 0 }
function fmtS(v:number){ if (v >= 3600) return (v/3600).toFixed(2)+'h'; if (v >= 60) return (v/60).toFixed(2)+'min'; return v.toFixed(2)+'s' }
</script>
<template>
  <SupervisionDetailShell active-id="attentes" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck" :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load" @refresh="refresh(['connectivity','instance','waits'])" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Événements d'attente Oracle</h2><p class="intro-sub">Analyse des temps d'attente depuis V$SYSTEM_WAIT_CLASS / V$SYSTEM_EVENT</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Classes d'attente</div><div class="sb-value">{{ hasReal ? waitClasses.length : '—' }}</div></div></div></section>

    <div v-if="!hasReal" class="alert info panel" style="margin-bottom:1rem"><i class="pi pi-info-circle"></i><div><strong>Données attentes non collectées</strong><p>Lancez une actualisation pour collecter les attentes réelles. {{ snap?.error ? `Dernière erreur: ${String((snap.error as any).message || snap.error)}` : '' }}</p></div></div>

    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Classes d'attente</div><span class="kpi-tag good">Réel</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? waitClasses.length : '—' }}</div><div class="kpi-icon-box green"><i class="pi pi-clock"></i></div></div><div class="kpi-sub">hors Idle</div></article>
      <article class="kpi-card tone-green"><div class="kpi-top"><div class="kpi-label">Top événements</div><span class="kpi-tag good">Réel</span></div><div class="kpi-main-row"><div class="kpi-value">{{ hasReal ? topEvents.length : '—' }}</div><div class="kpi-icon-box green"><i class="pi pi-list"></i></div></div><div class="kpi-sub">V$SYSTEM_EVENT</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Temps cumulé</div><span class="kpi-tag info">Depuis démarrage</span></div><div class="kpi-main-row"><div class="kpi-value sm">{{ hasReal ? fmtS(totalWaitS) : '—' }}</div><div class="kpi-icon-box slate"><i class="pi pi-chart-line"></i></div></div><div class="kpi-sub">wait classes non-idle</div></article>
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Collecté</div><span class="kpi-tag info">Snapshot</span></div><div class="kpi-main-row"><div class="kpi-value sm">{{ hasReal ? fmtRelative(snap?.collected_at as string) : '—' }}</div><div class="kpi-icon-box slate"><i class="pi pi-refresh"></i></div></div><div class="kpi-sub">dernière collecte</div></article>
    </div></section>

    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble',i:'pi-chart-pie'},{id:'history',l:'Top événements',i:'pi-history'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <article class="content-card"><div class="card-head row"><div><h3>Distribution des attentes par classe</h3><p>Depuis le démarrage · hors Idle</p></div></div>
            <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>
            <div v-else class="class-list">
              <div class="class-row" v-for="c in waitClasses" :key="c.wait_class">
                <div class="cr-head"><strong>{{ c.wait_class }}</strong><span>{{ c.total_waits.toLocaleString() }} waits · {{ fmtS(c.time_waited_s) }}</span><strong class="cr-pct">{{ pct(c.time_waited_s).toFixed(2) }}%</strong></div>
                <div class="wt-bar"><div :style="{width:pct(c.time_waited_s)+'%'}"></div></div>
              </div>
            </div>
          </article>
        </div>
        <div v-else-if="tab==='history'" class="tab-pane">
          <article class="content-card"><div class="card-head row"><div><h3>Top événements d'attente</h3><p>V$SYSTEM_EVENT · hors Idle</p></div></div>
            <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>
            <div v-else class="table-wrap"><table class="data-table"><thead><tr><th>Événement</th><th>Classe</th><th>Total waits</th><th>Temps total</th><th>Moyenne</th></tr></thead><tbody>
              <tr v-for="r in topEvents" :key="r.event+r.wait_class"><td><strong>{{ r.event }}</strong></td><td>{{ r.wait_class }}</td><td>{{ r.total_waits.toLocaleString() }}</td><td>{{ fmtS(r.time_waited_s) }}</td><td>{{ r.avg_wait_ms.toFixed(2) }} ms</td></tr>
            </tbody></table></div>
          </article>
        </div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="waits" title="Guide des Événements d'Attente Oracle" /></div>
      </div>
    </section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}
.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#a78bfa,#8b5cf6);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.intro-right{display:flex;align-items:center}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.tone-green{background:linear-gradient(180deg,#f3fbf5,#eaf7ee);border-color:#cfe3d2}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.good{background:rgba(255,255,255,.75);color:#15803d}.kpi-tag.info{background:rgba(255,255,255,.75);color:#475569}
.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.35rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.green{color:#22c55e}.kpi-icon-box.slate{color:#64748b}.kpi-sub{font-size:.82rem;color:#6b7280}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin-bottom:1rem}.alert.ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.alert p{margin:.2rem 0 0;font-size:.86rem}
.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.wt-row{display:grid;grid-template-columns:1fr auto;gap:1rem;padding:1rem 0;border-bottom:1px solid #edf2f7;align-items:start}.wt-row:last-child{border-bottom:0}.wt-name{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap}.wt-name strong{font-size:.92rem;color:#111827}.wt-class{font-size:.76rem;color:#6b7280;background:#f3f4f6;padding:.1rem .45rem;border-radius:999px}.wt-desc{font-size:.78rem;color:#6b7280;margin:.25rem 0 .45rem}.wt-bar{height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden;max-width:420px}.wt-bar div{height:100%;background:#8b5cf6}.wt-metrics{display:grid;grid-template-columns:repeat(4,minmax(64px,auto));gap:.75rem;text-align:right}.wt-metrics strong{display:block;font-size:.88rem;color:#111827}.wt-metrics span{font-size:.72rem;color:#6b7280}.class-row{padding:.85rem 0;border-bottom:1px solid #edf2f7}.class-row:last-child{border-bottom:0}.cr-head{display:flex;gap:.75rem;align-items:center;font-size:.84rem;color:#374151;margin-bottom:.4rem;flex-wrap:wrap}.cr-head strong:first-child{color:#111827}.cr-head span{color:#6b7280;font-size:.78rem}.cr-pct{margin-left:auto;color:#111827}.cr-desc{margin:.4rem 0 0;font-size:.78rem;color:#6b7280;line-height:1.5}.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start}
.kv-grid{display:grid;gap:.75rem}.kv-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem}.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}.kv strong{font-size:.88rem;color:#111827}
.empty-panel{min-height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;color:#9ca3af;border:1px dashed #e5e7eb;border-radius:.6rem;background:#fafafa;text-align:center;padding:1rem}.empty-panel.small{min-height:72px}.empty-panel i{font-size:1.8rem;color:#22c55e}.empty-panel p{margin:0;font-size:.86rem;color:#6b7280}.muted{color:#6b7280;font-size:.84rem}.mb16{margin-bottom:1rem}.mt16{margin-top:1rem}.mt12{margin-top:.75rem}.link-btn{background:none;border:0;color:#2563eb;font-weight:600;cursor:pointer;padding:0;font-size:.84rem}
.table-wrap{overflow:auto}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.good{background:#ecfdf5;color:#15803d}.badge.info{background:#eff6ff;color:#2563eb}.badge.warn{background:#fffbeb;color:#b45309}.badge.sm{font-size:.68rem;padding:.1rem .4rem}.sub-title{margin:1rem 0 .65rem;font-size:.88rem;color:#374151;font-weight:700}.bullets{margin:0;padding-left:1.2rem;color:#4b5563;line-height:1.7}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center}
.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px}.glevel.beg{background:#ecfdf5;color:#15803d}.gbody{padding:1rem;font-size:.88rem;color:#4b5563;line-height:1.65}.gbody p{margin:0}
@media (max-width:1200px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.two-col,.toc-grid{grid-template-columns:1fr}}
@media (max-width:640px){.kpi-cards,.kv-grid.two{grid-template-columns:1fr}.page-intro{flex-direction:column}.intro-right{justify-content:flex-start}.score-badge{text-align:left}}
</style>
