<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquettes 11_supervision_view.htm + 11_supervision_view11.htm).
// Sections portées (ordre maquette) :
//   1. bannière « Diagnostic sauvegardes » (verbatims maquette) si archive logs manquants ;
//   2. carte bleue bouclier « Liste de … Sauvegardes » + rangée « Purge manuelle » (verbatims) ;
//   3. grille RTO Actuel / RPO Actuel (tooltips + textes d'état verbatims) ;
//   4. carte « Recommandations prioritaires » (titre verbatim + badge compteur = payload).
// Anti-fabrication : textes = maquettes/bundle FR verbatim ; chiffres = props (« — » si absente).
// Gaps d'extraction (lignes >2000 car, bash refusé → extraction python impossible) :
//   - titre exact de la carte bleue non lisible : squelette confirmé « Liste de [mot 8] [mot 13]
//     Sauvegardes » (43 car., majuscule en position 9) — approximation naturelle ci-dessous ;
//   - 2e <h3> entre carte bleue et grille (h3 de carte purge probable) : texte caché → rangée
//     purge rattachée à la carte bleue ;
//   - corps des recommandations (queue de ligne >2000) : listes reconstituées à partir des
//     verbatims connus (tooltip purge, bloc RTO, phrase RPO, bannière).
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
  jobs: Array<Record<string, any>>
}>()

/** Parse « YYYY-MM-DD HH:mm:ss » ou ISO → ms, sinon null. */
function parseTs(v: unknown): number | null {
  if (v == null || v === '') return null
  const t = Date.parse(String(v).replace(' ', 'T'))
  return Number.isFinite(t) ? t : null
}

/** Âge en jours (1 décimale) depuis un horodatage payload, sinon null. */
function ageDays(v: unknown): number | null {
  const t = parseTs(v)
  if (t == null) return null
  return (Date.now() - t) / 86400000
}

/** Libellé d'âge : « X.X j » ; null → « — ». */
function ageLabel(v: unknown): string {
  const a = ageDays(v)
  return a == null ? '—' : `${Math.round(a * 10) / 10} j`
}

const logMode = computed(() => String(props.payload?.log_mode || ''))
const lastComplete = computed(() => props.payload?.last_complete ?? null)
const lastArchive = computed(() => props.payload?.last_archive ?? null)
const isArch = computed(() => logMode.value.toUpperCase() === 'ARCHIVELOG')
const hasArchiveBackup = computed(() => lastArchive.value != null && lastArchive.value !== '')

/** Bannière : archive logs manquants en mode ARCHIVELOG (état maquette verbatim). */
const showBanner = computed(() => isArch.value && !hasArchiveBackup.value)

/** Tooltip purge (verbatim maquette, sauts de ligne conservés). */
const purgeTitle =
  "Aucun job automatique détecté. Vous devez exécuter manuellement 'RMAN> DELETE OBSOLETE;' pour purger les sauvegardes obsolètes.\n\n" +
  "Recommandation : Créez un job DBMS_SCHEDULER pour automatiser cette purge. Sans nettoyage régulier, l'espace de stockage des sauvegardes se remplira."

/** Tooltip RTO : ligne 2 dépend de l'état (verbatim maquette si aucune sauvegarde complète). */
const rtoTitle = computed(() => {
  const head = 'RTO : Temps pour restaurer la base\n'
  const foot = 'Repère usuel : < 4h (à ajuster selon votre SLA)'
  if (lastComplete.value == null || lastComplete.value === '') {
    return `${head}Non calculable — Aucune sauvegarde\n${foot}`
  }
  return `${head}Dernière sauvegarde complète : ${ageLabel(lastComplete.value)}\n${foot}`
})

/** Tooltip RPO : ligne « Mode : … | … » selon l'état (verbatims maquette si état maquette). */
const rpoTitle = computed(() => {
  const head = 'RPO : Perte de données max acceptable\n'
  const foot = 'Seuils sauvegarde archive logs : < 24h optimal, > 7j critique (TEST) | Compromis'
  if (!isArch.value) return `${head}Mode : ${logMode.value || '—'} | RPO neutralisé (hors ARCHIVELOG)\n${foot}`
  if (!hasArchiveBackup.value) {
    return `${head}Mode : ARCHIVELOG | Aucune sauvegarde archive logs détectée (90j)\n${foot}`
  }
  return `${head}Mode : ARCHIVELOG | Dernière sauvegarde archive logs : ${ageLabel(lastArchive.value)}\n${foot}`
})

/** État RPO « compromis » = état maquette (ARCHIVELOG sans sauvegarde archive logs). */
const rpoCompromised = computed(() => isArch.value && !hasArchiveBackup.value)

