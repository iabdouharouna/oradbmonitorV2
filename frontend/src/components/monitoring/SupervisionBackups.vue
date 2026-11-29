<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import SupervisionBackupsScoreDialog from './SupervisionBackupsScoreDialog.vue'
import SupervisionBackupsOverview from './SupervisionBackupsOverview.vue'
import SupervisionBackupsHistory from './SupervisionBackupsHistory.vue'
import SupervisionBackupsSpace from './SupervisionBackupsSpace.vue'
import SupervisionBackupsDatapump from './SupervisionBackupsDatapump.vue'
import SupervisionBackupsProtection from './SupervisionBackupsProtection.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const {
  t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab,
  lastCheck, fmtRelative, envLabel, load, refresh, goNav, domainSnapshot,
  dbVersion, uptimeLabel, overviewData
} = d

type Tab = 'overview' | 'historique' | 'espace' | 'datapump' | 'protection' | 'help'
const tab = ref<Tab>('overview')

const snap = computed(() => domainSnapshot('backup'))
const hasReal = computed(() => snap.value?.status === 'success')
const payload = computed(() => (snap.value?.payload as any) || {})
const jobs = computed(() => (payload.value.jobs as any[] | undefined) || [])
const fra = computed(() => payload.value.fra || {})
const logMode = computed(() => payload.value.log_mode || '')
const lastComplete = computed(() => payload.value.last_complete || null)
const jobs30 = computed(() => {
  const cutoff = Date.now() - 30 * 86400000
  return jobs.value.filter((j) => {
    const t = Date.parse(String(j.start_time || '').replace(' ', 'T'))
    return Number.isFinite(t) && t >= cutoff
  })
})

// Score des Verrous (score_domains « Verrous »).
const backupsScore = computed(() => {
  const rows = (overviewData.value?.score_domains ?? []) as Array<Record<string, any>>
  const row = rows.find((r) => r?.name === 'Sauvegardes')
  const score = row?.score
  return typeof score === 'number' && Number.isFinite(score) ? score : null
})
const scoreTone = computed(() => {
  const s = backupsScore.value
  if (s == null) return 'slate'
  return s >= 80 ? 'good' : s >= 60 ? 'warn' : s >= 40 ? 'orange' : 'crit'
})
const hoverStatus = computed(() => {
  const s = backupsScore.value
  if (s == null) return { label: 'Indisponible', tone: 'slate', icon: 'pi-info-circle' }
  if (s >= 80) return { label: 'Excellent', tone: 'green', icon: 'pi-check-circle' }
  if (s >= 60) return { label: 'Bon', tone: 'yellow', icon: 'pi-check-circle' }
  if (s >= 40) return { label: 'Attention', tone: 'orange', icon: 'pi-exclamation-triangle' }
  return { label: 'Critique', tone: 'red', icon: 'pi-exclamation-triangle' }
})

const STATUS_TONE: Record<string, string> = {
  excellent: 'green', good: 'yellow', warning: 'orange', critical: 'red', neutral: 'slate'
}
function statusTone(status: string): string {
  return STATUS_TONE[status] ?? 'slate'
}
interface BreakdownRow {
  key: string; label: string; icon: string
  measured: boolean; score: number | null; maxScore: number | null; status: string
}
const scoreBreakdown = computed<BreakdownRow[]>(() => {
  const domain = (overviewData.value?.domains?.backup ?? null) as Record<string, any> | null
  const details = (domain?.details ?? null) as Record<string, any> | null
  if (!details || typeof details !== 'object') return []
  const defs = [
    { key: 'rto', label: 'RTO', icon: 'pi-clock' },
    { key: 'archivelog', label: 'ARCHIVELOG', icon: 'pi-save' },
    { key: 'rpo', label: 'RPO', icon: 'pi-history' },
    { key: 'fra_config', label: 'FRA Config', icon: 'pi-cog' },
    { key: 'autobackup', label: 'AUTOBACKUP', icon: 'pi-sync' },
    { key: 'fra_espace', label: 'FRA Espace', icon: 'pi-chart-pie' }
  ]
  return defs.filter((def) => details[def.key] != null).map((def) => {
    const comp = details[def.key] as Record<string, any>
    const measured = comp.measured !== false && typeof comp.score === 'number'
    return {
      ...def,
      measured,
      score: measured ? Number(comp.score) : null,
      maxScore: measured ? Number(comp.max_score) : null,
      status: measured ? String(comp.status ?? 'neutral') : 'neutral'
    }
  })
})

