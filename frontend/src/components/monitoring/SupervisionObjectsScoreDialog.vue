<script setup lang="ts">
import { computed, ref } from 'vue'
import Dialog from 'primevue/dialog'

// "Comprendre le Score des Objets" — Deynao objects score modal (3 tabs).
// Pattern reference (read-only): SupervisionJobsScoreDialog.vue (same modal
// 3 onglets, mêmes classes dlg-* recopiées en scoped autonome).
// Static FR texts follow the maquettes 10_supervision_view12/13/14.htm (modal
// = line 99 of each capture, >100 Ko sur une seule ligne → probes grep).
// Verified by grep probes (anti-fabrication) :
//   header  : « Comprendre le Score des Objets », « Système de scoring Oracle
//             professionnel » (ACCENTÉ — contrairement à la série Jobs).
//   view12  : « Qu'est-ce que le Score des Objets ? », « Échelle
//             d'interprétation » (accents), « 80-100 », « 60-79 », « 40-59 »,
//             « 0-39 », « Excellent », « Bon », « Attention », « Critique »,
//             « Points clés », « DBA_OBJECTS », « statistiques », footnote
//             « Aucune licence Diagnostics/Tuning Pack requise ».
//   view13  : « Comment est calculé le score ? » (accenté), « Score = Tables
//             (30) + Index (30) + Invalides (25) + Stats (15) » (EXACT),
//             « Exemple de calcul concret », « Barème des composantes »
//             (accents), « 30 points », « DBA_TABLES », « DBA_INDEXES »,
//             « UNUSABLE », « INVALID », « système », « Objets invalides »,
//             « Calcul détaillé de VOTRE score » (accents), valeurs d'exemple
//             « 30/30 », « 25/25 », « 15/15 », « Total = 30…+…=… », « Score
//             final = …% », « recalculé à chaque actualisation » (accenté).
//             ABSENCES vérifiées : « Formule », « Poids », « Pourquoi »,
//             « 100 points », « 100/100 », « (Excellent) » → non inventés.
//   view14  : « Que faire selon votre score ? », « Score Excellent (80-100) »,
//             « Score Bon », « Score Attention », « Score Critique », « 60-79 »,
//             « Critique », footnote licence. ABSENCE vérifiée : « Pourquoi »
//             → pas de bloc « Pourquoi c'est critique » (contrairement à Jobs).
// Barème rows follow the contract text verbatim (« porter tel quel ») and
// match backend score_objects (details keys : tables(30), indexes(30),
// invalides(25), stats(15)).
// The only dynamic part comes from the score prop (score% or "—" when absent).
// The « Calcul détaillé de VOTRE score » block renders STATIC maquette example
// values (30/30, 30/30, 25/25, 15/15, 100, 100%), clearly labelled as an
// illustration — never as the user's real breakdown (no breakdown prop by
// contract: signature unchanged). Descriptive prose (échelle, points clés,
// bullets d'actions) is reconstructed « dans la voix Deynao » — voir gaps du
// rapport A4.

const visible = defineModel<boolean>('visible', { required: true })

const props = defineProps<{
  score: number | null
}>()

const tab = ref<'overview' | 'calculation' | 'actions'>('overview')

