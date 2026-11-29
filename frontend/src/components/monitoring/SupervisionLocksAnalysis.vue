<script setup lang="ts">
import { computed } from 'vue'

// Onglet « Analyse & Actions » (maquette07_view4) :
//   1. Bannière d'état — sain = « Aucune contention détectée » (verbatim maquette)
//      si blocked + lockWaits vides et deadlocks = 0 ; sinon critique/attention (textes bundle).
//   2. Indicateurs — valeurs réelles du payload uniquement (— si absente).
//   3. Recommandations — conditionnées aux props ; vide → message d'absence.
const props = defineProps<{
  hasReal: boolean
  summary: Record<string, any>
  blocked: Array<Record<string, any>>
  lockWaits: Array<Record<string, any>>
  deadlocksTotal: number | null
  uptimeS: number | null
}>()

type Pri = 'high' | 'medium' | 'low'

// Textes bundle FR (valeurs verbatim fournies par le contrat).
const T = {
  worryNormal: 'Normal - Surveillance de routine',
  actionNone: 'Normal : Continuez la surveillance régulière',
  worryCritical: 'Critique - Action immédiate requise',
  recommendationsTitle: 'Recommandations',
  priority: { high: 'Élevée', medium: 'Moyenne', low: 'Faible' } as Record<Pri, string>,
  noReco: 'Aucune recommandation disponible pour le moment.',
  noData: 'Aucune donnée collectée.'
} as const

/** Nombre fini ou null (absent → —, aucune valeur fabriquée). */
function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

const blockingLocks = computed(() => num(props.summary.blocking_locks))

// Fréquence deadlock/jour = total(V$SYSSTAT 'enqueue deadlocks') / uptime(v$instance) (barème Deynao).
const deadlocksPerDay = computed(() => {
  const d = props.deadlocksTotal
  const u = props.uptimeS
  if (d == null || u == null || u <= 0) return null
  return d / (u / 86400)
})

// États de la bannière (règle du contrat : sain = blocked + lockWaits vides et deadlocks 0).
const healthy = computed(
  () => props.blocked.length === 0 && props.lockWaits.length === 0 && (props.deadlocksTotal ?? 0) === 0
)
const critical = computed(() => props.blocked.length > 0 || (props.deadlocksTotal ?? 0) > 0)
// attention = non sain sans blocage ni deadlock → uniquement des sessions en attente.

/** Description factuelle de l'état critique (composée depuis les props, zéro donnée inventée). */
const criticalDesc = computed(() => {
  const parts: string[] = []
  if (props.blocked.length > 0) parts.push(`${props.blocked.length} session(s) bloquante(s)`)
  if (props.lockWaits.length > 0) parts.push(`${props.lockWaits.length} attente(s) de verrou`)
  const d = props.deadlocksTotal
  if (d != null && d > 0) parts.push(`${d} deadlock(s) cumulé(s)`)
  return parts.join(' · ')
})

const bannerTone = computed(() => (healthy.value ? 'st-ok' : critical.value ? 'st-crit' : 'st-warn'))
const bannerIcon = computed(() =>
  healthy.value ? 'pi-shield' : critical.value ? 'pi-exclamation-triangle' : 'pi-exclamation-circle'
)
const bannerTitle = computed(() =>
  healthy.value ? 'Aucune contention détectée' : critical.value ? T.worryCritical : T.worryNormal
)
const bannerDesc = computed(() => {
  if (healthy.value) return 'Le système de verrouillage fonctionne normalement. Aucun blocage actif.'
  if (critical.value) return criticalDesc.value
  return T.actionNone
})

interface Ind {
  key: string
  label: string
  icon: string
  value: string
  tone: 'good' | 'warn' | 'crit' | 'slate'
}

// Indicateurs (maquette view4) : blocages, attentes, deadlocks, fréquence/jour.
const indicators = computed<Ind[]>(() => {
  const bl = blockingLocks.value
  const waits = props.lockWaits.length
  const dl = props.deadlocksTotal
  const perDay = deadlocksPerDay.value
  return [
    {
      key: 'blocking',
      label: 'Verrous bloquants',
      icon: 'pi-lock',
      value: bl == null ? '—' : String(bl),
      tone: bl == null ? 'slate' : bl > 0 ? 'crit' : 'good'
    },
    {
      key: 'waits',
      label: 'Sessions en attente',
      icon: 'pi-hourglass',
      value: String(waits),
      tone: waits > 0 ? 'warn' : 'good'
    },
    {
      key: 'deadlocks',
      label: 'Deadlocks',
      icon: 'pi-bolt',
      value: dl == null ? '—' : String(dl),
      tone: dl == null ? 'slate' : dl > 0 ? 'crit' : 'good'
    },
    {
      key: 'deadlocksPerDay',
      label: 'Fréquence deadlock/jour',
      icon: 'pi-clock',
      value: perDay == null ? '—' : `${Math.round(perDay * 1000) / 1000} /jour`,
      tone: perDay == null ? 'slate' : perDay > 0 ? 'warn' : 'good'
    }
  ]
})

interface Reco {
  id: string
  priority: Pri
  text: string
}

