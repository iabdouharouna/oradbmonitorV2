<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import { getTarget } from '@/services/api/endpoints/targets'
import { getLatestTargetState, collectTargetMonitoring } from '@/services/api/endpoints/monitoring'
import { useUiState } from '@/composables/useUiState'
import type { LatestTargetState, TargetSummary } from '@/types/api'
import { supervisionNavItems as navItems } from '@/composables/useSupervisionDetail'

type PerfTab = 'overview' | 'memory' | 'cpu' | 'io' | 'help'
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const ui = useUiState()
const targetId = String(route.params.targetId || '')
const target = ref<TargetSummary | null>(null)
const latest = ref<LatestTargetState | null>(null)
const refreshing = ref(false)
const activeTab = ref<PerfTab>('overview')
const scoreDialogVisible = ref(false)
const scoreHover = ref(false)
const scoreTab = ref<'overview' | 'calculation' | 'actions'>('overview')


const perfTabs: { id: PerfTab; label: string; icon: string }[] = [
  { id: 'overview', label: "Vue d'ensemble", icon: 'pi-th-large' },
  { id: 'memory', label: 'Mémoire', icon: 'pi-database' },
  { id: 'cpu', label: 'CPU', icon: 'pi-microchip' },
  { id: 'io', label: 'I/O & Cache', icon: 'pi-server' },
  { id: 'help', label: 'Aide', icon: 'pi-question-circle' }
]

const lastCheck = computed(() => latest.value?.last_checked_at ?? target.value?.last_tested_at ?? null)
function fmtRelative(v?: string | null) {
  if (!v) return 'il y a quelques instants'
  const d = new Date(v); if (Number.isNaN(d.getTime())) return v
  const sec = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000))
  if (sec < 60) return `il y a ${sec}s`
  const min = Math.floor(sec / 60); if (min < 60) return `il y a ${min} min`
  const h = Math.floor(min / 60); if (h < 24) return `il y a ${h}h`
  return d.toLocaleString()
}
const envLabel = computed(() => {
  const e = String(target.value?.environment || 'test').toLowerCase()
  return e === 'prod' || e === 'production' ? 'PROD' : e === 'dev' || e === 'development' ? 'DEV' : 'Test'
})

async function load() {
  ui.setLoading(t('supervision.loading'))
  try {
    const [tgt, st] = await Promise.all([getTarget(targetId), getLatestTargetState(targetId).catch(() => null)])
    target.value = tgt; latest.value = st; ui.setSuccess()
  } catch (e) { ui.setError(e instanceof Error ? e.message : t('common.error')) }
}
async function refresh() {
  refreshing.value = true
  try { await collectTargetMonitoring(targetId, { domains: ['connectivity'], timeout_seconds: 15 }).catch(() => {}); await load() }
  finally { refreshing.value = false }
}
function goNav(item: { route?: string }) { if (item.route) router.push({ name: item.route, params: { targetId } }) }
function openScoreDialog() { scoreTab.value = 'overview'; scoreDialogVisible.value = true }

const scoreDomains = [
  { name: 'Capacité', weight: 20, score: 99, tint: 'blue', icon: 'pi-database' },
  { name: 'Sauvegardes', weight: 20, score: 36, tint: 'purple', icon: 'pi-save' },
  { name: 'Performance', weight: 15, score: 82, tint: 'green', icon: 'pi-chart-line' },
  { name: 'Alertes', weight: 10, score: 97, tint: 'orange', icon: 'pi-exclamation-triangle' },
  { name: 'Sécurité', weight: 10, score: 65, tint: 'red', icon: 'pi-shield' },
  { name: 'Journalisation', weight: 10, score: 75, tint: 'yellow', icon: 'pi-file-edit' },
  { name: 'Objets', weight: 8, score: 85, tint: 'violet', icon: 'pi-box' },
  { name: 'Verrous', weight: 5, score: 100, tint: 'pink', icon: 'pi-lock' },
  { name: 'Jobs', weight: 3, score: 100, tint: 'indigo', icon: 'pi-calendar-clock' },
  { name: 'Attentes', weight: 3, score: 100, tint: 'cyan', icon: 'pi-clock' },
  { name: 'Fichiers', weight: 3, score: 85, tint: 'teal', icon: 'pi-folder-open' },
  { name: 'Processus', weight: 1, score: 100, tint: 'slate', icon: 'pi-server' }
]
const scoreInfoDomains = [{ name: 'Licences', score: 42, note: 'Exposition informative', icon: 'pi-verified' }]
const scoreScale = [
  { range: '80-100%', label: 'Excellent', desc: 'Système en excellent état', tone: 'excellent', icon: 'pi-check-circle' },
  { range: '60-79%', label: 'Bon', desc: 'Système fonctionnel, optimisations possibles', tone: 'good', icon: 'pi-info-circle' },
  { range: '40-59%', label: 'Attention', desc: 'Attention requise, problèmes à surveiller', tone: 'warn', icon: 'pi-exclamation-triangle' },
  { range: '0-39%', label: 'Critique', desc: 'Action urgente nécessaire', tone: 'crit', icon: 'pi-times-circle' }
]
function weightBadgeClass(weight: number) { if (weight >= 15) return 'w-red'; if (weight >= 10) return 'w-orange'; return 'w-blue' }

const healthIndicators = [
  { name: 'CPU', value: 95.2, tone: 'good', desc: 'Capacité CPU disponible. 100% = aucune charge, 0% = saturé.' },
  { name: 'Cache', value: 93.7, tone: 'info', desc: 'Base de développement, test ou recette — ratio cache affiché à titre informatif, sans coloration de criticité.' },
  { name: 'Capacité Sessions', value: 100.0, tone: 'good', desc: 'Capacité sessions disponible. 100% = toutes libres, 0% = limite atteinte.' },
  { name: 'I/O', value: 93.7, tone: 'info', desc: 'Base de développement, test ou recette — efficacité I/O affichée à titre informatif, sans coloration de criticité.' },
  { name: 'Mémoire', value: 97.1, tone: 'info', desc: 'Base de développement, test ou recette — indicateur affiché à titre informatif, sans coloration de criticité.' }
]

const sgaComponents = [
  { name: 'DEFAULT buffer cache', size: '704 MB', resizable: true },
  { name: 'shared pool', size: '448 MB', resizable: true },
  { name: 'large pool', size: '288 MB', resizable: true },
  { name: 'Shared IO Pool', size: '64 MB', resizable: true }
]

onMounted(() => { void load() })
</script>

