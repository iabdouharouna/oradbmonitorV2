<script setup lang="ts">
import { computed, ref } from 'vue'

// Onglet « Constats » (maquette14_view4) :
//   1. Intro + bandeau de comptage par sévérité (textes extraits de la maquette).
//   2. Constats anti-fabrication : chaque carte n'apparaît QUE si sa condition est
//      vraie sur le payload collecté — options payantes > 0, management pack ≠ NONE,
//      usage payant > 0, couverture < 7. Aucun constat inventé, aucune mesure fabriquée.
//   3. !hasReal → « Aucune donnée collectée. » ; collecte OK mais 0 constat → « Aucun constat. »
//   4. Pas de modal (série14 = variantes page) : cartes dépliables en place.
const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

type Sev = 'high' | 'medium' | 'info'

// Textes maquette extraits (14_supervision_view4) : intro verbatim + libellés de sévérité.
const T = {
  intro:
    "Liste des constats techniques identifiés par l'analyse licence. Chaque constat est accompagné d'une recommandation prudente. Ces constats sont des observations techniques, pas des verdicts contractuels.",
  sev: { high: 'À vérifier en priorité', medium: 'À vérifier', info: 'Informatif' } as Record<Sev, string>,
  chipHigh: 'à vérifier en priorité',
  chipMedium: 'à vérifier',
  noData: 'Aucune donnée collectée.',
  noConstat: 'Aucun constat.'
} as const

// Barème Deynao (identique au parent / parity.score_licensing) : options payantes = set canonique.
const PAID_OPTIONS = new Set([
  'PARTITIONING', 'OLAP', 'SPATIAL', 'DATAMASKING', 'ADVANCED COMPRESSION',
  'ADVANCED SECURITY', 'LABEL SECURITY', 'DATABASE VAULT', 'REAL APPLICATION CLUSTERS',
  'ADVANCED INDEXING'
])

/** Liste robuste : payload absent ou tableau invalide → []. */
function rows(key: string): Array<Record<string, any>> {
  const v = props.payload?.[key]
  return Array.isArray(v) ? (v as Array<Record<string, any>>) : []
}

/** Nombre fini ou null (absent → pas de constat, aucune valeur fabriquée). */
function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

const options = computed(() => rows('options'))
const features = computed(() => rows('features'))
const summary = computed<Record<string, any>>(() => {
  const v = props.payload?.summary
  return v && typeof v === 'object' ? (v as Record<string, any>) : {}
})

// --- Dérivations (strictement issues du payload) ---
const paidOptionNames = computed<string[]>(() => {
  const names: string[] = []
  for (const o of options.value) {
    if (!o || typeof o !== 'object') continue
    const param = String(o.parameter ?? '').toUpperCase().replace(/_/g, ' ')
    if (String(o.value ?? '').toUpperCase() === 'TRUE' && PAID_OPTIONS.has(param)) names.push(param)
  }
  return names
})

const usedFeatures = computed(() =>
  features.value.filter((f) => Boolean(f) && String(f.currently_used ?? '').toUpperCase() === 'TRUE')
)

// Paramètre Oracle : absent/null → NONE (traitement identique au parent).
const pack = computed(() => String(summary.value.management_pack_access || 'NONE').toUpperCase())

const coverage = computed(() => num(summary.value.coverage_sources))

interface Constat {
  id: string
  sev: Sev
  icon: string
  title: string
  text: string
  detail?: string
  reco: string
}

