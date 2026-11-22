import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { getTarget } from '@/services/api/endpoints/targets'
import { getLatestTargetState, collectTargetMonitoring } from '@/services/api/endpoints/monitoring'
import { useUiState } from '@/composables/useUiState'
import type { LatestTargetState, TargetSummary } from '@/types/api'

export const supervisionNavItems = [
  { id: 'overview', icon: 'pi-home', label: "Vue d'ensemble", route: 'supervision-overview' },
  { id: 'performance', icon: 'pi-gauge', label: 'Performance', route: 'supervision-performance' },
  { id: 'capacite', icon: 'pi-chart-pie', label: 'Capacité', route: 'supervision-capacity' },
  { id: 'processus', icon: 'pi-sitemap', label: 'Processus', route: 'supervision-processes' },
  { id: 'journalisation', icon: 'pi-history', label: 'Journalisation', route: 'supervision-logging' },
  { id: 'attentes', icon: 'pi-clock', label: 'Attentes', route: 'supervision-waits' },
  { id: 'verrous', icon: 'pi-lock', label: 'Verrous', route: 'supervision-locks' },
  { id: 'jobs', icon: 'pi-calendar-clock', label: 'Jobs', route: 'supervision-jobs' },
  { id: 'fichiers', icon: 'pi-folder', label: 'Fichiers', route: 'supervision-files' },
  { id: 'objets', icon: 'pi-objects-column', label: 'Objets', route: 'supervision-objects' },
  { id: 'sauvegardes', icon: 'pi-save', label: 'Sauvegardes', route: 'supervision-backups' },
  { id: 'alertes-oracle', icon: 'pi-exclamation-triangle', label: 'Alertes Oracle', route: 'supervision-oracle-alerts' },
  { id: 'securite', icon: 'pi-shield', label: 'Sécurité', route: 'supervision-security' },
  { id: 'licences', icon: 'pi-verified', label: 'Licences', route: 'supervision-licences' },
  { id: 'recommandations', icon: 'pi-lightbulb', label: 'Recommandations', route: 'supervision-recommendations' }
]

export function useSupervisionDetail() {
  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const ui = useUiState()
  const targetId = String(route.params.targetId || '')
  const target = ref<TargetSummary | null>(null)
  const latest = ref<LatestTargetState | null>(null)
  const refreshing = ref(false)
  const scoreDialogVisible = ref(false)
  const scoreHover = ref(false)
  const scoreTab = ref<'overview' | 'calculation' | 'actions'>('overview')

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
  onMounted(() => { void load() })
  return { t, route, router, ui, targetId, target, latest, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav, openScoreDialog }
}