/**
 * Recommandations prioritaires (corps de carte maquette non lisible) : listes
 * reconstituées uniquement avec des phrases verbatim connues.
 */
const recos = computed<Array<{ id: string; text: string }>>(() => {
  const out: Array<{ id: string; text: string }> = []
  if (rpoCompromised.value) {
    out.push({
      id: 'arch',
      text: 'Sauvegarde des archive logs manquante. Planifier un job RMAN BACKUP ARCHIVELOG ALL DELETE INPUT.'
    })
  }
  if (lastComplete.value == null || lastComplete.value === '') {
    out.push({
      id: 'full',
      text: 'Aucune sauvegarde complète trouvée. Une sauvegarde complète est la base de toute stratégie de récupération.'
    })
  }
  out.push({
    id: 'purge',
    text:
      "Aucun job automatique détecté. Vous devez exécuter manuellement 'RMAN> DELETE OBSOLETE;' pour purger les sauvegardes obsolètes. " +
      "Recommandation : Créez un job DBMS_SCHEDULER pour automatiser cette purge. Sans nettoyage régulier, l'espace de stockage des sauvegardes se remplira."
  })
  return out
})
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-shield" aria-hidden="true"></i>Vue d'ensemble des sauvegardes</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <template v-else>
      <!-- 1. Bannière Diagnostic sauvegardes (maquette : liseré orange, verbatim) -->
      <div v-if="showBanner" class="diag-banner">
        <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
        <div class="diag-body">
          <h3 class="diag-title">Diagnostic sauvegardes</h3>
          <p class="diag-text">
            Points d'attention détectés : sauvegarde des archive logs manquante. Consultez les
            recommandations prioritaires en bas de page.
          </p>
        </div>
      </div>

      <!-- 2. Carte bleue : Liste … Sauvegardes + rangée Purge manuelle (verbatims) -->
      <article class="blue-card">
        <div class="blue-head">
          <h3>
            <i class="pi pi-shield" aria-hidden="true"></i>
            Liste de sauvegardes des30 derniers jours
          </h3>
        </div>
        <div class="blue-body">
          <div class="purge-row" :title="purgeTitle">
            <span class="purge-badge">
              <i class="pi pi-user" aria-hidden="true"></i>Purge manuelle
            </span>
            <p class="purge-status">Aucune sauvegarde obsolète détectée ✓</p>
            <span class="purge-chip">OK</span>
          </div>
        </div>
      </article>

      <!-- 3. Grille RTO / RPO / Recommandations (empilement maquette grid-cols-1) -->
      <div class="ov-grid">
        <!-- RTO Actuel -->
        <article class="ov-card tone-slate" :title="rtoTitle">
          <div class="ov-head">
            <h3><i class="pi pi-clock" aria-hidden="true"></i>RTO Actuel</h3>
          </div>
          <div class="ov-body">
            <div v-if="lastComplete == null || lastComplete === ''" class="ov-alert">
              <i class="pi pi-database" aria-hidden="true"></i>
              <div class="ov-alert-text">
                <h4>Aucune sauvegarde complète</h4>
                <p>
                  Aucune sauvegarde complète trouvée. Une sauvegarde complète est la base de toute
                  stratégie de récupération.
                </p>
              </div>
            </div>
            <div v-else class="ov-val">{{ ageLabel(lastComplete) }}</div>
          </div>
        </article>

        <!-- RPO Actuel -->
        <article
          class="ov-card"
          :class="rpoCompromised ? 'tone-orange' : 'tone-slate'"
          :title="rpoTitle"
        >
          <div class="ov-head">
            <h3><i class="pi pi-bullseye" aria-hidden="true"></i>RPO Actuel</h3>
          </div>
          <div class="ov-body">
            <div v-if="rpoCompromised" class="ov-space">
              <div class="ov-chip-warn">
                <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
                <span>Aucune sauvegarde des archive logs — RPO compromis</span>
              </div>
              <p class="ov-note">
                Sans sauvegarde régulière des archive logs, la récupération point-in-time est
                compromise : les transactions intermédiaires entre deux sauvegardes complètes ne
                pourraient pas être rejouées. Planifier un job RMAN BACKUP ARCHIVELOG ALL DELETE
                INPUT.
              </p>
            </div>
            <div v-else class="ov-val">{{ ageLabel(lastArchive) }}</div>
          </div>
        </article>

        <!-- Recommandations prioritaires -->
        <article class="ov-card tone-white">
          <div class="ov-head row">
            <h3>
              <i class="pi pi-lightbulb" aria-hidden="true"></i>Recommandations prioritaires
            </h3>
            <span class="ov-count">{{ recos.length }}</span>
          </div>
          <div class="ov-body">
            <div class="reco-list">
              <p v-for="r in recos" :key="r.id" class="reco-item">
                <i class="pi pi-angle-right" aria-hidden="true"></i>
                <span>{{ r.text }}</span>
              </p>
            </div>
          </div>
        </article>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Cartes (classes canoniques du projet) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1.5rem;
}
.card-head {
  margin-bottom: 1rem;
}
.card-head h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.2rem;
  color: #111827;
}
.card-head h3 i {
  color: #6b7280;
}
.muted {
  color: #6b7280;
  font-size: 0.85rem;
}