// Constats conditionnels — sévérité alignée sur le barème Deynao :
// usage = exposition réelle (priorité) ; options/packs = exposition configurée (à vérifier) ;
// couverture = limite de mesure (informatif).
const constats = computed<Constat[]>(() => {
  const out: Constat[] = []

  const used = usedFeatures.value
  if (used.length > 0) {
    const names = used.map((f) => String(f.name ?? '')).filter(Boolean)
    const shown = names.slice(0, 6)
    out.push({
      id: 'usage',
      sev: 'high',
      icon: 'pi-exclamation-triangle',
      title: 'Usage payant détecté',
      text: `${used.length} fonctionnalité(s) actuellement utilisée(s) : CURRENTLY_USED = TRUE (référence LMS).`,
      detail: names.length
        ? `Fonctionnalités : ${shown.join(', ')}${names.length > shown.length ? `… (+${names.length - shown.length})` : ''}`
        : undefined,
      reco: 'Rapprochez ces fonctionnalités de vos licences Oracle et validez leur couverture avec votre éditeur.'
    })
  }

  const paid = paidOptionNames.value
  if (paid.length > 0) {
    out.push({
      id: 'options',
      sev: 'medium',
      icon: 'pi-puzzle',
      title: 'Options payantes activées',
      text: `${paid.length} option(s) payante(s) à TRUE dans V$OPTION (sur ${options.value.length} option(s) vérifiée(s)).`,
      detail: `Options : ${paid.join(', ')}`,
      reco: 'Vérifiez que ces options sont couvertes par votre contrat avant toute activation en production.'
    })
  }

  if (pack.value !== 'NONE') {
    const both = pack.value.includes('DIAG') && pack.value.includes('TUNING')
    out.push({
      id: 'packs',
      sev: 'medium',
      icon: 'pi-box',
      title: 'Management pack configuré',
      text: both
        ? `Diagnostics Pack + Tuning Pack configuré (control_management_pack_access = ${pack.value}).`
        : `Paramètre Oracle control_management_pack_access = ${pack.value}.`,
      reco: 'Confirmez que ces packs sont inclus dans votre contrat ; sinon, désactivez-les en passant CONTROL_MANAGEMENT_PACK_ACCESS à NONE.'
    })
  }

  const cov = coverage.value
  if (cov != null && cov < 7) {
    out.push({
      id: 'couverture',
      sev: 'info',
      icon: 'pi-info-circle',
      title: 'Couverture de détection partielle',
      text: `${cov}/7 source(s) Oracle interrogée(s) : les constats de cette page peuvent être incomplets.`,
      reco: 'Vérifiez les privilèges de lecture de la cible puis relancez une actualisation pour couvrir les 7 sources.'
    })
  }

  return out
})

const counts = computed(() => ({
  total: constats.value.length,
  high: constats.value.filter((c) => c.sev === 'high').length,
  medium: constats.value.filter((c) => c.sev === 'medium').length,
  info: constats.value.filter((c) => c.sev === 'info').length
}))

// Cartes dépliables (état initial : dépliées pour lisibilité).
const collapsed = ref<string[]>([])
function toggle(id: string): void {
  collapsed.value = collapsed.value.includes(id)
    ? collapsed.value.filter((x) => x !== id)
    : [...collapsed.value, id]
}
function isOpen(id: string): boolean {
  return !collapsed.value.includes(id)
}
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente (convention frère « Aucune donnée collectée. ») -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-search" aria-hidden="true"></i>Constats</h3>
      </div>
      <div class="muted">{{ T.noData }}</div>
    </article>

    <div v-else class="ct-stack">
      <!-- Intro (verbatim maquette view4) -->
      <p class="ct-intro">{{ T.intro }}</p>

      <!-- Collecte OK mais aucun constat vrai → état sobre -->
      <div v-if="!constats.length" class="muted">{{ T.noConstat }}</div>

      <template v-else>
        <!-- Comptage par sévérité (libellés maquette) -->
        <div class="ct-sum">
          <span class="ct-sum-total">{{ counts.total }} constat{{ counts.total > 1 ? 's' : '' }} :</span>
          <span v-if="counts.high" class="ct-chip c-high">{{ counts.high }} {{ T.chipHigh }}</span>
          <span v-if="counts.medium" class="ct-chip c-medium">{{ counts.medium }} {{ T.chipMedium }}</span>
          <span v-if="counts.info" class="ct-chip c-info">
            {{ counts.info }} informatif{{ counts.info > 1 ? 's' : '' }}
          </span>
        </div>

        <!-- Cartes de constat : chacune rendue uniquement si sa condition est vraie -->
        <div class="ct-list">
          <article v-for="c in constats" :key="c.id" class="ct-card" :class="`s-${c.sev}`">
            <button
              type="button" class="ct-btn"
              :aria-expanded="isOpen(c.id)"
              @click="toggle(c.id)"
            >
              <span class="ct-ico"><i class="pi" :class="c.icon" aria-hidden="true"></i></span>
              <span class="ct-head-text">
                <span class="ct-title">{{ c.title }}</span>
                <span class="ct-badge" :class="`b-${c.sev}`">{{ T.sev[c.sev] }}</span>
              </span>
              <i
                class="pi ct-chev" aria-hidden="true"
                :class="isOpen(c.id) ? 'pi-chevron-up' : 'pi-chevron-down'"
              ></i>
            </button>
            <div v-show="isOpen(c.id)" class="ct-body">
              <p class="ct-text">{{ c.text }}</p>
              <p v-if="c.detail" class="ct-detail">{{ c.detail }}</p>
              <p class="ct-reco">
                <i class="pi pi-lightbulb" aria-hidden="true"></i>
                <span><strong>Recommandation prudente :</strong> {{ c.reco }}</span>
              </p>
            </div>
          </article>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Structure canonique (classes partagées A1/A2/A3) */
