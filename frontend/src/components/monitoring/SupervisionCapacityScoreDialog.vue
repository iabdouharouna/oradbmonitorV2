<script setup lang="ts">
import { computed, ref } from 'vue'
import Dialog from 'primevue/dialog'

// "Comprendre le Score de Capacité" — Deynao capacity score modal (3 tabs).
// Static texts are the FR values from the Deynao i18n dict; dynamic parts come
// from the props (score, zJ breakdown, per-tablespace penalty details).

interface PenaltyDetail {
  name: string
  used_pct: number | null
  size_gb: number | null
  class: string
  penalty: number | null
}

type PenaltyRow = PenaltyDetail | Record<string, any>

const visible = defineModel<boolean>('visible', { default: false })

const props = defineProps<{
  score: number | null
  capped: boolean
  criticalNames: string[]
  breakdown: { critical: number; monitoring: number; attention: number; good: number }
  details: Array<Record<string, any>>
}>()

const tab = ref<'overview' | 'calculation' | 'actions'>('overview')

// Deynao G6e status bands (a capped verdict drops Excellent/Bon to Attention).
const status = computed(() => {
  const s = props.score
  if (s == null) return { label: 'Indisponible', cls: 'slate' }
  if (s >= 80 && !props.capped) return { label: 'Excellent', cls: 'green' }
  if (s >= 60 && !props.capped) return { label: 'Bon', cls: 'yellow' }
  if (s >= 40) return { label: 'Attention', cls: 'orange' }
  return { label: 'Critique', cls: 'red' }
})

const penaltyTotals = computed(() => {
  const totals = { critical: 0, monitoring: 0, attention: 0, total: 0 }
  for (const row of props.details) {
    const penalty = Number(row.penalty ?? 0)
    totals.total += penalty
    if (row.class === 'critical') totals.critical += penalty
    else if (row.class === 'monitoring') totals.monitoring += penalty
    else if (row.class === 'attention') totals.attention += penalty
  }
  return totals
})