// Recommandations conditionnées aux props (priorités = barème Deynao).
const recommendations = computed<Reco[]>(() => {
  const out: Reco[] = []
  if (props.blocked.length > 0) {
    out.push({
      id: 'blocked',
      priority: 'high',
      text: `${props.blocked.length} session(s) bloquent d'autres sessions : identifiez la session bloquante et débloquez la chaîne (onglet Chaînes de blocage).`
    })
  }
  if (props.lockWaits.length > 0) {
    out.push({
      id: 'waits',
      priority: props.lockWaits.length > 5 ? 'medium' : 'low',
      text: `${props.lockWaits.length} session(s) en attente de verrou : vérifiez les transactions longues et les chaînes d'attente.`
    })
  }
  const dl = props.deadlocksTotal
  if (dl != null && dl > 0) {
    const perDay = deadlocksPerDay.value
    const priority: Pri = perDay == null ? 'medium' : perDay >= 2 ? 'high' : perDay >= 0.5 ? 'medium' : 'low'
    const freq = perDay == null ? '' : ` — ${Math.round(perDay * 1000) / 1000}/jour`
    out.push({
      id: 'deadlocks',
      priority,
      text: `${dl} deadlock(s) cumulé(s)${freq} : examinez les traces ORA-00060 dans l'alert log.`
    })
  }
  return out
})
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head"><h3><i class="pi pi-bullseye" aria-hidden="true"></i>Analyse des contentions</h3></div>
      <div class="muted">{{ T.noData }}</div>
    </article>

    <div v-else class="an-stack">
      <!-- 1. Bannière d'état (maquette view4 : bande verte border-l-4 + bouclier) -->
      <div class="st-banner" :class="bannerTone" role="status">
        <i class="pi" :class="bannerIcon" aria-hidden="true"></i>
        <div class="st-body">
          <h3 class="st-title">{{ bannerTitle }}</h3>
          <p class="st-desc">{{ bannerDesc }}</p>
        </div>
      </div>

      <!-- 2. Indicateurs (valeurs réelles) -->
      <article class="content-card">
        <div class="card-head"><h3><i class="pi pi-activity" aria-hidden="true"></i>Indicateurs</h3></div>
        <div class="ind-list">
          <div v-for="ind in indicators" :key="ind.key" class="ind-row">
            <span class="ind-label"><i class="pi" :class="ind.icon" aria-hidden="true"></i>{{ ind.label }}</span>
            <span class="ind-val" :class="`t-${ind.tone}`">{{ ind.value }}</span>
          </div>
        </div>
      </article>

      <!-- 3. Recommandations (conditionnées aux props) -->
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-lightbulb" aria-hidden="true"></i>{{ T.recommendationsTitle }}</h3>
        </div>
        <div v-if="recommendations.length === 0" class="muted">{{ T.noReco }}</div>
        <ul v-else class="rec-list">
          <li v-for="r in recommendations" :key="r.id" class="rec-item">
            <span class="rec-pri" :class="`p-${r.priority}`">{{ T.priority[r.priority] }}</span>
            <p class="rec-text">{{ r.text }}</p>
          </li>
        </ul>
      </article>
    </div>
  </div>
</template>

<style scoped>
.an-stack{display:flex;flex-direction:column;gap:1.5rem}
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;margin-bottom:1rem}
.card-head h3{margin:0;display:flex;align-items:center;gap:.6rem;font-size:1.15rem;font-weight:600;color:#111827}
.card-head h3 i{color:#ea580c;font-size:1.05rem}
.muted{color:#6b7280;font-size:.86rem}

/* Bannière d'état (maquette view4 : p-4 bg-*-50 border-l-4 rounded-lg) */
.st-banner{display:flex;align-items:flex-start;gap:.75rem;padding:1rem;border-left:4px solid;border-radius:.5rem}
.st-banner>i{font-size:1.1rem;margin-top:.1rem;flex-shrink:0}
.st-banner.st-ok{background:#f0fdf4;border-color:#86efac;color:#14532d}
.st-banner.st-ok>i{color:#16a34a}
.st-banner.st-warn{background:#fffbeb;border-color:#fcd34d;color:#78350f}
.st-banner.st-warn>i{color:#d97706}
.st-banner.st-crit{background:#fef2f2;border-color:#fca5a5;color:#7f1d1d}
.st-banner.st-crit>i{color:#dc2626}
.st-title{margin:0;font-size:.875rem;font-weight:700;line-height:1.3}
.st-desc{margin:.25rem 0 0;font-size:.875rem;line-height:1.5}

/* Indicateurs */
.ind-list{display:flex;flex-direction:column;gap:.5rem}
.ind-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.6rem .75rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.5rem}
.ind-label{display:inline-flex;align-items:center;gap:.5rem;font-size:.86rem;font-weight:500;color:#374151}
.ind-label i{font-size:.9rem;color:#9ca3af}
.ind-val{font-size:.95rem;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.ind-val.t-good{color:#16a34a}
.ind-val.t-warn{color:#ca8a04}
.ind-val.t-crit{color:#dc2626}
.ind-val.t-slate{color:#9ca3af;font-weight:500}

/* Recommandations */
.rec-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.6rem}
.rec-item{display:flex;align-items:flex-start;gap:.75rem;padding:.65rem .75rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.5rem}
.rec-pri{flex-shrink:0;display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid;border-radius:.375rem;font-size:.72rem;font-weight:600;white-space:nowrap}
.rec-pri.p-high{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.rec-pri.p-medium{background:#fffbeb;border-color:#fde68a;color:#a16207}
.rec-pri.p-low{background:#f8fafc;border-color:#e2e8f0;color:#475569}
.rec-text{margin:0;font-size:.86rem;color:#374155;line-height:1.5}

@media (max-width:640px){
  .ind-row{flex-direction:column;align-items:flex-start;gap:.25rem}
  .rec-item{flex-direction:column}
}
</style>