const scoreVisible = ref(false)

// Hero KPI×6 (maquette11 — statiques).
function fmtVol(gb: number): string {
  if (!Number.isFinite(gb) || gb <= 0) return '0.00 KB'
  if (gb < 1) return `${Math.round(gb * 1024)} MB`
  if (gb < 1024) return `${Math.round(gb * 10) / 10} GB`
  return `${Math.round(gb / 1024 * 10) / 10} TB`
}
function fmtDur(min: number): string {
  if (!Number.isFinite(min) || min <= 0) return 'Aucune'
  if (min < 60) return `${Math.round(min)} min`
  return `${Math.round((min / 60) * 10) / 10} h`
}
const backupStats = computed(() => {
  const js = jobs30.value
  const done = js.filter((j) => String(j.status || '').toUpperCase() === 'COMPLETED')
  const total = js.length
  const volGb = js.reduce((s, j) => s + (Number(j.input_gb) || 0), 0)
  const avgMin = total ? js.reduce((s, j) => s + (Number(j.elapsed_min) || 0), 0) / total : 0
  const rate = total ? Math.round((done.length / total) * 100) : null
  return { total, rate, volGb, avgMin }
})
const lastCompleteAge = computed(() => {
  if (!lastComplete.value) return null
  const t = Date.parse(String(lastComplete.value).replace(' ', 'T'))
  if (!Number.isFinite(t)) return null
  return (Date.now() - t) / 86400000
})
const kpis = computed(() => {
  const st = backupStats.value
  const age = lastCompleteAge.value
  const isArch = String(logMode.value).toUpperCase() === 'ARCHIVELOG'
  return [
    { label: 'Total Sauvegardes', value: hasReal.value ? String(st.total) : '—',
      badge: !hasReal.value ? '—' : st.total === 0 ? 'Attention' : 'Info',
      tone: !hasReal.value ? 'slate' : st.total === 0 ? 'warn' : 'slate',
      sub: '30 derniers jours', title: '' },
    { label: 'Taux de Réussite', value: hasReal.value ? (st.rate != null ? `${st.rate}%` : 'Aucune') : '—',
      badge: !hasReal.value ? '—' : st.rate == null ? 'Sans donnée' : st.rate === 100 ? 'OK' : 'Attention',
      tone: !hasReal.value ? 'slate' : st.rate == null ? 'slate' : st.rate === 100 ? 'good' : 'crit',
      sub: !hasReal.value ? '' : st.rate == null ? 'Aucune sauvegarde à évaluer' : `Sauvegardes COMPLETED (${st.total} exécution(s)30j)`, title: '' },
    { label: 'Volume Produit', value: hasReal.value ? fmtVol(st.volGb) : '—',
      badge: 'Info', tone: 'slate',
      sub: 'Volume cumulé des sauvegardes (30j)', title: '' },
    { label: 'Durée Moyenne', value: hasReal.value ? fmtDur(st.avgMin) : '—',
      badge: !hasReal.value ? '—' : st.total === 0 ? 'Sans donnée' : 'Info',
      tone: 'slate',
      sub: !hasReal.value ? '' : st.total === 0 ? 'Aucune sauvegarde exécutée' : 'Moyenne des durées RMAN (30j)', title: '' },
    { label: 'Mode Archive Log', value: hasReal.value ? (logMode.value || '—') : '—',
      badge: !hasReal.value ? '—' : isArch ? 'OK' : 'Attention',
      tone: !hasReal.value ? 'slate' : isArch ? 'good' : 'crit',
      sub: !hasReal.value ? '' : isArch ? 'Actif' : 'Inactif', title: '' },
    { label: 'Dernière Sauvegarde Complète', value: hasReal.value ? (age != null ? `${Math.round(age * 10) / 10} j` : 'Aucune') : '—',
      badge: !hasReal.value ? '—' : age == null || age > 4.5 ? 'Surveillance' : 'OK',
      tone: !hasReal.value ? 'slate' : age == null || age > 4.5 ? 'warn' : 'good',
      sub: !hasReal.value ? '' : age == null ? 'Aucune sauvegarde configurée' : 'Dernière exécution DB FULL COMPLETED', title: '' }
  ]
})