// Deynao score bands (same thresholds as the parent hero: >=80 / >=60 / >=40).
const tone = computed(() => {
  const s = props.score
  if (s == null) return 'slate'
  return s >= 80 ? 'good' : s >= 60 ? 'warn' : s >= 40 ? 'orange' : 'crit'
})
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :closable="true"
    :showHeader="false"
    :dismissable-mask="true"
    :block-scroll="true"
    class="score-dialog objects-score-dialog"
    :style="{ width: 'min(1280px, calc(100vw - 2rem))', maxHeight: '85vh' }"
    :breakpoints="{ '1024px': '95vw', '640px': 'calc(100vw - 1rem)' }"
  >
    <div class="dlg-modal">
      <header class="dlg-head">
        <div class="dlg-head-left">
          <div class="dlg-head-icon"><i class="pi pi-wave-pulse" aria-hidden="true"></i></div>
          <div>
            <h2>Comprendre le Score des Objets</h2>
            <p>Système de scoring Oracle professionnel</p>
          </div>
        </div>
        <button type="button" class="dlg-close" aria-label="Fermer" @click="visible = false"><i class="pi pi-times" aria-hidden="true"></i></button>
      </header>

    <!-- Score band: score% or "—" when the domain score is absent. -->
    <div class="dlg-score" :class="`t-${tone}`">
      <span class="dlg-score-value">{{ score != null ? `${score}%` : '—' }}</span>
    </div>

    <div class="dlg-tabs" role="tablist" aria-label="Détail du score des objets">
      <button type="button" role="tab" :aria-selected="tab === 'overview'" :class="['dlg-tab', { active: tab === 'overview' }]" @click="tab = 'overview'">
        <i class="pi pi-info-circle" aria-hidden="true"></i><span>Vue d'ensemble</span>
      </button>
      <button type="button" role="tab" :aria-selected="tab === 'calculation'" :class="['dlg-tab', { active: tab === 'calculation' }]" @click="tab = 'calculation'">
        <i class="pi pi-calculator" aria-hidden="true"></i><span>Calcul</span>
      </button>
      <button type="button" role="tab" :aria-selected="tab === 'actions'" :class="['dlg-tab', { active: tab === 'actions' }]" @click="tab = 'actions'">
        <i class="pi pi-lightbulb" aria-hidden="true"></i><span>Actions</span>
      </button>
    </div>

    <div class="dlg-body">
      <!-- Vue d'ensemble (maquette view12) -->
      <div v-if="tab === 'overview'" class="dlg-pane">
        <h3 class="dlg-h3 accent-orange">Qu'est-ce que le Score des Objets ?</h3>
        <p class="dlg-p">
          Le Score des Objets mesure la santé du schéma Oracle : tables sans statistiques,
          index inutilisables, objets invalides et statistiques obsolètes.
        </p>

        <p class="dlg-subtitle">Échelle d'interprétation</p>
        <div class="dlg-scale">
          <div class="dlg-scale-row green">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            <div class="dlg-scale-body">
              <div class="dlg-scale-head"><strong>80-100</strong><span class="dlg-badge green">Excellent</span></div>
              <p class="dlg-scale-desc">Schéma sain — tables à jour, index valides, aucun objet invalide</p>
            </div>
          </div>
          <div class="dlg-scale-row yellow">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            <div class="dlg-scale-body">
              <div class="dlg-scale-head"><strong>60-79</strong><span class="dlg-badge yellow">Bon</span></div>
              <p class="dlg-scale-desc">Fonctionnement correct, quelques optimisations préventives recommandées</p>
            </div>
          </div>
          <div class="dlg-scale-row orange">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <div class="dlg-scale-body">
              <div class="dlg-scale-head"><strong>40-59</strong><span class="dlg-badge orange">Attention</span></div>
              <p class="dlg-scale-desc">Des objets invalides ou des statistiques obsolètes s'accumulent</p>
            </div>
          </div>
          <div class="dlg-scale-row red">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <div class="dlg-scale-body">
              <div class="dlg-scale-head"><strong>0-39</strong><span class="dlg-badge red">Critique</span></div>
              <p class="dlg-scale-desc">Action urgente — schéma dégradé, index inutilisables et stats obsolètes</p>
            </div>
          </div>
        </div>

        <div class="dlg-features">
          <h4>Points clés</h4>
          <ul>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Calculé à chaque actualisation depuis votre base Oracle</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>4 composantes pondérées : Tables (30) + Index (30) + Invalides (25) + Stats (15)</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Détection des objets INVALID via DBA_OBJECTS (status ≠ VALID)</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Suivi des tables sans statistiques : DBA_TABLES.last_analyzed NULL</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Index UNUSABLE / INVALID décomptés dans la composante Index</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Aucune licence supplémentaire requise (pas de Diagnostics/Tuning Pack)</span></li>
          </ul>
        </div>
        <p class="dlg-footnote">Aucune licence Diagnostics/Tuning Pack requise</p>
      </div>

      <!-- Calcul (maquette view13) -->
      <div v-else-if="tab === 'calculation'" class="dlg-pane">
        <h3 class="dlg-h3 accent-green">Comment est calculé le score ?</h3>

        <div class="dlg-formula">
          <p class="dlg-formula-value">Score = Tables (30) + Index (30) + Invalides (25) + Stats (15)</p>
          <p class="dlg-formula-note">
            Le score final repose sur quatre composantes indépendantes : tables sur 30 points,
            index sur 30 points, objets invalides sur 25 points et statistiques sur 15 points.
            Chaque composante atteint son maximum si les conditions du barème sont remplies.
            Ce score est recalculé à chaque actualisation.
          </p>
        </div>

        <div class="dlg-example">
          <p class="dlg-example-title"><i class="pi pi-lightbulb" aria-hidden="true"></i>Exemple de calcul concret :</p>
          <div class="dlg-example-rows">
            <div class="dlg-example-row"><span>Tables (0% sans statistiques) →</span><strong>30 points</strong></div>
            <div class="dlg-example-row"><span>Index (0 UNUSABLE, 0 INVALID) →</span><strong>30 points</strong></div>
            <div class="dlg-example-row"><span>Objets invalides (0 applicatif) →</span><strong>25 points</strong></div>
            <div class="dlg-example-row"><span>Statistiques (0% obsolètes) →</span><strong>15 points</strong></div>
            <div class="dlg-example-row total"><span>Total = 30 + 30 + 25 + 15 =</span><strong>100</strong></div>
            <div class="dlg-example-row"><span>Score final =</span><strong>100%</strong></div>
          </div>
        </div>

        <p class="dlg-subtitle">Barème des composantes</p>
        <div class="dlg-bareme">
          <div class="dlg-bareme-block">
            <div class="dlg-bareme-head"><strong>Tables</strong><span class="dlg-badge green">30 points</span></div>
            <ul>
              <li>• 0% sans statistiques → <strong>30 points</strong>, > 30% → <strong>25 points</strong>, > 50% → <strong>20 points</strong></li>
              <li>• > 70% sans statistiques → <strong>15 points</strong></li>
            </ul>
            <p class="dlg-bareme-src">DBA_TABLES — last_analyzed NULL (tables applicatives)</p>
          </div>
          <div class="dlg-bareme-block">
            <div class="dlg-bareme-head"><strong>Index</strong><span class="dlg-badge green">30 points</span></div>
            <ul>
              <li>• 0 index défectueux → <strong>30 points</strong> (maximum de la composante)</li>
              <li>• UNUSABLE : <strong>-10 points</strong> par index, INVALID : <strong>-5 points</strong> par index (minimum 0)</li>
            </ul>
            <p class="dlg-bareme-src">DBA_INDEXES — status UNUSABLE / INVALID</p>
          </div>
          <div class="dlg-bareme-block">
            <div class="dlg-bareme-head"><strong>Objets invalides</strong><span class="dlg-badge yellow">25 points</span></div>
            <ul>
              <li>• 0 → <strong>25 points</strong>, 1-5 → <strong>20 points</strong>, 6-10 → <strong>15 points</strong></li>
              <li>• 11-20 → <strong>10 points</strong>, 21-50 → <strong>5 points</strong>, > 50 → <strong>0 point</strong></li>
            </ul>
            <p class="dlg-bareme-src">DBA_OBJECTS — objets applicatifs (système non comptés)</p>
          </div>
          <div class="dlg-bareme-block">
            <div class="dlg-bareme-head"><strong>Statistiques</strong><span class="dlg-badge orange">15 points</span></div>
            <ul>
              <li>• 0% obsolètes → <strong>15 points</strong>, > 10% → <strong>12 points</strong>, > 30% → <strong>10 points</strong></li>
              <li>• > 50% → <strong>5 points</strong>, > 70% → <strong>0 point</strong></li>
            </ul>
            <p class="dlg-bareme-src">Tables applicatives num_rows > 0 — statistiques > 90 jours</p>
          </div>
        </div>

        <!-- Section DYNAMIQUE de la maquette : valeurs d'EXEMPLE statiques (30/30, 25/25, 15/15).
             Présentées comme l'exemple de la maquette, jamais comme les données réelles
             de l'utilisateur (pas de prop de breakdown — signature inchangée). -->
        <div class="dlg-yours">
          <h4><i class="pi pi-bolt" aria-hidden="true"></i>Calcul détaillé de VOTRE score</h4>
          <p class="dlg-yours-note">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            Exemple statique de la maquette — valeurs illustratives, pas vos données réelles.
          </p>
          <div class="dlg-yours-rows">
            <div class="dlg-yours-row"><span>Tables</span><strong>30/30</strong></div>
            <div class="dlg-yours-row"><span>Index</span><strong>30/30</strong></div>
            <div class="dlg-yours-row"><span>Invalides</span><strong>25/25</strong></div>
            <div class="dlg-yours-row"><span>Stats</span><strong>15/15</strong></div>
            <div class="dlg-yours-row total"><span>Total</span><strong>100</strong></div>
            <div class="dlg-yours-row"><span>Score final</span><strong>100%</strong></div>
          </div>
          <p class="dlg-realtime">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            Ce score est recalculé à chaque actualisation. Les améliorations que vous apportez sont immédiatement visibles.
          </p>
        </div>

        <p class="dlg-footnote">Aucune licence Diagnostics/Tuning Pack requise</p>
      </div>

      <!-- Actions (maquette view14) — pas de bloc « Pourquoi » (absence vérifiée) -->
      <div v-else class="dlg-pane">
        <h3 class="dlg-h3 accent-purple">Que faire selon votre score ?</h3>
        <p class="dlg-p">
          Chaque plage de score appelle des actions recommandées pour sécuriser les objets
          de votre base.
        </p>
        <div class="dlg-actions">
          <div class="dlg-action green">
            <div class="dlg-action-head"><i class="pi pi-check-circle" aria-hidden="true"></i><h4>Score Excellent (80-100)</h4></div>
            <p class="dlg-action-desc">Votre schéma est sain. Maintenez la surveillance régulière.</p>
            <ul class="dlg-action-list">
              <li><i class="pi pi-check" aria-hidden="true"></i>Vérifiez l'absence d'objets INVALID (DBA_OBJECTS)</li>
              <li><i class="pi pi-check" aria-hidden="true"></i>Confirmez qu'aucun index n'est UNUSABLE ou INVALID</li>
              <li><i class="pi pi-check" aria-hidden="true"></i>Suivez les tables sans statistiques à chaque actualisation</li>
            </ul>
          </div>
          <div class="dlg-action yellow">
            <div class="dlg-action-head"><i class="pi pi-check-circle" aria-hidden="true"></i><h4>Score Bon (60-79)</h4></div>
            <p class="dlg-action-desc">Fonctionnement correct, des optimisations préventives sont recommandées.</p>
            <ul class="dlg-action-list">
              <li><i class="pi pi-arrow-right" aria-hidden="true"></i>Collectez les statistiques des tables sans last_analyzed</li>
              <li><i class="pi pi-arrow-right" aria-hidden="true"></i>Reconstruisez les index UNUSABLE détectés</li>
              <li><i class="pi pi-arrow-right" aria-hidden="true"></i>Traitez les objets applicatifs INVALID restants</li>
            </ul>
          </div>
          <div class="dlg-action orange">
            <div class="dlg-action-head"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><h4>Score Attention (40-59)</h4></div>
            <p class="dlg-action-desc">Des actions correctives sont nécessaires pour éviter une dégradation.</p>
            <ul class="dlg-action-list">
              <li><i class="pi pi-exclamation-circle" aria-hidden="true"></i>Résolvez les objets INVALID sans délai (recompilation)</li>
              <li><i class="pi pi-exclamation-circle" aria-hidden="true"></i>Passez sous le seuil de 30% de tables sans statistiques</li>
              <li><i class="pi pi-exclamation-circle" aria-hidden="true"></i>Reconstruisez les index INVALID (-5 points par index)</li>
            </ul>
          </div>
          <div class="dlg-action red">
            <div class="dlg-action-head"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><h4>Score Critique (0-39)</h4></div>
            <p class="dlg-action-desc">Action URGENTE requise — votre schéma est dégradé !</p>
            <ul class="dlg-action-list">
              <li><i class="pi pi-times-circle" aria-hidden="true"></i>Recompilez les objets INVALID en priorité</li>
              <li><i class="pi pi-times-circle" aria-hidden="true"></i>Reconstruisez tous les index UNUSABLE (-10 points par index)</li>
              <li><i class="pi pi-times-circle" aria-hidden="true"></i>Rafraîchissez les statistiques obsolètes (> 90 jours)</li>
            </ul>
          </div>
        </div>
        <p class="dlg-footnote">Aucune licence Diagnostics/Tuning Pack requise</p>
      </div>
    </div>
      <div class="dlg-foot">
        <div class="dlg-foot-left">
          <span class="dlg-source-pill">Vues Oracle standard</span>
          <span class="dlg-source-note">Aucune licence Diagnostics/Tuning Pack requise</span>
        </div>
        <button type="button" class="dlg-foot-close" @click="visible = false">Fermer</button>
      </div>
    </div>
  </Dialog>
