<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (série10 Page Objets — maquettes
// 10_supervision_view.htm + 10_supervision_view11.htm ; contenu identique
// vérifié par sondes d'existence sur les deux fichiers ; le hover score de
// view11 est porté par le parent, hors périmètre A1).
//
// GAPS documentés (zéro donnée inventée) :
//  1. Extraction maquette : le <body> est réparti sur des lignes >2000 car
//     (truncation Read/Grep en début de ligne) et bash est refusé
//     (permission deny) → textes confirmés par sondes d'existence Grep
//     (oracle : numéro de ligne + correspondance, sans voir le contexte).
//  2. Textes confirmés verbatim (sondes) : h3 bannière « Diagnostic objets » ;
//     h3 carte « Synthèse opérationnelle » ; h3 carte « Synthèse par schéma » ;
//     lignes « Tables sans statistiques » (title « Voir dans l'onglet Tables »),
//     « Statistiques obsolètes (>90j) » (title complet), « Objets invalides »,
//     « Procédures » ; fragments de la section finale « Diagnostics »,
//     « Les objets », « 0 objet(s) INVALID … ».
//  3. Non extractibles → non rendus ou composés (documentés ci-dessous) :
//     - paragraphe de la bannière (ligne 98 au-delà de 2000 car) → message
//       composé depuis payload (pattern SupervisionLocksOverview) ;
//     - 3e ligne de la carte (icône hard-drive) : libellé non extractible →
//       ligne non rendue ;
//     - contenu « Synthèse par schéma » (markup non extractible) → lignes
//       composées = owners distincts de summary[] + Σ object_count ;
//     - section « Diagnostics » (textes « Les objets », « 0 objet(s) INVALID … »
//       non reconstituables mot à mot) → non rendue ;
//     - barre « Chargement des détails par objet » (état transitoire de
//       collecte, chiffres figés 1 % / 500 / 69 573) → non rendue.
//  4. Aucun élément <table> dans la maquette (sonde) → pas de tableau résumé
//     par type ; le résumé est porté par les cartes ci-dessous.
//  5. États vides (hasReal mais 0 ligne) → convention fratrie
//     « Aucune donnée collectée. » ; icônes des lignes « Objets invalides » /
//     « Procédures » composées (pi-exclamation-triangle, pi-code) faute
//     d'extraction de l'icône maquette.
// Anti-fabrication : chiffres = payload uniquement ; « — » si absente.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

/** Nombre fini ou null (absent → non calculable, jamais fabriqué). */
function num(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Cellule : « — » si absente (0 reste « 0 »). */
function cell(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

const tablesStats = computed<Record<string, any> | null>(() => {
  const t = props.payload?.tables_stats
  return t && typeof t === 'object' ? (t as Record<string, any>) : null
})

const statsObsolete = computed<Record<string, any> | null>(() => {
  const s = props.payload?.stats_obsolete
  return s && typeof s === 'object' ? (s as Record<string, any>) : null
})

const invalidObjects = computed<Array<Record<string, any>>>(() => {
  const v = props.payload?.invalid_objects
  return Array.isArray(v) ? v : []
})

const objectCounts = computed<Array<Record<string, any>>>(() => {
  const v = props.payload?.object_counts
  return Array.isArray(v) ? v : []
})

const summaryRows = computed<Array<Record<string, any>>>(() => {
  const v = props.payload?.summary
  return Array.isArray(v) ? v : []
})

/** total d'un type d'objet (object_counts) ; clé absente → null (« — »). */
function countTotal(type: string): number | null {
  const row = objectCounts.value.find(
    (r) => String(r?.object_type ?? '').trim().toUpperCase() === type
  )
  return row ? num(row.total) : null
}

// ——— Bandeau « Diagnostic objets » ————————————————————————————————
// h3 = verbatim maquette ; paragraphe composé (non extractible, cf. gaps).
const invalidCount = computed<number | null>(() =>
  Array.isArray(props.payload?.invalid_objects) ? invalidObjects.value.length : null
)

const banner = computed(() => {
  const inv = invalidCount.value
  if (inv == null) return { tone: 'slate', message: '—' }
  if (inv > 0) {
    return {
      tone: 'warn',
      message: `${inv} objet(s) INVALID dans le périmètre applicatif.`
    }
  }
  return {
    tone: 'good',
    message:
      '0 objet(s) INVALID — aucun objet invalide détecté dans le périmètre applicatif.'
  }
})

// ——— Carte « Synthèse opérationnelle » (lignes maquette verbatim) ——
interface OpRow {
  key: string
  label: string
  icon: string
  value: string
  title: string
  nav: boolean
}

const opRows = computed<OpRow[]>(() => [
  {
    key: 'no-stats',
    label: 'Tables sans statistiques',
    icon: 'pi-table',
    value: cell(num(tablesStats.value?.no_stats)),
    title: "Voir dans l'onglet Tables",
    nav: true
  },
  {
    key: 'obsolete',
    label: 'Statistiques obsolètes (>90j)',
    icon: 'pi-chart-bar',
    value: cell(num(statsObsolete.value?.obsolete)),
    title:
      'Pourcentage de tables applicatives avec données (num_rows > 0) dont les statistiques datent de plus de 90 jours.',
    nav: false
  },
  {
    key: 'invalid',
    label: 'Objets invalides',
    icon: 'pi-exclamation-triangle',
    value: cell(invalidCount.value),
    title: '',
    nav: false
  },
  {
    key: 'procedures',
    label: 'Procédures',
    icon: 'pi-code',
    value: cell(countTotal('PROCEDURE')),
    title: '',
    nav: false
  }
])

// ——— Carte « Synthèse par schéma » ————————————————————————————————
// Markup maquette non extractible → lignes composées (cf. gaps) :
// owners distincts de summary[] + Σ object_count.
// Sous-titre : compteurs schemas{user_schemas, system_schemas} avec le
// format verbatim du contrat (hero KPI #1 : « N utilisateur / M système »).
const schemaTotals = computed<string | null>(() => {
  const s = props.payload?.schemas
  if (!s || typeof s !== 'object') return null
  const usr = num((s as Record<string, any>).user_schemas)
  const sys = num((s as Record<string, any>).system_schemas)
  if (usr == null && sys == null) return null
  return `${usr ?? '—'} utilisateur / ${sys ?? '—'} système`
})

interface SchemaRow {
  owner: string
  count: number | null
}

const schemaRows = computed<SchemaRow[]>(() => {
  const map = new Map<string, number | null>()
  for (const r of summaryRows.value) {
    const owner = String(r?.owner ?? '').trim()
    if (!owner) continue
    const n = num(r?.object_count)
    if (n != null) map.set(owner, (map.get(owner) ?? 0) + n)
    else if (!map.has(owner)) map.set(owner, null)
  }
  return [...map.entries()]
    .map(([owner, count]) => ({ owner, count }))
    .sort((a, b) => a.owner.localeCompare(b.owner))
})
</script>

<template>
  <div class="tab-pane">
    <!-- Collecte absente (convention fratrie) -->
    <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

    <template v-else>
      <!-- Bandeau diagnostic (maquette : p-4 bg-green-50 border-green-300
           border-l-4 + flex items-start gap-3 + icône + h3 + p) -->
      <div class="diag-banner" :class="`t-${banner.tone}`">
        <i
          class="pi"
          :class="banner.tone === 'good' ? 'pi-check-circle' : 'pi-exclamation-triangle'"
          aria-hidden="true"
        ></i>
        <div class="diag-body">
          <h3 class="diag-title">Diagnostic objets</h3>
          <p class="diag-text">{{ banner.message }}</p>
        </div>
      </div>

      <!-- Carte « Synthèse opérationnelle » (heading + lignes verbatim) -->
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-chart-bar" aria-hidden="true"></i>Synthèse opérationnelle</h3>
        </div>
        <div class="op-list">
          <div
            v-for="row in opRows"
            :key="row.key"
            class="op-row"
            :title="row.title || undefined"
          >
            <div class="op-main">
              <i class="pi" :class="row.icon" aria-hidden="true"></i>
              <span class="op-label">{{ row.label }}</span>
              <i v-if="row.nav" class="pi pi-chevron-right op-chevron" aria-hidden="true"></i>
            </div>
            <strong class="op-value">{{ row.value }}</strong>
          </div>
        </div>
        <!-- Ligne 3 maquette (icône hard-drive) : libellé non extractible →
             non rendue (gap documenté en tête de fichier). -->
      </article>

      <!-- Carte « Synthèse par schéma » (heading verbatim ; lignes composées) -->
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-users" aria-hidden="true"></i>Synthèse par schéma</h3>
          <p v-if="schemaTotals" class="card-sub">{{ schemaTotals }}</p>
        </div>
        <div v-if="!schemaRows.length" class="muted">Aucune donnée collectée.</div>
        <div v-else class="op-list">
          <div v-for="s in schemaRows" :key="s.owner" class="op-row">
            <div class="op-main">
              <i class="pi pi-user" aria-hidden="true"></i>
              <span class="op-owner">{{ s.owner }}</span>
            </div>
            <strong class="op-value">{{ cell(s.count) }}</strong>
          </div>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Racine : empilement bannière → cartes (pattern fratrie) */
.tab-pane {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  animation: fadeIn 0.18s ease;
}
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* Bandeau diagnostic (maquette : bg-green-50 + border-l-4 green-300) */
.diag-banner {
  display: flex;
  gap: 0.75rem;
  padding: 1rem;
  border-radius: 0.5rem;
  border-left: 4px solid;
}
.diag-banner.t-good {
  background: #f0fdf4;
  border-color: #86efac;
  color: #166534;
}
.diag-banner.t-warn {
  background: #fffbeb;
  border-color: #fcd34d;
  color: #92400e;
}
.diag-banner.t-slate {
  background: #f8fafc;
  border-color: #cbd5e1;
  color: #475569;
}
.diag-banner > i {
  font-size: 1.1rem;
  margin-top: 0.1rem;
}
.diag-body {
  min-width: 0;
}
.diag-title {
  margin: 0 0 0.25rem;
  font-size: 0.875rem;
  font-weight: 700;
}
.diag-text {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.5;
}

/* Carte (classe canonique — alignée SupervisionJobsOverview.vue) */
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
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}
.card-head h3 i {
  color: #ea580c;
  font-size: 1.05rem;
}
.card-sub {
  margin: 0.35rem 0 0;
  color: #6b7280;
  font-size: 0.84rem;
}

/* Texte discret */
.muted {
  color: #6b7280;
  font-size: 0.85rem;
}

/* Lignes de synthèse (maquette : flex items-center justify-between
   p-2.5 bg-gray-50 rounded-lg + icône + label + valeur) */
.op-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.op-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.625rem;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 0.5rem;
}
.op-main {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
}
.op-main > i {
  color: #6b7280;
  font-size: 0.95rem;
  flex-shrink: 0;
}
.op-label {
  font-size: 0.875rem;
  color: #374151;
  overflow-wrap: anywhere;
}
.op-chevron {
  font-size: 0.7rem;
  color: #9ca3af;
}
.op-value {
  font-size: 0.875rem;
  font-weight: 700;
  color: #111827;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.op-owner {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.85rem;
  color: #111827;
  overflow-wrap: anywhere;
}

@media (max-width: 640px) {
  .content-card {
    padding: 1rem;
  }
}
</style>