const tabs = [
  { id: 'overview' as Tab, l: "Vue d'ensemble", i: 'pi-chart-pie', title: "Vue d'ensemble des sauvegardes" },
  { id: 'historique' as Tab, l: 'Historique', i: 'pi-history', title: 'Historique des exécutions RMAN' },
  { id: 'espace' as Tab, l: 'Espace', i: 'pi-folder-open', title: 'Espace de récupération (FRA)' },
  { id: 'datapump' as Tab, l: 'DataPump', i: 'pi-download', title: 'Exports DataPump' },
  { id: 'protection' as Tab, l: 'Protection', i: 'pi-shield', title: 'Protection et configuration RMAN' },
  { id: 'help' as Tab, l: 'Aide', i: 'pi-book', title: 'Guide des sauvegardes Oracle' }
]
</script>

<template>
  <SupervisionDetailShell
    active-id="sauvegardes"
    :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab"
    :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load"
    @refresh="refresh(['connectivity', 'instance', 'backup'])"
    @go-nav="goNav($event)"
    @back="d.router.push({ name: 'supervision' })"
    @update:score-dialog-visible="scoreDialogVisible = $event"
    @update:score-hover="scoreHover = $event"
    @update:score-tab="scoreTab = $event"
  >
    <!-- Hero card (maquette07 : bande rouge + score + exports + KPI×4) -->
    <section class="lk-hero">
      <div class="lh-strip" :class="`t-${scoreTone}`"></div>
      <div class="lh-body">
        <div class="lh-head">
          <div class="lh-head-text">
            <h2 class="lh-title"><i class="pi pi-save" aria-hidden="true"></i>Gestion des Sauvegardes</h2>
            <p class="lh-sub">Supervision des sauvegardes Oracle RMAN et de l'espace de récupération (FRA)</p>
          </div>
          <div class="lh-actions">
            <div class="lh-score-wrap">
              <button type="button" class="lh-score" aria-label="Score de Sauvegarde — voir le détail" @click="scoreVisible = true">
                <span class="lh-score-label">Score de Sauvegarde<i class="pi pi-question-circle" aria-hidden="true"></i></span>
                <span class="lh-score-value" :class="`t-${scoreTone}`">{{ backupsScore != null ? `${backupsScore}%` : '—' }}</span>
              </button>
              <div class="lh-score-hover" role="tooltip">
                <div class="lsh-head">
                  <div class="lsh-score-block">
                    <div class="lsh-score-row">
                      <span class="lsh-score" :class="`t-${hoverStatus.tone}`">{{ backupsScore != null ? `${backupsScore}%` : '—' }}</span>
                      <i class="pi" :class="[hoverStatus.icon, `t-${hoverStatus.tone}`]" :aria-label="hoverStatus.label"></i>
                    </div>
                    <p class="lsh-label">Score de Sauvegarde</p>
                  </div>
                  <span class="lsh-pill" :class="`t-${hoverStatus.tone}`">{{ hoverStatus.label }}</span>
                </div>
                <p class="lsh-explain">
                  Ce score évalue votre protection sauvegardes via6 composantes : RTO,
                  ARCHIVELOG, RPO, FRA, AUTOBACKUP et espace FRA.
                </p>
                <div v-if="scoreBreakdown.length" class="lsh-breakdown">
                  <p class="lsh-bd-title">Décomposition</p>
                  <div v-for="row in scoreBreakdown" :key="row.key" class="lsh-bd-row">
                    <span class="lsh-bd-label">
                      <i class="pi" :class="[row.icon, `t-${statusTone(row.status)}`]" aria-hidden="true"></i>
                      {{ row.label }}
                    </span>
                    <strong v-if="row.measured" :class="`t-${statusTone(row.status)}`">{{ row.score }}/{{ row.maxScore }}</strong>
                    <strong v-else class="t-slate">Non mesuré</strong>
                  </div>
                </div>
                <div class="lsh-divider"></div>
                <button type="button" class="lsh-learn" @click="scoreVisible = true">
                  <i class="pi pi-question-circle" aria-hidden="true"></i>
                  <span>Comment est-il calculé ?</span>
                </button>
                <p class="lsh-note">Score recalculé à chaque actualisation</p>
              </div>
            </div>
            <button type="button" class="lh-btn green" title="Exporter les données de sauvegarde en CSV" disabled>
              <i class="pi pi-file-excel" aria-hidden="true"></i><span>CSV</span>
            </button>
            <button type="button" class="lh-btn red" title="Générer un rapport PDF de sauvegarde" disabled>
              <i class="pi pi-file-pdf" aria-hidden="true"></i><span>PDF</span>
            </button>
            <button type="button" class="lh-btn" title="Actualiser les données" :disabled="refreshing" @click="refresh(['connectivity', 'instance', 'backup'])">
              <i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }" aria-hidden="true"></i><span>Actualiser</span>
            </button>
          </div>
        </div>

        <div class="lh-kpi-grid">
          <article
            v-for="k in kpis" :key="k.label"
            class="lh-kpi" :class="`tone-${k.tone}`"
          >
            <div class="lh-kpi-top">
              <span class="lh-kpi-label">{{ k.label }}</span>
              <span class="lh-kpi-badge" :class="`t-${k.tone}`">{{ k.badge }}</span>
            </div>
            <span class="lh-kpi-value" :class="`t-${k.tone}`">{{ k.value }}</span>
            <p v-if="k.sub" class="lh-kpi-sub">{{ k.sub }}</p>
          </article>
        </div>
        
      </div>
    </section>

    <div v-if="!hasReal" class="alert info panel">
      <i class="pi pi-info-circle"></i>
      <div>
        <strong>Données verrous non collectées</strong>
        <p>{{ snap?.error ? String((snap.error as any).message || snap.error) : 'Lancez une actualisation.' }}</p>
      </div>
    </div>

    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist">
        <button
          v-for="x in tabs" :key="x.id" type="button" :title="x.title"
          :class="['tab-btn', { active: tab === x.id }]" @click="tab = x.id"
        >
          <i class="pi tab-ico" :class="x.i"></i><span>{{ x.l }}</span>
        </button>
      </div>
      <div class="tab-content">
        <SupervisionBackupsOverview
          v-if="tab === 'overview'"
          :has-real="hasReal" :payload="payload" :jobs="jobs"
        />
        <SupervisionBackupsHistory
          v-else-if="tab === 'historique'"
          :has-real="hasReal" :jobs="jobs"
        />
        <SupervisionBackupsSpace
          v-else-if="tab === 'espace'"
          :has-real="hasReal" :payload="payload"
        />
        <SupervisionBackupsDatapump
          v-else-if="tab === 'datapump'"
          :has-real="hasReal" :jobs="jobs"
        />
        <SupervisionBackupsProtection
          v-else-if="tab === 'protection'"
          :has-real="hasReal" :payload="payload"
        />
        <div v-else class="tab-pane">
          <SupervisionHelpGuide domain="backups" title="Guide des Sauvegardes Oracle" />
        </div>
      </div>
    </section>

    <SupervisionBackupsScoreDialog v-model:visible="scoreVisible" :score="backupsScore" />
  </SupervisionDetailShell>