<template>
  <section class="detail-layout">
    <aside class="detail-sidebar">
      <div class="sidebar-brand">
        <div class="brand-mark" aria-hidden="true"><span class="brand-ring"></span><span class="brand-dot"></span></div>
        <div class="brand-text"><div class="brand-title">oradbmon</div><div class="brand-subtitle">{{ t('app.subtitle') }}</div></div>
      </div>
      <div class="nav-group-label">Navigation</div>
      <nav class="domain-nav" aria-label="Supervision navigation">
        <button v-for="item in navItems" :key="item.id" type="button" class="domain-link" :class="{ active: item.id === 'performance' }" :disabled="!item.route" @click="goNav(item)">
          <i class="pi" :class="item.icon"></i><span>{{ item.label }}</span>
        </button>
      </nav>
      <div class="domain-nav-foot">
        <button type="button" class="back-link" @click="router.push({ name: 'supervision' })"><i class="pi pi-arrow-left"></i><span>Retour au parc</span></button>
      </div>
    </aside>

    <main class="detail-main">
      <div v-if="ui.isLoading.value" class="state-box"><i class="pi pi-spin pi-spinner"></i><span>{{ t('supervision.loading') }}</span></div>
      <div v-else-if="ui.isError.value" class="state-box error"><Message severity="error" :closable="false">{{ ui.errorMessage.value }}</Message><Button :label="t('supervision.actions.retry')" icon="pi pi-refresh" @click="load" /></div>

      <template v-else-if="target">
        <header class="db-sticky-header">
          <div class="db-header-top">
            <div class="db-top-left">
              <div class="db-icon-box"><i class="pi pi-database"></i></div>
              <div class="db-ident"><h1 class="db-name">{{ target.name }}</h1><span class="db-dot">•</span><span class="env-badge">{{ envLabel }}</span></div>
            </div>
            <div class="db-top-center">
              <div class="score-hover-wrap" @mouseenter="scoreHover = true" @mouseleave="scoreHover = false">
                <button type="button" class="score-block score-block-btn" aria-haspopup="dialog" :aria-expanded="scoreDialogVisible" aria-describedby="perf-score-hover-card" aria-label="Voir le détail du score de santé" @click="openScoreDialog" @focus="scoreHover = true" @blur="scoreHover = false">
                  <div class="score-value">78%</div>
                  <div class="score-sub">
                    <div class="score-title">Score de Santé</div>
                    <div class="score-bar"><div class="score-bar-fill"></div></div>
                    <div class="score-chip">1 domaine critique : Sauvegardes</div>
                  </div>
                </button>
                <div v-show="scoreHover" id="perf-score-hover-card" class="score-hover-card" role="tooltip">
                  <div class="hover-top"><div><div class="hover-score-row"><span class="hover-score">78%</span><i class="pi pi-exclamation-triangle hover-score-icon"></i></div><p class="hover-label">Score de Santé Global</p></div><span class="hover-status">Attention</span></div>
                  <p class="hover-desc">Ce score évalue l'état global de votre base Oracle selon 12 indicateurs pondérés par criticité.</p>
                  <div class="hover-verdict"><p class="hover-verdict-title">Verdict borné à Attention. Domaine(s) : Sauvegardes</p><p class="hover-verdict-text">Le score chiffré reste la mesure exacte. Le verdict global est limité à Attention tant qu'un domaine essentiel reste critique ou plafonné.</p></div>
                  <div class="hover-repart"><p class="hover-repart-title">Répartition</p><div class="hover-repart-row"><span class="left"><i class="pi pi-times-circle crit"></i><span>Domaines critiques <span class="muted">— Sauvegardes</span></span></span><span class="val crit">1</span></div><div class="hover-repart-row"><span class="left"><i class="pi pi-exclamation-circle warn"></i><span>Domaines bons</span></span><span class="val warn">2</span></div><div class="hover-repart-row"><span class="left"><i class="pi pi-check-circle good"></i><span>Domaines excellents</span></span><span class="val good">9</span></div></div>
                  <div class="hover-sep"></div>
                  <button type="button" class="hover-calc-btn" @click="scoreDialogVisible = true; scoreTab = 'calculation'; scoreHover = false"><i class="pi pi-info-circle"></i><span>Comment est-il calculé ?</span></button>
                  <p class="hover-foot">Score calculé à chaque actualisation basé sur les métriques système Oracle</p>
                </div>
              </div>
            </div>
            <div class="db-top-right">
              <div class="update-block">
                <div class="update-line"><i class="pi pi-clock"></i><span>Actualisé {{ fmtRelative(lastCheck) }}</span></div>
                <div class="update-controls">
                  <button type="button" class="mode-btn" disabled><span>Actualisation : Manuel</span><i class="pi pi-chevron-down"></i></button>
                  <button type="button" class="refresh-btn" :disabled="refreshing" @click="refresh" aria-label="Actualiser"><i class="pi" :class="refreshing ? 'pi-spin pi-spinner' : 'pi-refresh'"></i></button>
                </div>
              </div>
            </div>
          </div>
          <div class="db-header-bottom">
            <div class="meta-row">
              <span class="meta-item"><span class="meta-label">Version :</span> <strong>—</strong></span>
              <span class="meta-sep">|</span>
              <span class="meta-item"><i class="pi pi-clock meta-ico"></i><span class="meta-label">Disponibilité :</span> <strong>5h 59min</strong></span>
            </div>
            <button type="button" class="pdf-btn" disabled><i class="pi pi-file-pdf"></i><span>Exporter en PDF</span></button>
          </div>
        </header>

        <div class="detail-content">
          <section class="page-intro panel">
            <div class="intro-left">
              <h2 class="intro-title">Performance Oracle</h2>
              <p class="intro-sub">Analyse détaillée des métriques de performance et optimisation</p>
            </div>
            <div class="intro-right">
              <div class="score-badge">
                <div class="sb-label">Score de performance</div>
                <div class="sb-value">83%</div>
              </div>
              <button type="button" class="ghost-btn" disabled><i class="pi pi-file-excel"></i><span>CSV</span></button>
              <button type="button" class="ghost-btn" disabled><i class="pi pi-file-pdf"></i><span>PDF</span></button>
            </div>
          </section>

          <section class="kpi-cards-wrap"><div class="kpi-cards">
            <article class="kpi-card tone-slate">
              <div class="kpi-top"><div><div class="kpi-label">Utilisation SGA</div></div><span class="kpi-tag info">Non-production</span></div>
              <div class="kpi-main-row"><div class="kpi-value">97.13%</div><div class="kpi-icon-box slate"><i class="pi pi-database"></i></div></div>
              <div class="kpi-sub">1.5 GB / 1.5 GB (Libre: 43.8 MB)</div>
              <div class="kpi-bar slate"><div style="width:97.13%"></div></div>
            </article>
            <article class="kpi-card tone-green">
              <div class="kpi-top"><div class="kpi-label">Utilisation PGA</div><span class="kpi-tag good">Normal</span></div>
              <div class="kpi-main-row"><div class="kpi-value">2.4%</div><div class="kpi-icon-box green"><i class="pi pi-chart-line"></i></div></div>
              <div class="kpi-sub">12.3 MB / 512 MB (Marge: 500 MB)</div>
              <div class="kpi-sub note-green">Limite: 2.0 GB</div>
              <div class="kpi-bar green"><div style="width:2.4%"></div></div>
            </article>
            <article class="kpi-card tone-slate">
              <div class="kpi-top"><div class="kpi-label">CPU Système</div><span class="kpi-tag idle">Idle</span></div>
              <div class="kpi-main-row"><div class="kpi-value">4.77%</div><div class="kpi-icon-box slate"><i class="pi pi-microchip"></i></div></div>
              <div class="kpi-sub tiny muted">Depuis le démarrage</div>
              <div class="kpi-sub">DB CPU: 0.29%</div>
            </article>
            <article class="kpi-card tone-green">
              <div class="kpi-top"><div class="kpi-label">Sessions</div><span class="kpi-tag good">Normal</span></div>
              <div class="kpi-main-row"><div class="kpi-value">0/0</div><div class="kpi-icon-box green"><i class="pi pi-users"></i></div></div>
              <div class="kpi-sub">0 connectées / 322 max</div>
              <div class="kpi-sub tiny"><span class="dot g"></span> 0 actives <span class="dot gr"></span> 0 inactives</div>
            </article>
            <article class="kpi-card tone-slate">
              <div class="kpi-top"><div class="kpi-label">Cache Hit Ratio</div><span class="kpi-tag info">Non-production</span></div>
              <div class="kpi-main-row"><div class="kpi-value">93.72%</div><div class="kpi-icon-box slate"><i class="pi pi-clock"></i></div></div>
              <div class="kpi-sub">Lectures mémoire vs disque</div>
              <div class="kpi-bar slate"><div style="width:93.72%"></div></div>
            </article>
            <article class="kpi-card tone-slate">
              <div class="kpi-top"><div class="kpi-label">Transactions</div><span class="kpi-tag idle">Idle</span></div>
              <div class="kpi-main-row"><div class="kpi-value">0/s</div><div class="kpi-icon-box slate"><i class="pi pi-bolt"></i></div></div>
              <div class="kpi-sub">commits + rollbacks</div>
            </article>
          </div></section>

          <section class="perf-tabs panel">
            <div class="tab-bar" role="tablist" aria-label="Performance tabs">
              <button v-for="tab in perfTabs" :key="tab.id" type="button" role="tab" :aria-selected="activeTab === tab.id" :class="['tab-btn', { active: activeTab === tab.id }]" @click="activeTab = tab.id">
                <span>{{ tab.label }}</span>
              </button>
            </div>

            <div class="tab-content">
              <!-- OVERVIEW -->
              <div v-if="activeTab === 'overview'" class="tab-pane">
                <div class="two-col">
                  <article class="content-card">
                    <div class="card-head borderless"><h3>Indicateurs de santé</h3><p>Chaque indicateur mesure un aspect clé de la performance Oracle. Plus le score est élevé, meilleure est la santé.</p></div>
                    <div class="health-list">
                      <div v-for="h in healthIndicators" :key="h.name" class="health-row" :class="h.tone">
                        <div class="health-top"><span class="health-name">{{ h.name }}</span><span class="health-val" :class="h.tone">{{ h.value.toFixed(1) }}%</span></div>
                        <div class="health-bar"><div class="health-fill" :class="h.tone" :style="{ width: h.value + '%' }"></div></div>
                        <p class="health-desc">{{ h.desc }}</p>
                      </div>
                    </div>
                    <div class="legend-row"><span><i class="lg good"></i>Optimal</span><span><i class="lg warn"></i>Attention</span><span><i class="lg watch"></i>Surveillance</span><span><i class="lg crit"></i>Critique</span></div>
                  </article>

                  <article class="content-card">
                    <div class="card-head borderless"><h3>Métriques temps réel</h3><div class="small-note warn-note"><i class="pi pi-info-circle"></i>Base inactive - Métriques non significatives</div></div>
                    <div class="metric-tiles">
                      <div class="metric-tile"><div class="mt-head"><span class="mt-label"><i class="pi pi-clock"></i>DB Time</span><span class="mt-badge idle">Inactif</span></div><div class="mt-val">0 <small>sec/sec</small></div><p>Temps total passé en base de données</p></div>
                      <div class="metric-tile"><div class="mt-head"><span class="mt-label"><i class="pi pi-chart-line"></i>Charge Oracle (AAS)</span><span class="mt-badge idle">Inactif</span></div><div class="mt-val">0 <small>sec/sec</small></div><p>Secondes de travail DB par seconde</p></div>
                      <div class="metric-tile"><div class="mt-head"><span class="mt-label"><i class="pi pi-bolt"></i>Exécutions SQL</span><span class="mt-badge info">Info</span></div><div class="mt-val">0 <small>/sec</small></div><p>Requêtes exécutées par seconde</p></div>
                    </div>
                  </article>
                </div>

                <div class="two-col mt16">
                  <article class="content-card">
                    <div class="card-head row"><h3>Top consommateurs de ressources <span class="count-pill">0 actives</span></h3><span class="muted">0 total</span></div>
                    <div class="empty-panel"><i class="pi pi-inbox"></i><p>Aucune session utilisateur</p></div>
                  </article>
                  <article class="content-card">
                    <div class="card-head row"><h3>Recommandations Performance <span class="count-pill orange">1</span></h3></div>
                    <p class="card-intro">Synthèse des recommandations issues de l'analyse Performance (mémoire, SQL, CPU, I/O, réactivité). Cliquez sur "Voir le script SQL" pour le détail technique.</p>
                    <div class="reco-item warn"><div class="reco-icon"><i class="pi pi-exclamation-triangle"></i></div><div><h4>Améliorer la réutilisation du code SQL</h4><p>Hard parse ratio: 10.9% (cible &lt;3%). Utilisez des bind variables.</p><div class="reco-action"><strong>Action recommandée:</strong> Identifier les requêtes sans bind variables et modifier l'application</div><button type="button" class="link-btn"><i class="pi pi-code"></i>Voir le script SQL</button></div></div>
                  </article>
                </div>
              </div>

              <!-- MEMORY -->
              <div v-else-if="activeTab === 'memory'" class="tab-pane">
                <div class="two-col">
                  <article class="content-card">
                    <div class="card-head"><h3>System Global Area (SGA)</h3></div>
                    <div class="mem-top"><span>Utilisation</span><span class="mem-pct">97.13%</span></div>
                    <div class="big-bar"><div style="width:97.13%"></div></div>
                    <div class="mem-scale"><span>1.5 GB</span><span>1.5 GB</span></div>
                    <div class="kv-grid four">
                      <div class="kv"><span>Cible configurée</span><strong>0.0 MB</strong></div>
                      <div class="kv"><span>Taille maximale</span><strong>1.5 GB</strong></div>
                      <div class="kv"><span>Libre</span><strong>43.9 MB</strong></div>
                      <div class="kv"><span>Utilisation</span><strong>97.13%</strong></div>
                    </div>
                    <h4 class="sub-title">Composants principaux</h4>
                    <div class="comp-list">
                      <div v-for="c in sgaComponents" :key="c.name" class="comp-row"><div><div class="comp-name">{{ c.name }}</div><div class="comp-tag" v-if="c.resizable">Redimensionnable</div></div><div class="comp-size">{{ c.size }}</div></div>
                    </div>
                  </article>

                  <article class="content-card">
                    <div class="card-head"><h3>Utilisation PGA</h3></div>
                    <div class="mem-top"><span>Utilisation</span><span class="mem-pct good">4%</span></div>
                    <div class="big-bar good"><div style="width:4%"></div></div>
                    <div class="mem-scale"><span>18.2 MB / 512 MB (Marge: 494 MB)</span><span></span></div>
                    <div class="kv-grid two">
                      <div class="kv"><span>Cible (PGA_AGGREGATE_TARGET)</span><strong>512 MB</strong></div>
                      <div class="kv"><span>Alloué (Total PGA allocated)</span><strong>18.2 MB</strong></div>
                      <div class="kv"><span>En cours (Total PGA inuse)</span><strong>14.6 MB</strong></div>
                      <div class="kv"><span>Limite (PGA_AGGREGATE_LIMIT)</span><strong>2.0 GB</strong></div>
                      <div class="kv"><span>Maximum historique (depuis démarrage)</span><strong>141 MB</strong></div>
                      <div class="kv"><span>Mémoire libérable</span><strong>2.3 MB</strong></div>
                    </div>
                    <h4 class="sub-title">Statistiques Workarea</h4>
                    <div class="workarea"><div class="wa-top"><span class="wa-pct">100.0% Optimal</span></div><p>Toutes les opérations en mémoire</p><div class="wa-bar"><div class="wa-opt" style="width:100%"></div></div><div class="wa-legend"><span><i class="lg good"></i>Optimal</span><span><i class="lg warn"></i>One-pass</span><span><i class="lg crit"></i>Multi-pass</span></div></div>
                    <h4 class="sub-title">Distribution mémoire</h4>
                    <div class="dist-bar"><div class="dist-used" style="width:4%"></div></div>
                    <div class="dist-legend"><span><i class="lg blue"></i>Alloué: 18 MB</span><span><i class="lg gray"></i>Libre: 494 MB</span></div>
                  </article>
                </div>
              </div>

              <!-- CPU -->
              <div v-else-if="activeTab === 'cpu'" class="tab-pane">
                <div class="info-banner warn"><i class="pi pi-info-circle"></i><div><strong>Base inactive - métriques non significatives</strong><p>Transactions &lt; 2/s : les métriques CPU sont indicatives uniquement.</p></div></div>
                <div class="two-col">
                  <article class="content-card">
                    <div class="card-head"><h3>Métriques CPU</h3></div>
                    <div class="cpu-metrics">
                      <div class="cpu-metric"><div class="cm-top"><span>CPU Hôte</span><strong>4.67%</strong></div><div class="cm-bar"><div style="width:4.67%"></div></div></div>
                      <div class="cpu-metric"><div class="cm-top"><span>DB CPU Time</span><strong>0.29%</strong></div><div class="cm-bar"><div style="width:0.29%"></div></div></div>
                      <div class="cpu-metric"><div class="cm-top"><span>Wait Time</span><strong>99.71%</strong></div><div class="cm-bar warn"><div style="width:99.71%"></div></div></div>
                    </div>
                    <div class="kv-grid two mt16">
                      <div class="kv"><span>Temps de réponse</span><strong>0 ms</strong></div>
                      <div class="kv"><span>CPU par seconde</span><strong>0</strong></div>
                    </div>
                  </article>

                  <article class="content-card">
                    <div class="card-head"><h3>Indicateurs Avancés</h3><span class="small-note warn-note"><i class="pi pi-info-circle"></i>Base inactive - métriques non significatives</span></div>
                    <div class="aas-card">
                      <div class="aas-title">Sessions Actives Moyennes (AAS)</div>
                      <div class="aas-value">0 <small>AAS / CPU = 0</small></div>
                      <div class="aas-scale"><span>0</span><span>Efficace | Saturé</span><span>2+</span></div>
                      <div class="aas-bar"><div class="aas-fill" style="width:2%"></div></div>
                      <div class="kv-grid three mt12"><div class="kv center"><span>AAS</span><strong>0</strong></div><div class="kv center"><span>Nombre de CPUs</span><strong>2</strong></div><div class="kv center"><span>Ratio AAS/CPU</span><strong>0</strong></div></div>
                    </div>
                    <div class="dbtime-card"><div class="dbtime-head"><span>DB Time</span><strong>0 sec/sec</strong></div><p>Temps total passé à traiter des requêtes (CPU + Wait). Métrique clé de charge Oracle.</p></div>
                  </article>
                </div>

                <article class="content-card mt16">
                  <div class="card-head"><h3>Interprétation</h3></div>
                  <p class="interp">La base de données est actuellement peu sollicitée. Les métriques CPU reflètent une activité minimale, ce qui est normal en dehors des heures de pointe.</p>
                </article>

                <div class="two-col mt16">
                  <article class="content-card">
                    <div class="card-head"><h3>Répartition des Attentes <span class="muted">(hors Idle)</span></h3></div>
                    <div class="wait-list">
                      <div class="wait-row"><span class="wait-label">User I/O</span><div class="wait-bar"><div style="width:63.1%;background:#3b82f6"></div></div><span class="wait-val">63.1%</span></div>
                      <div class="wait-row"><span class="wait-label">Other</span><div class="wait-bar"><div style="width:9.7%;background:#94a3b8"></div></div><span class="wait-val">9.7%</span></div>
                      <div class="wait-row"><span class="wait-label">Scheduler</span><div class="wait-bar"><div style="width:7.8%;background:#a855f7"></div></div><span class="wait-val">7.8%</span></div>
                      <div class="wait-row"><span class="wait-label">Application</span><div class="wait-bar"><div style="width:7.4%;background:#f59e0b"></div></div><span class="wait-val">7.4%</span></div>
                      <div class="wait-row"><span class="wait-label">Concurrency</span><div class="wait-bar"><div style="width:5.2%;background:#ef4444"></div></div><span class="wait-val">5.2%</span></div>
                      <div class="wait-row"><span class="wait-label">Commit</span><div class="wait-bar"><div style="width:4.1%;background:#10b981"></div></div><span class="wait-val">4.1%</span></div>
                    </div>
                    <div class="wait-legend"><span><i class="lg" style="background:#3b82f6"></i>User I/O</span><span><i class="lg" style="background:#94a3b8"></i>Other</span><span><i class="lg" style="background:#a855f7"></i>Scheduler</span><span><i class="lg" style="background:#f59e0b"></i>Application</span><span><i class="lg" style="background:#ef4444"></i>Concurrency</span><span><i class="lg" style="background:#10b981"></i>Commit</span></div>
                  </article>
                  <article class="content-card">
                    <div class="card-head row"><h3>Top Sessions par CPU</h3></div>
                    <div class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune session consommatrice détectée</p></div>
                    <div class="card-head row mt16"><h3>Top SQL par consommation CPU</h3><span class="muted">Cumul</span></div>
                    <div class="empty-panel small"><i class="pi pi-inbox"></i><p>Aucune donnée CPU disponible</p></div>
                  </article>
                </div>
              </div>

              <!-- IO & CACHE -->
              <div v-else-if="activeTab === 'io'" class="tab-pane">
                <div class="info-banner info"><i class="pi pi-info-circle"></i><div><strong>Base peu active — les statistiques I/O cumulées reflètent l'historique depuis le démarrage.</strong></div></div>
                <div class="two-col">
                  <article class="content-card">
                    <div class="card-head row"><h3>Buffer Cache</h3><span class="status-pill info">Non significatif</span></div>
                    <div class="cache-hit"><span>Hit Ratio</span><strong>92.8%</strong></div>
                    <div class="big-bar blue"><div style="width:92.8%"></div></div>
                    <p class="cache-desc">Pourcentage de lectures satisfaites depuis le cache mémoire</p>
                    <div class="kv-grid three mt12">
                      <div class="kv"><span>Lectures logiques</span><strong>7 269 905</strong></div>
                      <div class="kv"><span>Lectures physiques</span><strong>523 103</strong></div>
                      <div class="kv"><span>Lectures évitées</span><strong>6 746 802 (92.8%)</strong></div>
                    </div>
                    <p class="small-note mt12">Valeurs cumulées depuis le démarrage de l'instance</p>
                    <div class="ok-note"><i class="pi pi-check-circle"></i>Cache performant. La majorité des lectures est satisfaite depuis la mémoire.</div>
                  </article>
                  <article class="content-card">
                    <div class="card-head row"><h3>Library Cache</h3><span class="status-pill info">Non significatif</span></div>
                    <div class="cache-hit"><span>Hit Ratio</span><strong>91.89%</strong></div>
                    <div class="big-bar blue"><div style="width:91.89%"></div></div>
                    <p class="cache-desc">Pourcentage de requêtes SQL réutilisées sans recompilation</p>
                    <div class="kv-grid three mt12">
                      <div class="kv"><span>Pins (exécutions)</span><strong>1 834 838</strong></div>
                      <div class="kv"><span>Hits (réutilisations)</span><strong>1 686 043</strong></div>
                      <div class="kv"><span>Reloads (recompilations)</span><strong>31 157 (1.70%)</strong></div>
                    </div>
                    <p class="small-note mt12">Valeurs cumulées depuis le démarrage de l'instance</p>
                    <div class="ok-note"><i class="pi pi-check-circle"></i>Library Cache performant. Les requêtes SQL sont efficacement réutilisées.</div>
                  </article>
                </div>

                <article class="content-card mt16">
                  <div class="card-head"><h3>Activité I/O disque</h3></div>
                  <div class="io-stats">
                    <div class="io-stat"><div class="io-val blue">523.1K</div><div class="io-lbl">Lectures physiques</div></div>
                    <div class="io-stat"><div class="io-val purple">8.8K</div><div class="io-lbl">Écritures physiques</div></div>
                    <div class="io-stat"><div class="io-val green">7.3M</div><div class="io-lbl">Lectures logiques</div></div>
                  </div>
                  <h4 class="sub-title">Ratio Lectures / Écritures</h4>
                  <div class="ratio-bar"><div class="r-read" style="width:98.3%"></div><div class="r-write" style="width:1.7%"></div></div>
                  <div class="ratio-legend"><span><i class="lg blue"></i>Lectures: 98.3%</span><span><i class="lg purple"></i>Écritures: 1.7%</span></div>
                  <p class="small-note mt12">Valeurs cumulées depuis le démarrage de l'instance</p>
                </article>

                <article class="content-card mt16">
                  <div class="card-head"><h3>Top segments par I/O</h3></div>
                  <div class="seg-list">
                    <div class="seg-row"><div class="seg-main"><div class="seg-name">AUD$UNIFIED</div><div class="seg-meta">AUDSYS.TABLE PARTITION (SYSAUX)</div></div><div class="seg-stats"><div class="seg-total">14.2K <small>Total I/O</small></div><div class="seg-sub">Lectures: 2.2K · Écritures: 11.9K</div></div></div>
                    <div class="seg-row"><div class="seg-main"><div class="seg-name">SYS_LOB0000023255C00030$$</div><div class="seg-meta">AUDSYS.LOB PARTITION (SYSAUX)</div></div><div class="seg-stats"><div class="seg-total">4.5K <small>Total I/O</small></div><div class="seg-sub">Lectures: 2.2K · Écritures: 2.4K</div></div></div>
                  </div>
                  <p class="small-note mt12">Valeurs cumulées depuis le démarrage de l'instance</p>
                </article>
              </div>

              <!-- HELP -->
              <div v-else class="tab-pane">
                <article class="content-card">
                  <div class="guide-head">
                    <div><h3>Guide de Performance Oracle</h3><p>Guide complet • 12 modules • Du débutant à l'expert</p></div>
                    <div class="guide-meta"><span class="count-pill orange">12/12 sections ouvertes</span></div>
                  </div>
                  <div class="guide-toc">
                    <div class="toc-title">Sommaire - Cliquez pour naviguer</div>
                    <div class="toc-grid">
                      <a href="#g1" class="toc-item"><span>1</span>Glossaire Rapide</a>
                      <a href="#g2" class="toc-item"><span>2</span>Qu'est-ce que la Performance Oracle ?</a>
                      <a href="#g3" class="toc-item"><span>3</span>Pourquoi la Performance est Critique</a>
                      <a href="#g4" class="toc-item"><span>4</span>Architecture Mémoire Oracle</a>
                      <a href="#g5" class="toc-item"><span>5</span>Meilleures Pratiques</a>
                      <a href="#g6" class="toc-item"><span>6</span>Commandes SQL Essentielles</a>
                      <a href="#g7" class="toc-item"><span>7</span>Stratégies de Dimensionnement</a>
                      <a href="#g8" class="toc-item"><span>8</span>Scénarios d'Urgence</a>
                      <a href="#g9" class="toc-item"><span>9</span>Arbre de Décision</a>
                      <a href="#g10" class="toc-item"><span>10</span>Vérifier les Données oradbmon</a>
                      <a href="#g11" class="toc-item"><span>11</span>Checklist de Maintenance</a>
                      <a href="#g12" class="toc-item"><span>12</span>Questions Fréquentes</a>
                    </div>
                  </div>

                  <div class="guide-sections">
                    <section id="g1" class="gsec"><div class="gsec-head"><span class="gnum">1</span><h4>Glossaire Rapide</h4><span class="glevel beg">Débutant</span></div><div class="gbody glossary"><div class="gterm"><dt>SGA (System Global Area)</dt><dd>Zone mémoire partagée par tous les processus Oracle. Contient le Buffer Cache (blocs de données), le Shared Pool (plans SQL, dictionnaire) et le Redo Log Buffer. Dimensionnée par SGA_TARGET ou MEMORY_TARGET.</dd></div><div class="gterm"><dt>PGA (Program Global Area)</dt><dd>Zone mémoire privée de chaque processus serveur Oracle. Utilisée pour les tris (sort area), jointures hash et opérations temporaires. Dimensionnée par PGA_AGGREGATE_TARGET.</dd></div><div class="gterm"><dt>Buffer Cache</dt><dd>Sous-composant majeur de la SGA stockant les blocs de données en mémoire. Un Hit Ratio &gt; 95% signifie que la plupart des lectures évitent le disque.</dd></div><div class="gterm"><dt>Library Cache</dt><dd>Sous-composant du Shared Pool stockant les plans d'exécution SQL analysés. Un bon ratio de réutilisation évite les hard parse coûteux.</dd></div><div class="gterm"><dt>Hit Ratio (Taux de succès)</dt><dd>Pourcentage de demandes satisfaites depuis le cache mémoire sans accès disque. Objectif : &gt; 95% pour le Buffer Cache, &gt; 99% pour le Library Cache.</dd></div><div class="gterm"><dt>Wait Class</dt><dd>Classification Oracle des événements d'attente : User I/O, System I/O, Concurrency, Application, Configuration, Network, Commit, Administrative, Scheduler, Cluster, Other.</dd></div><div class="gterm"><dt>DB Time</dt><dd>Temps total passé par Oracle à traiter les requêtes utilisateurs. DB Time = CPU Time + Wait Time. Métrique principale de charge.</dd></div><div class="gterm"><dt>Sessions</dt><dd>Connexions utilisateur à la base de données, visibles dans V$SESSION. Chaque session consomme de la PGA et un slot PROCESSES.</dd></div><div class="gterm"><dt>Transactions Par Seconde (TPS)</dt><dd>Nombre de COMMIT/ROLLBACK par seconde. Indicateur clé de l'activité transactionnelle.</dd></div><div class="gterm"><dt>AWR (Automatic Workload Repository)</dt><dd>Référentiel Oracle collectant automatiquement les statistiques de performance. Les rapports AWR sont la référence pour l'analyse de performance.</dd></div><div class="gterm"><dt>Redo Log Buffer</dt><dd>Tampon circulaire en SGA enregistrant toutes les modifications avant écriture par LGWR dans les Redo Logs sur disque.</dd></div><div class="gterm"><dt>Hard Parse vs Soft Parse</dt><dd>Hard Parse = analyse complète d'une requête SQL — coûteux. Soft Parse = réutilisation d'un plan du Library Cache — rapide. Objectif : Soft Parse &gt; 95%.</dd></div></div></section>

                    <section id="g2" class="gsec"><div class="gsec-head"><span class="gnum">2</span><h4>Qu'est-ce que la Performance Oracle ?</h4><span class="glevel beg">Débutant</span></div><div class="gbody"><p>La performance Oracle mesure la capacité de la base de données à répondre rapidement et efficacement aux requêtes des utilisateurs. Elle repose sur l'équilibre entre les ressources mémoire, CPU, I/O disque et le nombre de sessions actives.</p><div class="gcard"><h5>Mémoire — SGA et PGA</h5><p>La SGA est la mémoire partagée : Buffer Cache pour les données, Shared Pool pour les plans SQL, Redo Log Buffer pour les transactions. La PGA est privée à chaque session pour les tris et jointures.</p></div><div class="gcard"><h5>CPU et I/O — Les ressources physiques</h5><p>Les processus Oracle consomment du CPU pour exécuter le SQL. Les I/O disque sont 100 à 1000 fois plus lents que la mémoire — le Buffer Cache existe pour limiter les accès disque.</p></div><div class="gcard"><h5>Sessions et Transactions — La charge applicative</h5><p>Chaque connexion consomme des ressources (PGA, CPU, slots). Le débit transactionnel (TPS) reflète l'activité réelle.</p></div></div></section>

                    <section id="g3" class="gsec"><div class="gsec-head"><span class="gnum">3</span><h4>Pourquoi la Performance est Critique</h4><span class="glevel beg">Débutant</span></div><div class="gbody"><div class="gcard warn"><h5>Impact sur la disponibilité</h5><p>L'erreur ORA-04031 (Shared Pool saturé) empêche toutes les nouvelles requêtes SQL. ORA-00018 bloque les nouvelles connexions.</p><ul><li>ORA-04031 : Shared Pool saturé — toutes les requêtes SQL échouent</li><li>ORA-00018 : sessions maximum — nouveaux utilisateurs refusés</li><li>Solution urgente : augmenter SGA_TARGET ou libérer les sessions inactives</li></ul></div><div class="gcard"><h5>Impact sur les temps de réponse</h5><p>Un Buffer Cache Hit Ratio &lt; 80% multiplie les temps de réponse. Un CPU &gt; 90% de manière prolongée génère des files d'attente.</p></div><div class="gcard"><h5>Impact sur la capacité de traitement</h5><p>Des requêtes SQL non optimisées consomment plus de CPU, mémoire et I/O que nécessaire. L'effet est cumulatif.</p></div></div></section>

                    <section id="g4" class="gsec"><div class="gsec-head"><span class="gnum">4</span><h4>Architecture Mémoire Oracle</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><p>L'instance Oracle organise sa mémoire en deux grandes zones : la SGA (partagée) et la PGA (privée par session).</p><pre class="arch">┌──────────────────────────────────────────────────────────┐
