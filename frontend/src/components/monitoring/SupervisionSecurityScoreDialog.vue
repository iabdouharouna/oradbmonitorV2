<script setup lang="ts">
import { computed, ref } from 'vue'
import Dialog from 'primevue/dialog'

// "Comprendre le Score de Sécurité" — Deynao security score modal (3 onglets).
// Pattern reference (read-only): SupervisionObjectsScoreDialog.vue (même patron
// 3 onglets, mêmes classes dlg-* recopiées en scoped autonome).
// Signature parent (SupervisionSecurity.vue) : v-model:visible + :score (number|null).
// Static FR texts follow the maquettes 13_supervision_view12/13/14.htm (modal =
// fin de la ligne 86, >100 Ko sur une seule ligne → bash refusé → probes grep
// ciblés, méthode du lot ; la fenêtre grep ne couvre pas le corps du modal).
// Verified by grep probes (anti-fabrication) :
//   header  : « Comprendre le Score de Sécurité » (3 fichiers),
//             « Système de scoring Oracle professionnel » (ACCENTÉ, 3 fichiers).
//   view12  : « Qu'est-ce que le Score de Sécurité ? », « Échelle
//             d'interprétation », « Points clés », « 80-100 », « 60-79 »,
//             « 40-59 », « 0-39 », « Excellent », « Attention », « Critique »,
//             footnote EXACTE « Aucune licence supplémentaire requise ».
//             ABSENCE vérifiée : « recalculé à chaque actualisation » (view12).
//   view13  : « Comment est calculé le score » (accenté), « Score = Comptes
//             (30) + Audit (25) + MDP (25) + Pouvoir (20) » (EXACT — 1 match),
//             « Exemple de calcul » (suffixe non pinable : « : », « du »,
//             « concret » absents → titre nu conservé), « Barème des
//             composantes », « Calcul détaillé de VOTRE score », « recalculé
//             à chaque actualisation », « FAILED_LOGIN », « UNLIMITED »,
//             « PUBLIC », « mot de passe ». ABSENCES vérifiées :
//             « Aucune licence » (view13) → pas de footnote licence ici.
//   view14  : « Que faire selon votre score » (accenté), « Score Excellent »,
//             « Score Bon », « Score Attention », « Score Critique ».
//             ABSENCES vérifiées : « Aucune licence », « actualisation »
//             (view14) → pas de footnote sur l'onglet Actions.
//             « Pourquoi » présent quelque part dans la ligne 86 (page ou
//             modal, insécable) → aucun bloc « Pourquoi » inventé.
//   Barème rows follow the contract text verbatim (« porter tel quel ») and
//   match backend score_security (details keys : comptes(30), audit(25),
//   mdp(25), pouvoir(20)).
//   The only dynamic part comes from the score prop (score% or "—" when absent).
//   The « Calcul détaillé de VOTRE score » block renders STATIC maquette example
//   values (30/30, 25/25, 25/25, 20/20, 100, 100%) clearly labelled as an
//   illustration — never as the user's real breakdown (no breakdown prop by
//   contract: signature unchanged). Descriptive prose (échelle, points clés,
//   bullets d'actions) is reconstructed « dans la voix Deynao » — voir gaps du
//   rapport A5.

const visible = defineModel<boolean>('visible', { required: true })

const props = defineProps<{
  score: number | null
}>()

const tab = ref<'overview' | 'calculation' | 'actions'>('overview')

