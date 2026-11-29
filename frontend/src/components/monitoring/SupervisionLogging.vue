<script setup lang="ts">
import { computed, ref } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import SupervisionLoggingScoreDialog from './SupervisionLoggingScoreDialog.vue'
import SupervisionLoggingOverview from './SupervisionLoggingOverview.vue'
import SupervisionLoggingArchivelog from './SupervisionLoggingArchivelog.vue'
import SupervisionLoggingRedo from './SupervisionLoggingRedo.vue'
import SupervisionLoggingUndo from './SupervisionLoggingUndo.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'

const d = useSupervisionDetail()
const {
  t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab,
  lastCheck, fmtRelative, envLabel, load, refresh, goNav, domainSnapshot,
  dbVersion, uptimeLabel, overviewData
} = d

type Tab = 'overview' | 'archivelog' | 'redo' | 'undo' | 'help'
const tab = ref<Tab>('overview')

const snap = computed(() => domainSnapshot('logging'))
const hasReal = computed(() => snap.value?.status === 'success' || snap.value?.status === 'partial')
const payload = computed(() => (snap.value?.payload as any) || {})
const db = computed(() => payload.value.database || {})
const redo = computed(() => (payload.value.redo as any[] | undefined) || [])
const redoMembers = computed(() => (payload.value.redo_members as any[] | undefined) || [])
const arch = computed(() => payload.value.archived_log_stats || {})
const fra = computed(() => payload.value.fra || {})
const switches24h = computed(() => payload.value.switches_24h ?? null)
const warnings = computed(() => (payload.value.warnings as any[] | undefined) || [])
const undo = computed(() => payload.value.undo || null)

// Score de Journalisation (score_domains « Journalisation »).
const loggingScore = computed(() => {
  const rows = (overviewData.value?.score_domains ?? []) as Array<Record<string, any>>
  const row = rows.find((r) => r?.name === 'Journalisation')
  const score = row?.score
  return typeof score === 'number' && Number.isFinite(score) ? score : null
})
const scoreTone = computed(() => {
  const s = loggingScore.value
  if (s == null) return 'slate'
  return s >= 80 ? 'good' : s >= 60 ? 'warn' : s >= 40 ? 'orange' : 'crit'
})
const hoverStatus = computed(() => {
  const s = loggingScore.value
  if (s == null) return { label: 'Indisponible', tone: 'slate', icon: 'pi-info-circle' }
  if (s >= 80) return { label: 'Excellent', tone: 'green', icon: 'pi-check-circle' }
  if (s >= 60) return { label: 'Bon', tone: 'yellow', icon: 'pi-check-circle' }
  if (s >= 40) return { label: 'Attention', tone: 'orange', icon: 'pi-exclamation-triangle' }
  return { label: 'Critique', tone: 'red', icon: 'pi-exclamation-triangle' }
})