│                      INSTANCE ORACLE                      │
│  ┌──────────────── SGA (Partagée) ──────────────────┐    │
│  │  ┌─────────────┐  ┌──────────────────────────┐   │    │
│  │  │ Buffer Cache│  │ Shared Pool              │   │    │
│  │  │ (blocs data)│  │ ├─ Library Cache (SQL)   │   │    │
│  │  │             │  │ ├─ Dictionary Cache      │   │    │
│  │  └─────────────┘  └──────────────────────────┘   │    │
│  │  ┌───────────────┐ ┌──────────┐ ┌──────────┐    │    │
│  │  │ Redo Log Buf  │ │ Large Pool│ │ Java Pool│   │    │
│  │  └───────────────┘ └──────────┘ └──────────┘    │    │
│  └───────────────────────────────────────────────────┘    │
│  ┌──── PGA (Privée par session) ─────────────────────┐    │
│  │ Session 1 | Session 2 | ... | Session N           │    │
│  │ (tris, hash join, temp) PGA_AGGREGATE_TARGET       │    │
│  └───────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────┘</pre><div class="gcard"><h5>Buffer Cache</h5><p>Stocke les blocs de données les plus récemment utilisés. Un ratio &gt; 95% est optimal.</p></div><div class="gcard"><h5>Shared Pool</h5><p>Contient le Library Cache (plans SQL) et le Dictionary Cache (métadonnées).</p></div><div class="gcard"><h5>Redo Log Buffer</h5><p>Enregistre les modifications en mémoire avant écriture dans les Redo Logs sur disque.</p></div><div class="gcard"><h5>PGA (par session)</h5><p>Mémoire privée pour tris, jointures hash et stockage temporaire. Cible globale : PGA_AGGREGATE_TARGET.</p></div></div></section>

                    <section id="g5" class="gsec"><div class="gsec-head"><span class="gnum">5</span><h4>Meilleures Pratiques</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><ol class="gsteps"><li><strong>Utiliser MEMORY_TARGET ou SGA_TARGET</strong><span>Laissez Oracle gérer automatiquement la répartition mémoire entre les composants SGA.</span></li><li><strong>Surveiller le Buffer Cache Hit Ratio</strong><span>Objectif &gt; 95%. En dessous de 90%, augmentez SGA_TARGET.</span></li><li><strong>Dimensionner la PGA selon les sessions</strong><span>PGA_AGGREGATE_TARGET ≈ 20-30% de la mémoire système selon charge.</span></li><li><strong>Identifier les requêtes SQL consommatrices</strong><span>Utilisez V$SQL/V$SQLSTATS pour cibler le top requêtes CPU/I/O.</span></li><li><strong>Surveiller les Wait Events</strong><span>Concentrez-vous sur les wait classes non-Idle pour trouver les vrais goulots.</span></li><li><strong>Configurer IDLE_TIME pour les sessions zombies</strong><span>Déconnectez automatiquement les sessions inactives pour libérer PGA/slots.</span></li><li><strong>Générer des rapports AWR/ADDM</strong><span>Référence Oracle pour analyse périodique et détection de régressions.</span></li></ol></div></section>

                    <section id="g6" class="gsec"><div class="gsec-head"><span class="gnum">6</span><h4>Commandes SQL Essentielles</h4><span class="glevel exp">Expert</span></div><div class="gbody"><div class="sql-block"><div class="sql-title">Configuration SGA/PGA actuelle</div><pre>SHOW PARAMETER sga_target;