// Deynao score bands (mêmes seuils que le hero parent : >=80 / >=60 / >=40).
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
    class="score-dialog security-score-dialog"
    :style="{ width: 'min(1280px, calc(100vw - 2rem))', maxHeight: '85vh' }"
    :breakpoints="{ '1024px': '95vw', '640px': 'calc(100vw - 1rem)' }"
  >
    <div class="dlg-modal">
      <header class="dlg-head">
        <div class="dlg-head-left">
          <div class="dlg-head-icon"><i class="pi pi-wave-pulse" aria-hidden="true"></i></div>
          <div>
            <h2>Comprendre le Score de Sécurité</h2>
            <p>Système de scoring Oracle professionnel</p>
          </div>
        </div>
        <button type="button" class="dlg-close" aria-label="Fermer" @click="visible = false"><i class="pi pi-times" aria-hidden="true"></i></button>
      </header>

    <!-- Score band: score% or "—" when the domain score is absent. -->
    <div class="dlg-score" :class="`t-${tone}`">
      <span class="dlg-score-value">{{ score != null ? `${score}%` : '—' }}</span>
    </div>

    <div class="dlg-tabs" role="tablist" aria-label="Détail du score de sécurité">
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
        <h3 class="dlg-h3 accent-orange">Qu'est-ce que le Score de Sécurité ?</h3>
        <p class="dlg-p">
          Le Score de Sécurité mesure la conformité de votre base Oracle : comptes à
          risque, traçabilité de l'audit, politique de mots de passe et concentration
          de pouvoir auprès des comptes à rôles critiques.
        </p>

        <p class="dlg-subtitle">Échelle d'interprétation</p>
        <div class="dlg-scale">
          <div class="dlg-scale-row green">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            <div class="dlg-scale-body">
              <div class="dlg-scale-head"><strong>80-100</strong><span class="dlg-badge green">Excellent</span></div>
              <p class="dlg-scale-desc">Base sécurisée — comptes, audit et politique MDP conformes</p>
            </div>
          </div>
          <div class="dlg-scale-row yellow">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            <div class="dlg-scale-body">
              <div class="dlg-scale-head"><strong>60-79</strong><span class="dlg-badge yellow">Bon</span></div>
              <p class="dlg-scale-desc">Sécurité correcte — quelques améliorations préventives recommandées</p>
            </div>
          </div>
          <div class="dlg-scale-row orange">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <div class="dlg-scale-body">
              <div class="dlg-scale-head"><strong>40-59</strong><span class="dlg-badge orange">Attention</span></div>
              <p class="dlg-scale-desc">Des écarts de sécurité s'accumulent — action recommandée</p>
            </div>
          </div>
          <div class="dlg-scale-row red">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <div class="dlg-scale-body">
              <div class="dlg-scale-head"><strong>0-39</strong><span class="dlg-badge red">Critique</span></div>
              <p class="dlg-scale-desc">Action urgente — comptes à risque, audit ou politique MDP défaillants</p>
            </div>
          </div>
        </div>

        <div class="dlg-features">
          <h4>Points clés</h4>
          <ul>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Calculé à chaque actualisation depuis votre base Oracle</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>4 composantes pondérées : Comptes (30) + Audit (25) + MDP (25) + Pouvoir (20)</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Mots de passe par défaut et comptes inactifs détectés via DBA_USERS</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Audit Oracle vérifié : audit_trail et audit_sysops (y compris les opérations SYS)</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Politique MDP du profil DEFAULT : complexité, durée de vie, tentatives de connexion</span></li>
            <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Pouvoir élevé : rôles critiques et grants PUBLIC dangereux décomptés</span></li>
          </ul>
        </div>
        <p class="dlg-footnote">Aucune licence supplémentaire requise</p>
      </div>

      <!-- Calcul (maquette view13) -->
      <div v-else-if="tab === 'calculation'" class="dlg-pane">
        <h3 class="dlg-h3 accent-green">Comment est calculé le score ?</h3>

        <div class="dlg-formula">
          <p class="dlg-formula-value">Score = Comptes (30) + Audit (25) + MDP (25) + Pouvoir (20)</p>
          <p class="dlg-formula-note">
            Le score final repose sur quatre composantes indépendantes : comptes sur 30
            points, audit sur 25 points, politique de mots de passe sur 25 points et
            pouvoir élevé sur 20 points. Chaque composante atteint son maximum si les
            conditions du barème sont remplies. Ce score est recalculé à chaque
            actualisation.
          </p>
        </div>

        <div class="dlg-example">
          <p class="dlg-example-title"><i class="pi pi-lightbulb" aria-hidden="true"></i>Exemple de calcul</p>
          <div class="dlg-example-rows">
            <div class="dlg-example-row"><span>Comptes (0 mot de passe par défaut, inactifs ≤ 30%) →</span><strong>30 points</strong></div>
            <div class="dlg-example-row"><span>Audit (complet, SYS audité) →</span><strong>25 points</strong></div>
            <div class="dlg-example-row"><span>MDP (politique active, durées et tentatives limitées) →</span><strong>25 points</strong></div>
            <div class="dlg-example-row"><span>Pouvoir (2 comptes à pouvoir élevé) →</span><strong>20 points</strong></div>
            <div class="dlg-example-row total"><span>Total = 30 + 25 + 25 + 20 =</span><strong>100</strong></div>
            <div class="dlg-example-row"><span>Score final =</span><strong>100%</strong></div>
          </div>
        </div>

        <p class="dlg-subtitle">Barème des composantes</p>
        <div class="dlg-bareme">
          <div class="dlg-bareme-block">
            <div class="dlg-bareme-head"><strong>Comptes</strong><span class="dlg-badge green">30 points</span></div>
            <ul>
              <li>• 30 points − <strong>15 points</strong> par mot de passe par défaut (plancher 0)</li>
              <li>• Comptes inactifs &gt; 30% → <strong>−5 points</strong>, &gt; 50% → <strong>−10 points</strong></li>
            </ul>
            <p class="dlg-bareme-src">DBA_USERS — account_status, expiry_date, lock_date</p>
          </div>
          <div class="dlg-bareme-block">
            <div class="dlg-bareme-head"><strong>Audit</strong><span class="dlg-badge green">25 points</span></div>
            <ul>
              <li>• Audit complet → <strong>25 points</strong>, échecs seuls → <strong>15 points</strong>, aucun → <strong>0 point</strong></li>
              <li>• SYS non audité → <strong>−5 points</strong></li>
            </ul>
            <p class="dlg-bareme-src">audit_trail / audit_sysops — état de l'audit Oracle</p>
          </div>
          <div class="dlg-bareme-block">
            <div class="dlg-bareme-head"><strong>MDP</strong><span class="dlg-badge yellow">25 points</span></div>
            <ul>
              <li>• 25 points − <strong>10 points</strong> si verify_function NULL</li>
              <li>• − <strong>8 points</strong> si PASSWORD_LIFE_TIME UNLIMITED, − <strong>7 points</strong> si FAILED_LOGIN_ATTEMPTS UNLIMITED</li>
            </ul>
            <p class="dlg-bareme-src">DBA_PROFILES — profil DEFAULT (verify_function, life, failed)</p>
          </div>
          <div class="dlg-bareme-block">
            <div class="dlg-bareme-head"><strong>Pouvoir</strong><span class="dlg-badge orange">20 points</span></div>
            <ul>
              <li>• ≤ 2 comptes → <strong>20 points</strong>, 3-5 → <strong>15 points</strong>, 6-10 → <strong>10 points</strong></li>
              <li>• 11-20 → <strong>5 points</strong>, &gt; 20 → <strong>0 point</strong></li>
              <li>• Grants PUBLIC dangereux → <strong>−5 points</strong></li>
            </ul>
            <p class="dlg-bareme-src">DBA_ROLE_PRIVS / DBA_SYS_PRIVS — rôles critiques, PUBLIC</p>
          </div>
        </div>

        <!-- Section statique de la maquette : valeurs d'EXEMPLE (30/30, 25/25,
             25/25, 20/20). Présentée comme l'exemple de la maquette, jamais
             comme les données réelles de l'utilisateur (pas de prop de
             breakdown — signature inchangée). -->
        <div class="dlg-yours">
          <h4><i class="pi pi-bolt" aria-hidden="true"></i>Calcul détaillé de VOTRE score</h4>
          <p class="dlg-yours-note">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            Exemple statique de la maquette — valeurs illustratives, pas vos données réelles.
          </p>
          <div class="dlg-yours-rows">
            <div class="dlg-yours-row"><span>Comptes</span><strong>30/30</strong></div>
            <div class="dlg-yours-row"><span>Audit</span><strong>25/25</strong></div>
            <div class="dlg-yours-row"><span>MDP</span><strong>25/25</strong></div>
            <div class="dlg-yours-row"><span>Pouvoir</span><strong>20/20</strong></div>
            <div class="dlg-yours-row total"><span>Total</span><strong>100</strong></div>
            <div class="dlg-yours-row"><span>Score final</span><strong>100%</strong></div>
          </div>
          <p class="dlg-realtime">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            Ce score est recalculé à chaque actualisation. Les améliorations que vous apportez sont immédiatement visibles.
          </p>
        </div>

        <p class="dlg-footnote">Score recalculé à chaque actualisation</p>
      </div>

      <!-- Actions (maquette view14) — pas de footnote (absences licence /
           actualisation vérifiées), pas de bloc « Pourquoi » (présence
           insécable dans la ligne 86, non inventé) -->
      <div v-else class="dlg-pane">
        <h3 class="dlg-h3 accent-purple">Que faire selon votre score ?</h3>
        <p class="dlg-p">
          Chaque plage de score appelle des actions recommandées pour sécuriser les
          comptes, la traçabilité et la politique de mots de passe de votre base.
        </p>
        <div class="dlg-actions">
          <div class="dlg-action green">
            <div class="dlg-action-head"><i class="pi pi-check-circle" aria-hidden="true"></i><h4>Score Excellent (80-100)</h4></div>
            <p class="dlg-action-desc">Votre base est sécurisée. Maintenez la surveillance régulière.</p>
            <ul class="dlg-action-list">
              <li><i class="pi pi-check" aria-hidden="true"></i>Confirmez l'absence de mots de passe par défaut à chaque actualisation</li>
              <li><i class="pi pi-check" aria-hidden="true"></i>Vérifiez que l'audit reste complet (audit_trail, audit_sysops)</li>
              <li><i class="pi pi-check" aria-hidden="true"></i>Surveillez les nouveaux comptes à pouvoir élevé</li>
            </ul>
          </div>
          <div class="dlg-action yellow">
            <div class="dlg-action-head"><i class="pi pi-check-circle" aria-hidden="true"></i><h4>Score Bon (60-79)</h4></div>
            <p class="dlg-action-desc">Sécurité correcte, des optimisations préventives sont recommandées.</p>
            <ul class="dlg-action-list">
              <li><i class="pi pi-arrow-right" aria-hidden="true"></i>Corrigez les mots de passe par défaut restants (−15 points chacun)</li>
              <li><i class="pi pi-arrow-right" aria-hidden="true"></i>Faites passer les comptes inactifs sous le seuil de 30%</li>
              <li><i class="pi pi-arrow-right" aria-hidden="true"></i>Renforcez la politique MDP du profil DEFAULT</li>
            </ul>
          </div>
          <div class="dlg-action orange">
            <div class="dlg-action-head"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><h4>Score Attention (40-59)</h4></div>
            <p class="dlg-action-desc">Des actions correctives sont nécessaires pour éviter une dégradation.</p>
            <ul class="dlg-action-list">
              <li><i class="pi pi-exclamation-circle" aria-hidden="true"></i>Activez un audit complet (échecs seuls = 15 points au lieu de 25)</li>
              <li><i class="pi pi-exclamation-circle" aria-hidden="true"></i>Traitez mots de passe par défaut et comptes inactifs au-delà de 50%</li>
              <li><i class="pi pi-exclamation-circle" aria-hidden="true"></i>Limitez les comptes à pouvoir élevé et les grants PUBLIC dangereux</li>
            </ul>
          </div>
          <div class="dlg-action red">
            <div class="dlg-action-head"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><h4>Score Critique (0-39)</h4></div>
            <p class="dlg-action-desc">Action URGENTE requise — votre base est exposée !</p>
            <ul class="dlg-action-list">
              <li><i class="pi pi-times-circle" aria-hidden="true"></i>Verrouillez ou forcez la réinitialisation des mots de passe par défaut</li>
              <li><i class="pi pi-times-circle" aria-hidden="true"></i>Activez l'audit complet et auditez les opérations SYS</li>
              <li><i class="pi pi-times-circle" aria-hidden="true"></i>Configurez la politique MDP (complexité, durée de vie, tentatives) et révoquez les grants PUBLIC à risque</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
      <div class="dlg-foot">
        <div class="dlg-foot-left">
          <span class="dlg-source-pill">Sources Standard DBA_</span>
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
:deep(.security-score-dialog){border-radius:1rem;box-shadow:0 24px 60px rgba(15,23,42,.22);border:1px solid #e5e7eb}
:deep(.security-score-dialog .p-dialog-content){padding:0;overflow:hidden}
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