.tab-pane{animation:fadeIn .18s ease}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}
.card-head h3{margin:0;display:flex;align-items:center;gap:.5rem;font-size:1.15rem;font-weight:600;color:#111827}
.card-head h3 i{color:#ea580c;font-size:1.05rem}
.muted{color:#6b7280;font-size:.86rem}

/* Pile (maquette view4 : space-y-4) — accent page licences #ea580c */
.ct-stack{display:flex;flex-direction:column;gap:1rem}
.ct-intro{margin:0;font-size:.75rem;color:#6b7280;line-height:1.6}

/* Comptage par sévérité (maquette : chips 10px) */
.ct-sum{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;font-size:.75rem}
.ct-sum-total{color:#6b7280}
.ct-chip{display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid;border-radius:.25rem;font-size:.625rem;font-weight:600}
.ct-chip.c-high{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.ct-chip.c-medium{background:#fffbeb;border-color:#fde68a;color:#b45309}
.ct-chip.c-info{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}

/* Cartes de constat (maquette : border-l-4 + encart icône) */
.ct-list{display:flex;flex-direction:column;gap:1rem}
.ct-card{background:#fff;border:1px solid #e5e7eb;border-left:4px solid;border-radius:.5rem;box-shadow:0 1px 2px rgba(15,23,42,.04);overflow:hidden}
.ct-card.s-high{border-color:#fecaca;border-left-color:#ef4444}
.ct-card.s-medium{border-color:#fde68a;border-left-color:#f59e0b}
.ct-card.s-info{border-color:#bfdbfe;border-left-color:#3b82f6}
.ct-btn{display:flex;align-items:flex-start;gap:.75rem;width:100%;padding:1rem;border:0;background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer}
.ct-btn:hover{background:#f9fafb}
.ct-btn:focus-visible{outline:2px solid #ea580c;outline-offset:-2px}
.ct-ico{display:inline-flex;align-items:center;justify-content:center;padding:.5rem;border-radius:.5rem;flex-shrink:0}
.ct-card.s-high .ct-ico{background:#fef2f2;color:#ef4444}
.ct-card.s-medium .ct-ico{background:#fffbeb;color:#f59e0b}
.ct-card.s-info .ct-ico{background:#eff6ff;color:#3b82f6}
.ct-ico i{font-size:1rem}
.ct-head-text{display:flex;flex-direction:column;gap:.35rem;min-width:0;flex:1}
.ct-title{font-size:.9rem;font-weight:600;color:#111827;line-height:1.35;overflow-wrap:anywhere}
.ct-badge{align-self:flex-start;display:inline-flex;align-items:center;padding:.1rem .5rem;border:1px solid;border-radius:.25rem;font-size:.625rem;font-weight:700;white-space:nowrap}
.ct-badge.b-high{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.ct-badge.b-medium{background:#fffbeb;border-color:#fde68a;color:#b45309}
.ct-badge.b-info{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}
.ct-chev{color:#9ca3af;font-size:.85rem;margin-top:.35rem;flex-shrink:0}

/* Corps de carte : texte + fait + recommandation prudente */
.ct-body{padding:0 1rem 1rem 3.75rem}
.ct-text{margin:0;font-size:.86rem;color:#374155;line-height:1.5}
.ct-detail{margin:.35rem 0 0;font-size:.78rem;color:#6b7280;line-height:1.5;overflow-wrap:anywhere}
.ct-reco{display:flex;align-items:flex-start;gap:.5rem;margin:.65rem 0 0;padding:.6rem .75rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.5rem;font-size:.8rem;color:#374155;line-height:1.5}
.ct-reco i{color:#ea580c;margin-top:.1rem;flex-shrink:0}
.ct-reco strong{color:#111827;font-weight:600}

@media (max-width:640px){
  .ct-body{padding-left:1rem}
  .ct-sum{align-items:flex-start}
}
</style>
