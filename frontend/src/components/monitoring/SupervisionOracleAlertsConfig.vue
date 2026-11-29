<script setup lang="ts">
// A4 — onglet « Configuration » (maquette12_supervision_view4, ligne 86) :
//  - Carte à bandeau orange-50 : titre « Configuration du module Alertes »,
//    sous-titre « Source : V$DIAG_ALERT_EXT · Instance … » (verbatim).
//  - Paramètres de collecte (libellés verbatim) : Source active,
//    Vue Oracle live (V$DIAG_ALERT_EXT), Chemin alert.log détecté,
//    Supervision ADR globale.
//  - Sous-section « Filtres et seuils par défaut » + badge « lecture seule » :
//    Période défaut, Sévérités générant actions, Événements info filtrés.
//
// Valeurs : payload = { window_hours, alerts[] } uniquement.
//  - Source active = source de collecte du module (contenu contrat)
//    → V$DIAG_ALERT_EXT.
//  - Période défaut dérivée de window_hours → « 24 dernières heures »
//    (verbatim maquette pour 24 h) ; window_hours absent → « — ».
//  - Toute valeur absente du payload → « — ».
//
// GAPS documentés (zéro donnée inventée) :
//  1. Ligne 86 > 2000 car : extraction python impossible (bash restreint aux
//     tâches router ; sous-agents refusés en profondeur ; Read/Grep tronquent
//     à 2000 car) → textes récupérés par sondes Grep ciblées sur la ligne 86
//     (chaque libellé repris est vérifié présent) ; valeurs d'état de la
//     maquette non lisibles au-delà de la troncature → « — ».
//  2. Fin du sous-titre après « Instance » illisible ; instance absente du
//     payload → « — ».
//  3. Élément de droite du bandeau en-tête (justify-between) non lisible →
//     non repris.
//  4. Valeurs d'état de l'export CSV Deynao (Inactif / Non détecté /
//     Résiliente / Critique, Avertissement / info, …) non présentes telles
//     quelles dans la maquette et absentes du payload → non reprises.
// Anti-fabrication : !hasReal → « Aucune donnée collectée. ».
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

/** Textes FR verbatim maquette série12 (sondes Grep) + convention frère. */
const T = {
  title: 'Configuration du module Alertes',
  subPrefix: 'Source : V$DIAG_ALERT_EXT · Instance ',
  noData: 'Aucune donnée collectée.',
  defaultsTitle: 'Filtres et seuils par défaut',
  readonly: 'lecture seule',
  sourceActive: 'Source active',
  sourceValue: 'V$DIAG_ALERT_EXT',
  liveView: 'Vue Oracle live (V$DIAG_ALERT_EXT)',
  alertLog: 'Chemin alert.log détecté',
  adr: 'Supervision ADR globale',
  period: 'Période défaut',
  severities: 'Sévérités générant actions',
  infoFiltered: 'Événements info filtrés',
  none: '—'
} as const

/** Fenêtre de collecte (payload.window_hours) — absente/ invalide → null. */
const windowHours = computed<number | null>(() => {
  const raw = props.payload?.window_hours
  const n = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(n) && n > 0 ? n : null
})

/** « Période défaut » : « N dernières heures » (verbatim si N = 24). */
const periodValue = computed(() =>
  windowHours.value != null ? `${windowHours.value} dernières heures` : T.none)

interface Row {
  label: string
  value: string
}

/** Paramètres de collecte : valeurs non portées par payload → « — ». */
const collectRows: Row[] = [
  { label: T.sourceActive, value: T.sourceValue },
  { label: T.liveView, value: T.none },
  { label: T.alertLog, value: T.none },
  { label: T.adr, value: T.none }
]

/** Filtres et seuils par défaut (lecture seule) : période dérivée, sinon « — ». */
const defaultRows = computed<Row[]>(() => [
  { label: T.period, value: periodValue.value },
  { label: T.severities, value: T.none },
  { label: T.infoFiltered, value: T.none }
])
</script>

