<script setup lang="ts">
import { computed, ref } from 'vue'
import Dialog from 'primevue/dialog'

// "Comprendre le Score des Alertes" — Deynao alerts score modal (3 onglets).
// Pattern reference (read-only): SupervisionObjectsScoreDialog.vue (même
// structure 3 onglets, mêmes classes dlg-* recopiées en scoped autonome).
//
// Textes FR extraits VERBATIM des maquettes 12_supervision_view12/13/14.htm
// (modal = ligne 106 de chaque capture, >100 Ko sur une seule ligne →
// extraction par scission de ligne contrôlée, puis RESTAURATION intégrale des
// 3 fichiers vérifiée : 110 lignes, « </body></html> » en ligne 110).
//   header : « Comprendre le Score des Alertes », sous-titre EXACT
//            « Vigilance alertes Oracle sur la période » (et non « Système de
//            scoring Oracle professionnel » comme les autres séries).
//   onglets : « Vue d'ensemble » (info) | « Calcul » (calculator) |
//             « Actions » (lightbulb) — grid-cols-3.
//   view12 : « Qu'est-ce que le Score des Alertes ? » (barre orange),
//            intro complète, encadré « Calibration log monotone : »,
//            « Échelle d'interprétation » (80-100% Excellent / 60-79% Bon /
//            40-59% Attention / 0-39% Critique + descripteurs), « Points clés »
//            (5 puces), footer « Sources Standard : V$DIAG_ALERT_EXT ou
//            alert.log » + « Aucune licence Diagnostics Pack requise ».
//   view13 : « Comment est calculé le score ? » (barre verte), encadré
//            « Cause principale de votre score », « Formule de calcul »
//            EXACTE « Score = 100 − Critiques − Warnings − Fréquence −
//            Diversité − Récence » (le mot « Fréquence » est celui de la
//            maquette ; le barème nomme la composante « Volume d'alertes »),
//            « Exemple de calcul réaliste (formule log monotone) : »,
//            « Barème des 5 composantes » (Erreurs critiques -60 /
//            Avertissements -30 / Volume d'alertes -20 / Diversité codes -15 /
//            Récence (< 1 h) -10 + formules), « Calcul détaillé de VOTRE
//            score », footnote « Ce score est recalculé à chaque
//            actualisation, sur la fenêtre 24h. »
//   view14 : « Que faire selon votre score ? » (barre orange), notes
//            « Note : » et « Période : », 4 blocs Score Excellent/Bon/
//            Attention/Critique + « Pourquoi ce niveau demande attention ? ».
// Les deux blocs de valeurs chiffrées (« Cause principale » et « Calcul
// détaillé de VOTRE score ») sont des EXEMPLES STATIQUES de la maquette —
// aucun prop de breakdown n'existe (signature inchangée) — et sont
// explicitement étiquetés comme tels dans le rendu.
// Bandes Deynao identiques au hero parent : >=80 / >=60 / >=40.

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
    class="score-dialog alerts-score-dialog"
    :style="{ width: 'min(1280px, calc(100vw - 2rem))', maxHeight: '85vh' }"
    :breakpoints="{ '1024px': '95vw', '640px': 'calc(100vw - 1rem)' }"
  >
    <div class="dlg-modal">
      <header class="dlg-head">
        <div class="dlg-head-left">
          <div class="dlg-head-icon"><i class="pi pi-wave-pulse" aria-hidden="true"></i></div>
          <div>
            <h2>Comprendre le Score des Alertes</h2>
            <p>Vigilance alertes Oracle sur la période</p>
          </div>
        </div>
        <button type="button" class="dlg-close" aria-label="Fermer" @click="visible = false"><i class="pi pi-times" aria-hidden="true"></i></button>
      </header>

    <!-- Score band: score% or "—" when the domain score is absent. -->
    <div class="dlg-score" :class="`t-${tone}`">
      <span class="dlg-score-value">{{ score != null ? `${score}%` : '—' }}</span>
    </div>

    <div class="dlg-tabs" role="tablist" aria-label="Détail du score des alertes">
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
        <div class="dlg-card">
          <h3 class="dlg-h3 accent-orange">Qu'est-ce que le Score des Alertes ?</h3>
          <p class="dlg-p">
            Le Score des Alertes Deynao évalue la santé du flux d'alertes Oracle observé à partir des
            codes ORA-xxxxx détectés sur la période sélectionnée. Le score (sur 100) pénalise selon
            5 critères : épisodes d'erreurs critiques pondérés par l'ancienneté (-60 max),
            avertissements (-30 max), volume d'alertes (-20 max), diversité des codes (-15 max),
            récence < 1h (-10 max). Un score élevé indique un flux d'alertes stable, avec peu
            d'événements Oracle significatifs. Il ne reflète pas l'ensemble de la santé de la base —
            d'autres vues Deynao couvrent les aspects performance, capacité, sécurité, etc.
          </p>

          <div class="dlg-callout amber">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <p class="dlg-callout-text">
              <strong>Calibration log monotone :</strong> Les composantes Avertissements, Volume et
              Diversité utilisent une fonction logarithmique sur le volume cumulé. Cela garantit la
              MONOTONIE inter-période : plus on observe d'alertes cumulées, plus le score baisse — sans
              saturation prématurée. Sur 30j (qui inclut les 7j et les 24h) on observe forcément plus ou
              autant d'alertes, donc le score 30j ≤ score 7j ≤ score 24h. Indépendant de la période :
              le volume cumulé parle seul.
            </p>
          </div>

          <p class="dlg-subtitle">Échelle d'interprétation</p>
          <div class="dlg-scale">
            <div class="dlg-scale-row green">
              <i class="pi pi-check-circle" aria-hidden="true"></i>
              <div class="dlg-scale-body">
                <div class="dlg-scale-head"><strong>80-100%</strong><span class="dlg-badge green">Excellent</span></div>
                <p class="dlg-scale-desc">Très peu d'alertes, base saine</p>
              </div>
            </div>
            <div class="dlg-scale-row yellow">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
              <div class="dlg-scale-body">
                <div class="dlg-scale-head"><strong>60-79%</strong><span class="dlg-badge yellow">Bon</span></div>
                <p class="dlg-scale-desc">Quelques avertissements, surveillance recommandée</p>
              </div>
            </div>
            <div class="dlg-scale-row orange">
              <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
              <div class="dlg-scale-body">
                <div class="dlg-scale-head"><strong>40-59%</strong><span class="dlg-badge orange">Attention</span></div>
                <p class="dlg-scale-desc">Signaux Oracle significatifs (erreurs ou bruit récurrent), planifier une analyse</p>
              </div>
            </div>
            <div class="dlg-scale-row red">
              <i class="pi pi-times-circle" aria-hidden="true"></i>
              <div class="dlg-scale-body">
                <div class="dlg-scale-head"><strong>0-39%</strong><span class="dlg-badge red">Critique</span></div>
                <p class="dlg-scale-desc">Niveau d'alertes très élevé, action corrective prioritaire</p>
              </div>
            </div>
          </div>

          <div class="dlg-features">
            <h4>Points clés</h4>
            <ul>
              <li><i class="pi pi-check-circle" aria-hidden="true"></i><span>Calculé à chaque actualisation depuis V$DIAG_ALERT_EXT (vue ADR Oracle 11g+)</span></li>
              <li><i class="pi pi-check-circle" aria-hidden="true"></i><span>Fallback automatique sur le fichier alert.log si la vue n'est pas accessible</span></li>
              <li><i class="pi pi-check-circle" aria-hidden="true"></i><span>Classification ORA + DIAG Deynao (70+ codes connus enrichis)</span></li>
              <li><i class="pi pi-check-circle" aria-hidden="true"></i><span>ORA-00600, ORA-07445 et ORA-04031 classés systématiquement critiques</span></li>
              <li class="ok"><i class="pi pi-check-circle" aria-hidden="true"></i><span>Aucune licence supplémentaire requise (pas de Diagnostics Pack)</span></li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Calcul (maquette view13) -->
      <div v-else-if="tab === 'calculation'" class="dlg-pane">
        <div class="dlg-card">
          <h3 class="dlg-h3 accent-green">Comment est calculé le score ?</h3>

          <!-- Bloc DYNAMIQUE de la maquette : valeurs d'EXEMPLE statiques. -->
          <div class="dlg-callout amber">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
            <div class="dlg-callout-body">
              <p class="dlg-callout-title">Cause principale de votre score</p>
              <p class="dlg-callout-text">
                Sur les 3 pts de pénalité totale, Récence (< 1h) contribue pour
                <strong>3 pts (sur 10 max)</strong> — c'est la composante qui pèse le plus.
              </p>
              <p class="dlg-callout-text sep">
                <i class="pi pi-check-circle" aria-hidden="true"></i>
                <strong>Aucune erreur critique sur la période.</strong> Le score est dégradé par du bruit
                récurrent (warnings, fréquence, diversité), pas par des erreurs Oracle graves. La
                surveillance reste recommandée, mais ces signaux n'indiquent pas d'action urgente.
              </p>
              <p class="dlg-static-note">
                <i class="pi pi-info-circle" aria-hidden="true"></i>
                Exemple statique de la maquette — valeurs illustratives, pas vos données réelles.
              </p>
            </div>
          </div>

          <div class="dlg-formula">
            <p class="dlg-formula-label">Formule de calcul</p>
            <p class="dlg-formula-value">Score = 100 − Critiques − Warnings − Fréquence − Diversité − Récence</p>
            <p class="dlg-formula-note">
              Chaque critère apporte une pénalité plafonnée. Les métriques sont collectées via la vue
              Oracle V$DIAG_ALERT_EXT ou le fichier alert.log.
            </p>
            <p class="dlg-formula-important">
              <strong>Important :</strong> La formule s'applique sur la période sélectionnée (24h). Le
              score varie donc selon la fenêtre temporelle choisie dans le filtre.
            </p>
          </div>

          <div class="dlg-example">
            <p class="dlg-example-title"><i class="pi pi-lightbulb" aria-hidden="true"></i>Exemple de calcul réaliste (formule log monotone) :</p>
            <div class="dlg-example-rows">
              <div class="dlg-example-row"><span>Critiques (2 épisodes < 24 h × 1.0 × 15) →</span><strong class="red">-30 pts</strong></div>
              <div class="dlg-example-row"><span>Warnings (log(1+10) × 7 ≈ 16.8) →</span><strong class="orange">-17 pts</strong></div>
              <div class="dlg-example-row"><span>Volume (log(25/10) × 8 ≈ 7.3) →</span><strong class="yellow">-7 pts</strong></div>
              <div class="dlg-example-row"><span>Diversité (8 codes uniques, ≤ 10) →</span><strong class="green">0 pts</strong></div>
              <div class="dlg-example-row"><span>Récence (3 alertes < 1h) →</span><strong class="yellow">-9 pts</strong></div>
              <div class="dlg-example-row total"><span>Pénalité totale = 30 + 17 + 7 + 0 + 9 =</span><strong>63 pts</strong></div>
              <div class="dlg-example-row"><span>Score final = 100 − 63 =</span><strong class="red">37% (Critique)</strong></div>
            </div>
            <p class="dlg-example-doctrine">
              Doctrine log monotone : la pénalité croît avec le volume cumulé, indépendamment de la
              période. Plus de warnings/alertes cumulés = plus de pénalité, toujours. Garantit :
              score 30j ≤ 7j ≤ 24h sur la même base (cumulativité naturelle des observations).
            </p>
          </div>

          <h4 class="dlg-bareme-title"><i class="pi pi-calculator" aria-hidden="true"></i>Barème des 5 composantes</h4>
          <div class="dlg-bareme">
            <div class="dlg-bareme-block red">
              <div class="dlg-bareme-head"><strong><i class="pi pi-times-circle" aria-hidden="true"></i>Erreurs critiques</strong><span class="dlg-badge red">-60 pts</span></div>
              <p class="dlg-bareme-max">Pénalité max: <strong>-60 pts</strong></p>
              <ul>
                <li>• -15 par épisode : occurrences du même code espacées de moins de 60 min = un épisode</li>
                <li>• Pondéré par l'ancienneté de la dernière occurrence : ×1.0 si < 24 h, ×0.5 si 24-72 h, ×0.25 si > 72 h</li>
                <li>• Aucune décote si au moins un épisode a moins de 24 h</li>
                <li>• 1 épisode < 24 h → <strong>-15 pts</strong></li>
                <li>• 4 épisodes < 24 h et plus → <strong>-60 pts</strong></li>
                <li>• 1 épisode > 72 h (seul) → <strong>-4 pts</strong></li>
              </ul>
              <p class="dlg-bareme-note red">Codes majeurs (ex : ORA-00600, ORA-07445) : chaque occurrence au plein poids — severity = CRITICAL, V$DIAG_ALERT_EXT</p>
            </div>

            <div class="dlg-bareme-block orange">
              <div class="dlg-bareme-head"><strong><i class="pi pi-exclamation-triangle" aria-hidden="true"></i>Avertissements</strong><span class="dlg-badge orange">-30 pts</span></div>
              <p class="dlg-bareme-max">Pénalité max: <strong>-30 pts</strong></p>
              <ul>
                <li>• 1 warning → <strong>-5 pts</strong></li>
                <li>• 2 warnings → <strong>-8 pts</strong></li>
                <li>• 3 warnings → <strong>-10 pts</strong></li>
                <li>• 5 warnings → <strong>-13 pts</strong></li>
                <li>• 7 warnings → <strong>-15 pts</strong></li>
                <li>• 11 warnings → <strong>-17 pts</strong></li>
                <li>• 25 warnings → <strong>-23 pts</strong></li>
                <li>• 100 warnings et plus → <strong>-30 pts</strong></li>
              </ul>
              <p class="dlg-bareme-note orange">Formule : min(log(1+N) × 7, 30)</p>
            </div>

            <div class="dlg-bareme-block yellow">
              <div class="dlg-bareme-head"><strong><i class="pi pi-chart-line" aria-hidden="true"></i>Volume d'alertes</strong><span class="dlg-badge yellow">-20 pts</span></div>
              <p class="dlg-bareme-max">Pénalité max: <strong>-20 pts</strong></p>
              <ul>
                <li>• ≤ 10 alertes → <strong>0 pts</strong></li>
                <li>• 15 alertes → <strong>-3 pts</strong></li>
                <li>• 25 alertes → <strong>-7 pts</strong></li>
                <li>• 40 alertes → <strong>-11 pts</strong></li>
                <li>• 50 alertes → <strong>-13 pts</strong></li>
                <li>• 100 alertes → <strong>-18 pts</strong></li>
                <li>• 150 alertes et plus → <strong>-20 pts</strong></li>
              </ul>
              <p class="dlg-bareme-note yellow">Formule : si N > 10, min(log(N/10) × 8, 20)</p>
            </div>

            <div class="dlg-bareme-block blue">
              <div class="dlg-bareme-head"><strong><i class="pi pi-database" aria-hidden="true"></i>Diversité codes</strong><span class="dlg-badge blue">-15 pts</span></div>
              <p class="dlg-bareme-max">Pénalité max: <strong>-15 pts</strong></p>
              <ul>
                <li>• ≤ 10 codes uniques → <strong>0 pts</strong></li>
                <li>• 12 codes uniques → <strong>-3 pts</strong></li>
                <li>• 15 codes uniques → <strong>-6 pts</strong></li>
                <li>• 18 codes uniques → <strong>-9 pts</strong></li>
                <li>• 20 codes uniques → <strong>-10 pts</strong></li>
                <li>• 25 codes uniques → <strong>-14 pts</strong></li>
                <li>• 30 codes uniques et plus → <strong>-15 pts</strong></li>
              </ul>
              <p class="dlg-bareme-note blue">Formule : si N > 10, min(log(N/10) × 15, 15)</p>
            </div>

            <div class="dlg-bareme-block purple">
              <div class="dlg-bareme-head"><strong><i class="pi pi-clock" aria-hidden="true"></i>Récence (< 1 h)</strong><span class="dlg-badge purple">-10 pts</span></div>
              <p class="dlg-bareme-max">Pénalité max: <strong>-10 pts</strong></p>
              <ul>
                <li>• 1 alerte < 1 h → <strong>-3 pts</strong></li>
                <li>• 3 alertes < 1 h → <strong>-9 pts</strong></li>
                <li>• 4 alertes et plus < 1 h → <strong>-10 pts</strong></li>
              </ul>
              <p class="dlg-bareme-note purple">Formule : min(récentes × 3, 10)</p>
            </div>
          </div>

          <!-- Section DYNAMIQUE de la maquette : valeurs d'EXEMPLE statiques.
               Présentées comme l'exemple de la maquette, jamais comme les données
               réelles de l'utilisateur (pas de prop de breakdown — signature
               inchangée). -->
          <div class="dlg-yours">
            <h4><i class="pi pi-bell" aria-hidden="true"></i>Calcul détaillé de VOTRE score</h4>
            <p class="dlg-yours-note">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              Exemple statique de la maquette — valeurs illustratives, pas vos données réelles.
            </p>

            <div class="dlg-yours-cards">
              <div class="dlg-yours-card">
                <div class="dlg-yours-card-head">
                  <span class="left"><i class="pi pi-times-circle" aria-hidden="true"></i><span class="name">Erreurs critiques</span></span>
                  <strong class="pts ok">-0/-60 pts</strong>
                </div>
                <div class="dlg-yours-card-body">
                  <div class="row"><span>• Alertes critiques (KPI Dashboard): <strong>0</strong></span><em>OK</em></div>
                  <p class="cible">Cible : 0 alerte critique sur la période — -15 par épisode (< 60 min d'écart), × 1.0 / 0.5 / 0.25 selon l'ancienneté</p>
                </div>
              </div>

              <div class="dlg-yours-card">
                <div class="dlg-yours-card-head">
                  <span class="left"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><span class="name">Avertissements</span></span>
                  <strong class="pts ok">-0/-30 pts</strong>
                </div>
                <div class="dlg-yours-card-body">
                  <div class="row"><span>• Avertissements (KPI Dashboard): <strong>0</strong></span><em>OK</em></div>
                  <p class="cible">Cible : 0 avertissement (croissance log : 1w=-5, 7w=-15, 25w=-23, 100w=-30 cap)</p>
                </div>
              </div>

              <div class="dlg-yours-card">
                <div class="dlg-yours-card-head">
                  <span class="left"><i class="pi pi-chart-line" aria-hidden="true"></i><span class="name">Volume d'alertes</span></span>
                  <strong class="pts ok">-0/-20 pts</strong>
                </div>
                <div class="dlg-yours-card-body">
                  <div class="row"><span>• Alertes Dashboard (KPI Total alertes): <strong>4</strong></span><em>OK</em></div>
                  <p class="cible">→ 4 ≤ 10 (seuil) → 0 pts</p>
                  <p class="cible">Cible : ≤ 10 alertes (croissance log : 25=-7, 50=-13, 150+=-20 cap)</p>
                </div>
              </div>

              <div class="dlg-yours-card">
                <div class="dlg-yours-card-head">
                  <span class="left"><i class="pi pi-database" aria-hidden="true"></i><span class="name">Diversité codes</span></span>
                  <strong class="pts ok">-0/-15 pts</strong>
                </div>
                <div class="dlg-yours-card-body">
                  <div class="row"><span>• Codes ORA uniques (KPI Dashboard): <strong>1</strong></span><em>OK</em></div>
                  <p class="cible">Cible : ≤ 10 codes uniques (croissance log : 15=-6, 20=-10, 30+=-15 cap)</p>
                </div>
              </div>

              <div class="dlg-yours-card warn">
                <div class="dlg-yours-card-head">
                  <span class="left"><i class="pi pi-clock" aria-hidden="true"></i><span class="name">Récence (< 1 h)</span></span>
                  <strong class="pts warn">-3/-10 pts</strong>
                </div>
                <div class="dlg-yours-card-body">
                  <div class="row"><span>• Pénalité appliquée pour alertes très récentes</span><em class="warn">-3 pts</em></div>
                  <p class="cible">Cible : aucune alerte dans la dernière heure</p>
                </div>
              </div>
            </div>

            <div class="dlg-yours-total">
              <span>Pénalité totale</span>
              <strong>0 + 0 + 0 + 0 + 3 = 3 pts</strong>
            </div>
            <div class="dlg-yours-final">
              <span class="mono">Score final = 100 − 3</span>
              <span class="val">97%</span>
              <span class="dlg-badge green">Excellent</span>
            </div>

            <p class="dlg-realtime">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              Ce score est recalculé à chaque actualisation, sur la fenêtre 24h.
            </p>
          </div>
        </div>
      </div>

      <!-- Actions (maquette view14) -->
      <div v-else class="dlg-pane">
        <div class="dlg-card">
          <h3 class="dlg-h3 accent-orange">Que faire selon votre score ?</h3>

          <div class="dlg-callout blue">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <p class="dlg-callout-text">
              <strong>Note :</strong> Ces recommandations sont des pistes de diagnostic, pas des actions
              à appliquer aveuglément. Chaque environnement a ses contraintes (charge applicative,
              scénarios métier, fenêtres de maintenance). Vérifiez le contexte avant toute intervention.
            </p>
          </div>

          <div class="dlg-callout amber">
            <i class="pi pi-clock" aria-hidden="true"></i>
            <p class="dlg-callout-text">
              <strong>Période :</strong> Le score reflète la fenêtre 24h sélectionnée. Élargir (7 j / 30 j)
              ou restreindre (24 h) peut faire varier la criticité affichée — vérifier les 3 fenêtres
              avant d'arbitrer une action.
            </p>
          </div>

          <div class="dlg-actions">
            <div class="dlg-action green">
              <div class="dlg-action-head"><i class="pi pi-check-circle" aria-hidden="true"></i><h4>Score Excellent (80-100)</h4></div>
              <p class="dlg-action-desc">Très peu d'alertes Oracle. Base saine et stable.</p>
              <ul class="dlg-action-list">
                <li>✓ Maintenir — Conserver la surveillance Deynao</li>
                <li>✓ Auditer — Vérifier périodiquement les nouveaux codes ORA émergents</li>
                <li>✓ Surveiller — Tracer les patterns récurrents même mineurs</li>
              </ul>
            </div>

            <div class="dlg-action yellow">
              <div class="dlg-action-head"><i class="pi pi-chart-line" aria-hidden="true"></i><h4>Score Bon (60-79)</h4></div>
              <p class="dlg-action-desc">Quelques avertissements détectés. Surveillance recommandée.</p>
              <ul class="dlg-action-list">
                <li>→ Recommandé — Analyser les tendances sur 7 jours (vs 24 h)</li>
                <li>→ Recommandé — Identifier les codes ORA récurrents</li>
                <li>→ À auditer — Vérifier l'alert.log brut si un pattern semble suspect</li>
              </ul>
            </div>

            <div class="dlg-action orange">
              <div class="dlg-action-head"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i><h4>Score Attention (40-59)</h4></div>
              <p class="dlg-action-desc">Signaux Oracle significatifs détectés (erreurs critiques OU bruit récurrent). Planifier une analyse selon le contexte.</p>
              <ul class="dlg-action-list">
                <li>! À planifier (si critiques présentes) — Identifier la cause racine des erreurs critiques</li>
                <li>! À planifier (si bruit élevé) — Analyser les patterns de fréquence et codes ORA dominants</li>
                <li>! À auditer d'abord — Distinguer alertes opérationnelles (switch redo, checkpoint) vs réelles erreurs</li>
              </ul>
            </div>

            <div class="dlg-action red">
              <div class="dlg-action-head"><i class="pi pi-times-circle" aria-hidden="true"></i><h4>Score Critique (0-39)</h4></div>
              <p class="dlg-action-desc">Niveau d'alertes très élevé (erreurs critiques OU volume cumulé important). Actions correctives prioritaires.</p>
              <ul class="dlg-action-list">
                <li>◆ Immédiat — Consulter directement le fichier alert.log brut pour qualifier les signaux</li>
                <li>◆ Immédiat (si critiques) — Identifier ORA-00600 / ORA-07445 / ORA-04031 (bugs internes Oracle)</li>
                <li>◆ À planifier — Ouvrir un Service Request Oracle Support si erreurs critiques récurrentes</li>
                <li>◆ À confirmer (si critiques persistants) — Vérifier l'intégrité de l'instance Oracle (corruption, OOM, processus saturés)</li>
              </ul>
              <div class="dlg-why">
                <p class="dlg-why-title"><i class="pi pi-exclamation-triangle" aria-hidden="true"></i>Pourquoi ce niveau demande attention ?</p>
                <p class="dlg-why-text">
                  Les erreurs Oracle critiques (ORA-00600, ORA-07445, ORA-04031...) signalent des
                  problèmes potentiellement graves : corruption de bloc, deadlock, OOM, crash d'instance.
                  Un volume très élevé d'événements non-critiques (bruit) peut aussi indiquer une dérive
                  opérationnelle nécessitant analyse. Le diagnostic précis du contenu alert.log oriente
                  l'action appropriée.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Footer (maquette : badge sources + note licence + Fermer) -->
    <div class="dlg-footer">
      <div class="dlg-footer-left">
        <span class="dlg-src">Sources Standard : V$DIAG_ALERT_EXT ou alert.log</span>
        <span class="dlg-licence">Aucune licence Diagnostics Pack requise</span>
      </div>
      <button type="button" class="dlg-close-btn" @click="visible = false">Fermer</button>
    </div>
      <div class="dlg-foot">
        <div class="dlg-foot-left">
          <span class="dlg-source-pill">Sources Standard : V$DIAG_ALERT_EXT ou alert.log</span>
          <span class="dlg-source-note">Aucune licence Diagnostics Pack requise</span>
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
:deep(.alerts-score-dialog){border-radius:1rem;box-shadow:0 24px 60px rgba(15,23,42,.22);border:1px solid #e5e7eb}
:deep(.alerts-score-dialog .p-dialog-content){padding:0;overflow:hidden;display:flex;flex-direction:column;min-height:0}
.dlg-score,.dlg-tabs,.dlg-footer{flex-shrink:0}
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
.dlg-body{padding:1.5rem;overflow-y:auto;flex:1 1 auto;min-height:0}
.dlg-pane{display:flex;flex-direction:column;gap:1rem}
.dlg-card{display:flex;flex-direction:column;gap:1rem;padding:1rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem}
.dlg-h3{display:flex;align-items:center;gap:.75rem;margin:0;font-size:1.0625rem;font-weight:600;color:#111827}
.dlg-h3::before{content:"";width:.25rem;height:1.25rem;border-radius:999px}
.dlg-h3.accent-orange::before{background:#f97316}
.dlg-h3.accent-green::before{background:#22c55e}
.dlg-p{margin:0;font-size:.875rem;color:#374151;line-height:1.6}
.dlg-subtitle{margin:.25rem 0 0;font-size:.875rem;font-weight:600;color:#4b5563}
/* Encadrés d'information (maquette : amber / blue) */
.dlg-callout{display:flex;align-items:flex-start;gap:.5rem;padding:.75rem;border:1px solid;border-radius:.5rem}
.dlg-callout>i{font-size:.875rem;margin-top:.125rem;flex-shrink:0}
.dlg-callout-body{min-width:0;flex:1}
.dlg-callout-title{margin:0 0 .25rem;font-size:.8125rem;font-weight:600;color:#92400e}
.dlg-callout-text{margin:0;font-size:.75rem;line-height:1.55;color:#78350f}
.dlg-callout-text strong{font-weight:700}
.dlg-callout-text.sep{display:flex;align-items:flex-start;gap:.35rem;margin-top:.5rem;padding-top:.5rem;border-top:1px solid #fde68a;color:#166534}
.dlg-callout-text.sep>i{color:#16a34a;margin-top:.125rem}
.dlg-callout.amber{background:#fffbeb;border-color:#fde68a}
.dlg-callout.amber>i{color:#d97706}
.dlg-callout.blue{background:#eff6ff;border-color:#bfdbfe}
.dlg-callout.blue>i{color:#2563eb}
.dlg-callout.blue .dlg-callout-text{color:#1e40af}
.dlg-static-note{display:flex;align-items:flex-start;gap:.35rem;margin:.5rem 0 0;font-size:.6875rem;font-style:italic;color:#6b7280}
.dlg-static-note>i{color:#2563eb;margin-top:.125rem}
/* Échelle d'interprétation */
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
.dlg-badge{display:inline-flex;align-items:center;padding:.125rem .5rem;border-radius:999px;font-size:.6875rem;font-weight:600;color:#fff;white-space:nowrap}
.dlg-badge.green{background:#16a34a}
.dlg-badge.yellow{background:#eab308}
.dlg-badge.orange{background:#f97316}
.dlg-badge.red{background:#ef4444}
.dlg-badge.blue{background:#3b82f6}
.dlg-badge.purple{background:#a855f7}
/* Points clés */
.dlg-features{padding:1rem;background:linear-gradient(to right,#fff7ed,#fef2f2);border:1px solid #fed7aa;border-radius:.5rem}
.dlg-features h4{margin:0 0 .75rem;font-size:.875rem;font-weight:600;color:#78350f}
.dlg-features ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.5rem}
.dlg-features li{display:flex;align-items:flex-start;gap:.5rem;font-size:.8125rem;color:#9a3412}
.dlg-features li>i{color:#ea580c;margin-top:.125rem}
.dlg-features li.ok{color:#15803d}
.dlg-features li.ok>i{color:#16a34a}
/* Formule */
.dlg-formula{padding:1rem;background:linear-gradient(to right,#eff6ff,#eef2ff);border:1px solid #bfdbfe;border-radius:.5rem}
.dlg-formula-label{margin:0 0 .5rem;font-size:.6875rem;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:#1e40af}
.dlg-formula-value{margin:0;padding:.75rem;background:#fff;border:1px solid #93c5fd;border-radius:.375rem;text-align:center;font-size:.9375rem;font-weight:700;color:#1e3a8a;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dlg-formula-note{margin:.625rem 0 0;font-size:.8125rem;color:#1d4ed8;line-height:1.55}
.dlg-formula-important{margin:.625rem 0 0;padding:.5rem .625rem;background:#dbeafe;border:1px solid #93c5fd;border-radius:.375rem;font-size:.75rem;color:#1e40af}
/* Exemple de calcul */
.dlg-example{padding:.75rem;background:#fff;border:1px solid #bfdbfe;border-radius:.375rem}
.dlg-example-title{display:flex;align-items:center;gap:.4rem;margin:0 0 .5rem;font-size:.75rem;font-weight:600;color:#1e40af}
.dlg-example-rows{display:flex;flex-direction:column;gap:.35rem}
.dlg-example-row{display:flex;align-items:baseline;justify-content:space-between;gap:.75rem;font-size:.75rem;color:#374151;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dlg-example-row strong{color:#111827;white-space:nowrap}
.dlg-example-row strong.red{color:#dc2626}
.dlg-example-row strong.orange{color:#ea580c}
.dlg-example-row strong.yellow{color:#ca8a04}
.dlg-example-row strong.green{color:#16a34a}
.dlg-example-row.total{padding-top:.35rem;border-top:1px dashed #bfdbfe;font-weight:600}
.dlg-example-doctrine{margin:.5rem 0 0;font-size:.625rem;font-style:italic;color:#2563eb;line-height:1.5}
/* Barème des 5 composantes */
.dlg-bareme-title{display:flex;align-items:center;gap:.5rem;margin:0;font-size:.875rem;font-weight:600;color:#111827}
.dlg-bareme-title>i{color:#ea580c}
.dlg-bareme{display:grid;grid-template-columns:repeat(2,1fr);gap:.75rem}
.dlg-bareme-block{padding:.75rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.5rem}
.dlg-bareme-block.red{border-color:#fecaca;background:#fef2f2}
.dlg-bareme-block.orange{border-color:#fed7aa;background:#fff7ed}
.dlg-bareme-block.yellow{border-color:#fde047;background:#fefce8}
.dlg-bareme-block.blue{border-color:#bfdbfe;background:#eff6ff}
.dlg-bareme-block.purple{border-color:#e9d5ff;background:#faf5ff}
.dlg-bareme-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap;margin-bottom:.375rem}
.dlg-bareme-head strong{display:inline-flex;align-items:center;gap:.375rem;font-size:.8125rem;color:#111827}
.dlg-bareme-block.red .dlg-bareme-head strong>i{color:#dc2626}
.dlg-bareme-block.orange .dlg-bareme-head strong>i{color:#ea580c}
.dlg-bareme-block.yellow .dlg-bareme-head strong>i{color:#ca8a04}
.dlg-bareme-block.blue .dlg-bareme-head strong>i{color:#2563eb}
.dlg-bareme-block.purple .dlg-bareme-head strong>i{color:#a855f7}
.dlg-bareme-max{margin:0 0 .375rem;font-size:.75rem;color:#4b5563}
.dlg-bareme-max strong{color:#111827}
.dlg-bareme-block ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.25rem}
.dlg-bareme-block li{font-size:.6875rem;color:#4b5563;line-height:1.45}
.dlg-bareme-block li strong{color:#111827}
.dlg-bareme-note{margin:.5rem 0 0;font-size:.625rem;font-style:italic;line-height:1.45}
.dlg-bareme-note.red{color:#dc2626}
.dlg-bareme-note.orange{color:#ea580c}
.dlg-bareme-note.yellow{color:#ca8a04}
.dlg-bareme-note.blue{color:#2563eb}
.dlg-bareme-note.purple{color:#a855f7}
/* Calcul détaillé de VOTRE score — zone d'exemple statique de la maquette */
.dlg-yours{padding:1rem;background:linear-gradient(to right,#f0fdf4,#ecfdf5);border:1px solid #86efac;border-radius:.5rem}
.dlg-yours h4{display:flex;align-items:center;gap:.5rem;margin:0 0 .5rem;font-size:.875rem;font-weight:600;color:#14532d}
.dlg-yours h4>i{color:#16a34a}
.dlg-yours-note{display:flex;align-items:flex-start;gap:.4rem;margin:0 0 .75rem;font-size:.75rem;font-style:italic;color:#6b7280}
.dlg-yours-note>i{color:#2563eb;margin-top:.125rem}
.dlg-yours-cards{display:flex;flex-direction:column;gap:.5rem}
.dlg-yours-card{border:1px solid #bbf7d0;border-radius:.375rem;overflow:hidden;background:#fff}
.dlg-yours-card.warn{border-color:#fde047}
.dlg-yours-card-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.5rem .625rem;background:#f0fdf4}
.dlg-yours-card.warn .dlg-yours-card-head{background:#fefce8}
.dlg-yours-card-head .left{display:flex;align-items:center;gap:.375rem;min-width:0}
.dlg-yours-card-head .left>i{color:#16a34a;font-size:.8125rem}
.dlg-yours-card.warn .dlg-yours-card-head .left>i{color:#ca8a04}
.dlg-yours-card-head .name{font-size:.8125rem;font-weight:500;color:#111827}
.dlg-yours-card-head .pts{font-size:.8125rem;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.dlg-yours-card-head .pts.ok{color:#16a34a}
.dlg-yours-card-head .pts.warn{color:#ca8a04}
.dlg-yours-card-body{padding:.5rem .625rem;display:flex;flex-direction:column;gap:.25rem}
.dlg-yours-card-body .row{display:flex;align-items:baseline;justify-content:space-between;gap:.5rem;font-size:.75rem;color:#374151}
.dlg-yours-card-body .row em{font-style:normal;font-weight:600;font-size:.6875rem;color:#16a34a}
.dlg-yours-card-body .row em.warn{color:#ca8a04}
.dlg-yours-card-body .cible{margin:0;font-size:.625rem;color:#9ca3af;line-height:1.45}
.dlg-yours-total{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-top:.75rem;padding-top:.625rem;border-top:2px solid #86efac;font-size:.8125rem;color:#374151}
.dlg-yours-total strong{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#111827}
.dlg-yours-final{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-top:.5rem;padding:.625rem;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:.375rem}
.dlg-yours-final .mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.8125rem;color:#374151}
.dlg-yours-final .val{font-size:1.375rem;font-weight:700;color:#16a34a;margin-left:auto}
.dlg-realtime{display:flex;align-items:flex-start;gap:.4rem;margin:.75rem 0 0;font-size:.75rem;font-style:italic;color:#6b7280}
.dlg-realtime>i{color:#2563eb;margin-top:.125rem}
/* Actions */
.dlg-actions{display:flex;flex-direction:column;gap:1rem}
.dlg-action{padding:1rem;border:1px solid;border-radius:.5rem}
.dlg-action.green{background:#f0fdf4;border-color:#bbf7d0}
.dlg-action.yellow{background:#fefce8;border-color:#fde047}
.dlg-action.orange{background:#fff7ed;border-color:#fed7aa}
.dlg-action.red{background:#fef2f2;border-color:#fecaca}
.dlg-action-head{display:flex;align-items:center;gap:.5rem}
.dlg-action-head h4{margin:0;font-size:.875rem;font-weight:700}
.dlg-action-desc{margin:.5rem 0 0;font-size:.75rem;color:#374151;line-height:1.5}
.dlg-action-list{margin:.6rem 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:.4rem}
.dlg-action-list li{display:flex;align-items:flex-start;gap:.5rem;font-size:.75rem;color:#4b5563;line-height:1.5}
.dlg-action.green .dlg-action-list li{color:#15803d}
.dlg-action.yellow .dlg-action-list li{color:#713f12}
.dlg-action.orange .dlg-action-list li{color:#7c2d12}
.dlg-action.red .dlg-action-list li{color:#7f1d1d}
.dlg-action.green .dlg-action-head{color:#14532d}.dlg-action.green .dlg-action-head>i{color:#16a34a}
.dlg-action.yellow .dlg-action-head{color:#713f12}.dlg-action.yellow .dlg-action-head>i{color:#ca8a04}
.dlg-action.orange .dlg-action-head{color:#7c2d12}.dlg-action.orange .dlg-action-head>i{color:#ea580c}
.dlg-action.red .dlg-action-head{color:#7f1d1d}.dlg-action.red .dlg-action-head>i{color:#dc2626}
.dlg-why{margin-top:.75rem;padding:.75rem;background:#fee2e2;border:1px solid #fca5a5;border-radius:.375rem}
.dlg-why-title{display:flex;align-items:center;gap:.4rem;margin:0 0 .375rem;font-size:.75rem;font-weight:600;color:#7f1d1d}
.dlg-why-title>i{color:#dc2626}
.dlg-why-text{margin:0;font-size:.75rem;color:#991b1b;line-height:1.55}
/* Footer */
.dlg-footer{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.875rem 1.5rem;background:#f9fafb;border-top:1px solid #e5e7eb;flex-wrap:wrap}
.dlg-footer-left{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap;min-width:0}
.dlg-src{display:inline-flex;align-items:center;padding:.25rem .625rem;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:999px;font-size:.6875rem;font-weight:500;color:#15803d}
.dlg-licence{font-size:.625rem;color:#6b7280}
.dlg-close-btn{appearance:none;border:0;border-radius:.375rem;background:#ea580c;color:#fff;font:inherit;font-size:.8125rem;font-weight:500;padding:.5rem 1rem;cursor:pointer;transition:background .15s}
.dlg-close-btn:hover{background:#c2410c}
.dlg-close-btn:focus-visible{outline:2px solid #ea580c;outline-offset:2px}
@media (max-width:1023px){
  .dlg-bareme-block:last-child{grid-column:1 / -1}
}
@media (max-width:640px){
  .dlg-tabs{padding:0 .5rem}
  .dlg-bareme{grid-template-columns:1fr}
  .dlg-bareme-block:last-child{grid-column:auto}
  .dlg-body{padding:1rem}
}

/* Pied (maquette : bg-gray-50, pill vert + note licence + Fermer) */
.dlg-foot{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-shrink:0;padding:1rem 1.5rem;background:#f9fafb;border-top:1px solid #e5e7eb}
.dlg-foot-left{display:flex;align-items:center;gap:.5rem;min-width:0;flex-wrap:wrap}
.dlg-source-pill{padding:.25rem .625rem;background:#dcfce7;color:#15803d;border:1px solid #bbf7d0;border-radius:999px;font-size:.75rem;font-weight:500;white-space:nowrap}
.dlg-source-note{font-size:.625rem;color:#6b7280}
.dlg-foot-close{height:2.25rem;padding:0 1rem;flex-shrink:0;border:1px solid #ea580c;border-radius:.375rem;background:#ea580c;color:#fff;font-size:.875rem;font-weight:500;cursor:pointer;transition:background .15s,border-color .15s}
.dlg-foot-close:hover{background:#c2410c;border-color:#c2410c}
</style>
