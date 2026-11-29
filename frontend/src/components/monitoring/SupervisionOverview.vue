<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import { getTarget } from '@/services/api/endpoints/targets'
import { getLatestTargetState, collectTargetMonitoring } from '@/services/api/endpoints/monitoring'
import { useUiState } from '@/composables/useUiState'
import type { LatestTargetState, TargetSummary } from '@/types/api'
import { supervisionNavItems as navItems } from '@/composables/useSupervisionDetail'
import { refreshMode } from '@/composables/useRefreshMode'
import RefreshControls from '@/components/monitoring/RefreshControls.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const ui = useUiState()
const targetId = String(route.params.targetId || '')
const target = ref<TargetSummary | null>(null)
const latest = ref<LatestTargetState | null>(null)
const refreshing = ref(false)
const helpOpen = ref(false)
const scoreDialogVisible = ref(false)
const scoreHover = ref(false)
const scoreTab = ref<'overview' | 'calculation' | 'actions'>('overview')
const helpItems = [
  { title: 'Le score de santé global', text: "(en haut à droite) donne une lecture rapide de l'état général. Cliquez sur le score pour voir le détail du calcul." },
  { title: 'Les indicateurs vitaux', text: "(Disponibilité, Performance, Niveau de risque) résument l'état opérationnel en 3 chiffres clés." },
  { title: "Les points d'attention", text: "listent ce qui mérite surveillance — il ne s'agit pas systématiquement d'urgences." },
  { title: 'Une action « Immédiate »', text: "peut concerner une configuration Oracle critique (ex: sauvegarde DR, autobackup controlfile) à corriger rapidement, sans nécessairement bloquer le fonctionnement actuel de la base." },
  { title: 'Le domaine Recommandations', text: "centralise le plan d'action complet — actions immédiates, prioritaires, avec effort estimé et impact attendu." },
  { title: "L'accès rapide aux domaines", text: "permet d'explorer chaque thème — cliquez sur une carte pour ouvrir la vue dédiée." }
]

const overview = computed(() => latest.value?.overview ?? null)
const globalHealth = computed(() => overview.value?.global_health ?? null)
const executive = computed(() => overview.value?.executive ?? null)

const domainCards = computed(() => overview.value?.domain_cards ?? [])
const scoreDomains = computed(() => overview.value?.score_domains ?? [])
const scoreInfoDomains = computed(() => overview.value?.score_info_domains ?? [])

const overviewTablespaces = computed(() => overview.value?.tablespaces ?? [])
const topTablespaces = computed(() => [...overviewTablespaces.value].sort((a,b)=>Number(b.used_pct||0)-Number(a.used_pct||0)).slice(0,2))
const overviewSessions = computed(() => overview.value?.sessions ?? null)
const overviewAlerts = computed(() => overview.value?.alerts ?? null)

// Sessions — boîte KPI façon Deynao (mode « kpi ») ; null = vide ou non collecté.
const sessionsKpi = computed(() => {
  const s = overviewSessions.value
  if (!s || !s.available) return null
  const active = Number(s.ACTIVE ?? 0)
  const inactive = Number(s.INACTIVE ?? 0)
  const blocked = Number(s.blocked ?? 0)
  const totalRaw = Number(s.total)
  const total = Number.isFinite(totalRaw) && totalRaw > 0 ? totalRaw : active + inactive + blocked
  if (total <= 0 && active <= 0 && inactive <= 0) return null
  return { active, inactive, blocked, total }
})

// Alertes — boîtes de sévérité façon Deynao (textes FR verbatim du bundle).
const alertBox = computed(() => {
  const a = overviewAlerts.value
  if (!a || !a.available) return null
  const c = Number(a.critical ?? 0)
  const w = Number(a.warning ?? 0)
  if (c > 0) {
    return {
      severity: 'critical' as const,
      message: `${c} alerte${c > 1 ? 's' : ''} critique${c > 1 ? 's' : ''} sur les dernières 24h`,
      warning: w
    }
  }
  if (w > 0) {
    return { severity: 'warning' as const, message: `${w} avertissement${w > 1 ? 's' : ''} à surveiller`, warning: 0 }
  }
  return { severity: 'none' as const, message: 'Aucune alerte critique sur les dernières 24h', warning: 0 }
})
const exampleRows = computed(() => scoreDomains.value.slice(0,3).map((d) => ({
  name: d.name,
  score: d.score,
  weight: d.weight,
  contribution: Number(d.score ?? 0) * Number(d.weight ?? 0)
})))
const exampleTotal = computed(() => exampleRows.value.reduce((sum, r) => sum + r.contribution, 0))
const exampleWeights = computed(() => exampleRows.value.reduce((sum, r) => sum + Number(r.weight ?? 0), 0))

const scoreSummary = computed(() => {
  const domains = scoreDomains.value
  const critical = domains.filter((d) => d.tone === 'bad' || d.tone === 'crit')
  const warn = domains.filter((d) => d.tone === 'warn')
  const good = domains.filter((d) => d.tone === 'good' || d.tone === 'excellent')
  const excellent = good.filter((d) => Number(d.score ?? 0) >= 80)
  const goodCount = good.length
  const excellentCount = excellent.length
  return {
    critical, warn, good, excellent,
    criticalCount: critical.length,
    warnCount: warn.length,
    goodCount,
    excellentCount,
    goodOnlyCount: goodCount - excellentCount
  }
})

const statusLabels: Record<string, string> = {
  warning: 'Attention', critical: 'Critique', good: 'Bon', excellent: 'Excellent', unknown: 'Indéterminé'
}
const scoreValue = computed(() => globalHealth.value?.global_score ?? '—')
const scoreStatus = computed(() => executive.value?.posture || statusLabels[String(globalHealth.value?.status ?? '')] || 'Indéterminé')
const scoreBarWidth = computed(() => `${Number(globalHealth.value?.global_score ?? 0)}%`)
const scoreChip = computed(() => scoreSummary.value.criticalCount
  ? `${scoreSummary.value.criticalCount} domaine(s) critique(s)`
  : 'Aucun domaine critique')
const criticalDomains = computed(() => scoreSummary.value.critical.map((d) => String(d.name ?? '')).filter(Boolean).join(', ') || '—')
const verdictDomains = computed(() => {
  const reasons = globalHealth.value?.verdict_bound_reasons
  if (!Array.isArray(reasons) || !reasons.length) return '—'
  return reasons.map((r: Record<string, any>) => reasonName(r)).filter(Boolean).join(', ') || '—'
})
const verdictLabel = computed(() => globalHealth.value?.verdict_bounded ? `Verdict borné à ${scoreStatus.value}` : 'Verdict non borné')
const performanceLabel = computed(() => {
  const p = executive.value?.performance
  if (!p || p.score == null) return String(p?.label ?? '—')
  return `${p.score}% — ${p.label ?? ''}`.trim()
})
const attentionPoints = computed(() => executive.value?.attention_points ?? [])
const recommendedActions = computed(() => executive.value?.recommended_actions ?? [])

function reasonName(reason: Record<string, any>) {
  const view = String(reason?.view ?? '')
  return domainCards.value.find((c) => c.view === view)?.name ?? view
}
function scorePercent(score: unknown) { return score == null ? '—' : `${score}%` }
function barWidth(score: unknown) { return `${Number(score ?? 0)}%` }
function toneTintClass(tone?: string) {
  if (tone === 'bad' || tone === 'crit') return 'tint-red'
  if (tone === 'warn') return 'tint-yellow'
  if (tone === 'good' || tone === 'excellent') return 'tint-green'
  return 'tint-info'
}

const scoreScale = [
  { range: '80-100%', label: 'Excellent', desc: 'Système en excellent état', tone: 'excellent', icon: 'pi-check-circle' },
  { range: '60-79%', label: 'Bon', desc: 'Système fonctionnel, optimisations possibles', tone: 'good', icon: 'pi-info-circle' },
  { range: '40-59%', label: 'Attention', desc: 'Attention requise, problèmes à surveiller', tone: 'warn', icon: 'pi-exclamation-triangle' },
  { range: '0-39%', label: 'Critique', desc: 'Action urgente nécessaire', tone: 'crit', icon: 'pi-times-circle' }
]

function weightBadgeClass(weight: number) {
  if (weight >= 15) return 'w-red'
  if (weight >= 10) return 'w-orange'
  return 'w-blue'
}

function openScoreDialog() {
  scoreTab.value = 'overview'
  scoreDialogVisible.value = true
}

function goNav(item: { route?: string }) { if (item.route) router.push({ name: item.route, params: { targetId } }) }

const lastCheck = computed(() => latest.value?.last_checked_at ?? target.value?.last_tested_at ?? null)
const envLabel = computed(() => {
  const e = String(target.value?.environment ?? '').trim().toLowerCase()
  if (!e) return 'Inconnu'
  return e === 'prod' || e === 'production' ? 'PROD' : e === 'dev' || e === 'development' ? 'DEV' : 'Inconnu'
})