<template>
  <div class="tab-pane">
    <article class="content-card pi-card">
      <!-- Carte maquette view4 : bandeau orange-50 + icône réglages -->
      <header class="pi-card-head">
        <div class="pi-icon"><i class="pi pi-cog" aria-hidden="true"></i></div>
        <div class="pi-head-text">
          <h2 class="pi-title">{{ T.title }}</h2>
          <p class="pi-sub">{{ T.subPrefix }}{{ T.none }}</p>
        </div>
      </header>

      <div class="pi-card-body">
        <!-- Collecte absente : convention frère « Aucune donnée collectée. » -->
        <div v-if="!hasReal" class="muted">{{ T.noData }}</div>

        <template v-else>
          <!-- Paramètres de collecte (libellés verbatim maquette) -->
          <dl class="pi-rows">
            <div v-for="r in collectRows" :key="r.label" class="pi-row">
              <dt class="pi-label">{{ r.label }}</dt>
              <dd class="pi-value" :class="{ 'is-none': r.value === T.none }">{{ r.value }}</dd>
            </div>
          </dl>

          <!-- Sous-section défauts (libellé + badge verbatim) -->
          <div class="pi-subhead">
            <h3 class="pi-subtitle">{{ T.defaultsTitle }}</h3>
            <span class="pi-badge">{{ T.readonly }}</span>
          </div>

          <dl class="pi-rows">
            <div v-for="r in defaultRows" :key="r.label" class="pi-row">
              <dt class="pi-label">{{ r.label }}</dt>
              <dd class="pi-value" :class="{ 'is-none': r.value === T.none }">{{ r.value }}</dd>
            </div>
          </dl>
        </template>
      </div>
    </article>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées frères) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.muted { color: #6b7280; font-size: .84rem; }

/* Carte configuration (maquette view4 : bandeau bg-orange-50, bord orange) */
.pi-card { padding: 0; overflow: hidden; border-color: #fed7aa; }
.pi-card-head { display: flex; align-items: flex-start; gap: .75rem; padding: 1rem 1.25rem; background: #fff7ed; border-bottom: 1px solid #fed7aa; }
.pi-icon { flex-shrink: 0; width: 2.5rem; height: 2.5rem; border-radius: .5rem; display: flex; align-items: center; justify-content: center; background: #ffedd5; border: 1px solid #fed7aa; color: #ea580c; }
.pi-icon i { font-size: 1.25rem; }
.pi-head-text { flex: 1; min-width: 0; }
.pi-title { margin: 0; font-size: 1.125rem; font-weight: 600; color: #111827; }
.pi-sub { margin: .25rem 0 0; font-size: .8rem; color: #4b5563; word-break: break-word; }
.pi-card-body { padding: 1.25rem; }

/* Lignes paramètre / valeur (Tailwind → CSS) */
.pi-rows { margin: 0; display: flex; flex-direction: column; gap: .5rem; }
.pi-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .75rem; align-items: center; padding: .625rem .75rem; background: #f9fafb; border: 1px solid #f3f4f6; border-radius: .5rem; }
.pi-label { font-size: .8125rem; font-weight: 500; color: #374151; }
.pi-value { margin: 0; font-size: .8125rem; font-weight: 600; color: #111827; text-align: right; }
.pi-value.is-none { color: #9ca3af; font-weight: 500; }

/* Sous-section « Filtres et seuils par défaut » + badge lecture seule */
.pi-subhead { display: flex; align-items: center; justify-content: space-between; gap: .5rem; flex-wrap: wrap; margin: 1.25rem 0 .625rem; padding-top: 1rem; border-top: 1px solid #f3f4f6; }
.pi-subtitle { margin: 0; font-size: .75rem; font-weight: 600; color: #4b5563; text-transform: uppercase; letter-spacing: .02em; }
.pi-badge { font-size: .625rem; font-weight: 600; padding: .15rem .5rem; border-radius: 999px; background: #fff7ed; border: 1px solid #fed7aa; color: #c2410c; }

@media (max-width: 640px) {
  .pi-row { grid-template-columns: 1fr; gap: .25rem; }
  .pi-value { text-align: left; }
}
</style>