SHOW PARAMETER pga_aggregate_target;
SHOW PARAMETER memory_target;

SELECT component, current_size/1024/1024 AS size_mb
FROM v$sga_dynamic_components
WHERE current_size > 0
ORDER BY current_size DESC;</pre></div><div class="sql-block"><div class="sql-title">Statistiques PGA</div><pre>SELECT name, value/1024/1024 AS value_mb
FROM v$pgastat
WHERE name IN ('aggregate PGA target parameter','total PGA allocated','maximum PGA allocated','total PGA used for auto workareas');</pre></div><div class="sql-block"><div class="sql-title">Sessions actives</div><pre>SELECT sid, serial#, username, status, program, wait_class, event, seconds_in_wait, sql_id
FROM v$session
WHERE type='USER' AND status='ACTIVE' AND wait_class!='Idle'
ORDER BY last_call_et DESC;</pre></div></div></section>

                    <section id="g7" class="gsec"><div class="gsec-head"><span class="gnum">7</span><h4>Stratégies de Dimensionnement</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><p>Dimensionnez SGA/PGA selon la charge réelle, la mémoire OS disponible et les patterns applicatifs. Privilégiez la gestion automatique (SGA_TARGET/MEMORY_TARGET) puis ajustez avec les advisories (V$SGA_TARGET_ADVICE, V$PGA_TARGET_ADVICE).</p></div></section>
                    <section id="g8" class="gsec"><div class="gsec-head"><span class="gnum">8</span><h4>Scénarios d'Urgence</h4><span class="glevel exp">Expert</span></div><div class="gbody"><div class="gcard warn"><h5>ORA-04031 / Shared Pool saturé</h5><p>Identifier les requêtes non partagées, purger si nécessaire, augmenter SGA_TARGET/SHARED_POOL_SIZE.</p></div><div class="gcard warn"><h5>ORA-00018 / Limite sessions</h5><p>Auditer sessions zombies, terminer sessions inutiles, ajuster PROCESSES/SESSIONS après analyse.</p></div></div></section>
                    <section id="g9" class="gsec"><div class="gsec-head"><span class="gnum">9</span><h4>Arbre de Décision</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><p>Commencez par DB Time/AAS, puis isolez CPU vs Wait Time, identifiez wait class dominante, puis descendez au SQL/segment/session responsable.</p></div></section>
                    <section id="g10" class="gsec"><div class="gsec-head"><span class="gnum">10</span><h4>Vérifier les Données oradbmon</h4><span class="glevel beg">Débutant</span></div><div class="gbody"><p>Comparez les métriques affichées avec V$SYSSTAT, V$SYSTEM_EVENT, V$PGASTAT, V$SGA_DYNAMIC_COMPONENTS pour valider la cohérence des collectes.</p></div></section>
                    <section id="g11" class="gsec"><div class="gsec-head"><span class="gnum">11</span><h4>Checklist de Maintenance</h4><span class="glevel int">Intermédiaire</span></div><div class="gbody"><ul class="gcheck"><li>Contrôler SGA/PGA/CPU/AAS hebdomadairement</li><li>Vérifier top SQL et plans régressés</li><li>Auditer sessions zombies et profils IDLE_TIME</li><li>Revoir wait events et I/O segments</li></ul></div></section>
                    <section id="g12" class="gsec"><div class="gsec-head"><span class="gnum">12</span><h4>Questions Fréquentes</h4><span class="glevel beg">Débutant</span></div><div class="gbody"><div class="gcard"><h5>Un Hit Ratio élevé garantit-il de bonnes performances ?</h5><p>Non. Il faut corréler avec DB Time, waits, latence I/O, contention et SQL coûteux.</p></div><div class="gcard"><h5>Faut-il toujours augmenter la SGA ?</h5><p>Non. Utilisez les advisories et l’analyse de cause racine avant tout redimensionnement.</p></div></div></section>
                  </div>
                </article>
              </div>
            </div>
          </section>
        </div>
      </template>
    </main>

    <Dialog v-model:visible="scoreDialogVisible" modal :closable="false" :showHeader="false" :dismissableMask="true" :blockScroll="true" class="score-dialog" :style="{ width: 'min(760px, calc(100vw - 2rem))' }" :breakpoints="{ '960px': '95vw', '640px': 'calc(100vw - 1rem)' }">
      <div class="score-modal">
        <header class="score-modal-head"><div class="score-modal-head-left"><div class="score-modal-icon"><i class="pi pi-info-circle"></i></div><div><h2>Comprendre le Score de Santé Global</h2><p>Système de scoring Oracle professionnel</p></div></div><button type="button" class="score-close" aria-label="Fermer" @click="scoreDialogVisible = false"><i class="pi pi-times"></i></button></header>
        <div class="score-tabs" role="tablist" aria-label="Détail du score">
          <button type="button" role="tab" :aria-selected="scoreTab === 'overview'" :class="['score-tab', { active: scoreTab === 'overview' }]" @click="scoreTab = 'overview'">Vue d'ensemble</button>
          <button type="button" role="tab" :aria-selected="scoreTab === 'calculation'" :class="['score-tab', { active: scoreTab === 'calculation' }]" @click="scoreTab = 'calculation'">Calcul</button>
          <button type="button" role="tab" :aria-selected="scoreTab === 'actions'" :class="['score-tab', { active: scoreTab === 'actions' }]" @click="scoreTab = 'actions'">Actions</button>
        </div>
        <div class="score-modal-body">
          <section v-if="scoreTab === 'overview'" class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar blue"></span>Qu'est-ce que le Score de Santé Global ?</h3>
            <p class="score-text">Le Score de Santé Global évalue l'état de votre base Oracle à chaque actualisation, basé sur 12 indicateurs clés : Capacité, Sauvegardes, Performance, Alertes, Sécurité, Journalisation, Objets, Verrous, Jobs, Attentes, Fichiers et Processus — chacun pondéré selon sa criticité opérationnelle.</p>
            <div class="score-callout warn"><div class="callout-icon"><i class="pi pi-exclamation-triangle"></i></div><div class="callout-content"><h4>Verdict borné à Attention</h4><p>Le nombre affiché reste la moyenne pondérée réelle. Le verdict global est borné parce que les domaines suivants exigent une action :</p><ul class="callout-list"><li><span class="dot orange"></span><strong>Sauvegardes</strong> <span class="mini-badge crit">Critique</span> <span class="callout-score">(36%)</span></li></ul></div></div>
            <div class="score-scale-wrap"><p class="score-section-label">Échelle d'interprétation</p><div class="scale-rows"><div v-for="row in scoreScale" :key="row.range" class="scale-row" :class="row.tone"><i class="pi scale-icon" :class="row.icon"></i><div class="scale-main"><div class="scale-top"><span class="range">{{ row.range }}</span><span class="scale-badge" :class="row.tone">{{ row.label }}</span></div><p class="desc">{{ row.desc }}</p></div></div></div></div>
            <div class="score-keypoints"><h4>Points clés</h4><ul><li><i class="pi pi-check-circle"></i><span>Calculé à chaque actualisation depuis votre base Oracle</span></li><li><i class="pi pi-check-circle"></i><span>Pondération intelligente selon criticité</span></li><li><i class="pi pi-check-circle"></i><span>100% transparent - aucune donnée cachée</span></li><li><i class="pi pi-check-circle"></i><span>Recommandations automatiques incluses</span></li></ul></div>
          </section>
          <section v-else-if="scoreTab === 'calculation'" class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar green"></span>Comment est calculé le score ?</h3>
            <div class="formula-card"><div class="formula-kicker">Formule de calcul</div><div class="formula">Score Global = Σ(Score <span class="f-sub">domaine</span> × Poids <span class="f-sub">domaine</span>) / Σ(Poids <span class="f-sub">disponibles</span>)</div><p>Chaque vue contribue un score pondéré. Somme des (score vue × poids) / Somme des poids = score final</p><div class="example-inner"><div class="example-title"><i class="pi pi-calculator"></i><span>Exemple de calcul concret :</span></div><div class="example-lines"><div>Capacité = 85% (poids 20) → 85 × 20 = 1700</div><div>Sauvegardes = 90% (poids 20) → 90 × 20 = 1800</div><div>Performance = 70% (poids 15) → 70 × 15 = 1050</div><div class="example-total">Total = (1700 + 1800 + 1050 + ...) / (20 + 20 + 15 + ...) = Score final</div></div></div></div>
            <div class="score-callout good"><div class="callout-icon good"><i class="pi pi-check-circle"></i></div><div class="callout-content"><h4>Cohérence garantie à 100%</h4><p>Le score d'un domaine est EXACTEMENT la même valeur :</p><ul class="check-lines"><li><span class="check-mark">✓</span><span>Dans la vue détaillée du domaine</span></li><li><span class="check-mark">✓</span><span>Dans le score de santé global</span></li><li><span class="check-mark">✓</span><span>Dans les recommandations</span></li></ul><p class="muted-note">Aucune divergence, aucun ajustement caché. Le score que vous voyez dans la vue de détail est celui utilisé dans le calcul global.</p></div></div>
            <div class="domains-eval"><div class="domains-eval-head"><span><i class="pi pi-list-check"></i>Domaines évalués</span><span class="pill">Scores du calcul global</span></div><div class="domains-eval-list"><div v-for="d in scoreDomains" :key="d.name" class="domains-eval-row" :class="`tint-${d.tint}`"><div class="d-main"><div class="d-top"><span class="d-name"><i class="pi" :class="d.icon"></i>{{ d.name }}</span><span class="d-weight-badge" :class="weightBadgeClass(d.weight)">{{ d.weight }} pts</span></div><div class="d-bar"><div class="d-fill" :class="{ bad: d.score < 40, warn: d.score >= 40 && d.score < 80, good: d.score >= 80 }" :style="{ width: d.score + '%' }"></div></div><div class="d-score-text">{{ d.score }}%</div></div></div></div><div class="domains-info-sep">Domaines informatifs (non comptabilisés)</div><div class="domains-eval-list info-list"><div v-for="d in scoreInfoDomains" :key="d.name" class="domains-eval-row tint-info"><div class="d-main"><div class="d-top"><span class="d-name"><i class="pi" :class="d.icon"></i>{{ d.name }}</span><span class="d-weight-badge w-info">{{ d.note }}</span></div><div class="d-bar"><div class="d-fill warn" :style="{ width: d.score + '%' }"></div></div><div class="d-score-text">{{ d.score }}% —</div><p class="d-info-desc"><strong>Indice de Vigilance Licence</strong> — exposition technique aux options et packs Oracle</p></div></div></div><p class="domains-calc-note">Les 12 domaines ci-dessus sont comptabilisés dans le score global selon leur poids respectif. Licences est un indicateur stratégique de conformité contractuelle, distinct du score de santé opérationnelle.</p><div class="live-calc-card"><div class="live-calc-title"><i class="pi pi-chart-bar"></i><span>Calcul en direct avec vos données</span></div><div class="live-calc-row"><span class="live-calc-label">Votre score actuel:</span><span class="live-calc-value">78%</span><span class="live-calc-badge">Attention</span></div></div></div>
          </section>
          <section v-else class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar purple"></span>Que faire selon votre score ?</h3>
            <div class="action-tier excellent"><div class="tier-head"><i class="pi pi-check-circle"></i><h4>Score Excellent (80-100)</h4></div><p>Votre base Oracle est en excellent état. Maintenez la surveillance.</p><ul><li><span class="tier-mark">✓</span><span>Maintenir les bonnes pratiques actuelles</span></li><li><span class="tier-mark">✓</span><span>Surveiller l'évolution des tendances</span></li><li><span class="tier-mark">✓</span><span>Planifier les optimisations futures</span></li></ul></div>
            <div class="action-tier good"><div class="tier-head"><i class="pi pi-info-circle"></i><h4>Score Bon (60-79)</h4></div><p>Bonne base, quelques améliorations possibles.</p><ul><li><span class="tier-mark">→</span><span>Identifier les domaines en attention</span></li><li><span class="tier-mark">→</span><span>Planifier des actions d'amélioration</span></li><li><span class="tier-mark">→</span><span>Surveiller les tendances à la baisse</span></li></ul></div>
            <div class="action-tier warn"><div class="tier-head"><i class="pi pi-exclamation-triangle"></i><h4>Score Attention (40-59)</h4></div><p>Des risques existent. Actions nécessaires.</p><ul><li><span class="tier-mark">!</span><span>Prioriser les domaines critiques</span></li><li><span class="tier-mark">!</span><span>Appliquer les recommandations urgentes</span></li><li><span class="tier-mark">!</span><span>Surveiller l'évolution quotidiennement</span></li></ul></div>
            <div class="action-tier crit"><div class="tier-head"><i class="pi pi-times-circle"></i><h4>Score Critique (&lt; 40)</h4></div><p>Stratégie nécessitant des améliorations immédiates.</p><ul><li><span class="tier-mark">⚠</span><span>Traiter les alertes critiques immédiatement</span></li><li><span class="tier-mark">⚠</span><span>Consulter un DBA si nécessaire</span></li><li><span class="tier-mark">⚠</span><span>Documenter les actions correctives</span></li></ul></div>
          </section>
        </div>
        <footer class="score-modal-foot"><div class="score-foot-left"><span class="source-pill">Sources Standard V$</span><span class="source-note">Aucune licence Diagnostics/Tuning Pack requise</span></div><button type="button" class="score-close-btn" @click="scoreDialogVisible = false">Fermer</button></footer>
      </div>
    </Dialog>
  </section>