</template>

<style scoped>
.panel{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
/* Hero (maquette07 — bande rouge, overflow:visible pour le tooltip) */
.lk-hero{background:#fff;border:1px solid #e5e7eb;border-radius:.75rem;box-shadow:0 4px 10px rgba(15,23,42,.08);margin-bottom:1.5rem;position:relative;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.lk-hero.lk-hero:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.lh-strip{height:.5rem;transition:background .2s;border-radius:.75rem .75rem 0 0}
.lh-strip.t-good{background:linear-gradient(to right,#4ade80,#16a34a)}
.lh-strip.t-warn{background:linear-gradient(to right,#facc15,#ca8a04)}
.lh-strip.t-orange{background:linear-gradient(to right,#fbbf24,#d97706)}
.lh-strip.t-crit{background:linear-gradient(to right,#fbbf24,#d97706)}
.lh-strip.t-slate{background:linear-gradient(to right,#94a3b8,#64748b)}
.lh-body{padding:1.5rem}
.lh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1.5rem;flex-wrap:wrap}
.lh-head-text{min-width:0}
.lh-title{margin:0;display:flex;align-items:center;gap:.75rem;font-size:1.875rem;font-weight:700;color:#111827;line-height:1.15}
.lh-title i{color:#d97706;font-size:1.75rem}
.lh-sub{margin:.25rem 0 0;color:#4b5563;font-size:1rem}
.lh-actions{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
.lh-score-wrap{position:relative}
.lh-score{display:flex;flex-direction:column;align-items:flex-end;gap:.25rem;appearance:none;border:0;background:transparent;padding:0;cursor:pointer;transition:opacity .15s}
.lh-score:hover{opacity:.8}
.lh-score-label{display:inline-flex;align-items:center;gap:.35rem;font-size:.875rem;color:#6b7280}
.lh-score-label i{font-size:.75rem;opacity:.6}
.lh-score-value{font-size:2.25rem;font-weight:700;line-height:1;color:#d97706}
.lh-score-value.t-good{color:#16a34a}.lh-score-value.t-warn{color:#ca8a04}.lh-score-value.t-orange{color:#d97706}.lh-score-value.t-crit{color:#d97706}.lh-score-value.t-slate{color:#64748b}
.lh-btn{display:inline-flex;align-items:center;gap:.4rem;height:2.25rem;padding:0 .75rem;border:1px solid #e5e7eb;background:#fff;color:#374151;border-radius:.5rem;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:all .15s}
.lh-btn:hover:not(:disabled){background:#f9fafb}
.lh-btn:disabled{opacity:.4;cursor:not-allowed}
.lh-btn.green{color:#15803d;border-color:#86efac;background:#f0fdf4}
.lh-btn.red{color:#b91c1c;border-color:#fecaca;background:#fef2f2}
/* Score hover tooltip */
.lh-score-hover{position:absolute;top:calc(100% + .5rem);right:0;width:18rem;padding:.875rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 20px 25px -5px rgba(0,0,0,.1),0 8px 10px -6px rgba(0,0,0,.1);z-index:60;text-align:left;opacity:0;visibility:hidden;transition:opacity .15s ease .2s,visibility .15s ease .2s;pointer-events:none}
.lh-score-wrap:hover .lh-score-hover{opacity:1;visibility:visible;pointer-events:auto}
.lsh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.625rem}
.lsh-score-block{min-width:0}
.lsh-score-row{display:flex;align-items:center;gap:.5rem}
.lsh-score{font-size:1.5rem;font-weight:700;line-height:1.1}
.lsh-score.t-green{color:#16a34a}.lsh-score.t-yellow{color:#ca8a04}.lsh-score.t-orange{color:#d97706}.lsh-score.t-red{color:#d97706}.lsh-score.t-slate{color:#64748b}
.lsh-score-row i{font-size:1rem}
.lsh-score-row i.t-green{color:#16a34a}.lsh-score-row i.t-yellow{color:#ca8a04}.lsh-score-row i.t-orange{color:#d97706}.lsh-score-row i.t-red{color:#d97706}.lsh-score-row i.t-slate{color:#64748b}
.lsh-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.lsh-pill{display:inline-flex;align-items:center;padding:.25rem .625rem;border:1px solid;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.lsh-pill.t-green{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.lsh-pill.t-yellow{background:#fefce8;border-color:#fde047;color:#ca8a04}
.lsh-pill.t-orange{background:#fff7ed;border-color:#fed7aa;color:#d97706}
.lsh-pill.t-red{background:#fef2f2;border-color:#fecaca;color:#d97706}
.lsh-pill.t-slate{background:#f8fafc;border-color:#e2e8f0;color:#64748b}
.lsh-explain{margin:0 0 .625rem;font-size:.75rem;color:#374155;line-height:1.5}
.lsh-breakdown{display:flex;flex-direction:column;gap:.375rem;margin-bottom:.75rem}
.lsh-bd-title{margin:0;font-size:.75rem;font-weight:600;color:#4b5563;text-transform:uppercase;letter-spacing:.02em}
.lsh-bd-row{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:.75rem}
.lsh-bd-label{display:inline-flex;align-items:center;gap:.375rem;color:#374155}
.lsh-bd-label i{font-size:.875rem}
.lsh-bd-label i.t-green{color:#16a34a}.lsh-bd-label i.t-yellow{color:#ca8a04}.lsh-bd-label i.t-orange{color:#d97706}.lsh-bd-label i.t-red{color:#d97706}.lsh-bd-label i.t-slate{color:#94a3b8}
.lsh-bd-row strong{font-size:.75rem;white-space:nowrap}
.lsh-bd-row strong.t-green{color:#16a34a}.lsh-bd-row strong.t-yellow{color:#ca8a04}.lsh-bd-row strong.t-orange{color:#d97706}.lsh-bd-row strong.t-red{color:#d97706}.lsh-bd-row strong.t-slate{color:#9ca3af}
.lsh-divider{height:1px;background:#e5e7eb;margin:.625rem 0}
.lsh-learn{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;padding:.625rem .75rem;border:0;border-radius:.5rem;background:linear-gradient(to right,#ef4444,#d97706);color:#fff;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:filter .15s}
.lsh-learn:hover{filter:brightness(.95)}
.lsh-note{margin:.5rem 0 0;font-size:.75rem;color:#9ca3af;text-align:center;font-style:italic}
/* KPI×4 cliquables */
.lh-kpi-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-top:1.5rem}
.lh-kpi{display:block;width:100%;text-align:left;padding:1rem;border:1px solid #e5e7eb;border-radius:.75rem;background:#f9fafb;font:inherit;color:inherit;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.lh-kpi.lh-kpi:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.lh-kpi:focus-visible{outline:2px solid #f59e0b;outline-offset:2px}
.lh-kpi.tone-good{background:#f0fdf4;border-color:#bbf7d0}
.lh-kpi.tone-warn{background:#fffbeb;border-color:#fde68a}
.lh-kpi.tone-crit{background:#fef2f2;border-color:#fecaca}
.lh-kpi.tone-slate{background:#f9fafb;border-color:#e5e7eb}
.lh-kpi-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.5rem}
.lh-kpi-label{font-size:.8rem;font-weight:500;color:#4b5563}
.lh-kpi-badge{font-size:.625rem;font-weight:600;padding:.15rem .5rem;border-radius:.375rem;white-space:nowrap}
.lh-kpi-badge.t-good{background:rgba(255,255,255,.7);color:#15803d}
.lh-kpi-badge.t-warn{background:rgba(255,255,255,.7);color:#a16207}
.lh-kpi-badge.t-crit{background:rgba(255,255,255,.7);color:#b91c1c}
.lh-kpi-badge.t-slate{background:#fff;color:#6b7280;border:1px solid #e5e7eb}
.lh-kpi-value{display:block;font-size:1.5rem;font-weight:700;line-height:1.1;color:#111827}
.lh-kpi-value.t-good{color:#16a34a}.lh-kpi-value.t-warn{color:#ca8a04}.lh-kpi-value.t-crit{color:#d97706}.lh-kpi-value.t-slate{color:#6b7280}
.lh-note{display:flex;align-items:center;gap:.5rem;margin:.85rem 0 0;font-size:.75rem;color:#6b7280}
.lh-note i{color:#2563eb;font-size:.9rem}
.lh-kpi-sub{margin:.4rem 0 0;font-size:.72rem;color:#6b7280}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin:0 0 1rem}
.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}
.alert p{margin:.2rem 0 0;font-size:.86rem}
.perf-tabs{overflow:hidden;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.perf-tabs.perf-tabs:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f9fafb;overflow-x:auto}
.tab-btn{position:relative;flex:1 1 0;justify-content:center;appearance:none;border:0;background:transparent;padding:1rem 1.5rem;font-size:.875rem;font-weight:500;color:#4b5563;cursor:pointer;display:inline-flex;align-items:center;gap:.5rem;white-space:nowrap;transition:background-color .15s}
.tab-btn::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:transparent;transition:background-color .15s}.tab-btn:hover{color:#111827;background:#f3f4f6}.tab-btn.active{color:#ea580c;font-weight:600;background:#fff;box-shadow:0 1px 2px0 rgba(0,0,0,.1)}.tab-btn.active::after{background:#f97316}
.tab-ico{font-size:1.1rem;color:#9ca3af}
.tab-btn.active .tab-ico{color:#ea580c}
.tab-content{padding:1.5rem}
.tab-pane{animation:fadeIn .18s ease}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@media (max-width:640px){
  .lh-head{flex-direction:column}
  .lh-score{align-items:flex-start}
  .lh-kpi-grid{grid-template-columns:1fr}
}
</style>