function domainPayload<T = Record<string, any>>(domain: string): T | null {
  const map = latest.value?.latest_by_domain as Record<string, any> | null | undefined
  const snap = map?.[domain]
  const p = snap?.payload
  return p && typeof p === 'object' ? (p as T) : null
}
const instanceInfo = computed(() =>
  (overview.value?.instance as Record<string, any> | undefined)
  ?? (domainPayload<Record<string, any>>('instance')?.instance as Record<string, any> | undefined)
  ?? null
)
const dbVersion = computed(() => String(instanceInfo.value?.version_full || instanceInfo.value?.version || '—'))
const uptimeLabel = computed(() => {
  const info = instanceInfo.value
  if (info?.uptime_str) return String(info.uptime_str)
  const startup = info?.startup_time
  if (!startup) return '—'
  const d = new Date(String(startup)); if (Number.isNaN(d.getTime())) return '—'
  const sec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000))
  const days = Math.floor(sec / 86400), hours = Math.floor((sec % 86400) / 3600), mins = Math.floor((sec % 3600) / 60)
  if (days > 0) return `${days}j ${hours}h ${mins}min`
  if (hours > 0) return `${hours}h ${mins}min`
  return `${mins}min`
})
const ALL_COLLECTION_DOMAINS = ['connectivity','instance','capacity','sessions','waits','jobs','locks','storage','backup','alerts','objects','security','licenses','performance','logging','recommendations']
async function load() {
  ui.setLoading(t('supervision.loading'))
  try {
    const [tgt, st] = await Promise.all([getTarget(targetId), getLatestTargetState(targetId).catch(() => null)])
    target.value = tgt; latest.value = st; ui.setSuccess()
  } catch (e) { ui.setError(e instanceof Error ? e.message : t('common.error')) }
}
async function loadWithCollect() {
  ui.setLoading(t('supervision.loading'))
  try {
    await collectTargetMonitoring(targetId, { domains: ALL_COLLECTION_DOMAINS, timeout_seconds: 20 }).catch(() => {})
    const [tgt, st] = await Promise.all([getTarget(targetId), getLatestTargetState(targetId).catch(() => null)])
    target.value = tgt; latest.value = st; ui.setSuccess()
  } catch (e) { ui.setError(e instanceof Error ? e.message : t('common.error')) }
}
async function refresh() {
  refreshing.value = true
  try {
    await collectTargetMonitoring(targetId, { domains: ALL_COLLECTION_DOMAINS, timeout_seconds: 20 }).catch(() => {})
    await load()
  }
  finally { refreshing.value = false }
}
onMounted(() => {
  if (route.query?.collected === '1') {
    void load().finally(() => {
      const q = { ...route.query }
      delete (q as Record<string, unknown>).collected
      void router.replace({ query: q })?.catch?.(() => {})
    })
    return
  }
  void router.replace({ name: 'supervision-collect', params: { targetId }, query: { next: String(route.name || 'supervision-overview') } })
})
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
        <button v-for="item in navItems" :key="item.id" type="button" class="domain-link" :class="{ active: item.id === 'overview' }" :disabled="!item.route" @click="goNav(item)">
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
              <div class="db-ident">
                <h1 class="db-name">{{ target.name }}</h1>
                <span class="db-dot">•</span>
                <span class="env-badge">{{ envLabel }}</span>
                <template v-if="refreshMode !== 'manual'">
                  <span class="db-dot">•</span>
                  <span class="live-pill"><span class="live-dot" aria-hidden="true"></span>En direct</span>
                </template>
                <template v-if="refreshing">
                  <span class="db-dot">•</span>
                  <span class="refresh-pill"><i class="pi pi-spin pi-spinner" aria-hidden="true"></i>Mise à jour...</span>
                </template>
              </div>
            </div>
            <div class="db-top-center">
              <div class="score-hover-wrap" @mouseenter="scoreHover = true" @mouseleave="scoreHover = false">
                <button type="button" class="score-block score-block-btn" aria-haspopup="dialog" :aria-expanded="scoreDialogVisible" aria-describedby="score-hover-card" aria-label="Voir le détail du score de santé" @click="openScoreDialog" @focus="scoreHover = true" @blur="scoreHover = false">
                  <div class="score-value">{{ scoreValue }}<template v-if="scoreValue !== '—'">%</template></div>
                  <div class="score-sub">
                    <div class="score-title">Score de Santé</div>
                    <div class="score-bar"><div class="score-bar-fill" :style="{ width: scoreBarWidth }"></div></div>
                    <div class="score-chip">{{ scoreChip }}</div>
                  </div>
                </button>

                <div v-show="scoreHover" id="score-hover-card" class="score-hover-card" role="tooltip">
                    <div class="hover-top">
                      <div>
                        <div class="hover-score-row"><span class="hover-score">{{ scoreValue }}<template v-if="scoreValue !== '—'">%</template></span><i class="pi pi-exclamation-triangle hover-score-icon"></i></div>
                        <p class="hover-label">Score de Santé Global</p>
                      </div>
                      <span class="hover-status">{{ scoreStatus }}</span>
                    </div>
                    <p class="hover-desc">Ce score évalue l'état global de votre base Oracle selon {{ globalHealth?.valid_views_count ?? 0 }} indicateurs pondérés par criticité.</p>
                    <div class="hover-verdict">
                      <p class="hover-verdict-title">{{ verdictLabel }}<template v-if="globalHealth?.verdict_bounded">. Domaine(s) : {{ verdictDomains }}</template></p>
                      <p class="hover-verdict-text">Le score chiffré reste la mesure exacte. Le verdict global est limité à {{ scoreStatus }} tant qu'un domaine essentiel reste critique ou plafonné.</p>
                    </div>
                    <div class="hover-repart">
                      <p class="hover-repart-title">Répartition</p>
                      <div class="hover-repart-row"><span class="left"><i class="pi pi-times-circle crit"></i><span>Domaines critiques (&lt;40) <span v-if="scoreSummary.criticalCount" class="muted">— {{ criticalDomains }}</span></span></span><span class="val crit">{{ scoreSummary.criticalCount }}</span></div>
                      <div class="hover-repart-row"><span class="left"><i class="pi pi-exclamation-circle warn"></i><span>Domaines en attention (40-59)</span></span><span class="val warn">{{ scoreSummary.warnCount }}</span></div>
                      <div class="hover-repart-row"><span class="left"><i class="pi pi-check-circle good"></i><span>Domaines bons (60-79)</span></span><span class="val good">{{ scoreSummary.goodOnlyCount }}</span></div>
                      <div class="hover-repart-row"><span class="left"><i class="pi pi-check-circle good"></i><span>Domaines excellents (&gt;=80)</span></span><span class="val good">{{ scoreSummary.excellentCount }}</span></div>
                    </div>
                    <div class="hover-sep"></div>
                    <button type="button" class="hover-calc-btn" @click="scoreDialogVisible = true; scoreTab = 'calculation'; scoreHover = false"><i class="pi pi-info-circle"></i><span>Comment est-il calculé ?</span></button>
                    <p class="hover-foot">Score calculé à chaque actualisation basé sur les métriques système Oracle</p>
                </div>
              </div>
            </div>
            <div class="db-top-right">
              <RefreshControls :last-check="lastCheck" :refreshing="refreshing" @refresh="refresh" />
            </div>
          </div>
          <div class="db-header-bottom">
            <div class="meta-row">
              <span class="meta-item"><span class="meta-label">Version :</span> <strong>{{ dbVersion }}</strong></span>
              <span class="meta-sep">|</span>
              <span class="meta-item"><i class="pi pi-clock meta-ico"></i><span class="meta-label">Disponibilité :</span> <strong>{{ uptimeLabel }}</strong></span>
            </div>
            <button type="button" class="pdf-btn" disabled><i class="pi pi-file-pdf"></i><span>Exporter en PDF</span></button>
          </div>
        </header>

        <div class="detail-content">
          <section class="panel exec-panel">
            <div class="panel-head exec-head"><i class="pi pi-shield head-icon"></i><h2>Synthèse exécutive</h2></div>
            <div class="exec-content">
              <div class="posture-card">
                <div class="posture-icon"><i class="pi pi-shield"></i></div>
                <div class="posture-body">
                  <div class="posture-top">
                    <span class="kicker">Posture globale</span>
                    <span class="posture-title">{{ executive?.posture ?? '—' }}</span>
                  </div>
                  <p class="posture-desc">{{ executive?.posture_description ?? 'Synthèse indisponible.' }}</p>
                  <div class="plan-block">
                    <div class="plan-head">
                      <span class="kicker">Plan d'action complet</span>
                      <span class="plan-total">{{ executive?.action_plan?.total ?? 0 }} au total</span>
                    </div>
                    <div class="plan-chips">
                      <span class="plan-chip"><i class="dot red"></i><strong>{{ executive?.action_plan?.immediate ?? 0 }}</strong><span>Immédiate</span></span>
                      <span class="plan-chip"><i class="dot orange"></i><strong>{{ executive?.action_plan?.priority ?? 0 }}</strong><span>Prioritaire</span></span>
                      <span class="plan-chip"><i class="dot yellow"></i><strong>{{ executive?.action_plan?.surveillance ?? 0 }}</strong><span>Surveillance</span></span>
                      <span class="plan-chip"><i class="dot blue"></i><strong>{{ executive?.action_plan?.optimization ?? 0 }}</strong><span>Optimisation</span></span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="kpi-grid">
                <div class="kpi-card good">
                  <div class="kpi-kicker"><i class="pi pi-shield"></i><span>Disponibilité</span></div>
                  <div class="kpi-main">{{ executive?.availability?.label ?? '—' }}</div>
                  <p>{{ executive?.availability?.detail ?? '—' }}</p>
                </div>
                <div class="kpi-card good">
                  <div class="kpi-kicker"><i class="pi pi-gauge"></i><span>Performance opérationnelle</span></div>
                  <div class="kpi-main">{{ performanceLabel }}</div>
                  <p>{{ executive?.performance?.detail ?? '—' }}</p>
                </div>
                <div class="kpi-card good">
                  <div class="kpi-kicker"><i class="pi pi-chart-line"></i><span>Niveau de risque</span></div>
                  <div class="kpi-main">{{ executive?.risk?.label ?? '—' }}</div>
                  <p>{{ executive?.risk?.detail ?? '—' }}</p>
                </div>
              </div>

              <div class="attention-grid">
                <div class="attention-col">
                  <div class="subhead"><i class="pi pi-exclamation-triangle"></i><span>Points d'attention</span></div>
                  <ul class="attention-list">
                    <li v-for="(point, i) in attentionPoints" :key="`${point.view}-${i}`" class="att" :class="Number(point.score ?? 100) < 40 ? 'bad' : 'warn'">
                      <i class="dot" :class="Number(point.score ?? 100) < 40 ? 'red' : 'yellow'"></i>
                      <span><strong>{{ point.name }}<template v-if="point.score != null"> ({{ point.score }}%)</template></strong> — {{ point.detail }}</span>
                    </li>
                    <li v-if="!attentionPoints.length" class="att warn"><i class="dot yellow"></i><span>Aucun point d'attention identifié.</span></li>
                  </ul>
                  <a href="#" class="orange-link mt" @click.prevent="goNav({ route: 'supervision-recommendations' })">Voir toutes les recommandations <i class="pi pi-arrow-right"></i></a>
                </div>
                <div class="attention-col">
                  <div class="subhead"><i class="pi pi-bolt"></i><span>Actions recommandées</span></div>
                  <ul class="action-list">
                    <li v-for="(action, i) in recommendedActions" :key="i" class="act" :class="Number(attentionPoints[i]?.score ?? 100) < 40 ? 'bad' : 'warn'">
                      <span class="arrow">→</span><span>{{ action }}</span>
                    </li>
                    <li v-if="!recommendedActions.length" class="act warn"><span class="arrow">→</span><span>Aucune action recommandée.</span></li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          <section class="panel domains-panel">
            <div class="panel-head domains-head-row">
              <div class="domains-head-left"><i class="pi pi-th-large head-icon"></i><h2>Accès rapide aux {{ domainCards.length }} domaines de supervision</h2></div>
              <span class="domains-sub">— cliquez pour ouvrir la vue détaillée</span>
            </div>
            <div class="domains-grid">
              <button v-for="d in domainCards" :key="d.name" type="button" class="domain-card" :class="`tone-${d.tone}`" @click="goNav({ route: d.route })">
                <span class="status-dot" :class="d.tone" aria-hidden="true"></span>
                <div class="domain-card-body">
                  <div class="domain-top">
                    <span class="domain-icon" :class="d.tone"><i class="pi" :class="d.icon"></i></span>
                    <span class="domain-name">{{ d.name }}</span>
                    <span v-if="d.score" class="domain-score" :class="d.tone">{{ d.score }}</span>
                  </div>
                  <p class="domain-desc">{{ d.desc }}</p>
                </div>
                <span class="card-chev-wrap" aria-hidden="true"><i class="pi pi-chevron-right"></i></span>
              </button>
            </div>
          </section>

          <section class="bottom-grid">
            <article class="panel bottom-card">
              <div class="panel-head"><i class="pi pi-database head-icon"></i><h2>Tablespaces à surveiller</h2></div>
              <template v-if="topTablespaces.length">
                <div class="ts-item" v-for="ts in topTablespaces" :key="ts.tablespace_name">
                  <div class="ts-row"><span class="ts-name">{{ ts.tablespace_name }}</span><span class="ts-pct">{{ Number(ts.used_pct||0).toFixed(1) }}%</span></div>
                  <div class="ts-bar"><div class="ts-fill" :style="{width: Math.min(Number(ts.used_pct||0),100)+'%'}"></div></div>
                  <div class="ts-note">{{ Number(ts.used_pct||0)>=85 ? 'Surveillance recommandée' : 'État normal' }} <i class="pi pi-info-circle"></i></div>
                  <div class="ts-meta">Libre : {{ Number(ts.free_gb||0).toFixed(2) }} GB · Autoextend {{ ts.autoextend }}</div>
                </div>
              </template>
              <div v-else class="empty-state"><i class="pi pi-info-circle"></i><p>Données capacité non collectées</p></div>
              <a href="#" class="orange-link bottom-link" @click.prevent="goNav({route:'supervision-capacity'})">Voir détail Capacité <i class="pi pi-arrow-right"></i></a>
            </article>

            <article class="panel bottom-card">
              <div class="panel-head"><i class="pi pi-server head-icon"></i><h2>Sessions utilisateur Oracle</h2></div>
              <div v-if="sessionsKpi" class="sess-kpi">
                <div class="sess-kpi-main"><span class="sess-kpi-value">{{ sessionsKpi.active }}</span><span class="sess-kpi-total">/ {{ sessionsKpi.total }}</span></div>
                <p class="sess-kpi-caption">{{ sessionsKpi.total }} connectée<template v-if="sessionsKpi.total !== 1">s</template></p>
                <div class="sess-kpi-legend">
                  <span class="item"><span class="sess-dot green" aria-hidden="true"></span>{{ sessionsKpi.active }} active<template v-if="sessionsKpi.active !== 1">s</template></span>
                  <span v-if="sessionsKpi.blocked > 0" class="item"><span class="sess-dot red" aria-hidden="true"></span>{{ sessionsKpi.blocked }} bloquée<template v-if="sessionsKpi.blocked !== 1">s</template></span>
                  <span class="item"><span class="sess-dot slate" aria-hidden="true"></span>{{ sessionsKpi.inactive }} inactive<template v-if="sessionsKpi.inactive !== 1">s</template></span>
                </div>
              </div>
              <div v-else-if="overviewSessions?.available" class="empty-state"><i class="pi pi-check-circle" aria-hidden="true"></i><p>Aucune session active détectée</p></div>
              <div v-else class="sev-box unavailable">
                <i class="pi pi-info-circle sev-unavail-icon" aria-hidden="true"></i>
                <p class="sev-unavail-msg">Données sessions non collectées</p>
              </div>
              <a href="#" class="orange-link bottom-link" @click.prevent="goNav({route:'supervision-processus'})">Voir détail Processus <i class="pi pi-arrow-right"></i></a>
            </article>

            <article class="panel bottom-card">
              <div class="panel-head"><i class="pi pi-exclamation-circle head-icon"></i><h2>Alertes critiques 24h <i class="pi pi-info-circle info-ico" title="Scope 24h opérationnel&#10;La Vue d'ensemble surveille les dernières 24h pour un focal opérationnel. Pour une analyse multi-périodes (7j, 30j), utiliser le dashboard Alertes Oracle." aria-label="En savoir plus sur le scope 24h"></i></h2></div>
              <div v-if="alertBox?.severity === 'critical'" class="sev-box critical">
                <span class="sev-dot" aria-hidden="true"></span>
                <div class="sev-body">
                  <p class="sev-msg">{{ alertBox.message }}</p>
                  <p v-if="alertBox.warning > 0" class="sev-sub">+ {{ alertBox.warning }} avertissement<template v-if="alertBox.warning !== 1">s</template></p>
                </div>
              </div>
              <div v-else-if="alertBox?.severity === 'warning'" class="sev-box warning">
                <span class="sev-dot" aria-hidden="true"></span>
                <div class="sev-body">
                  <p class="sev-msg">{{ alertBox.message }}</p>
                </div>
              </div>
              <div v-else-if="alertBox" class="empty-state"><i class="pi pi-check-circle" aria-hidden="true"></i><p>{{ alertBox.message }}</p></div>
              <div v-else class="sev-box unavailable">
                <i class="pi pi-info-circle sev-unavail-icon" aria-hidden="true"></i>
                <p class="sev-unavail-msg">Données alertes non collectées</p>
              </div>
              <a href="#" class="orange-link bottom-link" @click.prevent="goNav({route:'supervision-oracle-alerts'})">Voir le dashboard des alertes <i class="pi pi-arrow-right"></i></a>
            </article>
          </section>

          <div class="help-panel panel">
            <div class="help-head">
              <button type="button" class="help-toggle" :aria-expanded="helpOpen" @click="helpOpen = !helpOpen">
                <i class="pi pi-lightbulb head-icon"></i><span>Que regarder en priorité ?</span>
              </button>
              <button type="button" class="orange-link help-action" :aria-expanded="helpOpen" @click="helpOpen = !helpOpen">
                {{ helpOpen ? 'Masquer' : "Voir l'aide" }}
                <i class="pi" :class="helpOpen ? 'pi-chevron-up' : 'pi-chevron-down'"></i>
              </button>
            </div>
            <ul v-if="helpOpen" class="help-list">
              <li v-for="item in helpItems" :key="item.title" class="help-item">
                <span class="help-bullet" aria-hidden="true"></span>
                <p><strong>{{ item.title }}</strong> {{ item.text }}</p>
              </li>
            </ul>
          </div>

          <div class="page-footnote">Score calculé sur {{ scoreDomains.length }} domaines pondérés · <strong>oradbmon</strong> — Supervision et diagnostic Oracle</div>
        </div>
      </template>
    </main>

    <Dialog v-model:visible="scoreDialogVisible" modal :closable="false" :showHeader="false" :dismissableMask="true" :blockScroll="true" class="score-dialog" :style="{ width: 'min(760px, calc(100vw - 2rem))' }" :breakpoints="{ '960px': '95vw', '640px': 'calc(100vw - 1rem)' }">
      <div class="score-modal">
        <header class="score-modal-head">
          <div class="score-modal-head-left">
            <div class="score-modal-icon"><i class="pi pi-info-circle"></i></div>
            <div>
              <h2>Comprendre le Score de Santé Global</h2>
              <p>Système de scoring Oracle professionnel</p>
            </div>
          </div>
          <button type="button" class="score-close" aria-label="Fermer" @click="scoreDialogVisible = false"><i class="pi pi-times"></i></button>
        </header>

        <div class="score-tabs" role="tablist" aria-label="Détail du score">
          <button type="button" role="tab" :aria-selected="scoreTab === 'overview'" :class="['score-tab', { active: scoreTab === 'overview' }]" @click="scoreTab = 'overview'">Vue d'ensemble</button>
          <button type="button" role="tab" :aria-selected="scoreTab === 'calculation'" :class="['score-tab', { active: scoreTab === 'calculation' }]" @click="scoreTab = 'calculation'">Calcul</button>
          <button type="button" role="tab" :aria-selected="scoreTab === 'actions'" :class="['score-tab', { active: scoreTab === 'actions' }]" @click="scoreTab = 'actions'">Actions</button>
        </div>

        <div class="score-modal-body">
          <section v-if="scoreTab === 'overview'" class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar blue"></span>Qu'est-ce que le Score de Santé Global ?</h3>
            <p class="score-text">Le Score de Santé Global évalue l'état de votre base Oracle à chaque actualisation, basé sur {{ globalHealth?.valid_views_count ?? 0 }} indicateurs clés : Capacité, Sauvegardes, Performance, Alertes, Sécurité, Journalisation, Objets, Verrous, Jobs, Attentes, Fichiers et Processus — chacun pondéré selon sa criticité opérationnelle.</p>

            <div v-if="globalHealth?.verdict_bounded" class="score-callout warn">
              <div class="callout-icon"><i class="pi pi-exclamation-triangle"></i></div>
              <div class="callout-content">
                <h4>{{ verdictLabel }}</h4>
                <p>Le nombre affiché reste la moyenne pondérée réelle. Le verdict global est borné parce que les domaines suivants exigent une action :</p>
                <ul class="callout-list">
                  <li v-for="(reason, i) in globalHealth?.verdict_bound_reasons ?? []" :key="i">
                    <span class="dot orange"></span><strong>{{ reasonName(reason) }}</strong>
                    <span class="mini-badge crit">{{ reason.kind === 'critical' ? 'Critique' : 'Plafonné' }}</span>
                    <span class="callout-score">({{ reason.score }}%)</span>
                  </li>
                  <li v-if="!(globalHealth?.verdict_bound_reasons ?? []).length"><span class="dot orange"></span><span>Aucun facteur limitant identifié.</span></li>
                </ul>
              </div>
            </div>
            <div v-else class="score-callout neutral">
              <div class="callout-icon"><i class="pi pi-info-circle"></i></div>
              <div class="callout-content">
                <h4>Verdict non borné</h4>
                <p>Le verdict global n'est pas limité : aucun domaine essentiel ne reste critique ou plafonné.</p>
              </div>
            </div>

            <div class="score-scale-wrap">
              <p class="score-section-label">Échelle d'interprétation</p>
              <div class="scale-rows">
                <div v-for="row in scoreScale" :key="row.range" class="scale-row" :class="row.tone">
                  <i class="pi scale-icon" :class="row.icon"></i>
                  <div class="scale-main">
                    <div class="scale-top"><span class="range">{{ row.range }}</span><span class="scale-badge" :class="row.tone">{{ row.label }}</span></div>
                    <p class="desc">{{ row.desc }}</p>
                  </div>
                </div>
              </div>
            </div>

            <div class="score-keypoints">
              <h4>Points clés</h4>
              <ul>
                <li><i class="pi pi-check-circle"></i><span>Calculé à chaque actualisation depuis votre base Oracle</span></li>
                <li><i class="pi pi-check-circle"></i><span>Pondération intelligente selon criticité</span></li>
                <li><i class="pi pi-check-circle"></i><span>100% transparent - aucune donnée cachée</span></li>
                <li><i class="pi pi-check-circle"></i><span>Recommandations automatiques incluses</span></li>
              </ul>
            </div>
          </section>

          <section v-else-if="scoreTab === 'calculation'" class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar green"></span>Comment est calculé le score ?</h3>
            <div class="formula-card">
              <div class="formula-kicker">Formule de calcul</div>
              <div class="formula">Score Global = Σ(Score <span class="f-sub">domaine</span> × Poids <span class="f-sub">domaine</span>) / Σ(Poids <span class="f-sub">disponibles</span>)</div>
              <p>Chaque vue contribue un score pondéré. Somme des (score vue × poids) / Somme des poids = score final</p>
              <div class="example-inner">
                <div class="example-title"><i class="pi pi-calculator"></i><span>Exemple de calcul concret :</span></div>
                <div class="example-lines">
                  <template v-if="exampleRows.length">
                    <div v-for="row in exampleRows" :key="row.name">{{ row.name }} = {{ row.score }}% (poids {{ row.weight }}) → {{ row.score }} × {{ row.weight }} = {{ row.contribution }}</div>
                    <div class="example-total">Total = ({{ exampleTotal }}) / ({{ exampleWeights }}) = Exemple partiel sur 3 domaines · dénominateur complet : {{ globalHealth?.available_weight ?? '—' }}</div>
                  </template>
                  <div v-else>Données de score indisponibles.</div>
                </div>
              </div>
            </div>

            <div class="score-callout good">
              <div class="callout-icon good"><i class="pi pi-check-circle"></i></div>
              <div class="callout-content">
                <h4>Cohérence garantie à 100%</h4>
                <p>Le score d'un domaine est EXACTEMENT la même valeur :</p>
                <ul class="check-lines">
                  <li><span class="check-mark">✓</span><span>Dans la vue détaillée du domaine</span></li>
                  <li><span class="check-mark">✓</span><span>Dans le score de santé global</span></li>
                  <li><span class="check-mark">✓</span><span>Dans les recommandations</span></li>
                </ul>
                <p class="muted-note">Aucune divergence, aucun ajustement caché. Le score que vous voyez dans la vue de détail est celui utilisé dans le calcul global.</p>
              </div>
            </div>

            <div class="domains-eval">
              <div class="domains-eval-head"><span><i class="pi pi-list-check"></i>Domaines évalués</span><span class="pill">Scores du calcul global</span></div>
              <div class="domains-eval-list">
                <div v-for="d in scoreDomains" :key="d.name" class="domains-eval-row" :class="toneTintClass(d.tone)">
                  <div class="d-main">
                    <div class="d-top">
                      <span class="d-name"><i class="pi" :class="d.icon"></i>{{ d.name }}</span>
                      <span class="d-weight-badge" :class="weightBadgeClass(d.weight ?? 0)">{{ d.weight ?? '—' }} pts</span>
                    </div>
                    <div class="d-bar"><div class="d-fill" :class="d.tone" :style="{ width: barWidth(d.score) }"></div></div>
                    <div class="d-score-text">{{ scorePercent(d.score) }}</div>
                  </div>
                </div>
              </div>

              <div class="domains-info-sep">Domaines informatifs (non comptabilisés)</div>
              <div class="domains-eval-list info-list">
                <div v-for="d in scoreInfoDomains" :key="d.name" class="domains-eval-row tint-info">
                  <div class="d-main">
                    <div class="d-top">
                      <span class="d-name"><i class="pi" :class="d.icon"></i>{{ d.name }}</span>
                      <span class="d-weight-badge w-info">{{ d.note }}</span>
                    </div>
                    <div class="d-bar"><div class="d-fill warn" :style="{ width: barWidth(d.score) }"></div></div>
                    <div class="d-score-text">{{ scorePercent(d.score) }} —</div>
                    <p class="d-info-desc"><strong>Indice de Vigilance Licence</strong> — exposition technique aux options et packs Oracle</p>
                  </div>
                </div>
              </div>

              <p class="domains-calc-note">Les {{ scoreDomains.length }} domaines ci-dessus sont comptabilisés dans le score global selon leur poids respectif. Licences est un indicateur stratégique de conformité contractuelle, distinct du score de santé opérationnelle.</p>

              <div class="live-calc-card">
                <div class="live-calc-title"><i class="pi pi-chart-bar"></i><span>Calcul en direct avec vos données</span></div>
                <div class="live-calc-row">
                  <span class="live-calc-label">Votre score actuel:</span>
                  <span class="live-calc-value">{{ scoreValue }}<template v-if="scoreValue !== '—'">%</template></span>
                  <span class="live-calc-badge">{{ scoreStatus }}</span>
                </div>
              </div>
            </div>
          </section>

          <section v-else class="score-pane">
            <h3 class="score-pane-title"><span class="title-bar purple"></span>Que faire selon votre score ?</h3>
            <div class="action-tier excellent"><div class="tier-head"><i class="pi pi-check-circle"></i><h4>Score Excellent (&gt;=80)</h4></div><p>Votre base Oracle est en excellent état. Maintenez la surveillance.</p><ul><li><span class="tier-mark">✓</span><span>Maintenir les bonnes pratiques actuelles</span></li><li><span class="tier-mark">✓</span><span>Surveiller l'évolution des tendances</span></li><li><span class="tier-mark">✓</span><span>Planifier les optimisations futures</span></li></ul></div>
            <div class="action-tier good"><div class="tier-head"><i class="pi pi-info-circle"></i><h4>Score Bon (60-79)</h4></div><p>Bonne base, quelques améliorations possibles.</p><ul><li><span class="tier-mark">→</span><span>Identifier les domaines en attention</span></li><li><span class="tier-mark">→</span><span>Planifier des actions d'amélioration</span></li><li><span class="tier-mark">→</span><span>Surveiller les tendances à la baisse</span></li></ul></div>
            <div class="action-tier warn"><div class="tier-head"><i class="pi pi-exclamation-triangle"></i><h4>Score Attention (40-59)</h4></div><p>Des risques existent. Actions nécessaires.</p><ul><li><span class="tier-mark">!</span><span>Prioriser les domaines critiques</span></li><li><span class="tier-mark">!</span><span>Appliquer les recommandations urgentes</span></li><li><span class="tier-mark">!</span><span>Surveiller l'évolution quotidiennement</span></li></ul></div>
            <div class="action-tier crit"><div class="tier-head"><i class="pi pi-times-circle"></i><h4>Score Critique (&lt;40)</h4></div><p>Stratégie nécessitant des améliorations immédiates.</p><ul><li><span class="tier-mark">⚠</span><span>Traiter les alertes critiques immédiatement</span></li><li><span class="tier-mark">⚠</span><span>Consulter un DBA si nécessaire</span></li><li><span class="tier-mark">⚠</span><span>Documenter les actions correctives</span></li></ul></div>
          </section>
        </div>

        <footer class="score-modal-foot">
          <div class="score-foot-left">
            <span class="source-pill">Sources Standard V$</span>
            <span class="source-note">Aucune licence Diagnostics/Tuning Pack requise</span>
          </div>
          <button type="button" class="score-close-btn" @click="scoreDialogVisible = false">Fermer</button>
        </footer>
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