function rowsFor(cls: string): PenaltyRow[] {
  return props.details.filter((row) => row.class === cls)
}
function rowLabel(row: PenaltyRow): string {
  const pct = row.used_pct == null ? '?' : Math.round(Number(row.used_pct))
  const gb = row.size_gb == null ? '?' : Number(row.size_gb).toFixed(1)
  return `${row.name} (${pct}%, ${gb} GB)`
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :closable="true"
    :showHeader="false"
    :dismissableMask="true"
    :block-scroll="true"
    class="score-dialog cap-score-dialog"
    :style="{ width: 'min(1280px, calc(100vw - 2rem))', maxHeight: '85vh' }"
    :breakpoints="{ '1024px': '95vw', '640px': 'calc(100vw - 1rem)' }"
  >
    <div class="csd-modal">
      <header class="csd-head">
        <div class="csd-head-left">
          <div class="csd-head-icon"><i class="pi pi-chart-line" aria-hidden="true"></i></div>
          <div>
            <h2>Comprendre le Score de Capacité</h2>
            <p>Système de scoring Oracle professionnel</p>
          </div>
        </div>
        <button type="button" class="csd-close" aria-label="Fermer" @click="visible = false">
          <i class="pi pi-times" aria-hidden="true"></i>
        </button>
      </header>

    <div class="csd-tabs" role="tablist" aria-label="Détail du score de capacité">
      <button type="button" role="tab" :aria-selected="tab === 'overview'" :class="['csd-tab', { active: tab === 'overview' }]" @click="tab = 'overview'">
        <i class="pi pi-info-circle" aria-hidden="true"></i><span>Vue d'ensemble</span>
      </button>
      <button type="button" role="tab" :aria-selected="tab === 'calculation'" :class="['csd-tab', { active: tab === 'calculation' }]" @click="tab = 'calculation'">
        <i class="pi pi-calculator" aria-hidden="true"></i><span>Calcul</span>
      </button>
      <button type="button" role="tab" :aria-selected="tab === 'actions'" :class="['csd-tab', { active: tab === 'actions' }]" @click="tab = 'actions'">
        <i class="pi pi-lightbulb" aria-hidden="true"></i><span>Actions</span>
      </button>
    </div>

    <div class="csd-body">
      <!-- Vue d'ensemble -->
      <div v-if="tab === 'overview'" class="csd-pane">
        <h3 class="csd-h3 accent-orange">Qu'est-ce que le Score de Capacité ?</h3>
        <p class="csd-p">Le Score de Capacité évalue la santé de vos tablespaces Oracle avec une pondération intelligente par taille et criticité. Plus un tablespace est gros et critique (SYSTEM, SYSAUX), plus son impact sur le score est élevé.</p>

        <div v-if="capped" class="csd-capped">
          <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
          <div>
            <p class="csd-capped-title">Verdict plafonné à « Attention » : tablespace critique</p>
            <p>{{ criticalNames.length }} tablespace(s) sont réellement critiques : la marge restante ne permet plus d'absorber la croissance (moins de 2 Go au-delà de 85 % d'usage, extension impossible, ou saturation au-delà de 95 %). L'écriture de nouvelles données peut être bloquée à court terme (ORA-01653). Le score chiffré, lui, pondère chaque tablespace par sa TAILLE : un petit tablespace bloquant coûte peu de points et laisserait le verdict au vert.</p>
            <p v-if="criticalNames.length" class="csd-capped-names">Tablespaces concernés : {{ criticalNames.join(', ') }}</p>
            <p class="csd-capped-action">Action prioritaire : étendre le ou les tablespaces concernés (ajout d'un datafile ou augmentation de MAXSIZE) avant saturation.</p>
          </div>
        </div>

        <p class="csd-subtitle">Échelle d'interprétation</p>
        <div class="csd-scale">
          <div class="csd-scale-row green">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            <div class="csd-scale-body">
              <div class="csd-scale-head"><strong>80-100%</strong><span class="csd-badge">Excellent</span></div>
              <p>Gestion d'espace optimale</p>
            </div>
          </div>
          <div class="csd-scale-row yellow">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            <div class="csd-scale-body">
              <div class="csd-scale-head"><strong>60-79%</strong><span class="csd-badge">Bon</span></div>
              <p>Situation stable, surveillance normale</p>
            </div>
          </div>
          <div class="csd-scale-row orange">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <div class="csd-scale-body">
              <div class="csd-scale-head"><strong>40-59%</strong><span class="csd-badge">Attention</span></div>
              <p>Actions recommandées, risques à surveiller</p>
            </div>
          </div>
          <div class="csd-scale-row red">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <div class="csd-scale-body">
              <div class="csd-scale-head"><strong>0-39%</strong><span class="csd-badge">Critique</span></div>
              <p>Action urgente requise - risque ORA-01653</p>
            </div>
          </div>
        </div>

        <div class="csd-features">
          <h4>Points clés</h4>
          <ul>
            <li><i class="pi pi-check-circle" aria-hidden="true"></i><span>Calculé à chaque actualisation depuis votre base Oracle</span></li>
            <li><i class="pi pi-check-circle" aria-hidden="true"></i><span>Pondération par taille et type de tablespace</span></li>
            <li><i class="pi pi-check-circle" aria-hidden="true"></i><span>Prise en compte autoextend et marges disponibles</span></li>
            <li><i class="pi pi-check-circle" aria-hidden="true"></i><span>Recommandations SQL prêtes à exécuter</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Aucune licence supplémentaire requise (pas de Diagnostics/Tuning Pack)</span></li>
          </ul>
        </div>
      </div>

      <!-- Calcul -->
      <div v-else-if="tab === 'calculation'" class="csd-pane">
        <h3 class="csd-h3 accent-green">Comment est calculé le score ?</h3>

        <div class="csd-formula">
          <p class="csd-formula-label">Formule de calcul</p>
          <p class="csd-formula-box"><strong>Score = 100 - (Pénalités totales)</strong></p>
          <p class="csd-formula-text">Chaque tablespace génère une pénalité selon son utilisation et sa criticité. Plus la pénalité est élevée, plus le score diminue.</p>
          <div class="csd-example">
            <p class="csd-example-title"><i class="pi pi-lightbulb" aria-hidden="true"></i>Exemple de calcul concret :</p>
            <div class="csd-example-lines">
              <div>SYSTEM (96% utilisé, 10GB, critique) → 10 × 0.8 × 3 = <strong class="red">24.0 points</strong></div>
              <div>USERS (92% utilisé, 5GB, surveillance) → 5 × 0.27 × 1 = <strong class="orange">1.35 points</strong></div>
              <div>TEMP (75% utilisé, 3GB, normal) → <strong class="green">0 point</strong></div>
              <div class="csd-example-total">Total pénalités = 24.0 + 1.35 = <strong>25.35 points</strong></div>
              <div class="csd-example-final">Score final = 100 - 25.35 = <strong class="blue">74.65%</strong> (Bon)</div>
            </div>
          </div>
        </div>

        <div class="csd-bareme">
          <h4><i class="pi pi-calculator" aria-hidden="true"></i>Barème de pénalités</h4>
          <p class="csd-bareme-formula">Formule par tablespace : Pénalité = Taille (GB) × Pénalité de base × Type</p>
          <div class="csd-bareme-grid">
            <div class="csd-bareme-card red">
              <div class="csd-bareme-head"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><strong>Critique</strong></div>
              <p>Pénalité de base: <strong>0.8</strong></p>
              <p class="desc">Usage >95% OU marge &lt;2GB OU sans autoextend</p>
            </div>
            <div class="csd-bareme-card orange">
              <div class="csd-bareme-head"><i class="pi pi-exclamation-circle" aria-hidden="true"></i><strong>Surveillance</strong></div>
              <p>Pénalité de base: <strong>0.27</strong></p>
              <p class="desc">Usage >90% avec autoextend et marge ≥2GB</p>
            </div>
            <div class="csd-bareme-card yellow">
              <div class="csd-bareme-head"><i class="pi pi-exclamation-circle" aria-hidden="true"></i><strong>Attention</strong></div>
              <p>Pénalité de base: <strong>0.1</strong></p>
              <p class="desc">Usage entre 80% et 90%</p>
            </div>
            <div class="csd-bareme-card green">
              <div class="csd-bareme-head"><i class="pi pi-check-circle" aria-hidden="true"></i><strong>Normal</strong></div>
              <p>Pénalité: <strong>0</strong></p>
              <p class="desc">Usage &lt;80%</p>
            </div>
          </div>
          <p class="csd-type-note"><i class="pi pi-info-circle" aria-hidden="true"></i>Type = ×3 pour SYSTEM/SYSAUX, ×1.5 pour UNDO, ×1 pour autres</p>
        </div>

        <div class="csd-yours">
          <h4><i class="pi pi-bolt" aria-hidden="true"></i>Calcul détaillé de VOTRE score</h4>

          <div class="csd-pen red">
            <div class="csd-pen-head">
              <span class="csd-pen-label"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i>Pénalités critiques</span>
              <strong>{{ penaltyTotals.critical.toFixed(2) }} pts</strong>
            </div>
            <div v-if="rowsFor('critical').length" class="csd-pen-rows">
              <div v-for="row in rowsFor('critical')" :key="row.name" class="csd-pen-row">
                <span>{{ rowLabel(row) }}</span>
                <span class="mono">→ {{ (row.penalty ?? 0).toFixed(2) }} pts</span>
              </div>
            </div>
            <p v-else class="csd-pen-none"><i class="pi pi-check-circle" aria-hidden="true"></i>Aucun tablespace critique</p>
          </div>

          <div class="csd-pen orange">
            <div class="csd-pen-head">
              <span class="csd-pen-label"><i class="pi pi-exclamation-circle" aria-hidden="true"></i>Pénalités surveillance</span>
              <strong>{{ penaltyTotals.monitoring.toFixed(2) }} pts</strong>
            </div>
            <div v-if="rowsFor('monitoring').length" class="csd-pen-rows">
              <div v-for="row in rowsFor('monitoring')" :key="row.name" class="csd-pen-row">
                <span>{{ rowLabel(row) }}</span>
                <span class="mono">→ {{ (row.penalty ?? 0).toFixed(2) }} pts</span>
              </div>
            </div>
            <p v-else class="csd-pen-none"><i class="pi pi-check-circle" aria-hidden="true"></i>Aucun tablespace en surveillance</p>
          </div>

          <div class="csd-pen yellow">
            <div class="csd-pen-head">
              <span class="csd-pen-label"><i class="pi pi-exclamation-circle" aria-hidden="true"></i>Pénalités attention</span>
              <strong>{{ penaltyTotals.attention.toFixed(2) }} pts</strong>
            </div>
            <div v-if="rowsFor('attention').length" class="csd-pen-rows">
              <div v-for="row in rowsFor('attention')" :key="row.name" class="csd-pen-row">
                <span>{{ rowLabel(row) }}</span>
                <span class="mono">→ {{ (row.penalty ?? 0).toFixed(2) }} pts</span>
              </div>
            </div>
            <p v-else class="csd-pen-none"><i class="pi pi-check-circle" aria-hidden="true"></i>Aucun tablespace en attention</p>
          </div>

          <div class="csd-pen-total">
            <div class="csd-pen-total-row">
              <span>Total pénalités</span>
              <strong>{{ penaltyTotals.total.toFixed(2) }} pts</strong>
            </div>
            <div class="csd-final" :class="status.cls">
              <span class="mono">Score = 100 - {{ penaltyTotals.total.toFixed(2) }}</span>
              <span class="csd-final-right">
                <span class="csd-final-score">{{ score != null ? `${score}%` : '—' }}</span>
                <span class="csd-badge soft" :class="status.cls">{{ status.label }}</span>
              </span>
            </div>
          </div>

          <p class="csd-realtime"><i class="pi pi-info-circle" aria-hidden="true"></i>Ce score est recalculé à chaque actualisation. Les améliorations que vous apportez sont immédiatement visibles.</p>
        </div>

        <div class="csd-distribution">
          <h4>Répartition de vos tablespaces</h4>
          <div class="csd-dist-grid">
            <div class="csd-dist red"><strong>{{ breakdown.critical }}</strong><span>Critiques</span></div>
            <div class="csd-dist orange"><strong>{{ breakdown.monitoring }}</strong><span>Surveillance</span></div>
            <div class="csd-dist yellow"><strong>{{ breakdown.attention }}</strong><span>Attention</span></div>
          </div>
        </div>
      </div>

      <!-- Actions -->
      <div v-else class="csd-pane">
        <h3 class="csd-h3 accent-purple">Que faire selon votre score ?</h3>
        <div class="csd-actions">
          <div class="csd-action green">
            <div class="csd-action-head"><i class="pi pi-check-circle" aria-hidden="true"></i><h4>Score Excellent (80-100)</h4></div>
            <p>Votre gestion de l'espace est optimale ! Continuez la surveillance régulière.</p>
            <ul>
              <li><span class="mark">✓</span>Maintenez les tablespaces &lt; 80%</li>
              <li><span class="mark">✓</span>Vérifiez que l'autoextend est activé partout</li>
              <li><span class="mark">✓</span>Planifiez les extensions futures</li>
            </ul>
          </div>
          <div class="csd-action yellow">
            <div class="csd-action-head"><i class="pi pi-check-circle" aria-hidden="true"></i><h4>Score Bon (60-79)</h4></div>
            <p>Situation stable, mais des optimisations préventives sont recommandées.</p>
            <ul>
              <li><span class="mark">→</span>Identifier les tablespaces &gt;80%</li>
              <li><span class="mark">→</span>Planifier des extensions préventives</li>
              <li><span class="mark">→</span>Surveiller la croissance hebdomadaire</li>
            </ul>
          </div>
          <div class="csd-action orange">
            <div class="csd-action-head"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><h4>Score Attention (40-59)</h4></div>
            <p>Des actions sont nécessaires pour éviter les risques de saturation.</p>
            <ul>
              <li><span class="mark">!</span>Traiter les tablespaces critiques en priorité</li>
              <li><span class="mark">!</span>Vérifier SYSTEM/SYSAUX ≤ 85 % (seuil de surveillance)</li>
              <li><span class="mark">!</span>Appliquer les recommandations SQL</li>
            </ul>
          </div>
          <div class="csd-action red">
            <div class="csd-action-head"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><h4>Score Critique (0-39)</h4></div>
            <p>Action URGENTE requise - risque d'erreur ORA-01653 (tablespace plein) !</p>
            <ul>
              <li><span class="mark">⚠</span>Étendre les tablespaces critiques IMMÉDIATEMENT</li>
              <li><span class="mark">⚠</span>Vérifier SYSTEM/SYSAUX en priorité</li>
              <li><span class="mark">⚠</span>Exécuter les commandes SQL recommandées</li>
            </ul>
            <div class="csd-action-warning">
              <p class="title"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i>Pourquoi c'est critique ?</p>
              <p>Un tablespace plein génère une erreur ORA-01653 qui BLOQUE toutes les transactions. SYSTEM/SYSAUX pleins peuvent rendre Oracle inutilisable.</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Pied (maquette 03 view13-15 : source + licence + Fermer) -->
    <div class="csd-foot">
      <div class="csd-foot-left">
        <span class="csd-source-pill">Vues Oracle standard</span>
        <span class="csd-source-note">Aucune licence Diagnostics/Tuning Pack requise</span>
      </div>
      <button type="button" class="csd-foot-close" @click="visible = false">Fermer</button>
    </div>
    </div>
  </Dialog>
</template>

<style scoped>
.csd-modal{display:flex;flex-direction:column;max-height:min(88vh,920px);background:#fff}
/* Bandeau orange de l'en-tête (rendu propre, hors .p-dialog-header — pattern shell) */
.csd-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-shrink:0;padding:1.15rem 1.5rem;color:#fff;background:linear-gradient(to right,#f97316,#ea580c)}
.csd-head-left{display:flex;align-items:center;gap:.85rem;min-width:0}
.csd-head-icon{display:grid;place-items:center;width:2.5rem;height:2.5rem;flex-shrink:0;background:rgba(255,255,255,.2);border-radius:.5rem;font-size:1.25rem}
.csd-head h2{margin:0;font-size:1.25rem;font-weight:700;color:#fff}
.csd-head p{margin:.15rem 0 0;font-size:.75rem;color:rgba(255,255,255,.92)}
.csd-close{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;flex-shrink:0;border:0;border-radius:.375rem;background:transparent;color:#fff;font-size:1.25rem;cursor:pointer;transition:background .15s}
.csd-close:hover{background:rgba(255,255,255,.2)}
:deep(.cap-score-dialog){border-radius:1rem;box-shadow:0 24px 60px rgba(15,23,42,.22);border:1px solid #e5e7eb}
:deep(.cap-score-dialog .p-dialog-content){padding:0;overflow:hidden;background:#fff}
.csd-tabs{display:grid;grid-template-columns:repeat(3,1fr);background:#f9fafb;border-bottom:1px solid #e5e7eb;padding:0 1.5rem}
.csd-tab{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.875rem 0;appearance:none;border:0;background:transparent;border-bottom:2px solid transparent;margin-bottom:-1px;font-size:.875rem;color:#4b5563;cursor:pointer;transition:all .15s}
.csd-tab:hover{color:#111827}
.csd-tab.active{background:#fff;border-bottom-color:#ea580c;color:#ea580c;font-weight:600}
.csd-body{padding:1.5rem;max-height:65vh;overflow-y:auto}
/* Carte par onglet (maquette : rounded-lg border bg-white shadow p-4 pt-6) */
.csd-pane{display:flex;flex-direction:column;gap:1rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem 1rem 1rem}
.csd-h3{display:flex;align-items:center;gap:.75rem;margin:0 0 .5rem;font-size:1.125rem;font-weight:600;color:#111827}
.csd-h3::before{content:"";width:.25rem;height:1.25rem;border-radius:999px}
.csd-h3.accent-orange::before{background:#f97316}
.csd-h3.accent-green::before{background:#22c55e}
.csd-h3.accent-purple::before{background:#a855f7}
.csd-p{margin:0;font-size:.875rem;color:#374155;line-height:1.6}
.csd-subtitle{margin:.5rem 0 0;font-size:.875rem;font-weight:600;color:#4b5563}
.csd-capped{display:flex;gap:.75rem;padding:1rem;background:#fff7ed;border:1px solid #fdba74;border-radius:.5rem}
.csd-capped>i{color:#f97316;font-size:1rem;margin-top:.125rem;flex-shrink:0}
.csd-capped p{margin:0;font-size:.8125rem;color:#9a3412;line-height:1.55}
.csd-capped-title{font-weight:600!important;color:#7c2d12!important;margin-bottom:.35rem!important}
.csd-capped-names{margin-top:.5rem!important;font-weight:600}
.csd-capped-action{margin-top:.5rem!important;font-weight:500;font-style:italic}
.csd-scale{display:flex;flex-direction:column;gap:.75rem}
.csd-scale-row{display:flex;align-items:flex-start;gap:.75rem;padding:.75rem;border:1px solid;border-radius:.5rem}
.csd-scale-row>i{font-size:1.125rem;margin-top:.125rem}
.csd-scale-body{min-width:0}
.csd-scale-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.15rem}
.csd-scale-head strong{font-size:.875rem}
.csd-scale-body p{margin:0;font-size:.75rem}
.csd-scale-row.green{background:#f0fdf4;border-color:#bbf7d0}.csd-scale-row.green>i{color:#16a34a}.csd-scale-row.green strong{color:#14532d}.csd-scale-row.green p{color:#15803d}
.csd-scale-row.yellow{background:#fefce8;border-color:#fde047}.csd-scale-row.yellow>i{color:#ca8a04}.csd-scale-row.yellow strong{color:#713f12}.csd-scale-row.yellow p{color:#a16207}
.csd-scale-row.orange{background:#fff7ed;border-color:#fed7aa}.csd-scale-row.orange>i{color:#ea580c}.csd-scale-row.orange strong{color:#7c2d12}.csd-scale-row.orange p{color:#c2410c}
.csd-scale-row.red{background:#fef2f2;border-color:#fecaca}.csd-scale-row.red>i{color:#dc2626}.csd-scale-row.red strong{color:#7f1d1d}.csd-scale-row.red p{color:#b91c1c}
.csd-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border-radius:999px;font-size:.6875rem;font-weight:600}
.csd-badge.green{background:#16a34a;color:#fff}
.csd-badge.yellow{background:#ca8a04;color:#fff}
.csd-badge.orange{background:#ea580c;color:#fff}
.csd-badge.red{background:#dc2626;color:#fff}
.csd-badge.slate{background:#94a3b8;color:#fff}
/* Badge pastel du score final (maquette : bg-{c}-50 text-{c}-600 border-{c}-200) */
.csd-badge.soft{background:#f0fdf4;color:#16a34a;border:1px solid #bbf7d0}
.csd-badge.soft.green{background:#f0fdf4;color:#16a34a;border-color:#bbf7d0}
.csd-badge.soft.yellow{background:#fefce8;color:#ca8a04;border-color:#fde047}
.csd-badge.soft.orange{background:#fff7ed;color:#ea580c;border-color:#fed7aa}
.csd-badge.soft.red{background:#fef2f2;color:#dc2626;border-color:#fecaca}
.csd-badge.soft.slate{background:#f8fafc;color:#64748b;border-color:#e2e8f0}
.csd-features{padding:1rem;background:linear-gradient(to right,#fff7ed,#fef2f2);border:1px solid #fed7aa;border-radius:.5rem}
.csd-features h4{margin:0 0 .75rem;font-size:.875rem;font-weight:600;color:#9a3412}
.csd-features ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.5rem}
.csd-features li{display:flex;align-items:flex-start;gap:.5rem;font-size:.8125rem;color:#9a3412}
.csd-features li>i{color:#ea580c;margin-top:.125rem}
.csd-features li.ok{color:#15803d}
.csd-features li.ok>i{color:#16a34a}
.csd-formula{padding:1rem;background:linear-gradient(to right,#eff6ff,#eef2ff);border:1px solid #bfdbfe;border-radius:.5rem}
.csd-formula-label{margin:0 0 .5rem;font-size:.6875rem;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:#1e40af}
.csd-formula-box{margin:0 0 .75rem;padding:.75rem;background:#eff6ff;border:1px solid #93c5fd;border-radius:.375rem;text-align:center;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:1rem;color:#1e3a8a}
.csd-formula-text{margin:0 0 .75rem;font-size:.8125rem;color:#1e40af;line-height:1.55}
.csd-example{padding:.75rem;background:#fff;border:1px solid #bfdbfe;border-radius:.375rem}
.csd-example-title{display:flex;align-items:center;gap:.4rem;margin:0 0 .5rem;font-size:.75rem;font-weight:600;color:#1e40af}
.csd-example-lines{display:flex;flex-direction:column;gap:.35rem;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.75rem;color:#1e40af}
.csd-example-lines strong.red{color:#dc2626}
.csd-example-lines strong.orange{color:#ea580c}
.csd-example-lines strong.green{color:#16a34a}
.csd-example-lines strong.blue{color:#2563eb}
.csd-example-total{padding-top:.5rem;border-top:1px solid #93c5fd;font-weight:600;color:#1e3a8a}
.csd-example-final{font-weight:600;color:#1e3a8a}
.csd-bareme h4{display:flex;align-items:center;gap:.5rem;margin:0 0 .35rem;font-size:.875rem;font-weight:600;color:#111827}
.csd-bareme h4>i{color:#ea580c}
.csd-bareme-formula{margin:0 0 .75rem;font-size:.75rem;color:#6b7280}
.csd-bareme-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem}
.csd-bareme-card{padding:.75rem;background:#fff;border:1px solid;border-radius:.5rem}
.csd-bareme-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.4rem;font-size:.8125rem}
.csd-bareme-card p{margin:0;font-size:.75rem;color:#4b5563}
.csd-bareme-card p.desc{margin-top:.25rem;color:#9ca3af}
.csd-bareme-card.red{border-color:#fecaca}.csd-bareme-card.red .csd-bareme-head{color:#dc2626}
.csd-bareme-card.orange{border-color:#fed7aa}.csd-bareme-card.orange .csd-bareme-head{color:#ea580c}
.csd-bareme-card.yellow{border-color:#fde047}.csd-bareme-card.yellow .csd-bareme-head{color:#ca8a04}
.csd-bareme-card.green{border-color:#bbf7d0}.csd-bareme-card.green .csd-bareme-head{color:#16a34a}
.csd-type-note{display:flex;align-items:flex-start;gap:.4rem;margin:.75rem 0 0;font-size:.75rem;font-style:italic;color:#6b7280}
.csd-type-note>i{color:#2563eb;margin-top:.125rem}
.csd-yours{padding:1rem;background:linear-gradient(to right,#f0fdf4,#ecfdf5);border:1px solid #86efac;border-radius:.5rem}
.csd-yours h4{display:flex;align-items:center;gap:.5rem;margin:0 0 .75rem;font-size:.875rem;font-weight:600;color:#14532d}
.csd-yours h4>i{color:#16a34a}
.csd-pen{padding:.75rem;border:1px solid;border-radius:.5rem;margin-bottom:.75rem}
.csd-pen.red{background:#fef2f2;border-color:#fecaca}
.csd-pen.orange{background:#fff7ed;border-color:#fed7aa}
.csd-pen.yellow{background:#fefce8;border-color:#fde047}
.csd-pen-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.5rem}
.csd-pen-label{display:inline-flex;align-items:center;gap:.4rem;font-size:.8125rem;font-weight:600}
.csd-pen.red .csd-pen-label,.csd-pen.red .csd-pen-head>strong{color:#b91c1c}
.csd-pen.orange .csd-pen-label,.csd-pen.orange .csd-pen-head>strong{color:#c2410c}
.csd-pen.yellow .csd-pen-label,.csd-pen.yellow .csd-pen-head>strong{color:#a16207}
.csd-pen-head>strong{font-size:.8125rem}
.csd-pen-rows{display:flex;flex-direction:column;gap:.3rem;padding-left:1.5rem}
.csd-pen-row{display:flex;align-items:center;justify-content:space-between;gap:.5rem;font-size:.75rem}
.csd-pen.red .csd-pen-row>span:first-child{color:#b91c1c}
.csd-pen.orange .csd-pen-row>span:first-child{color:#c2410c}
.csd-pen.yellow .csd-pen-row>span:first-child{color:#a16207}
.csd-pen-row .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:600}
.csd-pen.red .csd-pen-row .mono{color:#dc2626}
.csd-pen.orange .csd-pen-row .mono{color:#ea580c}
.csd-pen.yellow .csd-pen-row .mono{color:#ca8a04}
.csd-pen-none{display:flex;align-items:center;gap:.4rem;margin:0;padding-left:1.5rem;font-size:.75rem;color:#16a34a}
.csd-pen-total{padding-top:.75rem;border-top:2px solid #86efac}
.csd-pen-total-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:.75rem;font-size:.8125rem}
.csd-pen-total-row span{color:#4b5563;font-weight:600}
.csd-pen-total-row strong{color:#111827}
.csd-final{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.75rem;border:1px solid;border-radius:.5rem}
.csd-final.green{background:#f0fdf4;border-color:#bbf7d0}
.csd-final.yellow{background:#fefce8;border-color:#fde047}
.csd-final.orange{background:#fff7ed;border-color:#fed7aa}
.csd-final.red{background:#fef2f2;border-color:#fecaca}
.csd-final.slate{background:#f8fafc;border-color:#e2e8f0}
.csd-final .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.8125rem;color:#374155}
.csd-final-right{display:flex;align-items:center;gap:.75rem}
.csd-final-score{font-size:1.5rem;font-weight:700}
.csd-final.green .csd-final-score{color:#16a34a}
.csd-final.yellow .csd-final-score{color:#ca8a04}
.csd-final.orange .csd-final-score{color:#ea580c}
.csd-final.red .csd-final-score{color:#dc2626}
.csd-final.slate .csd-final-score{color:#64748b}
.csd-realtime{display:flex;align-items:flex-start;gap:.4rem;margin:0;font-size:.75rem;font-style:italic;color:#6b7280}
.csd-realtime>i{color:#2563eb;margin-top:.125rem}
.csd-distribution{padding:1rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.5rem}
.csd-distribution h4{margin:0 0 .75rem;font-size:.875rem;font-weight:600;color:#111827}
.csd-dist-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem}
.csd-dist{padding:.75rem;background:#fff;border:1px solid;border-radius:.375rem;text-align:center}
.csd-dist strong{display:block;font-size:1.5rem;font-weight:700}
.csd-dist span{font-size:.75rem;color:#6b7280}
.csd-dist.red{border-color:#fecaca}.csd-dist.red strong{color:#dc2626}
.csd-dist.orange{border-color:#fed7aa}.csd-dist.orange strong{color:#ea580c}
.csd-dist.yellow{border-color:#fde047}.csd-dist.yellow strong{color:#ca8a04}
.csd-actions{display:flex;flex-direction:column;gap:1rem}
.csd-action{padding:1rem;border:1px solid;border-radius:.5rem}
.csd-action.green{background:#f0fdf4;border-color:#bbf7d0}
.csd-action.yellow{background:#fefce8;border-color:#fde047}
.csd-action.orange{background:#fff7ed;border-color:#fed7aa}
.csd-action.red{background:#fef2f2;border-color:#fecaca}
.csd-action-head{display:flex;align-items:center;gap:.5rem;margin-bottom:.4rem}
.csd-action-head h4{margin:0;font-size:.875rem;font-weight:700}
.csd-action.green .csd-action-head{color:#14532d}.csd-action.green .csd-action-head>i{color:#16a34a}
.csd-action.yellow .csd-action-head{color:#713f12}.csd-action.yellow .csd-action-head>i{color:#ca8a04}
.csd-action.orange .csd-action-head{color:#7c2d12}.csd-action.orange .csd-action-head>i{color:#ea580c}
.csd-action.red .csd-action-head{color:#7f1d1d}.csd-action.red .csd-action-head>i{color:#dc2626}
.csd-action>p{margin:0 0 .5rem;font-size:.8125rem;line-height:1.55}
.csd-action.green>p{color:#166534}
.csd-action.yellow>p{color:#854d0e}
.csd-action.orange>p{color:#9a3412}
.csd-action.red>p{color:#991b1b}
.csd-action ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.35rem}
.csd-action li{display:flex;align-items:flex-start;gap:.5rem;font-size:.75rem}
.csd-action.green li{color:#15803d}
.csd-action.yellow li{color:#a16207}
.csd-action.orange li{color:#c2410c}
.csd-action.red li{color:#b91c1c}
.csd-action .mark{font-weight:700;flex-shrink:0}
.csd-action-warning{margin-top:.75rem;padding:.75rem;background:#fee2e2;border:1px solid #fca5a5;border-radius:.375rem}
.csd-action-warning .title{display:flex;align-items:center;gap:.4rem;margin:0 0 .35rem;font-size:.75rem;font-weight:600;color:#991b1b}
.csd-action-warning p{margin:0;font-size:.75rem;color:#b91c1c;line-height:1.5}
/* Pied (maquette 03 : bg-gray-50, pill verte + note licence + Fermer) */
.csd-foot{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-shrink:0;padding:1rem 1.5rem;background:#f9fafb;border-top:1px solid #e5e7eb}
.csd-foot-left{display:flex;align-items:center;gap:.5rem;min-width:0}
.csd-source-pill{padding:.25rem .625rem;background:#dcfce7;color:#15803d;border:1px solid #bbf7d0;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.csd-source-note{font-size:.625rem;color:#6b7280}
/* Bouton Fermer du pied (maquette : h-9 px-4 py-2 bg-orange-600 text-white) */
.csd-foot-close{height:2.25rem;padding:0 1rem;flex-shrink:0;border:1px solid #ea580c;border-radius:.375rem;background:#ea580c;color:#fff;font-size:.875rem;font-weight:500;cursor:pointer;transition:background .15s,border-color .15s}
.csd-foot-close:hover{background:#c2410c;border-color:#c2410c}
@media (max-width:640px){
  .csd-bareme-grid{grid-template-columns:1fr}
  .csd-dist-grid{grid-template-columns:1fr}
  .csd-tabs{padding:0 .5rem}
  .csd-foot{flex-direction:column;align-items:stretch}
  .csd-source-note{display:none}
}
</style>
