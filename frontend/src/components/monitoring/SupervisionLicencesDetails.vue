<script setup lang="ts">
// A3 — onglet « Détails techniques » (maquette 14_supervision_view3 — parité Deynao, série14).
//
// GAPS documentés (zéro donnée inventée) :
//  1. Extraction maquette : le <body> de view3 tient dans une ligne >2000 car (truncation
//     Read/Grep en début de ligne) et bash est refusé (permission deny) → sondes ciblées
//     grep à ancrage regex. Textes extraits verbatim :
//       - bandeau pane : « Preuves techniques brutes » (gras) + « — Données collectées
//         depuis les vues Oracle (DBA_REGISTRY, DBA_FEATURE_USAGE_STATISTICS, V$OSSTAT,
//         V$PARAMETER). Interprétation contractuelle non couverte par oradbmon. »
//       - titre carte : « Fonctionnalités avec usage observé » (icône maquette
//         lucide chart-column → pi-chart-bar ; pas de badge de compteur dans le h3)
//       - sous-titre : « DBA_FEATURE_USAGE_STATISTICS — usage technique détecté »
//       - note <p> : « Fonctionnalités Oracle marquées "currently_used = TRUE". Seules
//         celles marquées "À vérifier" sont pertinentes pour la vérification contractuelle. »
//       - en-têtes <th> (séquence vérifiée) : « Fonctionnalité », « Usages »,
//         « Dernier échantillonnage », « Licence »
//       - cellules badge <div> : « À vérifier » / « N/A »
//  2. Colonnes « Premier usage » / « Dernier usage » : absentes de la maquette (qui n'expose
//     que « Dernier échantillonnage ») mais exigées par le contrat A3 (« dates ») et par la
//     couverture payload (first_usage_date / last_usage_date) ; libellés repris de l'export
//     produit (exports/Deynao_Licensing_FREE_*.csv : « Premier usage » / « Dernier usage »).
//  3. Cartes sœurs hors périmètre A3 (aucun payload) : « Composants installés »
//     (DBA_REGISTRY) et cartes V$OSSTAT / V$PARAMETER — non rendues.
//  4. Badge « Licence » : mapping déduit de la note maquette (currently_used = TRUE →
//     « À vérifier », sinon « N/A ») ; champ absent → « — ».
//  5. <p> de la note : classe Tailwind exacte non extraite (ligne >2000 car) → style sobre
//     muted (texte strictement verbatim).
//  6. États : !hasReal → « Aucune donnée collectée. » (contrat) ; collecte OK mais
//     features vide → « Aucune donnée collectée. » (convention fratrie majoritaire).
// Tri parité collecteur (licenses.py) : currently_used DESC (TRUE d'abord),
// detected_usages DESC, name ASC.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  features: Array<Record<string, any>>
}>()