/* STICKY HEADER */
.db-sticky-header{position:sticky;top:0;z-index:30;background:#fff;border-bottom:1px solid #fed7aa;box-shadow:0 1px 2px rgba(0,0,0,.03)}
.db-header-top{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:1rem;padding:.7rem 2rem .6rem}
.db-top-left{display:flex;align-items:center;gap:.75rem;min-width:0}
.db-icon-box{width:36px;height:36px;border-radius:10px;background:#fff7ed;color:#ea580c;display:grid;place-items:center;flex-shrink:0;font-size:1rem}
.db-ident{display:flex;align-items:center;gap:.5rem;min-width:0}.db-name{margin:0;font-size:1.75rem;font-weight:800;color:#111827;line-height:1;letter-spacing:-.02em;white-space:nowrap}.db-dot{color:#9ca3af;font-size:1.2rem;line-height:1}.env-badge{display:inline-flex;align-items:center;padding:.2rem .55rem;border-radius:999px;background:#f3e8ff;color:#7c3aed;font-size:.72rem;font-weight:700;line-height:1}
.db-top-center{display:flex;justify-content:center}.score-hover-wrap{position:relative;display:inline-flex;justify-content:center}.score-block{display:flex;align-items:center;gap:.75rem}.score-block-btn{appearance:none;border:1px solid #fed7aa;background:linear-gradient(180deg,#fff7ed,#fff);padding:.55rem .85rem;border-radius:.75rem;cursor:pointer;transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}.score-block-btn:hover,.score-hover-wrap:hover .score-block-btn,.score-block-btn:focus-visible{transform:translateY(-1px);box-shadow:0 8px 20px rgba(249,115,22,.12);border-color:#fb923c}.score-block-btn:focus-visible{outline:2px solid #fb923c;outline-offset:2px}.score-value{font-size:2rem;font-weight:800;color:#ea580c;line-height:1;min-width:62px}.score-sub{display:flex;flex-direction:column;align-items:flex-start;gap:.2rem}.score-title{font-size:.72rem;font-weight:600;color:#4b5563}.score-bar{width:96px;height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden}.score-bar-fill{width:0%;height:100%;background:linear-gradient(90deg,#f97316,#ea580c);border-radius:999px}.score-chip{font-size:.68rem;font-weight:600;color:#9a3412;background:#ffedd5;border:1px solid #fed7aa;padding:.18rem .5rem;border-radius:999px;white-space:nowrap}
.score-hover-card{position:absolute;top:calc(100% + 10px);left:50%;width:320px;margin-left:-160px;background:#fff;border:1px solid #e5e7eb;border-radius:.65rem;box-shadow:0 20px 40px rgba(15,23,42,.16);padding:1rem;z-index:1200;text-align:left}
.score-hover-card::before{content:"";position:absolute;top:-6px;left:50%;width:12px;height:12px;margin-left:-6px;background:#fff;border-left:1px solid #e5e7eb;border-top:1px solid #e5e7eb;transform:rotate(45deg)}
.hover-top{display:flex;align-items:flex-start;justify-content:space-between;gap:.75rem;margin-bottom:.65rem}
.hover-score-row{display:flex;align-items:center;gap:.45rem}.hover-score{font-size:2rem;font-weight:800;color:#ea580c;line-height:1}.hover-score-icon{color:#f97316;font-size:1rem}
.hover-label{margin:.15rem 0 0;font-size:.75rem;color:#6b7280}
.hover-status{font-size:.82rem;font-weight:600;color:#ea580c;background:#fff7ed;border:1px solid #fed7aa;padding:.3rem .75rem;border-radius:999px;white-space:nowrap}
.hover-desc{margin:0 0 .75rem;font-size:.88rem;color:#374151;line-height:1.5}
.hover-verdict{margin:0 0 .85rem;padding:.7rem .75rem;background:#fff7ed;border:1px solid #fed7aa;border-radius:.55rem}
.hover-verdict-title{margin:0 0 .3rem;font-size:.8rem;font-weight:700;color:#9a3412;line-height:1.35}
.hover-verdict-text{margin:0;font-size:.77rem;color:#c2410c;line-height:1.45}
.hover-repart{display:flex;flex-direction:column;gap:.55rem}
.hover-repart-title{margin:0 0 .1rem;font-size:.72rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.03em}
.hover-repart-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;font-size:.88rem;color:#374151}
.hover-repart-row .left{display:inline-flex;align-items:center;gap:.5rem;min-width:0}.hover-repart-row .left i{font-size:.9rem}
.hover-repart-row .left .muted{color:#6b7280}.hover-repart-row .val{font-weight:700}.hover-repart-row .crit,.hover-repart-row i.crit{color:#dc2626}.hover-repart-row .warn,.hover-repart-row i.warn{color:#ca8a04}.hover-repart-row .good,.hover-repart-row i.good{color:#16a34a}
.hover-sep{height:1px;background:#e5e7eb;margin:.85rem 0}
.hover-calc-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.65rem .75rem;border:0;border-radius:.55rem;background:#eff6ff;color:#2563eb;font-size:.88rem;font-weight:600;cursor:pointer}
.hover-calc-btn:hover{background:#dbeafe;color:#1d4ed8}
.hover-foot{margin:.55rem 0 0;font-size:.72rem;color:#9ca3af;text-align:center;line-height:1.4;font-style:italic}
.db-top-right{display:flex;justify-content:flex-end}
.db-header-bottom{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.45rem 2rem;background:#fff7ed;border-top:1px solid #ffedd5}.meta-row{display:flex;align-items:center;gap:1.25rem;font-size:.78rem;color:#374151;flex-wrap:wrap}.meta-item{display:inline-flex;align-items:center;gap:.35rem}.meta-label{color:#6b7280}.meta-row strong{font-weight:600;color:#111827}.meta-sep{color:#fdba74}.meta-ico{color:#9ca3af;font-size:.78rem}.pdf-btn{display:inline-flex;align-items:center;gap:.45rem;padding:.4rem .8rem;font-size:.78rem;font-weight:500;color:#c2410c;background:#fff;border:1px solid #fdba74;border-radius:.375rem;cursor:not-allowed}

.detail-content{padding:1rem 1.5rem 1.5rem}
.demo-note{margin:0 0 1rem;border-radius:.75rem}
.panel{background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 1px 1px rgba(0,0,0,.02)}
.panel-head{display:flex;align-items:center;gap:.5rem;padding:1rem 1.25rem;border-bottom:1px solid #f1f5f9}
.panel-head h2{margin:0;font-size:.95rem;font-weight:700;color:#374151}
.head-icon{color:#ea580c;font-size:.95rem}
.kicker{font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#64748b}
.orange-link{color:#ea580c;font-size:.84rem;font-weight:600;text-decoration:none;display:inline-flex;align-items:center;gap:.35rem;transition:color .18s ease, gap .18s ease}.orange-link:hover{color:#c2410c;gap:.45rem}.orange-link i{font-size:.72rem;transition:transform .18s ease}.orange-link:hover i{transform:translateX(2px)}
.mt{margin-top:.85rem}

/* Executive */
.exec-panel{margin-bottom:1rem;overflow:hidden;border-left:4px solid #f97316;transition:border-color .22s ease, box-shadow .22s ease, transform .22s ease}
.exec-panel:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.exec-head{background:#fff}
.exec-head h2{font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748b}
.exec-content{padding:1.25rem;display:flex;flex-direction:column;gap:1rem}
.posture-card{display:flex;gap:1rem;padding:1rem;background:#fff7ed;border:1px solid #fed7aa;border-radius:.5rem;transition:border-color .22s ease, box-shadow .22s ease, transform .22s ease}
.posture-icon{width:48px;height:48px;border-radius:999px;background:#ffedd5;color:#c2410c;display:grid;place-items:center;flex-shrink:0;font-size:1.35rem}
.posture-body{min-width:0;flex:1}
.posture-top{display:flex;align-items:baseline;gap:.75rem;flex-wrap:wrap;margin-bottom:.35rem}
.posture-title{font-size:1.6rem;font-weight:700;color:#c2410c;line-height:1}
.posture-desc{margin:0;color:#334155;font-size:.9rem;line-height:1.55}
.plan-block{margin-top:.85rem;padding-top:.85rem;border-top:1px solid rgba(251,146,60,.25)}
.plan-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:.5rem}
.plan-total{font-size:.72rem;color:#64748b}
.plan-chips{display:flex;flex-wrap:wrap;gap:.5rem}
.plan-chip{display:inline-flex;align-items:center;gap:.4rem;padding:.35rem .65rem;background:#fff;border:1px solid #e2e8f0;border-radius:.375rem;font-size:.78rem;color:#475569;line-height:1;transition:border-color .18s ease, background-color .18s ease, transform .18s ease}
.plan-chip:hover{border-color:#cbd5e1;background:#f8fafc;transform:translateY(-1px)}
.plan-chip strong{color:#0f172a;font-weight:700}
.dot{width:8px;height:8px;border-radius:999px;display:inline-block;flex-shrink:0}
.dot.red{background:#ef4444}.dot.orange{background:#f97316}.dot.yellow{background:#eab308}.dot.blue{background:#3b82f6}
.kpi-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem}
.kpi-card{padding:.85rem 1rem;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:.5rem;transition:transform .2s ease, box-shadow .2s ease, border-color .2s ease}
.kpi-card:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(22,163,74,.08);border-color:#86efac}
.kpi-kicker{display:flex;align-items:center;gap:.4rem;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#64748b;margin-bottom:.5rem}
.kpi-kicker i{color:#15803d;font-size:.82rem}
.kpi-main{font-size:1.2rem;font-weight:700;color:#15803d;line-height:1.3}
.kpi-card p{margin:.35rem 0 0;font-size:.78rem;color:#64748b;line-height:1.4}
.attention-grid{display:grid;grid-template-columns:1fr 1fr;gap:1.5rem;padding-top:.25rem}
.subhead{display:flex;align-items:center;gap:.45rem;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#64748b;margin-bottom:.65rem}
.subhead i{color:#f97316;font-size:.85rem}
.attention-list,.action-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.5rem}
.att,.act{display:flex;gap:.65rem;align-items:flex-start;padding:.7rem .85rem;border-radius:.5rem;font-size:.875rem;color:#334155;line-height:1.45;transition:transform .2s ease, box-shadow .2s ease, border-color .2s ease}
.att:hover,.act:hover{transform:translateX(2px)}
.att.bad,.act.bad{background:#fef2f2;border:1px solid #fecaca}
.att.warn,.act.warn{background:#fffbeb;border:1px solid #fde68a}
.att.bad:hover,.act.bad:hover{border-color:#fca5a5;box-shadow:0 4px 12px rgba(239,68,68,.06)}
.att.warn:hover,.act.warn:hover{border-color:#fcd34d;box-shadow:0 4px 12px rgba(245,158,11,.06)}
.att .dot{margin-top:.45rem}.arrow{color:#ea580c;font-weight:700;line-height:1.2;flex-shrink:0;transition:transform .2s ease}
.act:hover .arrow{transform:translateX(2px)}

/* Domains */
.domains-panel{margin-bottom:1rem}
.domains-head-row{justify-content:space-between;gap:1rem}
.domains-head-left{display:flex;align-items:center;gap:.5rem}
.domains-sub{font-size:.8rem;color:#94a3b8;white-space:nowrap}
.domains-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:1.25rem}
.domain-card{position:relative;display:flex;align-items:center;gap:.75rem;text-align:left;background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;padding:1rem 1rem 1rem 1.15rem;cursor:pointer;font:inherit;width:100%;transition:border-color .22s ease, box-shadow .22s ease, transform .22s ease, background-color .22s ease;overflow:hidden;will-change:transform}
.domain-card::before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:#e5e7eb;opacity:.9;transition:background-color .22s ease,opacity .22s ease,top .22s ease,bottom .22s ease}
.domain-card.tone-good::before{background:#22c55e}.domain-card.tone-warn::before{background:#eab308}.domain-card.tone-bad::before{background:#ef4444}.domain-card.tone-orange::before{background:#f97316}
.domain-card:hover{border-color:#fdba74;background:#fffdfa;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.domain-card:hover::before{top:6px;bottom:6px;opacity:1}
.domain-card:active{transform:translateY(0);box-shadow:0 4px 12px rgba(249,115,22,.08)}
.domain-card:focus-visible{outline:2px solid #fb923c;outline-offset:2px}
.status-dot{position:absolute;top:14px;left:14px;width:10px;height:10px;border-radius:999px;box-shadow:0 0 0 3px rgba(255,255,255,.95);transition:transform .22s ease}
.status-dot.good{background:#22c55e}.status-dot.warn{background:#eab308}.status-dot.bad{background:#ef4444}.status-dot.orange{background:#f97316}
.domain-card:hover .status-dot{transform:scale(1.15)}
.domain-card-body{flex:1;min-width:0;padding-left:.55rem}
.domain-top{display:flex;align-items:center;gap:.55rem;margin-bottom:.4rem}
.domain-icon{width:30px;height:30px;border-radius:.5rem;display:grid;place-items:center;font-size:.9rem;flex-shrink:0;background:#f8fafc;color:#64748b;border:1px solid #e2e8f0;transition:transform .22s ease, background-color .22s ease, color .22s ease, border-color .22s ease}
.domain-icon.good{background:#f0fdf4;color:#16a34a;border-color:#dcfce7}
.domain-icon.warn{background:#fefce8;color:#ca8a04;border-color:#fef08a}
.domain-icon.bad{background:#fef2f2;color:#dc2626;border-color:#fecaca}
.domain-icon.orange{background:#fff7ed;color:#ea580c;border-color:#fed7aa}
.domain-card:hover .domain-icon{transform:scale(1.05)}
.domain-name{font-size:.92rem;font-weight:650;color:#1e293b;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:color .2s ease}
.domain-card:hover .domain-name{color:#0f172a}
.domain-score{font-size:.78rem;font-weight:700;color:#64748b;padding:.15rem .45rem;border-radius:999px;background:#f8fafc;border:1px solid #e2e8f0;line-height:1;transition:transform .22s ease}
.domain-score.good{color:#15803d;background:#f0fdf4;border-color:#dcfce7}
.domain-score.warn{color:#a16207;background:#fefce8;border-color:#fef08a}
.domain-score.bad{color:#b91c1c;background:#fef2f2;border-color:#fecaca}
.domain-card:hover .domain-score{transform:translateY(-1px)}
.domain-desc{margin:0;font-size:.79rem;color:#64748b;line-height:1.45;padding-right:.25rem;min-height:2.3em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.card-chev-wrap{width:28px;height:28px;border-radius:999px;display:grid;place-items:center;color:#cbd5e1;background:transparent;flex-shrink:0;transition:color .2s ease, background-color .2s ease, transform .2s ease}
.domain-card:hover .card-chev-wrap{color:#ea580c;background:#fff7ed;transform:translateX(3px)}

/* Bottom */
.bottom-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;margin-bottom:1rem}
.bottom-card{display:flex;flex-direction:column;transition:box-shadow .22s ease, transform .22s ease, border-color .22s ease}
.bottom-card:hover{box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);border-color:#fdba74;transform:translateY(-2px)}
.bottom-card .panel-head h2{font-size:.92rem;display:flex;align-items:center;gap:.35rem}
.info-ico{color:#94a3b8;font-size:.75rem}
.ts-item{padding:1rem 1.25rem;border-bottom:1px solid #f1f5f9;transition:background-color .18s ease}
.ts-item:hover{background:#fffaf5}
.ts-item:last-of-type{border-bottom:0}
.ts-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:.4rem}
.ts-name{font-size:.88rem;font-weight:600;color:#334155}
.ts-pct{font-size:.8rem;font-weight:700;color:#ea580c;background:#fff7ed;border:1px solid #fed7aa;padding:.1rem .45rem;border-radius:.25rem}
.ts-bar{height:6px;background:#e5e7eb;border-radius:999px;overflow:hidden}
.ts-fill{height:100%;background:linear-gradient(90deg,#fb923c,#f97316);border-radius:999px;transform-origin:left;transition:filter .2s ease}
.ts-item:hover .ts-fill{filter:brightness(.95)}
.ts-note{margin-top:.45rem;font-size:.76rem;color:#64748b;display:flex;align-items:center;gap:.35rem}
.ts-note i{font-size:.72rem;color:#94a3b8}
.ts-meta{font-size:.72rem;color:#94a3b8;margin-top:.15rem}
/* Sessions — boîte KPI façon Deynao (slate-50). */
.sess-kpi{margin:.75rem 1.25rem 0;padding:.75rem;background:#f8fafc;border:1px solid #f1f5f9;border-radius:.5rem}
.sess-kpi-main{display:flex;align-items:baseline;gap:.5rem}
.sess-kpi-value{font-size:1.5rem;font-weight:700;color:#1e293b;font-variant-numeric:tabular-nums;line-height:1.1}
.sess-kpi-total{font-size:.875rem;color:#64748b;font-variant-numeric:tabular-nums}
.sess-kpi-caption{margin:.25rem 0 0;font-size:.75rem;color:#64748b}
.sess-kpi-legend{display:flex;align-items:center;flex-wrap:wrap;column-gap:.75rem;row-gap:.25rem;margin-top:.5rem;font-size:.75rem}
.sess-kpi-legend .item{display:inline-flex;align-items:center;gap:.375rem;color:#334155}
.sess-dot{width:.375rem;height:.375rem;border-radius:999px;flex-shrink:0}
.sess-dot.green{background:#22c55e}.sess-dot.slate{background:#94a3b8}.sess-dot.red{background:#ef4444}
/* Alertes — boîtes de sévérité façon Deynao. */
.sev-box{display:flex;align-items:flex-start;gap:.5rem;margin:.75rem 1.25rem;padding:.75rem;border-radius:.5rem}
.sev-box.critical{background:#fef2f2;border:1px solid #fecaca}
.sev-box.warning{background:#fefce8;border:1px solid #fef08a}
.sev-box.unavailable{background:#f8fafc;border:1px solid #e2e8f0}
.sev-dot{width:.5rem;height:.5rem;border-radius:999px;margin-top:.375rem;flex-shrink:0}
.sev-box.critical .sev-dot{background:#ef4444}
.sev-box.warning .sev-dot{background:#eab308}
.sev-body{flex:1;min-width:0}
.sev-msg{margin:0;font-size:.875rem;font-weight:600;line-height:1.35}
.sev-box.critical .sev-msg{color:#b91c1c}
.sev-box.warning .sev-msg{color:#a16207}
.sev-sub{margin:.25rem 0 0;font-size:.75rem;color:#475569}
.sev-unavail-icon{color:#94a3b8;font-size:1rem;margin-top:.125rem;flex-shrink:0}
.sev-unavail-msg{margin:0;font-size:.875rem;color:#475569;line-height:1.4}
.empty-state{padding:2.5rem 1.25rem;text-align:center;color:#64748b;flex:1}
.empty-state i{font-size:2.2rem;color:#22c55e;display:block;margin-bottom:.75rem;transition:transform .22s ease}
.bottom-card:hover .empty-state i{transform:scale(1.05)}
.empty-state p{margin:0;font-size:.88rem}
.bottom-link{display:flex;justify-content:center;align-items:center;gap:.25rem;width:100%;padding:.75rem 1.25rem;margin-top:auto;border-top:1px solid #f1f5f9;font-size:.75rem;font-weight:500}

.help-panel{padding:1rem 1.25rem;margin-bottom:1rem;transition:box-shadow .22s ease,border-color .22s ease}.help-panel:hover{border-color:#fdba74;box-shadow:0 10px 26px rgba(249,115,22,.10),0 2px 6px rgba(15,23,42,.04);transform:translateY(-2px)}
.help-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;min-height:24px}
.help-toggle{display:inline-flex;align-items:center;gap:.5rem;padding:0;border:0;background:transparent;color:#334155;font-size:.92rem;font-weight:600;cursor:pointer;transition:color .18s ease}
.help-toggle:hover{color:#ea580c}
.help-toggle .head-icon{transition:transform .22s ease}
.help-toggle:hover .head-icon{transform:scale(1.08)}
.help-action{border:0;background:transparent;padding:.25rem 0;cursor:pointer}
.help-list{list-style:none;margin:.85rem 0 0;padding:.85rem 0 0;border-top:1px solid #f1f5f9;display:flex;flex-direction:column;gap:.65rem;animation:helpFade .2s ease}
@keyframes helpFade{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}
.help-item{display:flex;align-items:flex-start;gap:.6rem;padding:.2rem .25rem;border-radius:.375rem;transition:background-color .18s ease}
.help-item:hover{background:#fff7ed}
.help-bullet{width:6px;height:6px;border-radius:999px;background:#fb923c;margin-top:.45rem;flex-shrink:0;transition:transform .18s ease}
.help-item:hover .help-bullet{transform:scale(1.25)}
.help-item p{margin:0;font-size:.8rem;color:#475569;line-height:1.55}
.help-item strong{color:#1e293b;font-weight:650}
.page-footnote{text-align:center;font-size:.75rem;color:#94a3b8;padding:.5rem 0}
.page-footnote strong{color:#64748b;font-weight:600}

/* Score modal */
:deep(.score-dialog .p-dialog-content){padding:0;border-radius:1rem;overflow:hidden;background:#fff}
:deep(.score-dialog){border-radius:1rem;box-shadow:0 24px 60px rgba(15,23,42,.22);border:1px solid #e5e7eb}
.score-modal{display:flex;flex-direction:column;max-height:min(88vh,920px);background:#fff}
.score-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;padding:1.15rem 1.5rem;color:#fff;background:linear-gradient(135deg,#ea580c,#f97316 58%,#fb923c)}
.score-modal-head-left{display:flex;gap:.85rem;align-items:flex-start}
.score-modal-icon{width:44px;height:44px;border-radius:.75rem;background:rgba(255,255,255,.18);display:grid;place-items:center;font-size:1.35rem;flex-shrink:0}
.score-modal-head h2{margin:0;font-size:2rem;line-height:1.15;font-weight:800;letter-spacing:-.02em}
.score-modal-head p{margin:.25rem 0 0;font-size:.95rem;color:rgba(255,255,255,.92)}
.score-close{width:36px;height:36px;border:0;border-radius:.5rem;background:transparent;color:#fff;cursor:pointer;display:grid;place-items:center;font-size:1rem}
.score-close:hover{background:rgba(255,255,255,.16)}
.score-tabs{display:grid;grid-template-columns:repeat(3,1fr);padding:0 1.25rem;background:#f8fafc;border-bottom:1px solid #e5e7eb}
.score-tab{appearance:none;border:0;background:transparent;padding:.85rem .75rem;font-size:.95rem;font-weight:500;color:#64748b;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;transition:color .18s ease,border-color .18s ease}
.score-tab:hover{color:#334155}
.score-tab.active{color:#0f172a;font-weight:600;border-bottom-color:#64748b}
.score-modal-body{padding:1.5rem;overflow-y:auto;background:#fff}
.score-pane{animation:helpFade .18s ease}
.score-pane-title{display:flex;align-items:center;gap:.65rem;margin:0 0 1rem;font-size:1.2rem;color:#374151;font-weight:700}
.title-bar{width:4px;height:24px;border-radius:999px;background:#ea580c;flex-shrink:0}.title-bar.blue{background:#3b82f6}.title-bar.green{background:#22c55e}.title-bar.purple{background:#a855f7}
.score-text{margin:0 0 1.25rem;color:#4b5563;line-height:1.75;font-size:1rem}
.score-callout{display:flex;gap:.85rem;padding:1rem 1.1rem;border-radius:.6rem;border:1px solid #fed7aa;border-left:4px solid #f97316;background:#fff7ed;margin:0 0 1.5rem}
.score-callout.good{background:#f0fdf4;border-color:#bbf7d0;border-left-color:#22c55e}
.score-callout.neutral{background:#f8fafc;border-color:#e2e8f0;border-left-color:#94a3b8}
.callout-icon{width:28px;height:28px;color:#ea580c;display:grid;place-items:center;flex-shrink:0;margin-top:.1rem;font-size:1.35rem}
.callout-icon.good{color:#22c55e}
.score-callout.neutral .callout-icon{color:#64748b}
.callout-content{min-width:0}
.score-callout h4{margin:0 0 .35rem;font-size:1rem;color:#9a3412;font-weight:700}.score-callout.good h4{color:#166534}
.score-callout.neutral h4{color:#475569}
.score-callout p{margin:0;color:#9a3412;font-size:.92rem;line-height:1.55}.score-callout.good p{color:#166534}
.score-callout.neutral p{color:#475569}
.callout-list,.check-lines{list-style:none;margin:.65rem 0 0;padding:0;display:flex;flex-direction:column;gap:.4rem}
.callout-list li,.check-lines li{display:flex;align-items:center;gap:.5rem;font-size:.92rem;color:#9a3412}
.check-lines li{color:#15803d;align-items:flex-start}.check-mark{color:#22c55e;font-weight:700;line-height:1.3}
.callout-score{color:#9a3412}
.mini-badge{font-size:.68rem;font-weight:700;padding:.1rem .4rem;border-radius:.25rem;background:transparent;color:#ea580c;border:1px solid transparent;text-transform:none}
.score-section-label{margin:0 0 .85rem;font-size:1rem;font-weight:600;color:#4b5563}
.score-scale-wrap{margin:0 0 1.5rem}
.scale-rows{display:flex;flex-direction:column;gap:.85rem}
.scale-row{display:flex;gap:.9rem;align-items:flex-start;padding:1rem 1.1rem;border-radius:.65rem;border:1px solid #dbe7df;font-size:.9rem}
.scale-icon{font-size:1.6rem;margin-top:.1rem;flex-shrink:0}
.scale-main{min-width:0;flex:1}
.scale-top{display:flex;align-items:center;gap:.65rem;margin-bottom:.2rem}
.scale-row .range{font-weight:800;font-size:1rem}
.scale-badge{font-size:.82rem;font-weight:700;color:#fff;padding:.2rem .65rem;border-radius:.3rem;line-height:1.2}
.scale-row .desc{margin:0;color:#4b5563;font-size:.92rem}
.scale-row.excellent{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.scale-row.excellent .scale-icon,.scale-row.excellent .range{color:#15803d}.scale-row.excellent .scale-badge{background:#16a34a}
.scale-row.good{background:#fefce8;border-color:#fde68a;color:#854d0e}.scale-row.good .scale-icon,.scale-row.good .range{color:#ca8a04}.scale-row.good .scale-badge{background:#ca8a04}
.scale-row.warn{background:#fff7ed;border-color:#fed7aa;color:#9a3412}.scale-row.warn .scale-icon,.scale-row.warn .range{color:#ea580c}.scale-row.warn .scale-badge{background:#ea580c}
.scale-row.crit{background:#fef2f2;border-color:#fecaca;color:#991b1b}.scale-row.crit .scale-icon,.scale-row.crit .range{color:#dc2626}.scale-row.crit .scale-badge{background:#dc2626}
.score-keypoints{background:linear-gradient(180deg,#fff7ed,#fffaf5);border:1px solid #fed7aa;border-radius:.65rem;padding:1.1rem 1.15rem;margin:0}
.score-keypoints h4{margin:0 0 .75rem;color:#9a3412;font-size:1rem;font-weight:700}
.score-keypoints ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.65rem}
.score-keypoints li{display:flex;gap:.65rem;align-items:flex-start;font-size:.95rem;color:#7c2d12;line-height:1.45}.score-keypoints i{color:#ea580c;margin-top:.15rem;font-size:1rem}
.formula-card{border-radius:.65rem;padding:1.1rem 1.15rem;margin:0 0 1.25rem;border:1px solid #bfdbfe;background:linear-gradient(180deg,#eff6ff,#f8fbff)}
.formula-kicker{font-size:.84rem;font-weight:700;color:#1e40af;margin-bottom:.55rem}
.formula{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:1rem;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;border-radius:.45rem;padding:.85rem 1rem;margin-bottom:.65rem;line-height:1.6}
.f-sub{font-size:.78em;vertical-align:baseline}
.formula-card p{font-size:.9rem;color:#1e40af;line-height:1.55;margin:0}
.example-inner{margin-top:.85rem;background:#fff;border:1px solid #dbeafe;border-radius:.5rem;padding:.85rem 1rem}
.example-title{display:flex;align-items:center;gap:.5rem;font-size:.86rem;font-weight:700;color:#1e40af;margin-bottom:.55rem}
.example-lines{display:flex;flex-direction:column;gap:.35rem;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.84rem;color:#1e3a8a}
.example-total{margin-top:.35rem;padding-top:.55rem;border-top:1px solid #bfdbfe;font-weight:600}
.muted-note{margin-top:.75rem !important;color:#4b5563 !important;font-size:.88rem !important;line-height:1.5}
.domains-eval{margin-top:1.25rem}
.domains-eval-head{display:flex;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.9rem;font-size:1rem;font-weight:700;color:#374151}
.domains-eval-head span:first-child{display:inline-flex;align-items:center;gap:.5rem}
.domains-eval-head .pill{font-size:.78rem;font-weight:600;color:#374151;background:#fff7ed;border:1px solid #fed7aa;padding:.3rem .7rem;border-radius:.4rem;white-space:nowrap}
.domains-eval-list{display:flex;flex-direction:column;gap:.75rem}
.domains-eval-row{padding:.9rem 1rem;border-radius:.65rem;border:1px solid #e5e7eb;background:#f8fafc}
.domains-eval-row.tint-blue{background:#eff6ff;border-color:#dbeafe}.domains-eval-row.tint-purple{background:#faf5ff;border-color:#e9d5ff}.domains-eval-row.tint-green{background:#f0fdf4;border-color:#dcfce7}.domains-eval-row.tint-orange{background:#fff7ed;border-color:#ffedd5}.domains-eval-row.tint-red{background:#fef2f2;border-color:#fee2e2}.domains-eval-row.tint-yellow{background:#fefce8;border-color:#fef08a}.domains-eval-row.tint-violet{background:#f5f3ff;border-color:#ddd6fe}.domains-eval-row.tint-pink{background:#fdf2f8;border-color:#fbcfe8}.domains-eval-row.tint-indigo{background:#eef2ff;border-color:#c7d2fe}.domains-eval-row.tint-cyan{background:#ecfeff;border-color:#cffafe}.domains-eval-row.tint-teal{background:#f0fdfa;border-color:#ccfbf1}.domains-eval-row.tint-slate{background:#f8fafc;border-color:#e2e8f0}.domains-eval-row.tint-info{background:#f8fafc;border-color:#e5e7eb}
.d-top{display:flex;justify-content:space-between;align-items:center;gap:.75rem;margin-bottom:.55rem}
.d-name{display:inline-flex;align-items:center;gap:.55rem;font-weight:700;color:#374151;font-size:.95rem}.d-name i{color:#64748b;font-size:.9rem}
.d-weight-badge{font-size:.72rem;font-weight:700;padding:.2rem .55rem;border-radius:.3rem;white-space:nowrap}
.d-weight-badge.w-red{background:#fee2e2;color:#dc2626}.d-weight-badge.w-orange{background:#ffedd5;color:#ea580c}.d-weight-badge.w-blue{background:#dbeafe;color:#2563eb}.d-weight-badge.w-info{background:#f3f4f6;color:#6b7280;font-weight:600}
.d-bar{height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden}
.d-fill{height:100%;border-radius:999px;background:#22c55e}.d-fill.warn{background:#eab308}.d-fill.bad{background:#f97316}
.d-score-text{margin-top:.4rem;font-size:.8rem;color:#4b5563}
.domains-info-sep{margin:1rem 0 .75rem;padding-top:1rem;border-top:1px dashed #d1d5db;font-size:.84rem;font-weight:700;color:#6b7280}
.info-list .d-bar{opacity:.9}
.d-info-desc{margin:.55rem 0 0;font-size:.78rem;color:#6b7280;line-height:1.45}
.d-info-desc strong{color:#4b5563}
.domains-calc-note{margin:1rem 0 0;padding:1rem;border-radius:.65rem;background:#f8fafc;border:1px solid #e5e7eb;font-size:.84rem;color:#475569;line-height:1.6}
.live-calc-card{margin-top:1rem;padding:1rem 1.1rem;border-radius:.65rem;background:linear-gradient(180deg,#fff7ed,#fffaf5);border:1px solid #fed7aa}
.live-calc-title{display:flex;align-items:center;gap:.5rem;font-size:.92rem;font-weight:700;color:#9a3412;margin-bottom:.65rem}
.live-calc-title i{color:#ea580c}
.live-calc-row{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
.live-calc-label{font-size:.88rem;color:#7c2d12}
.live-calc-value{font-size:1.5rem;font-weight:800;color:#ea580c;line-height:1}
.live-calc-badge{font-size:.75rem;font-weight:700;color:#9a3412;background:#ffedd5;border:1px solid #fed7aa;padding:.25rem .6rem;border-radius:999px}
.action-tier{padding:1rem 1.1rem;border-radius:.65rem;border:1px solid #e5e7eb;margin:0 0 .9rem}
.tier-head{display:flex;align-items:center;gap:.55rem;margin-bottom:.35rem}.tier-head i{font-size:1rem}.tier-head h4{margin:0;font-size:1rem;font-weight:700}
.action-tier p{margin:0 0 .7rem;font-size:.92rem;line-height:1.5}
.action-tier ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.45rem;font-size:.9rem}
.action-tier li{display:flex;align-items:flex-start;gap:.55rem}.tier-mark{width:14px;flex-shrink:0;line-height:1.4}
.action-tier.excellent{background:#f0fdf4;border-color:#bbf7d0;color:#166534}.action-tier.excellent p,.action-tier.excellent li{color:#15803d}
.action-tier.good{background:#fefce8;border-color:#fde68a;color:#854d0e}.action-tier.good p,.action-tier.good li{color:#a16207}
.action-tier.warn{background:#fff7ed;border-color:#fed7aa;color:#9a3412}.action-tier.warn p,.action-tier.warn li{color:#c2410c}
.action-tier.crit{background:#fef2f2;border-color:#fecaca;color:#991b1b}.action-tier.crit p,.action-tier.crit li{color:#b91c1c}
.score-modal-foot{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1rem 1.5rem;border-top:1px solid #e5e7eb;background:#f8fafc}
.score-foot-left{display:flex;align-items:center;gap:.75rem;min-width:0;flex-wrap:wrap}
.source-pill{font-size:.78rem;font-weight:600;color:#15803d;background:#ecfdf5;border:1px solid #bbf7d0;padding:.35rem .75rem;border-radius:999px;white-space:nowrap}
.source-note{font-size:.8rem;color:#6b7280}
.score-close-btn{appearance:none;border:0;background:#ea580c;color:#fff;font-weight:700;font-size:.92rem;padding:.7rem 1.35rem;border-radius:.5rem;cursor:pointer;flex-shrink:0}
.score-close-btn:hover{background:#c2410c}

@media (max-width:1400px){.domains-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.kpi-grid{grid-template-columns:1fr}}
@media (max-width:1100px){.bottom-grid{grid-template-columns:1fr}.attention-grid{grid-template-columns:1fr;gap:1.25rem}}
@media (max-width:1023px){.detail-layout{grid-template-columns:1fr}.detail-sidebar{position:static;height:auto;max-height:70vh}.db-header-top{grid-template-columns:1fr;justify-items:start}.db-top-center,.db-top-right{justify-content:flex-start}}
@media (max-width:760px){.domains-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.db-header-top,.db-header-bottom,.detail-content{padding-left:1rem;padding-right:1rem}.score-hover-card{left:auto;right:0;margin-left:0;width:min(320px,calc(100vw - 2rem))}.score-hover-card::before{left:auto;right:2rem}}
@media (max-width:640px){.score-modal-head{padding:1rem}.score-modal-head h2{font-size:1.2rem}.score-tabs,.score-modal-body,.score-modal-foot{padding-left:1rem;padding-right:1rem}.scale-row{grid-template-columns:64px 72px 1fr;font-size:.76rem}.domains-eval-row{grid-template-columns:1fr 60px 56px}}
@media (max-width:520px){.domains-grid{grid-template-columns:1fr}.db-name{font-size:1.4rem}}
@media (prefers-reduced-motion:reduce){.detail-main,.domain-nav,.score-pane,.score-tab,.score-block-btn,.domain-card{scroll-behavior:auto;transition:none;animation:none}}
</style>