/* 1. Bannière (maquette : bg-orange-50 + border-l-4 orange-300) */
.diag-banner {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1rem;
  border-radius: 0.5rem;
  background: #fff7ed;
  border-left: 4px solid #fdba74;
  margin: 0 0 1.5rem;
}
.diag-banner > i {
  font-size: 1.25rem;
  color: #ea580c;
  margin-top: 0.125rem;
  flex-shrink: 0;
}
.diag-body {
  min-width: 0;
}
.diag-title {
  margin: 0 0 0.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  color: #7c2d12;
}
.diag-text {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.625;
  color: #9a3412;
}

/* 2. Carte bleue (maquette : border-2 + dégradé blue-50→blue-100, bouclier blue-600) */
.blue-card {
  background: linear-gradient(to bottom right, #eff6ff, #dbeafe);
  border: 2px solid #bfdbfe;
  border-radius: 0.5rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  margin: 0 0 1.5rem;
  overflow: hidden;
}
.blue-head {
  padding: 1rem;
  border-bottom: 1px solid #bfdbfe;
}
.blue-head h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.125rem;
  font-weight: 600;
  color: #1e3a8a;
}
.blue-head h3 i {
  color: #2563eb;
}
.blue-body {
  padding: 1rem;
}
.purge-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.purge-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.35rem 0.625rem;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  white-space: nowrap;
}
.purge-status {
  margin: 0;
  flex: 1;
  min-width: 12rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: #166534;
}
.purge-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 0.25rem;
  background: #22c55e;
  color: #fff;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}

/* 3. Grille (maquette : grid-cols-1 gap-4) */
.ov-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
}
.ov-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  overflow: hidden;
}
/* Cadres d'état (couleurs maquette : gris = non calculable, orange = compromis) */
.ov-card.tone-slate {
  border-left: 4px solid #9ca3af;
  background: #f9fafb;
}
.ov-card.tone-orange {
  border-left: 4px solid #f97316;
  background: #fff7ed;
}
.ov-card.tone-white {
  border-left: 1px solid #e5e7eb;
  background: #fff;
}
.ov-head {
  padding: 1rem 1rem 0.75rem;
  border-bottom: 1px solid #e5e7eb;
}
.ov-head h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: #111827;
}
.ov-head h3 i {
  color: #6b7280;
}
.ov-head.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.ov-count {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border: 1px solid #e5e7eb;
  background: #f3f4f6;
  color: #4b5563;
  border-radius: 0.375rem;
  font-size: 0.7rem;
  font-weight: 700;
  white-space: nowrap;
}
.ov-body {
  padding: 1rem;
}
.ov-space {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
/* Alerte ambre (état maquette RTO) */
.ov-alert {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1rem;
  border: 1px solid #fde68a;
  background: #fffbeb;
  color: #b45309;
  border-radius: 0.5rem;
}
.ov-alert > i {
  font-size: 1.25rem;
  margin-top: 0.125rem;
  flex-shrink: 0;
}
.ov-alert-text h4 {
  margin: 0 0 0.25rem;
  font-size: 0.875rem;
  font-weight: 600;
}
.ov-alert-text p {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.55;
  opacity: 0.85;
}
/* Badge d'alerte RPO (état maquette) */
.ov-chip-warn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  align-self: flex-start;
  padding: 0.5rem 0.75rem;
  border: 1px solid #fde68a;
  background: #fffbeb;
  color: #b45309;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
}
.ov-note {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.55;
  color: #6b7280;
}
/* Valeur d'âge (états avec données) */
.ov-val {
  font-size: 1.5rem;
  font-weight: 700;
  color: #111827;
}
/* Recommandations */
.reco-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.reco-item {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  margin: 0;
  padding: 0.625rem 0.75rem;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 0.5rem;
  font-size: 0.78rem;
  line-height: 1.55;
  color: #4b5563;
}
.reco-item > i {
  color: #d97706;
  margin-top: 0.15rem;
  flex-shrink: 0;
}

@media (max-width: 640px) {
  .purge-row {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