/** Cellule texte : « — » si absente (0 reste « 0 »). */
function cell(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

/** Badge Licence : TRUE → « À vérifier », FALSE → « N/A », absent → « — ». */
function licenceBadge(f: Record<string, any>): { label: string; tone: string } {
  const raw = String(f?.currently_used ?? '').trim().toUpperCase()
  if (raw === '') return { label: '—', tone: 'muted-b' }
  if (raw === 'TRUE') return { label: 'À vérifier', tone: 'warn' }
  return { label: 'N/A', tone: 'muted-b' }
}

interface FeatureRow {
  name: string
  detected: string
  firstUsage: string
  lastUsage: string
  lastSample: string
  licence: { label: string; tone: string }
  usedRank: number
  detectedNum: number
}

/** Lignes triées comme le collecteur : TRUE d'abord, usages DESC, nom ASC. */
const rows = computed<FeatureRow[]>(() => {
  const list = Array.isArray(props.features) ? props.features : []
  return list
    .map((f) => {
      const raw = String(f?.currently_used ?? '').trim().toUpperCase()
      const n = f?.detected_usages == null || f.detected_usages === '' ? NaN : Number(f.detected_usages)
      return {
        name: cell(f?.name),
        detected: cell(f?.detected_usages),
        firstUsage: cell(f?.first_usage_date),
        lastUsage: cell(f?.last_usage_date),
        lastSample: cell(f?.last_sample_date),
        licence: licenceBadge(f),
        usedRank: raw === 'TRUE' ? 2 : raw === 'FALSE' ? 1 : 0,
        detectedNum: Number.isFinite(n) ? n : -1
      }
    })
    .sort(
      (a, b) =>
        b.usedRank - a.usedRank ||
        b.detectedNum - a.detectedNum ||
        a.name.localeCompare(b.name, 'fr')
    )
})
</script>

<template>
  <div class="tab-pane">
    <!-- Collecte absente (contrat A3) -->
    <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

    <template v-else>
      <!-- Bandeau verbatim maquette view3 (pane) -->
      <div class="ld-banner">
        <p>
          <strong>Preuves techniques brutes</strong> — Données collectées depuis les vues
          Oracle (DBA_REGISTRY, DBA_FEATURE_USAGE_STATISTICS, V$OSSTAT, V$PARAMETER).
          Interprétation contractuelle non couverte par oradbmon.
        </p>
      </div>

      <article class="content-card">
        <div class="ld-head">
          <h3>
            <i class="pi pi-chart-bar" aria-hidden="true"></i>Fonctionnalités avec usage observé
            <span class="ld-sub">DBA_FEATURE_USAGE_STATISTICS — usage technique détecté</span>
          </h3>
        </div>

        <div class="ld-body">
          <!-- Note verbatim maquette (avant le tableau) -->
          <p class="ld-note">
            Fonctionnalités Oracle marquées "currently_used = TRUE". Seules celles marquées
            "À vérifier" sont pertinentes pour la vérification contractuelle.
          </p>

          <!-- Collecte OK mais payload vide (convention fratrie) -->
          <div v-if="!rows.length" class="muted">Aucune donnée collectée.</div>

          <div v-else class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Fonctionnalité</th>
                  <th>Usages</th>
                  <th>Premier usage</th>
                  <th>Dernier usage</th>
                  <th>Dernier échantillonnage</th>
                  <th>Licence</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in rows" :key="`${r.name}|${i}`">
                  <td class="mono">{{ r.name }}</td>
                  <td class="num">{{ r.detected }}</td>
                  <td class="num">{{ r.firstUsage }}</td>
                  <td class="num">{{ r.lastUsage }}</td>
                  <td class="num">{{ r.lastSample }}</td>
                  <td>
                    <span class="badge" :class="r.licence.tone">{{ r.licence.label }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées A1/A2/A3) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

/* ——— Bandeau verbatim view3 (tonalité maquette bleue) ——— */
.ld-banner {
  padding: .75rem;
  margin-bottom: 1rem;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: .5rem;
  color: #1e40af;
}
.ld-banner p { margin: 0; font-size: .8rem; line-height: 1.55; }
.ld-banner strong { font-weight: 600; }

/* Carte (structure maquette : en-tête border-bottom + corps p-4) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: .625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, .03);
}
.ld-head { padding: 1rem; border-bottom: 1px solid #e5e7eb; }
.ld-head h3 {
  margin: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .5rem;
  font-size: .875rem;
  font-weight: 600;
  color: #111827;
}
.ld-head h3 i { color: #ea580c; font-size: 1rem; }
.ld-sub { font-size: .625rem; font-weight: 400; color: #9ca3af; margin-left: .25rem; }
.ld-body { padding: 1rem; }

/* Note verbatim (style exacte de la classe Tailwind non extraite → sobre muted) */
.ld-note { margin: 0 0 1rem; font-size: .8rem; color: #6b7280; line-height: 1.55; }

.muted { color: #6b7280; font-size: .84rem; }

/* Badges (convention fratrie) */
.badge {
  display: inline-flex;
  align-items: center;
  padding: .15rem .5rem;
  border-radius: 999px;
  font-size: .72rem;
  font-weight: 700;
  white-space: nowrap;
}
.badge.warn { background: #fff7ed; color: #c2410c; }
.badge.muted-b { background: #f3f4f6; color: #4b5563; }

/* Table (classes canoniques) */
.table-wrap { overflow: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: .86rem; }
.data-table th, .data-table td {
  padding: .8rem .65rem;
  border-bottom: 1px solid #edf2f7;
  text-align: left;
  vertical-align: top;
}
.data-table th {
  font-size: .75rem;
  color: #6b7280;
  text-transform: uppercase;
  background: #f9fafb;
  white-space: nowrap;
}
.data-table tbody tr:hover { background: #f9fafb; }
.data-table .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  overflow-wrap: anywhere;
}

@media (max-width: 640px) {
  .ld-head h3 { align-items: flex-start; }
}
</style>