// Décomposition (details score_journalisation : undo / archivelog / redo).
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
  const domain = (overviewData.value?.domains?.journalisation ?? null) as Record<string, any> | null
  const details = (domain?.details ?? null) as Record<string, any> | null
  if (!details || typeof details !== 'object') return []
  const defs = [
    { key: 'undo', label: 'UNDO', icon: 'pi-database' },
    { key: 'archivelog', label: 'ARCHIVELOG', icon: 'pi-save' },
    { key: 'redo', label: 'REDO', icon: 'pi-sync' }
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

// Hero KPI cards (maquette05 — cliquables, tooltips titre = maquette).
const isArchivelog = computed(() => String(db.value.log_mode || '').toUpperCase() === 'ARCHIVELOG')
const redoTotalMb = computed(() =>
  redo.value.reduce((sum, g) => sum + (Number(g.size_mb) || 0), 0)
)
const redoMultiplexed = computed(() =>
  redo.value.length > 0 && redo.value.every((g) => Number(g.members) >= 2)
)
const undoRetentionMin = computed(() => {
  const s = undo.value?.retention_seconds
  return typeof s === 'number' ? Math.floor(s / 60) : null
})
const kpis = computed(() => {
  const u = undo.value
  return [
    {
      id: 'archivelog' as Tab,
      label: 'Mode Archivelog',
      value: hasReal.value ? (db.value.log_mode || '—') : '—',
      badge: isArchivelog.value ? 'Optimal' : 'Attention',
      tone: isArchivelog.value ? 'good' : 'warn',
      sub: isArchivelog.value ? 'Mode ARCHIVELOG correctement configuré' : 'Mode NOARCHIVELOG — sauvegarde à chaud impossible',
      title: isArchivelog.value
        ? "Mode ARCHIVELOG actif — Votre base est protégée : sauvegarde à chaud et récupération point-in-time disponibles. Configuration recommandée en production."
        : 'Mode NOARCHIVELOG — Seules les sauvegardes à froid (base arrêtée) sont possibles. Aucune récupération point-in-time. Activez ARCHIVELOG pour protéger vos données en production.',
      bar: null as number | null
    },
    {
      id: 'redo' as Tab,
      label: 'Groupes REDO',
      value: hasReal.value ? String(redo.value.length) : '—',
      badge: redo.value.length >= 3 && redoMultiplexed.value ? 'Optimal' : 'Attention',
      tone: redo.value.length >= 3 && redoMultiplexed.value ? 'good' : 'warn',
      sub: hasReal.value
        ? `${switches24h.value != null ? Math.round((switches24h.value / 24) * 10) / 10 : '—'} switch/h · ${redoTotalMb.value} MB · ${redoMultiplexed.value ? 'multiplexé' : 'non multiplexé'}`
        : '',
      title: redo.value.length >= 3 && redoMultiplexed.value
        ? 'Configuration REDO optimale — 3+ groupes multiplexés. La fréquence de switch (basculements/h) indique la charge en écriture. Surveillez les tailles uniformes entre groupes.'
        : "3+ groupes mais non multiplexés — En cas de perte d'un fichier REDO, aucune copie de secours. Ajoutez un membre par groupe (ALTER DATABASE ADD LOGFILE MEMBER).",
      bar: null
    },
    {
      id: 'undo' as Tab,
      label: 'Rétention UNDO',
      value: undoRetentionMin.value != null ? `${undoRetentionMin.value}min` : '—',
      badge: undoRetentionMin.value == null ? '—' : undoRetentionMin.value >= 30 ? 'Optimal' : undoRetentionMin.value >= 15 ? 'Surveiller' : 'Attention',
      tone: undoRetentionMin.value == null ? 'slate' : undoRetentionMin.value >= 30 ? 'good' : undoRetentionMin.value >= 15 ? 'warn' : 'crit',
      sub: u
        ? `${u.used_pct ?? '—'}% utilisé · ${u.max_mb != null ? `${Math.round(u.max_mb / 1024 / 1024)} TB max` : '—'} · ${u.autoextend ? 'Autoextend' : 'sans Autoextend'} · Cible: ≥30min`
        : '',
      title: "Rétention UNDO à surveiller — Cible recommandée : ≥30 minutes. Une rétention de 15 min augmente le risque d'erreurs ORA-01555 (snapshot too old) sur les requêtes longues.",
      bar: null
    },
    {
      id: 'archivelog' as Tab,
      label: 'Espace Archive',
      value: hasReal.value ? (fra.value.used_pct != null ? `${fra.value.used_pct}%` : '—') : '—',
      badge: fra.value.used_pct == null ? '—' : fra.value.used_pct > 90 ? 'Critique' : fra.value.used_pct > 80 ? 'Attention' : 'Optimal',
      tone: fra.value.used_pct == null ? 'slate' : fra.value.used_pct > 90 ? 'crit' : fra.value.used_pct > 80 ? 'warn' : 'good',
      sub: hasReal.value ? `${fra.value.used_gb != null ? `${fra.value.used_gb} GB` : '0 B'} libre · FRA` : '',
      title: 'Espace de destination des archives Oracle (FRA). Au-delà de 90%, les archives ne peuvent plus être écrites, bloquant toute activité. Surveillez et purgez régulièrement avec RMAN.',
      bar: typeof fra.value.used_pct === 'number' ? fra.value.used_pct : null
    }
  ]
})
function gotoKpi(id: Tab) {
  tab.value = id
}

const tabs = [
  { id: 'overview' as Tab, l: "Vue d'ensemble", i: 'pi-chart-pie', title: "Vue d'ensemble de la journalisation" },
  { id: 'archivelog' as Tab, l: 'ARCHIVELOG', i: 'pi-save', title: 'Configuration du mode ARCHIVELOG' },
  { id: 'redo' as Tab, l: 'REDO LOG', i: 'pi-sync', title: 'Configuration REDO LOG' },
  { id: 'undo' as Tab, l: 'UNDO', i: 'pi-database', title: 'Configuration UNDO' },
  { id: 'help' as Tab, l: 'Aide', i: 'pi-book', title: "Guide d'utilisation et bonnes pratiques" }
]
</script>

<template>
  <SupervisionDetailShell
    active-id="journalisation"
    :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing"
    :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab"
    :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    :db-version="dbVersion" :uptime-label="uptimeLabel"
    @load="load"
    @refresh="refresh(['connectivity', 'instance', 'storage', 'logging'])"
    @go-nav="goNav($event)"
    @back="d.router.push({ name: 'supervision' })"
    @update:score-dialog-visible="scoreDialogVisible = $event"
    @update:score-hover="scoreHover = $event"
    @update:score-tab="scoreTab = $event"
  >
    <!-- Hero card (maquette05) : bande jaune + score + CSV/PDF + KPI×4 cliquables -->
    <section class="log-hero">
      <div class="lh-strip" :class="`t-${scoreTone}`"></div>
      <div class="lh-body">
        <div class="lh-head">
          <div class="lh-head-text">
            <h2 class="lh-title"><i class="pi pi-file" aria-hidden="true"></i>Journalisation Oracle</h2>
            <p class="lh-sub">Analyse détaillée des mécanismes de journalisation et résilience</p>
          </div>
          <div class="lh-actions">
            <div class="lh-score-wrap">
              <button type="button" class="lh-score" aria-label="Score de Journalisation — voir le détail" @click="scoreVisible = true">
                <span class="lh-score-label">Score de Journalisation<i class="pi pi-question-circle" aria-hidden="true"></i></span>
                <span class="lh-score-value" :class="`t-${scoreTone}`">{{ loggingScore != null ? `${loggingScore}%` : '—' }}</span>
              </button>
              <!-- Hover tooltip (pattern ph-score-hover) -->
              <div class="lh-score-hover" role="tooltip">
                <div class="lsh-head">
                  <div class="lsh-score-block">
                    <div class="lsh-score-row">
                      <span class="lsh-score" :class="`t-${hoverStatus.tone}`">{{ loggingScore != null ? `${loggingScore}%` : '—' }}</span>
                      <i class="pi" :class="[hoverStatus.icon, `t-${hoverStatus.tone}`]" :aria-label="hoverStatus.label"></i>
                    </div>
                    <p class="lsh-label">Score de Journalisation</p>
                  </div>
                  <span class="lsh-pill" :class="`t-${hoverStatus.tone}`">{{ hoverStatus.label }}</span>
                </div>
                <p class="lsh-explain">
                  Ce score évalue la journalisation de votre base Oracle via3 critères : UNDO,
                  ARCHIVELOG et REDO.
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
            <button type="button" class="lh-btn green" title="Exporter les données de journalisation en CSV" disabled>
              <i class="pi pi-file-excel" aria-hidden="true"></i><span>CSV</span>
            </button>
            <button type="button" class="lh-btn red" title="Générer un rapport PDF de journalisation" disabled>
              <i class="pi pi-file-pdf" aria-hidden="true"></i><span>PDF</span>
            </button>
            <button type="button" class="lh-btn" title="Actualiser les données de journalisation" :disabled="refreshing" @click="refresh(['connectivity', 'instance', 'storage', 'logging'])">
              <i class="pi pi-refresh" :class="{ 'pi-spin': refreshing }" aria-hidden="true"></i><span>Actualiser</span>
            </button>
          </div>
        </div>

        <!-- KPI×4 cliquables (maquette : grid-cols-2, cursor-pointer → onglet) -->
        <div class="lh-kpi-grid">
          <button
            v-for="k in kpis"
            :key="k.label"
            type="button"
            class="lh-kpi"
            :class="`tone-${k.tone}`"
            :title="k.title"
            @click="gotoKpi(k.id)"
          >
            <div class="lh-kpi-top">
              <span class="lh-kpi-label">{{ k.label }}</span>
              <span class="lh-kpi-badge" :class="`t-${k.tone}`">{{ k.badge }}</span>
            </div>
            <div class="lh-kpi-mid">
              <span class="lh-kpi-value" :class="`t-${k.tone}`">{{ k.value }}</span>
              <div v-if="k.bar != null" class="lh-kpi-bar"><div class="lh-kpi-bar-fill" :class="`t-${k.tone}`" :style="{ width: `${Math.min(100, k.bar)}%` }"></div></div>
            </div>
            <p v-if="k.sub" class="lh-kpi-sub">{{ k.sub }}</p>
          </button>
        </div>
      </div>
    </section>

    <div v-if="!hasReal" class="alert info panel">
      <i class="pi pi-info-circle"></i>
      <div>
        <strong>Données journalisation non collectées</strong>
        <p>{{ snap?.error ? String((snap.error as any).message || snap.error) : 'Lancez une actualisation.' }}</p>
      </div>
    </div>
    <div v-if="warnings.length" class="alert warn panel">
      <i class="pi pi-exclamation-triangle"></i>
      <div>
        <strong>Collecte partielle</strong>
        <p>{{ warnings.map((w: any) => w.metric + ': ' + w.message).join(' | ') }}</p>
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
        <SupervisionLoggingOverview
          v-if="tab === 'overview'"
          :has-real="hasReal" :payload="payload"
        />
        <SupervisionLoggingArchivelog
          v-else-if="tab === 'archivelog'"
          :has-real="hasReal" :db="db" :arch="arch" :fra="fra"
          :destinations="payload.archive_destinations || []"
        />
        <SupervisionLoggingRedo
          v-else-if="tab === 'redo'"
          :has-real="hasReal" :redo="redo" :redo-members="redoMembers" :switches24h="switches24h"
        />
        <SupervisionLoggingUndo
          v-else-if="tab === 'undo'"
          :has-real="hasReal" :undo="undo"
        />
        <div v-else class="tab-pane">
          <SupervisionHelpGuide domain="logging" title="Guide de la Journalisation Oracle" />
        </div>
      </div>
    </section>

    <SupervisionLoggingScoreDialog v-model:visible="scoreVisible" :score="loggingScore" />
  </SupervisionDetailShell>
</template>

<style scoped>
.panel{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
/* Hero (maquette05 — bande jaune, overflow:visible pour le tooltip) */
.log-hero{background:#fff;border:1px solid #e5e7eb;border-radius:.75rem;box-shadow:0 4px 10px rgba(15,23,42,.08);margin-bottom:1.5rem;position:relative;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}.log-hero.log-hero:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.lh-strip{height:.5rem;transition:background .2s;border-radius:.75rem .75rem 0 0}
.lh-strip.t-good{background:linear-gradient(to right,#facc15,#ca8a04)}
.lh-strip.t-warn{background:linear-gradient(to right,#fbbf24,#d97706)}
.lh-strip.t-orange{background:linear-gradient(to right,#fb923c,#ea580c)}
.lh-strip.t-crit{background:linear-gradient(to right,#f87171,#dc2626)}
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
.lh-score-value{font-size:2.25rem;font-weight:700;line-height:1;color:#ca8a04}
.lh-score-value.t-good{color:#16a34a}.lh-score-value.t-warn{color:#ca8a04}.lh-score-value.t-orange{color:#ea580c}.lh-score-value.t-crit{color:#dc2626}.lh-score-value.t-slate{color:#64748b}
.lh-btn{display:inline-flex;align-items:center;gap:.4rem;height:2.25rem;padding:0 .75rem;border:1px solid #e5e7eb;background:#fff;color:#374151;border-radius:.5rem;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:all .15s}
.lh-btn:hover:not(:disabled){background:#f9fafb}
.lh-btn:disabled{opacity:.4;cursor:not-allowed}
.lh-btn.green{color:#15803d;border-color:#86efac;background:#f0fdf4}
.lh-btn.red{color:#b91c1c;border-color:#fecaca;background:#fef2f2}
/* Score hover tooltip (pattern ph-score-hover) */
.lh-score-hover{position:absolute;top:calc(100% + .5rem);right:0;width:18rem;padding:.875rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 20px 25px -5px rgba(0,0,0,.1),0 8px 10px -6px rgba(0,0,0,.1);z-index:60;text-align:left;opacity:0;visibility:hidden;transition:opacity .15s ease .2s,visibility .15s ease .2s;pointer-events:none}
.lh-score-wrap:hover .lh-score-hover{opacity:1;visibility:visible;pointer-events:auto}
.lsh-head{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.625rem}
.lsh-score-block{min-width:0}
.lsh-score-row{display:flex;align-items:center;gap:.5rem}
.lsh-score{font-size:1.5rem;font-weight:700;line-height:1.1}
.lsh-score.t-green{color:#16a34a}.lsh-score.t-yellow{color:#ca8a04}.lsh-score.t-orange{color:#ea580c}.lsh-score.t-red{color:#dc2626}.lsh-score.t-slate{color:#64748b}
.lsh-score-row i{font-size:1rem}
.lsh-score-row i.t-green{color:#16a34a}.lsh-score-row i.t-yellow{color:#ca8a04}.lsh-score-row i.t-orange{color:#ea580c}.lsh-score-row i.t-red{color:#dc2626}.lsh-score-row i.t-slate{color:#64748b}
.lsh-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.lsh-pill{display:inline-flex;align-items:center;padding:.25rem .625rem;border:1px solid;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.lsh-pill.t-green{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}
.lsh-pill.t-yellow{background:#fefce8;border-color:#fde047;color:#ca8a04}
.lsh-pill.t-orange{background:#fff7ed;border-color:#fed7aa;color:#ea580c}
.lsh-pill.t-red{background:#fef2f2;border-color:#fecaca;color:#dc2626}
.lsh-pill.t-slate{background:#f8fafc;border-color:#e2e8f0;color:#64748b}
.lsh-explain{margin:0 0 .625rem;font-size:.75rem;color:#374155;line-height:1.5}
.lsh-breakdown{display:flex;flex-direction:column;gap:.375rem;margin-bottom:.75rem}
.lsh-bd-title{margin:0;font-size:.75rem;font-weight:600;color:#4b5563;text-transform:uppercase;letter-spacing:.02em}
.lsh-bd-row{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:.75rem}
.lsh-bd-label{display:inline-flex;align-items:center;gap:.375rem;color:#374155}
.lsh-bd-label i{font-size:.875rem}
.lsh-bd-label i.t-green{color:#16a34a}.lsh-bd-label i.t-yellow{color:#ca8a04}.lsh-bd-label i.t-orange{color:#ea580c}.lsh-bd-label i.t-red{color:#dc2626}.lsh-bd-label i.t-slate{color:#94a3b8}
.lsh-bd-row strong{font-size:.75rem;white-space:nowrap}
.lsh-bd-row strong.t-green{color:#16a34a}.lsh-bd-row strong.t-yellow{color:#ca8a04}.lsh-bd-row strong.t-orange{color:#ea580c}.lsh-bd-row strong.t-red{color:#dc2626}.lsh-bd-row strong.t-slate{color:#9ca3af}
.lsh-divider{height:1px;background:#e5e7eb;margin:.625rem 0}
.lsh-learn{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;padding:.625rem .75rem;border:0;border-radius:.5rem;background:linear-gradient(to right,#f97316,#ea580c);color:#fff;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;transition:filter .15s}
.lsh-learn:hover{filter:brightness(.95)}
.lsh-note{margin:.5rem 0 0;font-size:.75rem;color:#9ca3af;text-align:center;font-style:italic}
/* KPI×4 cliquables (dans le hero) */
.lh-kpi-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-top:1.5rem}
.lh-kpi{display:block;width:100%;text-align:left;padding:1rem;border:1px solid #e5e7eb;border-radius:.75rem;background:#f9fafb;font:inherit;color:inherit;cursor:pointer;transition:border-color .22s ease,box-shadow .22s ease,transform .22s ease}
.lh-kpi.lh-kpi:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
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
.lh-kpi-mid{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.lh-kpi-value{font-size:1.5rem;font-weight:700;line-height:1.1;color:#111827}
.lh-kpi-value.t-good{color:#16a34a}.lh-kpi-value.t-warn{color:#ca8a04}.lh-kpi-value.t-crit{color:#dc2626}.lh-kpi-value.t-slate{color:#6b7280}
.lh-kpi-bar{width:6rem;height:.375rem;background:#e5e7eb;border-radius:999px;overflow:hidden}
.lh-kpi-bar-fill{height:100%;border-radius:999px;transition:width .3s}
.lh-kpi-bar-fill.t-good{background:#22c55e}.lh-kpi-bar-fill.t-warn{background:#eab308}.lh-kpi-bar-fill.t-crit{background:#ef4444}.lh-kpi-bar-fill.t-slate{background:#94a3b8}
.lh-kpi-sub{margin:.4rem 0 0;font-size:.72rem;color:#6b7280}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid;margin:0 0 1rem}
.alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}
.alert.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}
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