</template>

<style scoped>
.dlg-modal{display:flex;flex-direction:column;max-height:min(88vh,920px);background:#fff}
/* Bandeau orange de l'en-tête (hors .p-dialog-header — pattern shell) */
.dlg-head{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-shrink:0;padding:1.15rem 1.5rem;color:#fff;background:linear-gradient(to right,#f97316,#ea580c)}
.dlg-close{display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;flex-shrink:0;border:0;border-radius:.375rem;background:transparent;color:#fff;font-size:1.25rem;cursor:pointer;transition:background .15s}
.dlg-close:hover{background:rgba(255,255,255,.2)}
.dlg-head-left{display:flex;align-items:center;gap:.75rem}
.dlg-head-icon{display:grid;place-items:center;width:2.5rem;height:2.5rem;background:rgba(255,255,255,.2);border-radius:.5rem;font-size:1.25rem}
.dlg-head h2{margin:0;font-size:1.125rem;font-weight:700}
.dlg-head p{margin:.15rem 0 0;font-size:.75rem;color:rgba(255,255,255,.92)}
:deep(.objects-score-dialog){border-radius:1rem;box-shadow:0 24px 60px rgba(15,23,42,.22);border:1px solid #e5e7eb}
:deep(.objects-score-dialog .p-dialog-content){padding:0;overflow:hidden}
.dlg-score{display:flex;align-items:center;justify-content:center;padding:.875rem 1.5rem;background:#f9fafb;border-bottom:1px solid #e5e7eb}
.dlg-score-value{font-size:1.75rem;font-weight:800;line-height:1;color:#64748b}
.dlg-score.t-good .dlg-score-value{color:#16a34a}
.dlg-score.t-warn .dlg-score-value{color:#ca8a04}
.dlg-score.t-orange .dlg-score-value{color:#ea580c}
.dlg-score.t-crit .dlg-score-value{color:#dc2626}
.dlg-score.t-slate .dlg-score-value{color:#64748b}
.dlg-tabs{display:grid;grid-template-columns:repeat(3,1fr);background:#f9fafb;border-bottom:1px solid #e5e7eb;padding:0 1.5rem}
.dlg-tab{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.875rem 0;appearance:none;border:0;background:transparent;border-bottom:2px solid transparent;margin-bottom:-1px;font-size:.875rem;color:#4b5563;cursor:pointer;transition:all .15s}
.dlg-tab:hover{color:#111827}
.dlg-tab.active{background:#fff;border-bottom-color:#ea580c;color:#ea580c;font-weight:600}
.dlg-body{padding:1.5rem;max-height:65vh;overflow-y:auto}
.dlg-pane{display:flex;flex-direction:column;gap:1rem}
.dlg-h3{display:flex;align-items:center;gap:.75rem;margin:0;font-size:1.0625rem;font-weight:600;color:#111827}
.dlg-h3::before{content:"";width:.25rem;height:1.25rem;border-radius:999px}
.dlg-h3.accent-orange::before{background:#f97316}
.dlg-h3.accent-green::before{background:#22c55e}
.dlg-h3.accent-purple::before{background:#a855f7}
.dlg-p{margin:0;font-size:.875rem;color:#374155;line-height:1.6}
.dlg-subtitle{margin:.5rem 0 0;font-size:.875rem;font-weight:600;color:#4b5563}
.dlg-scale{display:flex;flex-direction:column;gap:.75rem}
.dlg-scale-row{display:flex;align-items:flex-start;gap:.75rem;padding:.75rem;border:1px solid;border-radius:.5rem}
.dlg-scale-row>i{font-size:1.125rem;margin-top:.125rem}
.dlg-scale-body{min-width:0}
.dlg-scale-head{display:flex;align-items:center;gap:.5rem}
.dlg-scale-head strong{font-size:.875rem}
.dlg-scale-desc{margin:.3rem 0 0;font-size:.75rem;color:#4b5563;line-height:1.5}
.dlg-scale-row.green{background:#f0fdf4;border-color:#bbf7d0}.dlg-scale-row.green>i{color:#16a34a}.dlg-scale-row.green strong{color:#14532d}
.dlg-scale-row.yellow{background:#fefce8;border-color:#fde047}.dlg-scale-row.yellow>i{color:#ca8a04}.dlg-scale-row.yellow strong{color:#713f12}
.dlg-scale-row.orange{background:#fff7ed;border-color:#fed7aa}.dlg-scale-row.orange>i{color:#ea580c}.dlg-scale-row.orange strong{color:#7c2d12}
.dlg-scale-row.red{background:#fef2f2;border-color:#fecaca}.dlg-scale-row.red>i{color:#dc2626}.dlg-scale-row.red strong{color:#7f1d1d}
.dlg-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border-radius:999px;font-size:.6875rem;font-weight:600;color:#fff}
.dlg-badge.green{background:#16a34a}
.dlg-badge.yellow{background:#eab308}
.dlg-badge.orange{background:#f97316}
.dlg-badge.red{background:#ef4444}
.dlg-features{padding:1rem;background:linear-gradient(to right,#fff7ed,#fef2f2);border:1px solid #fed7aa;border-radius:.5rem}
.dlg-features h4{margin:0 0 .75rem;font-size:.875rem;font-weight:600;color:#78350f}
.dlg-features ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.5rem}
.dlg-features li{display:flex;align-items:flex-start;gap:.5rem;font-size:.8125rem;color:#9a3412}
.dlg-features li>i{color:#ea580c;margin-top:.125rem}
.dlg-features li.ok{color:#15803d}
.dlg-features li.ok>i{color:#16a34a}
.dlg-formula{padding:1rem;background:linear-gradient(to right,#eff6ff,#eef2ff);border:1px solid #bfdbfe;border-radius:.5rem}
.dlg-formula-value{margin:0;font-size:1rem;font-weight:700;color:#1e3a8a;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dlg-formula-note{margin:.5rem 0 0;font-size:.75rem;color:#4b5563;line-height:1.5}
.dlg-example{padding:.75rem;background:#fff;border:1px solid #bfdbfe;border-radius:.375rem}
.dlg-example-title{display:flex;align-items:center;gap:.4rem;margin:0 0 .5rem;font-size:.75rem;font-weight:600;color:#1e40af}
.dlg-example-rows{display:flex;flex-direction:column;gap:.35rem}
.dlg-example-row{display:flex;align-items:baseline;justify-content:space-between;gap:.75rem;font-size:.75rem;color:#374155}
.dlg-example-row strong{color:#111827;white-space:nowrap}
.dlg-example-row.total{padding-top:.35rem;border-top:1px dashed #bfdbfe;font-weight:600}
.dlg-bareme{display:flex;flex-direction:column;gap:.75rem}
.dlg-bareme-block{padding:.75rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.5rem}
.dlg-bareme-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap;margin-bottom:.5rem}
.dlg-bareme-head strong{font-size:.8125rem;color:#111827}
.dlg-bareme-block ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.3rem}
.dlg-bareme-block li{font-size:.75rem;color:#4b5563}
.dlg-bareme-block li strong{color:#111827}
.dlg-bareme-src{margin:.5rem 0 0;font-size:.6875rem;color:#9ca3af;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dlg-footnote{margin:.25rem 0 0;font-size:.6875rem;color:#9ca3af;text-align:center}
/* Calcul detaille de VOTRE score — zone d'exemple statique de la maquette */
.dlg-yours{padding:1rem;background:linear-gradient(to right,#f0fdf4,#ecfdf5);border:1px solid #86efac;border-radius:.5rem}
.dlg-yours h4{display:flex;align-items:center;gap:.5rem;margin:0 0 .5rem;font-size:.875rem;font-weight:600;color:#14532d}
.dlg-yours h4>i{color:#16a34a}
.dlg-yours-note{display:flex;align-items:flex-start;gap:.4rem;margin:0 0 .75rem;font-size:.75rem;font-style:italic;color:#6b7280}
.dlg-yours-note>i{color:#2563eb;margin-top:.125rem}
.dlg-yours-rows{display:flex;flex-direction:column;gap:.4rem;padding:.75rem;background:#fff;border:1px solid #bbf7d0;border-radius:.375rem}
.dlg-yours-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;font-size:.8125rem}
.dlg-yours-row span{color:#374155}
.dlg-yours-row strong{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#16a34a}
.dlg-yours-row.total{padding-top:.4rem;border-top:1px dashed #bbf7d0;font-weight:600}
.dlg-realtime{display:flex;align-items:flex-start;gap:.4rem;margin:.75rem 0 0;font-size:.75rem;font-style:italic;color:#6b7280}
.dlg-realtime>i{color:#2563eb;margin-top:.125rem}
.dlg-actions{display:flex;flex-direction:column;gap:1rem}
.dlg-action{padding:1rem;border:1px solid;border-radius:.5rem}
.dlg-action.green{background:#f0fdf4;border-color:#bbf7d0}
.dlg-action.yellow{background:#fefce8;border-color:#fde047}
.dlg-action.orange{background:#fff7ed;border-color:#fed7aa}
.dlg-action.red{background:#fef2f2;border-color:#fecaca}
.dlg-action-head{display:flex;align-items:center;gap:.5rem}
.dlg-action-head h4{margin:0;font-size:.875rem;font-weight:700}
.dlg-action-desc{margin:.5rem 0 0;font-size:.75rem;color:#374155;line-height:1.5}
.dlg-action-list{margin:.6rem 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.4rem}
.dlg-action-list li{display:flex;align-items:flex-start;gap:.5rem;font-size:.75rem;color:#4b5563;line-height:1.5}
.dlg-action-list li>i{margin-top:.15rem;font-size:.7rem;flex-shrink:0}
.dlg-action.green .dlg-action-list li>i{color:#16a34a}
.dlg-action.yellow .dlg-action-list li>i{color:#ca8a04}
.dlg-action.orange .dlg-action-list li>i{color:#ea580c}
.dlg-action.red .dlg-action-list li>i{color:#dc2626}
.dlg-action.green .dlg-action-head{color:#14532d}.dlg-action.green .dlg-action-head>i{color:#16a34a}
.dlg-action.yellow .dlg-action-head{color:#713f12}.dlg-action.yellow .dlg-action-head>i{color:#ca8a04}
.dlg-action.orange .dlg-action-head{color:#7c2d12}.dlg-action.orange .dlg-action-head>i{color:#ea580c}
.dlg-action.red .dlg-action-head{color:#7f1d1d}.dlg-action.red .dlg-action-head>i{color:#dc2626}
@media (max-width:640px){
  .dlg-tabs{padding:0 .5rem}
}

/* Pied (maquette : bg-gray-50, pill vert + note licence + Fermer) */
.dlg-foot{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-shrink:0;padding:1rem 1.5rem;background:#f9fafb;border-top:1px solid #e5e7eb}
.dlg-foot-left{display:flex;align-items:center;gap:.5rem;min-width:0;flex-wrap:wrap}
.dlg-source-pill{padding:.25rem .625rem;background:#dcfce7;color:#15803d;border:1px solid #bbf7d0;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.dlg-source-note{font-size:.625rem;color:#6b7280}
.dlg-foot-close{height:2.25rem;padding:0 1rem;flex-shrink:0;border:1px solid #ea580c;border-radius:.375rem;background:#ea580c;color:#fff;font-size:.875rem;font-weight:500;cursor:pointer;transition:background .15s,border-color .15s}
.dlg-foot-close:hover{background:#c2410c;border-color:#c2410c}
</style>