</template>

<style scoped>
.detail-layout { display:grid; grid-template-columns:280px minmax(0,1fr); height:100vh; min-height:0; background:#eef1f4; overflow:hidden; }
.detail-sidebar { background:linear-gradient(180deg,#111827,#1f2937); color:#f9fafb; display:flex; flex-direction:column; height:100vh; min-height:0; overflow:hidden; }
.sidebar-brand { display:flex; gap:.75rem; align-items:center; padding:1rem 1rem .9rem; border-bottom:1px solid rgba(255,255,255,.08); }
.brand-mark{width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,#ef4444,#f97316);position:relative;flex-shrink:0}
.brand-ring{position:absolute;inset:7px;border:3px solid rgba(255,255,255,.95);border-bottom-color:transparent;border-radius:999px;transform:rotate(-20deg)}
.brand-dot{position:absolute;width:6px;height:6px;border-radius:999px;background:#fff;top:50%;left:50%;transform:translate(-50%,-50%)}
.brand-title{font-weight:700;line-height:1.1}.brand-subtitle{font-size:.75rem;color:#9ca3af}
.nav-group-label{padding:1rem 1rem .5rem;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#9ca3af}
.domain-nav{padding:0 .75rem .75rem;display:flex;flex-direction:column;gap:.15rem;overflow-y:auto;flex:1;scrollbar-width:thin;scrollbar-color:#ea580c rgba(255,255,255,.08)}
.domain-nav::-webkit-scrollbar{width:10px}.domain-nav::-webkit-scrollbar-track{background:rgba(255,255,255,.04)}.domain-nav::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#f97316,#ea580c);border-radius:8px;border:2px solid rgba(17,24,39,.7)}
.domain-link{display:flex;align-items:center;gap:.65rem;width:100%;padding:.56rem .65rem;border:1px solid transparent;border-radius:10px;background:transparent;color:#d1d5db;font-size:.88rem;cursor:pointer;text-align:left}
.domain-link i{color:#fb923c;width:16px}.domain-link:hover:not(:disabled):not(.active){background:rgba(249,115,22,.08);color:#fff}.domain-link.active{background:linear-gradient(90deg,rgba(254,215,170,.95),rgba(254,226,226,.92));color:#c2410c;font-weight:700;box-shadow:inset 3px 0 0 #f97316;border-color:rgba(251,146,60,.35)}.domain-link.active i{color:#ea580c}.domain-link:disabled:not(.active){opacity:.58;cursor:not-allowed}
.domain-nav-foot{padding:.75rem 1rem 1rem;border-top:1px solid rgba(255,255,255,.08)}.back-link{width:100%;display:flex;align-items:center;gap:.5rem;padding:.55rem .5rem;border:0;background:transparent;color:#fdba74;cursor:pointer;border-radius:.5rem}.back-link:hover{background:rgba(249,115,22,.1);color:#fff}
.detail-main{min-width:0;min-height:0;height:100vh;overflow-y:auto;overflow-x:hidden;background:#f3f4f6;scrollbar-gutter:stable}
.state-box{margin:1.5rem;background:#fff;border:1px solid #e5e7eb;border-radius:1rem;padding:2rem;display:flex;gap:.75rem;align-items:center;justify-content:center}.state-box.error{flex-direction:column}
.db-sticky-header{position:sticky;top:0;z-index:20;background:#fff;border-bottom:1px solid #e5e7eb;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.db-header-top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:1rem;padding:.85rem 1.5rem .65rem}
.db-top-left{display:flex;align-items:center;gap:.75rem;min-width:0}.db-icon-box{width:38px;height:38px;border-radius:.65rem;background:#fff7ed;color:#ea580c;display:grid;place-items:center;border:1px solid #fed7aa;flex-shrink:0}
.db-ident{display:flex;align-items:center;gap:.6rem;min-width:0;flex-wrap:wrap}.db-name{margin:0;font-size:1.6rem;line-height:1.1;font-weight:800;color:#111827;letter-spacing:-.02em}.db-dot{color:#9ca3af;font-size:1.25rem;line-height:1}
.env-badge{display:inline-flex;align-items:center;padding:.2rem .65rem;border-radius:999px;font-size:.72rem;font-weight:700;background:#ede9fe;color:#6d28d9}
.db-top-center{display:flex;justify-content:center}.score-hover-wrap{position:relative;display:inline-flex;justify-content:center}.score-block{display:flex;align-items:center;gap:.75rem}.score-block-btn{appearance:none;border:1px solid #fed7aa;background:linear-gradient(180deg,#fff7ed,#fff);padding:.55rem .85rem;border-radius:.75rem;cursor:pointer;transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}.score-block-btn:hover,.score-hover-wrap:hover .score-block-btn,.score-block-btn:focus-visible{transform:translateY(-1px);box-shadow:0 8px 20px rgba(249,115,22,.12);border-color:#fb923c}.score-block-btn:focus-visible{outline:2px solid #fb923c;outline-offset:2px}.score-value{font-size:2rem;font-weight:800;color:#ea580c;line-height:1;min-width:62px}.score-sub{display:flex;flex-direction:column;align-items:flex-start;gap:.2rem}.score-title{font-size:.72rem;font-weight:600;color:#4b5563}.score-bar{width:96px;height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden}.score-bar-fill{width:78%;height:100%;background:linear-gradient(90deg,#f97316,#ea580c);border-radius:999px}.score-chip{font-size:.68rem;font-weight:600;color:#9a3412;background:#ffedd5;border:1px solid #fed7aa;padding:.18rem .5rem;border-radius:999px;white-space:nowrap}
.score-hover-card{position:absolute;top:calc(100% + 10px);left:50%;width:320px;margin-left:-160px;background:#fff;border:1px solid #e5e7eb;border-radius:.65rem;box-shadow:0 20px 40px rgba(15,23,42,.16);padding:1rem;z-index:1200;text-align:left}
.score-hover-card::before{content:"";position:absolute;top:-6px;left:50%;width:12px;height:12px;margin-left:-6px;background:#fff;border-left:1px solid #e5e7eb;border-top:1px solid #e5e7eb;transform:rotate(45deg)}
.hover-top{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.65rem}.hover-score-row{display:flex;align-items:center;gap:.45rem}.hover-score{font-size:2rem;font-weight:800;color:#ea580c;line-height:1}.hover-score-icon{color:#f97316;font-size:1rem}.hover-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}.hover-status{font-size:.82rem;font-weight:600;color:#ea580c;background:#fff7ed;border:1px solid #fed7aa;padding:.3rem .75rem;border-radius:999px;white-space:nowrap}
.hover-desc{margin:0 0 .75rem;font-size:.88rem;color:#374151;line-height:1.5}.hover-verdict{margin:0 0 .85rem;padding:.7rem .75rem;background:#fff7ed;border:1px solid #fed7aa;border-radius:.55rem}.hover-verdict-title{margin:0 0 .3rem;font-size:.8rem;font-weight:700;color:#9a3412;line-height:1.35}.hover-verdict-text{margin:0;font-size:.77rem;color:#c2410c;line-height:1.45}
.hover-repart{display:flex;flex-direction:column;gap:.55rem}.hover-repart-title{margin:0 0 .1rem;font-size:.72rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.03em}.hover-repart-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;font-size:.88rem;color:#374151}.hover-repart-row .left{display:inline-flex;align-items:center;gap:.5rem;min-width:0}.hover-repart-row .left .muted{color:#6b7280}.hover-repart-row .val{font-weight:700}.hover-repart-row .crit,.hover-repart-row i.crit{color:#dc2626}.hover-repart-row .warn,.hover-repart-row i.warn{color:#ca8a04}.hover-repart-row .good,.hover-repart-row i.good{color:#16a34a}
.hover-sep{height:1px;background:#e5e7eb;margin:.85rem 0}.hover-calc-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.65rem .75rem;border:0;border-radius:.55rem;background:#eff6ff;color:#2563eb;font-size:.88rem;font-weight:600;cursor:pointer}.hover-calc-btn:hover{background:#dbeafe;color:#1d4ed8}.hover-foot{margin:.55rem 0 0;font-size:.72rem;color:#9ca3af;text-align:center;line-height:1.4;font-style:italic}
.db-top-right{display:flex;justify-content:flex-end}.update-block{display:flex;flex-direction:column;align-items:flex-end;gap:.35rem}.update-line{font-size:.75rem;color:#4b5563;display:flex;align-items:center;gap:.35rem;white-space:nowrap}.update-line i{color:#9ca3af;font-size:.8rem}.update-controls{display:flex;align-items:center;gap:.4rem}.mode-btn{display:inline-flex;align-items:center;gap:.45rem;padding:.4rem .65rem;font-size:.75rem;color:#374151;background:#fff;border:1px solid #e5e7eb;border-radius:.375rem}.mode-btn i{font-size:.7rem;color:#9ca3af}.refresh-btn{width:32px;height:32px;display:grid;place-items:center;border:1px solid #e5e7eb;background:#fff;color:#6b7280;border-radius:.375rem;cursor:pointer;transition:border-color .18s ease,color .18s ease,background-color .18s ease,transform .18s ease}.refresh-btn:hover:not(:disabled){border-color:#fdba74;color:#ea580c;background:#fff7ed;transform:rotate(20deg)}.refresh-btn:active:not(:disabled){transform:rotate(45deg)}
.db-header-bottom{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.45rem 2rem;background:#fff7ed;border-top:1px solid #ffedd5}.meta-row{display:flex;align-items:center;gap:1.25rem;font-size:.78rem;color:#374151;flex-wrap:wrap}.meta-item{display:inline-flex;align-items:center;gap:.35rem}.meta-label{color:#6b7280}.meta-row strong{font-weight:600;color:#111827}.meta-sep{color:#fdba74}.meta-ico{color:#9ca3af;font-size:.78rem}.pdf-btn{display:inline-flex;align-items:center;gap:.45rem;padding:.4rem .8rem;font-size:.78rem;font-weight:500;color:#c2410c;background:#fff;border:1px solid #fdba74;border-radius:.375rem;cursor:not-allowed}
.ghost-btn{display:inline-flex;align-items:center;gap:.45rem;height:34px;padding:0 .8rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.375rem;font-size:.8rem;font-weight:600}.ghost-btn:disabled{opacity:.65;cursor:not-allowed}
.detail-content{padding:1.25rem 1.5rem 1.5rem}
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;margin-bottom:0;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}
.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#4ade80,#22c55e);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;line-height:1.1;color:#111827;letter-spacing:-.02em;font-weight:800}
.intro-sub{margin:.45rem 0 0;color:#4b5563;font-size:1rem;line-height:1.4}
.intro-right{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap;justify-content:flex-end}
.score-badge{text-align:right;margin-right:.5rem}
.sb-label{font-size:.9rem;color:#6b7280;font-weight:500;line-height:1.2;margin-bottom:.15rem}
.sb-value{font-size:3rem;font-weight:800;color:#16a34a;line-height:1;letter-spacing:-.03em}
.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:42px;padding:0 1rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.95rem;font-weight:600}
.ghost-btn i{font-size:1rem;color:#4b5563}
.ghost-btn:disabled{opacity:1;cursor:not-allowed}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem 1rem .9rem;box-shadow:0 1px 2px rgba(15,23,42,.02);min-height:156px}
.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}
.kpi-card.tone-green{background:linear-gradient(180deg,#f3fbf5,#eaf7ee);border-color:#cfe3d2}
.kpi-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.35rem}
.kpi-label{font-size:1rem;color:#4b5563;font-weight:500;line-height:1.25}
.kpi-tag{display:inline-flex;align-items:center;padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600;white-space:nowrap}
.kpi-tag.info,.kpi-tag.idle{background:rgba(255,255,255,.75);color:#475569}
.kpi-tag.good{background:rgba(255,255,255,.75);color:#15803d}
.kpi-main-row{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem}
.kpi-value{font-size:2.05rem;font-weight:700;color:#111827;line-height:1.05;letter-spacing:-.02em;margin-bottom:.35rem}
.kpi-icon-box{width:46px;height:46px;border-radius:.45rem;display:grid;place-items:center;flex-shrink:0}
.kpi-icon-box i{font-size:1.65rem}
.kpi-icon-box.slate{color:#64748b}
.kpi-icon-box.green{color:#22c55e}
.kpi-sub{font-size:.82rem;color:#6b7280;line-height:1.35}.kpi-sub.tiny{font-size:.76rem}.kpi-sub.muted{color:#6b7280}.kpi-sub.note-green{color:#16a34a;margin-top:.1rem}
.dot{display:inline-block;width:8px;height:8px;border-radius:999px;vertical-align:middle;margin:0 .15rem 0 .1rem}.dot.g{background:#22c55e}.dot.gr{background:#94a3b8}
.kpi-bar{height:6px;background:#d1d5db;border-radius:999px;overflow:hidden;margin-top:.75rem}.kpi-bar div{height:100%;border-radius:999px;background:#64748b}.kpi-bar.green div{background:#22c55e}.kpi-bar.slate div{background:#64748b}

.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}
.tab-btn{appearance:none;border:0;background:transparent;padding:1rem 1.35rem;font-size:1rem;font-weight:500;color:#4b5563;cursor:pointer;display:inline-flex;align-items:center;gap:.5rem;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap}
.tab-btn:hover{color:#1f2937;background:#f3f4f6}.tab-btn.active{color:#111827;font-weight:500;border-bottom-color:#94a3b8;background:#eef2f6}
.tab-content{padding:1.5rem}.tab-pane{animation:fadeIn .18s ease}@keyframes fadeIn{from{opacity:0;transform:translateY(2px)}to{opacity:1;transform:none}}

.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.mt16{margin-top:1rem}.mt12{margin-top:.75rem}
.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head.borderless{margin-bottom:1.1rem}.card-head.row{display:flex;align-items:center;justify-content:space-between;gap:.75rem}.card-head h3{margin:0;font-size:1.35rem;color:#111827;font-weight:700;display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}.card-head p{margin:.4rem 0 0;color:#6b7280;font-size:.82rem;line-height:1.45}
.small-note{font-size:.8rem;color:#6b7280}.warn-note{color:#92400e;display:inline-flex;align-items:center;gap:.4rem;margin-top:.45rem}
.health-list{display:flex;flex-direction:column;gap:.85rem}.health-row{padding:1rem 1rem .9rem;border:1px solid #dbe3ea;border-radius:.65rem;background:#fff}.health-row.good{background:#f2fbf4;border-color:#cde8d2}.health-row.info{background:#f8fafc;border-color:#e2e8f0}
.health-top{display:flex;justify-content:space-between;gap:.75rem;margin-bottom:.55rem;font-size:1rem}.health-name{font-weight:500;color:#374151}.health-val{font-weight:700;font-size:1.75rem;line-height:1;letter-spacing:-.02em}.health-val.good{color:#22a06b}.health-val.info{color:#64748b}
.health-bar{height:10px;background:#dde3ea;border-radius:999px;overflow:hidden}.health-fill{height:100%;border-radius:999px}.health-fill.good{background:#22c55e}.health-fill.info{background:#94a3b8}
.health-desc{margin:.55rem 0 0;font-size:.82rem;color:#4b5563;line-height:1.45}
.legend-row,.wa-legend,.dist-legend,.ratio-legend,.wait-legend{display:flex;flex-wrap:wrap;gap:1rem;margin-top:1rem;padding-top:1rem;border-top:1px solid #edf2f7;font-size:.82rem;color:#4b5563}
.lg{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:.35rem;vertical-align:middle}.lg.good{background:#22c55e}.lg.warn{background:#eab308}.lg.watch{background:#f97316}.lg.crit{background:#ef4444}.lg.blue{background:#3b82f6}.lg.gray{background:#d1d5db}.lg.purple{background:#a855f7}
.metric-tiles{display:grid;gap:1rem}.metric-tile{padding:1rem 0;border-bottom:1px solid #edf2f7;background:#fff}.metric-tile:last-child{padding-bottom:0;border-bottom:0}
.mt-head{display:flex;justify-content:space-between;gap:.5rem;align-items:center;margin-bottom:.5rem}
.mt-label{display:inline-flex;align-items:center;gap:.55rem;font-size:1.05rem;font-weight:500;color:#374151}.mt-label i{color:#6b7280;font-size:1rem}
.mt-badge{font-size:.78rem;padding:.25rem .6rem;border-radius:.35rem;font-weight:600}.mt-badge.idle{background:#f3f4f6;color:#4b5563}.mt-badge.info{background:#eff6ff;color:#2563eb}
.mt-val{font-size:2.4rem;font-weight:800;color:#111827;line-height:1;letter-spacing:-.02em}.mt-val small{font-size:1rem;font-weight:500;color:#4b5563;margin-left:.15rem}
.metric-tile p{margin:.45rem 0 0;font-size:.9rem;color:#6b7280}
.count-pill{display:inline-flex;align-items:center;padding:.15rem .5rem;border-radius:999px;background:#f3f4f6;color:#4b5563;font-size:.72rem;font-weight:700}.count-pill.orange{background:#fff7ed;color:#c2410c}.muted{color:#6b7280;font-size:.82rem;font-weight:500}
.empty-panel{min-height:160px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;color:#9ca3af;border:1px dashed #e5e7eb;border-radius:.6rem;background:#fafafa}.empty-panel.small{min-height:110px}.empty-panel i{font-size:1.6rem}.empty-panel p{margin:0;font-size:.86rem}
.card-intro{margin:-.25rem 0 1rem;color:#6b7280;font-size:.84rem;line-height:1.55}
.reco-item{display:flex;gap:.75rem;padding:1rem;border-radius:.6rem;border:1px solid #fde68a;background:#fffbeb}.reco-icon{width:34px;height:34px;border-radius:.5rem;background:#fef3c7;color:#d97706;display:grid;place-items:center;flex-shrink:0}.reco-item h4{margin:0 0 .25rem;font-size:.92rem;color:#92400e}.reco-item p{margin:0;color:#92400e;font-size:.84rem;line-height:1.5}.reco-action{margin-top:.65rem;font-size:.8rem;color:#78350f;line-height:1.5}.link-btn{margin-top:.65rem;appearance:none;border:0;background:transparent;color:#ea580c;font-weight:700;font-size:.82rem;display:inline-flex;align-items:center;gap:.4rem;cursor:pointer;padding:0}
/* Memory */
.mem-top{display:flex;justify-content:space-between;align-items:center;font-size:.86rem;color:#4b5563;margin-bottom:.4rem}.mem-pct{font-weight:800;color:#ea580c;font-size:1rem}.mem-pct.good{color:#16a34a}
.big-bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}.big-bar div{height:100%;background:linear-gradient(90deg,#fb923c,#ea580c);border-radius:999px}.big-bar.good div{background:linear-gradient(90deg,#4ade80,#16a34a)}.big-bar.blue div{background:linear-gradient(90deg,#60a5fa,#2563eb)}
.mem-scale{display:flex;justify-content:space-between;font-size:.74rem;color:#6b7280;margin-top:.35rem}
.kv-grid{display:grid;gap:.75rem;margin-top:1rem}.kv-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.kv-grid.three{grid-template-columns:repeat(3,minmax(0,1fr))}.kv-grid.four{grid-template-columns:repeat(4,minmax(0,1fr))}
.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem}.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem;line-height:1.35}.kv strong{font-size:.88rem;color:#111827}.kv.center{text-align:center}
.sub-title{margin:1.25rem 0 .65rem;font-size:.86rem;color:#374151;font-weight:700}
.comp-list{display:flex;flex-direction:column;gap:.6rem}.comp-row{display:flex;justify-content:space-between;gap:1rem;align-items:center;padding:.7rem .8rem;border:1px solid #e5e7eb;border-radius:.5rem}.comp-name{font-size:.84rem;font-weight:600;color:#374151}.comp-tag{font-size:.7rem;color:#6b7280;margin-top:.15rem}.comp-size{font-size:.84rem;font-weight:700;color:#111827}
.workarea{padding:.85rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.wa-pct{font-size:.88rem;font-weight:800;color:#16a34a}.workarea p{margin:.25rem 0 .65rem;font-size:.8rem;color:#6b7280}.wa-bar{height:10px;background:#e5e7eb;border-radius:999px;overflow:hidden}.wa-opt{height:100%;background:#22c55e}
.dist-bar{height:12px;background:#e5e7eb;border-radius:999px;overflow:hidden}.dist-used{height:100%;background:#3b82f6}

/* CPU */
.info-banner{display:flex;gap:.75rem;align-items:flex-start;padding:.9rem 1rem;border-radius:.6rem;margin-bottom:1rem;border:1px solid #e5e7eb;font-size:.84rem;line-height:1.5}.info-banner.warn{background:#fffbeb;border-color:#fde68a;color:#92400e}.info-banner.info{background:#eff6ff;border-color:#bfdbfe;color:#1e40af}.info-banner i{margin-top:.1rem}.info-banner p{margin:.15rem 0 0;font-weight:500}
.cpu-metrics{display:flex;flex-direction:column;gap:1rem}.cm-top{display:flex;justify-content:space-between;font-size:.84rem;color:#374151;margin-bottom:.35rem}.cm-top strong{color:#111827}.cm-bar{height:10px;background:#e5e7eb;border-radius:999px;overflow:hidden}.cm-bar div{height:100%;background:#3b82f6;border-radius:999px}.cm-bar.warn div{background:#f59e0b}
.aas-card{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.aas-title{font-size:.84rem;font-weight:700;color:#374151;margin-bottom:.35rem}.aas-value{font-size:1.6rem;font-weight:800;color:#111827}.aas-value small{font-size:.78rem;color:#6b7280;font-weight:600}.aas-scale{display:flex;justify-content:space-between;font-size:.72rem;color:#6b7280;margin:.5rem 0 .3rem}.aas-bar{height:10px;background:#e5e7eb;border-radius:999px;overflow:hidden}.aas-fill{height:100%;background:#22c55e}
.dbtime-card{margin-top:.85rem;padding:1rem;border:1px solid #dbeafe;border-radius:.6rem;background:#eff6ff}.dbtime-head{display:flex;justify-content:space-between;font-size:.86rem;color:#1e40af;font-weight:700}.dbtime-card p{margin:.35rem 0 0;font-size:.78rem;color:#1e40af;line-height:1.5}
.interp{margin:0;color:#475569;font-size:.9rem;line-height:1.6}
.wait-list{display:flex;flex-direction:column;gap:.7rem}.wait-row{display:grid;grid-template-columns:110px 1fr 52px;gap:.75rem;align-items:center;font-size:.82rem}.wait-label{color:#374151;font-weight:500}.wait-bar{height:10px;background:#f3f4f6;border-radius:999px;overflow:hidden}.wait-bar div{height:100%;border-radius:999px}.wait-val{text-align:right;color:#6b7280;font-weight:600}

/* IO */
.status-pill{font-size:.68rem;font-weight:700;padding:.2rem .5rem;border-radius:999px}.status-pill.info{background:#fff7ed;color:#c2410c}
.cache-hit{display:flex;justify-content:space-between;align-items:center;font-size:.86rem;color:#4b5563;margin-bottom:.4rem}.cache-hit strong{font-size:1.2rem;color:#2563eb}
.cache-desc{margin:.45rem 0 0;font-size:.78rem;color:#6b7280}
.ok-note{margin-top:.85rem;padding:.7rem .8rem;border-radius:.5rem;background:#f0fdf4;color:#166534;font-size:.8rem;display:flex;gap:.5rem;align-items:flex-start;line-height:1.45}
.io-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}.io-stat{text-align:center;padding:1rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.6rem}.io-val{font-size:1.8rem;font-weight:800;line-height:1}.io-val.blue{color:#2563eb}.io-val.purple{color:#7c3aed}.io-val.green{color:#16a34a}.io-lbl{margin-top:.35rem;font-size:.78rem;color:#6b7280}
.ratio-bar{height:14px;background:#e5e7eb;border-radius:999px;overflow:hidden;display:flex}.r-read{background:#3b82f6}.r-write{background:#a855f7}
.seg-list{display:flex;flex-direction:column;gap:.75rem}.seg-row{display:flex;justify-content:space-between;gap:1rem;padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}.seg-name{font-weight:700;color:#1f2937;font-size:.9rem}.seg-meta{font-size:.76rem;color:#6b7280;margin-top:.2rem}.seg-stats{text-align:right}.seg-total{font-size:1.1rem;font-weight:800;color:#111827}.seg-total small{font-size:.72rem;color:#6b7280;font-weight:600}.seg-sub{font-size:.76rem;color:#6b7280;margin-top:.2rem}
/* Help/Guide */
.guide-head{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start;padding-bottom:1rem;border-bottom:1px solid #e5e7eb;margin-bottom:1rem}.guide-head h3{margin:0;font-size:1.5rem;color:#1f2937}.guide-head p{margin:.3rem 0 0;color:#6b7280}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}
.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item:hover{border-color:#fdba74;color:#ea580c;background:#fff7ed}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center;flex-shrink:0}
.guide-sections{display:flex;flex-direction:column;gap:1rem}.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center;flex-shrink:0}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px}.glevel.beg{background:#ecfdf5;color:#15803d}.glevel.int{background:#eff6ff;color:#2563eb}.glevel.exp{background:#fff7ed;color:#c2410c}
.gbody{padding:1rem}.gbody p{margin:0 0 .85rem;color:#4b5563;line-height:1.65;font-size:.88rem}.gbody p:last-child{margin-bottom:0}
.glossary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}.gterm{padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb}.gterm dt{font-weight:700;color:#1f2937;font-size:.84rem;margin-bottom:.2rem}.gterm dd{margin:0;color:#6b7280;font-size:.8rem;line-height:1.5}
.gcard{padding:.85rem 1rem;border:1px solid #e5e7eb;border-radius:.55rem;background:#f9fafb;margin-top:.75rem}.gcard.warn{background:#fff7ed;border-color:#fed7aa}.gcard h5{margin:0 0 .3rem;font-size:.88rem;color:#1f2937}.gcard p,.gcard li{font-size:.83rem;color:#4b5563;line-height:1.55}.gcard ul{margin:.4rem 0 0;padding-left:1.1rem}
.arch{margin:0 0 .85rem;padding:1rem;background:#111827;color:#e5e7eb;border-radius:.55rem;font-size:.72rem;line-height:1.45;overflow:auto}
.gsteps{margin:0;padding-left:1.25rem;display:flex;flex-direction:column;gap:.65rem}.gsteps li{color:#374151;font-size:.85rem;line-height:1.5}.gsteps strong{display:block;color:#1f2937}.gsteps span{color:#6b7280;font-size:.82rem}
.sql-block{margin-bottom:.85rem;border:1px solid #e5e7eb;border-radius:.55rem;overflow:hidden}.sql-block:last-child{margin-bottom:0}.sql-title{padding:.6rem .8rem;background:#f3f4f6;font-size:.78rem;font-weight:700;color:#374151;border-bottom:1px solid #e5e7eb}.sql-block pre{margin:0;padding:.9rem;background:#0f172a;color:#e2e8f0;font-size:.75rem;line-height:1.55;overflow:auto}
.gcheck{margin:0;padding-left:1.2rem;color:#4b5563;font-size:.86rem;line-height:1.7}

/* Score modal (reuse same styles as Overview) */
:deep(.score-dialog .p-dialog-content){padding:0;border-radius:1rem;overflow:hidden;background:#fff}
:deep(.score-dialog){border-radius:1rem;box-shadow:0 24px 60px rgba(15,23,42,.22);border:1px solid #e5e7eb}
.score-modal{display:flex;flex-direction:column;max-height:min(88vh,920px);background:#fff}
.score-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding:1.15rem 1.5rem;color:#fff;background:linear-gradient(135deg,#ea580c,#f97316 58%,#fb923c)}
.score-modal-head-left{display:flex;gap:.85rem;align-items:flex-start}.score-modal-icon{width:44px;height:44px;border-radius:.75rem;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:1.35rem;flex-shrink:0}
.score-modal-head h2{margin:0;font-size:2rem;line-height:1.15;font-weight:800;letter-spacing:-.02em}.score-modal-head p{margin:.25rem 0 0;font-size:.95rem;color:rgba(255,255,255,.92)}
.score-close{width:36px;height:36px;border:0;border-radius:.5rem;background:transparent;color:#fff;cursor:pointer;display:grid;place-items:center;font-size:1rem}.score-close:hover{background:rgba(255,255,255,.16)}
.score-tabs{display:grid;grid-template-columns:repeat(3,1fr);padding:0 1.25rem;background:#f8fafc;border-bottom:1px solid #e5e7eb}
.score-tab{appearance:none;border:0;background:transparent;padding:.85rem .75rem;font-size:.95rem;font-weight:500;color:#64748b;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;transition:color .18s ease,border-color .18s ease}.score-tab:hover{color:#334155}.score-tab.active{color:#0f172a;font-weight:600;border-bottom-color:#64748b}
.score-modal-body{padding:1.5rem;overflow-y:auto;background:#fff}.score-pane{animation:fadeIn .18s ease}
.score-pane-title{display:flex;align-items:center;gap:.65rem;margin:0 0 1rem;font-size:1.2rem;color:#374151;font-weight:700}.title-bar{width:4px;height:24px;border-radius:999px;background:#ea580c;flex-shrink:0}.title-bar.blue{background:#3b82f6}.title-bar.green{background:#22c55e}.title-bar.purple{background:#a855f7}
.score-text{margin:0 0 1.25rem;color:#4b5563;line-height:1.75;font-size:1rem}
.score-callout{display:flex;gap:.85rem;padding:1rem 1.1rem;border-radius:.6rem;border:1px solid #fed7aa;border-left:4px solid #f97316;background:#fff7ed;margin:0 0 1.5rem}.score-callout.good{background:#f0fdf4;border-color:#bbf7d0;border-left-color:#22c55e}
.callout-icon{width:28px;height:28px;color:#ea580c;display:grid;place-items:center;flex-shrink:0;margin-top:.1rem;font-size:1.35rem}.callout-icon.good{color:#22c55e}.callout-content{min-width:0}
.score-callout h4{margin:0 0 .35rem;font-size:1rem;color:#9a3412;font-weight:700}.score-callout.good h4{color:#166534}.score-callout p{margin:0;color:#9a3412;font-size:.92rem;line-height:1.55}.score-callout.good p{color:#166534}
.callout-list,.check-lines{list-style:none;margin:.65rem 0 0;padding:0;display:flex;flex-direction:column;gap:.4rem}.callout-list li,.check-lines li{display:flex;align-items:center;gap:.5rem;font-size:.92rem;color:#9a3412}.check-lines li{color:#15803d;align-items:flex-start}.check-mark{color:#22c55e;font-weight:700;line-height:1.3}.callout-score{color:#9a3412}.mini-badge{font-size:.68rem;font-weight:700;padding:.1rem .4rem;border-radius:.25rem;background:transparent;color:#ea580c;border:1px solid transparent}
.score-section-label{margin:0 0 .85rem;font-size:1rem;font-weight:600;color:#4b5563}.score-scale-wrap{margin:0 0 1.5rem}.scale-rows{display:flex;flex-direction:column;gap:.85rem}
.scale-row{display:flex;gap:.9rem;align-items:flex-start;padding:1rem 1.1rem;border-radius:.65rem;border:1px solid #dbe7df;font-size:.9rem}.scale-icon{font-size:1.6rem;margin-top:.1rem;flex-shrink:0}.scale-main{min-width:0;flex:1}.scale-top{display:flex;align-items:center;gap:.65rem;margin-bottom:.2rem}.scale-row .range{font-weight:800;font-size:1rem}.scale-badge{font-size:.82rem;font-weight:700;color:#fff;padding:.2rem .65rem;border-radius:.3rem;line-height:1.2}.scale-row .desc{margin:0;color:#4b5563;font-size:.92rem}
.scale-row.excellent{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.scale-row.excellent .scale-icon,.scale-row.excellent .range{color:#15803d}.scale-row.excellent .scale-badge{background:#16a34a}
.scale-row.good{background:#fefce8;border-color:#fde68a;color:#854d0e}.scale-row.good .scale-icon,.scale-row.good .range{color:#ca8a04}.scale-row.good .scale-badge{background:#ca8a04}
.scale-row.warn{background:#fff7ed;border-color:#fed7aa;color:#9a3412}.scale-row.warn .scale-icon,.scale-row.warn .range{color:#ea580c}.scale-row.warn .scale-badge{background:#ea580c}
.scale-row.crit{background:#fef2f2;border-color:#fecaca;color:#991b1b}.scale-row.crit .scale-icon,.scale-row.crit .range{color:#dc2626}.scale-row.crit .scale-badge{background:#dc2626}
.score-keypoints{background:linear-gradient(180deg,#fff7ed,#fffaf5);border:1px solid #fed7aa;border-radius:.65rem;padding:1.1rem 1.15rem;margin:0}.score-keypoints h4{margin:0 0 .75rem;color:#9a3412;font-size:1rem;font-weight:700}.score-keypoints ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.65rem}.score-keypoints li{display:flex;gap:.65rem;align-items:flex-start;font-size:.95rem;color:#7c2d12;line-height:1.45}.score-keypoints i{color:#ea580c;margin-top:.15rem;font-size:1rem}
.formula-card{border-radius:.65rem;padding:1.1rem 1.15rem;margin:0 0 1.25rem;border:1px solid #bfdbfe;background:linear-gradient(180deg,#eff6ff,#f8fbff)}.formula-kicker{font-size:.84rem;font-weight:700;color:#1e40af;margin-bottom:.55rem}.formula{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:1rem;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:.45rem;padding:.85rem 1rem;margin-bottom:.65rem;line-height:1.6}.f-sub{font-size:.78em}.formula-card p{font-size:.9rem;color:#1e40af;line-height:1.55;margin:0}
.example-inner{margin-top:.85rem;background:#fff;border:1px solid #dbeafe;border-radius:.5rem;padding:.85rem 1rem}.example-title{display:flex;align-items:center;gap:.5rem;font-size:.86rem;font-weight:700;color:#1e40af;margin-bottom:.55rem}.example-lines{display:flex;flex-direction:column;gap:.35rem;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.84rem;color:#1e3a8a}.example-total{margin-top:.35rem;padding-top:.55rem;border-top:1px solid #bfdbfe;font-weight:600}.muted-note{margin-top:.75rem !important;color:#4b5563 !important;font-size:.88rem !important;line-height:1.5}
.domains-eval{margin-top:1.25rem}.domains-eval-head{display:flex;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.9rem;font-size:1rem;font-weight:700;color:#374151}.domains-eval-head span:first-child{display:inline-flex;align-items:center;gap:.5rem}.domains-eval-head .pill{font-size:.78rem;font-weight:600;color:#374151;background:#fff7ed;border:1px solid #fed7aa;padding:.3rem .7rem;border-radius:.4rem;white-space:nowrap}
.domains-eval-list{display:flex;flex-direction:column;gap:.75rem}.domains-eval-row{padding:.9rem 1rem;border-radius:.65rem;border:1px solid #e5e7eb;background:#f8fafc}.domains-eval-row.tint-blue{background:#eff6ff;border-color:#dbeafe}.domains-eval-row.tint-purple{background:#faf5ff;border-color:#e9d5ff}.domains-eval-row.tint-green{background:#f0fdf4;border-color:#dcfce7}.domains-eval-row.tint-orange{background:#fff7ed;border-color:#ffedd5}.domains-eval-row.tint-red{background:#fef2f2;border-color:#fee2e2}.domains-eval-row.tint-yellow{background:#fefce8;border-color:#fef08a}.domains-eval-row.tint-violet{background:#f5f3ff;border-color:#ddd6fe}.domains-eval-row.tint-pink{background:#fdf2f8;border-color:#fbcfe8}.domains-eval-row.tint-indigo{background:#eef2ff;border-color:#c7d2fe}.domains-eval-row.tint-cyan{background:#ecfeff;border-color:#cffafe}.domains-eval-row.tint-teal{background:#f0fdfa;border-color:#ccfbf1}.domains-eval-row.tint-slate{background:#f8fafc;border-color:#e2e8f0}.domains-eval-row.tint-info{background:#f8fafc;border-color:#e5e7eb}
.d-top{display:flex;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.55rem}.d-name{display:inline-flex;align-items:center;gap:.55rem;font-weight:700;color:#374151;font-size:.95rem}.d-name i{color:#64748b;font-size:.9rem}.d-weight-badge{font-size:.72rem;font-weight:700;padding:.2rem .55rem;border-radius:.3rem;white-space:nowrap}.d-weight-badge.w-red{background:#fee2e2;color:#dc2626}.d-weight-badge.w-orange{background:#ffedd5;color:#ea580c}.d-weight-badge.w-blue{background:#dbeafe;color:#2563eb}.d-weight-badge.w-info{background:#f3f4f6;color:#6b7280;font-weight:600}
.d-bar{height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden}.d-fill{height:100%;border-radius:999px;background:#22c55e}.d-fill.warn{background:#eab308}.d-fill.bad{background:#f97316}.d-score-text{margin-top:.4rem;font-size:.8rem;color:#4b5563}
.domains-info-sep{margin:1rem 0 .75rem;padding-top:1rem;border-top:1px dashed #d1d5db;font-size:.84rem;font-weight:700;color:#6b7280}.info-list .d-bar{opacity:.9}.d-info-desc{margin:.55rem 0 0;font-size:.78rem;color:#6b7280;line-height:1.45}.d-info-desc strong{color:#4b5563}
.domains-calc-note{margin:1rem 0 0;padding:1rem;border-radius:.65rem;background:#f8fafc;border:1px solid #e5e7eb;font-size:.84rem;color:#475569;line-height:1.6}
.live-calc-card{margin-top:1rem;padding:1rem 1.1rem;border-radius:.65rem;background:linear-gradient(180deg,#fff7ed,#fffaf5);border:1px solid #fed7aa}.live-calc-title{display:flex;align-items:center;gap:.5rem;font-size:.92rem;font-weight:700;color:#9a3412;margin-bottom:.65rem}.live-calc-title i{color:#ea580c}.live-calc-row{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}.live-calc-label{font-size:.88rem;color:#7c2d12}.live-calc-value{font-size:1.5rem;font-weight:800;color:#ea580c;line-height:1}.live-calc-badge{font-size:.75rem;font-weight:700;color:#9a3412;background:#ffedd5;border:1px solid #fed7aa;padding:.25rem .6rem;border-radius:999px}
.action-tier{padding:1rem 1.1rem;border-radius:.65rem;border:1px solid #e5e7eb;margin:0 0 .9rem}.tier-head{display:flex;align-items:center;gap:.55rem;margin-bottom:.35rem}.tier-head i{font-size:1rem}.tier-head h4{margin:0;font-size:1rem;font-weight:700}.action-tier p{margin:0 0 .7rem;font-size:.92rem;line-height:1.5}.action-tier ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.45rem;font-size:.9rem}.action-tier li{display:flex;align-items:flex-start;gap:.55rem}.tier-mark{width:14px;flex-shrink:0;line-height:1.4}
.action-tier.excellent{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.action-tier.excellent p,.action-tier.excellent li{color:#15803d}.action-tier.good{background:#fefce8;border-color:#fde68a;color:#854d0e}.action-tier.good p,.action-tier.good li{color:#a16207}.action-tier.warn{background:#fff7ed;border-color:#fed7aa;color:#9a3412}.action-tier.warn p,.action-tier.warn li{color:#c2410c}.action-tier.crit{background:#fef2f2;border-color:#fecaca;color:#991b1b}.action-tier.crit p,.action-tier.crit li{color:#b91c1c}
.score-modal-foot{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1rem 1.5rem;border-top:1px solid #e5e7eb;background:#f8fafc}.score-foot-left{display:flex;align-items:center;gap:.75rem;min-width:0;flex-wrap:wrap}.source-pill{font-size:.78rem;font-weight:600;color:#15803d;background:#ecfdf5;border:1px solid #bbf7d0;padding:.35rem .75rem;border-radius:999px;white-space:nowrap}.source-note{font-size:.8rem;color:#6b7280}.score-close-btn{appearance:none;border:0;background:#ea580c;color:#fff;font-weight:700;font-size:.92rem;padding:.7rem 1.35rem;border-radius:.5rem;cursor:pointer;flex-shrink:0}.score-close-btn:hover{background:#c2410c}

@media (max-width:1400px){.kv-grid.four{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:1100px){.two-col{grid-template-columns:1fr}.toc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.glossary{grid-template-columns:1fr}}
@media (max-width:1023px){.detail-layout{grid-template-columns:1fr}.detail-sidebar{position:static;height:auto;max-height:70vh}.db-header-top{grid-template-columns:1fr;justify-items:start}.db-top-center,.db-top-right{justify-content:flex-start}.update-block{align-items:flex-start}}
@media (max-width:760px){.kpi-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.db-header-top,.db-header-bottom,.detail-content{padding-left:1rem;padding-right:1rem}.score-hover-card{left:auto;right:0;margin-left:0;width:min(320px,calc(100vw - 2rem))}.score-hover-card::before{left:auto;right:2rem}.page-intro{flex-direction:column}.intro-right{align-items:flex-start;justify-content:flex-start}.score-badge{align-items:flex-start}.kv-grid.two,.kv-grid.three,.io-stats{grid-template-columns:1fr}.wait-row{grid-template-columns:90px 1fr 44px}.seg-row{flex-direction:column}.seg-stats{text-align:left}}
@media (max-width:640px){.score-modal-head{padding:1rem}.score-modal-head h2{font-size:1.2rem}.score-tabs,.score-modal-body,.score-modal-foot{padding-left:1rem;padding-right:1rem}.scale-row{grid-template-columns:64px 72px 1fr;font-size:.76rem}.domains-eval-row{grid-template-columns:1fr 60px 56px}}
@media (max-width:520px){.kpi-cards,.toc-grid{grid-template-columns:1fr}.db-name{font-size:1.4rem}.tab-btn{padding:.85rem .9rem;font-size:.84rem}}
@media (prefers-reduced-motion:reduce){.detail-main,.domain-nav,.tab-pane,.score-pane,.score-tab,.score-block-btn,.refresh-btn{scroll-behavior:auto;transition:none;animation:none}}
</style>
