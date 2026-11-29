<script setup lang="ts">
// A2 — onglet « Options & Packs » (maquette 14_supervision_view2 — parité Deynao, série14).
//
// GAPS documentés (zéro texte inventé, extraction maquette en lecture seule) :
//  1. La maquette : le <body> de view2 tient dans une ligne >65 000 car (truncation
//     Read/Grep à 2 000 car) et bash est refusé (permission deny) → sondes grep ciblées
//     (comme les autres agents du lot). Textes extraits verbatim (fenêtre 2 000 car) :
//       - titre carte 1 : « Options Oracle » + span « V$OPTION — disponibilité technique »
//       - compteurs carte 1 : « 90 options » (badge neutre) / « 6 payantes » (badge amber)
//         → formats repris, nombres dérivés du payload
//       - structure : carte arrondie + border, h3 flex gap-2, icône orange, badges
//         border + bg blanc / bg-amber-50 text-amber-700, corps p-4 space-y-4
//  2. Carte « Management Packs » : présence confirmée par sondes AU-DELÀ de la fenêtre
//     (non lisible en verbatim) : « Management Packs » (espace final → titre + span),
//     « control_management_pack_access », « DIAGNOSTIC+TUNING », « Diagnostics Pack »,
//     « Tuning Pack », « configuré ». Sondes NÉGATIVES dans view2 : « Aucun management
//     pack configuré », « control_management_pack_access = », « Activé »/« Inclus »,
//     « Packs configurés », « Paramètre »/« Valeur »/« Statut »/« Licence »,
//     <table>/<th>, « >Management Packs< ». → rendu = contrat (NONE → texte contractuel,
//     sinon valeur brute) ; sous-titre span + icône carte 2 = déduction par parité
//     avec la carte 1 (gap : arrangement exact non extractible).
//  3. En-têtes de colonnes : la maquette n'expose aucun <th> ni libellé (sondes négatives)
//     → libellés issus du contrat A2 (« Parameter »/« Value ») + « Licence » (parité A3).
//  4. Badge ligne (contrat « Payante si value=TRUE et parameter payant, sinon
//     « Incluse »/value ») : TRUE payante → « Payante » ; TRUE non payante → « Incluse » ;
//     sinon (FALSE…) → value brute ; absent → « — ».
//  5. Note <p> sous l'en-tête carte 1 (classe Tailwind text-…) : texte au-delà de la
//     fenêtre 2 000 car → non rendu (gap).
//  6. États : !hasReal → « Aucune donnée collectée. » (contrat) ; collecte OK mais
//     options vides → « Aucune donnée collectée. » (convention fratrie).
import { computed } from 'vue'

const props = defineProps<{
  /** Snapshot domaine licenses collecté (status === 'success'). */
  hasReal: boolean
  /** Payload licenses.options : [{ parameter, value }] (V$OPTION). */
  options: Array<Record<string, any>>
  /** Payload licenses.summary : { management_pack_access, coverage_sources }. */
  summary: Record<string, any>
}>()

/** Options payantes — même jeu que le hero du parent (maquette14). */
const PAID_OPTIONS = new Set([
  'PARTITIONING', 'OLAP', 'SPATIAL', 'DATAMASKING', 'ADVANCED COMPRESSION',
  'ADVANCED SECURITY', 'LABEL SECURITY', 'DATABASE VAULT',
  'REAL APPLICATION CLUSTERS', 'ADVANCED INDEXING'
])

/** Cellule texte : « — » si absente. */
function cell(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

interface OptionRow {
  parameter: string
  value: string
  badge: { label: string; tone: string }
}

/** Badge licence : payante TRUE → « Payante », TRUE → « Incluse », sinon value / « — ». */
function badgeFor(o: Record<string, any>): { label: string; tone: string } {
  const raw = String(o?.value ?? '').trim().toUpperCase()
  if (raw === 'TRUE') {
    const param = String(o?.parameter ?? '').trim().toUpperCase().replace(/_/g, ' ')
    if (PAID_OPTIONS.has(param)) return { label: 'Payante', tone: 'warn' }
    return { label: 'Incluse', tone: 'ok' }
  }
  if (raw === '') return { label: '—', tone: 'muted-b' }
  return { label: raw, tone: 'muted-b' }
}

/** Lignes dans l'ordre du payload (V$OPTION). */
const rows = computed<OptionRow[]>(() => {
  const list = Array.isArray(props.options) ? props.options : []
  return list.map((o) => ({
    parameter: cell(o?.parameter),
    value: cell(o?.value),
    badge: badgeFor(o)
  }))
})

/** Compteurs d'en-tête (formats maquette : « N options » / « N payantes »). */
const paidCount = computed(() => rows.value.filter((r) => r.badge.label === 'Payante').length)

/** control_management_pack_access : NONE | DIAGNOSTIC | TUNING | DIAGNOSTIC+TUNING (brut). */
const pack = computed(() => String(props.summary?.management_pack_access || 'NONE').toUpperCase())
const packNone = computed(() => pack.value === 'NONE')
</script>

<template>
  <div class="tab-pane">
    <!-- Collecte absente (contrat A2) -->
    <div v-if="!hasReal" class="lo-muted">Aucune donnée collectée.</div>

    <template v-else>
      <!-- Carte Options (structure maquette view2 : h3 + span + badges, corps p-4) -->
      <article class="lo-card">
        <div class="lo-head">
          <h3 class="lo-title">
            <i class="pi pi-puzzle" aria-hidden="true"></i>Options Oracle
            <span class="lo-sub">V$OPTION — disponibilité technique</span>
          </h3>
          <div class="lo-counters">
            <span class="lo-counter">{{ rows.length }} options</span>
            <span class="lo-counter amber">{{ paidCount }} payantes</span>
          </div>
        </div>
        <div class="lo-body">
          <!-- Collecte OK mais payload vide (convention fratrie) -->
          <div v-if="!rows.length" class="lo-muted">Aucune donnée collectée.</div>

          <div v-else class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Parameter</th>
                  <th>Value</th>
                  <th>Licence</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in rows" :key="`${r.parameter}|${i}`">
                  <td class="mono">{{ r.parameter }}</td>
                  <td class="mono">{{ r.value }}</td>
                  <td>
                    <span class="badge" :class="r.badge.tone">{{ r.badge.label }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </article>

      <!-- Carte Management Packs (titre + span confirmés par sondes, corps = contrat) -->
      <article class="lo-card">
        <div class="lo-head">
          <h3 class="lo-title">
            <i class="pi pi-box" aria-hidden="true"></i>Management Packs
            <span class="lo-sub">control_management_pack_access</span>
          </h3>
        </div>
        <div class="lo-body">
          <p v-if="packNone" class="lo-pack-none">Aucun management pack configuré</p>
          <p v-else class="lo-pack-value mono">{{ pack }}</p>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées A1/A2/A3) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

/* Cartes (maquette : rounded-lg border bg-white shadow) */
.lo-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: .625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, .03);
}
.lo-card + .lo-card { margin-top: 1.5rem; } /* space-y-6 maquette */

/* En-tête carte (p-4 border-b + flex justify-between) */
.lo-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: .75rem;
  flex-wrap: wrap;
  padding: 1rem;
  border-bottom: 1px solid #e5e7eb;
}
.lo-title {
  margin: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .5rem;
  font-size: .875rem;
  font-weight: 600;
  color: #111827;
}
.lo-title i { color: #ea580c; font-size: 1rem; }

/* Sous-titre (text-[10px] text-gray-400 font-normal ml-1) */
.lo-sub {
  font-size: .625rem;
  font-weight: 400;
  color: #9ca3af;
  margin-left: .25rem;
}

/* Compteurs d'en-tête (badges maquette : neutre + amber) */
.lo-counters { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
.lo-counter {
  display: inline-flex;
  align-items: center;
  padding: .125rem .5rem;
  border: 1px solid #e5e7eb;
  border-radius: .375rem;
  background: #fff;
  color: #374151;
  font-size: .75rem;
  font-weight: 600;
  white-space: nowrap;
}
.lo-counter.amber {
  background: #fffbeb;
  color: #b45309;
  border-color: #fde68a;
}

/* Corps carte (p-4) */
.lo-body { padding: 1rem; }

.lo-muted { color: #6b7280; font-size: .84rem; }

/* Valeur management pack : brute, mise en avant (DIAGNOSTIC / TUNING / DIAGNOSTIC+TUNING) */
.lo-pack-none {
  margin: 0;
  font-size: .875rem;
  color: #374151;
}
.lo-pack-value {
  margin: 0;
  display: inline-flex;
  align-items: center;
  padding: .25rem .625rem;
  border: 1px solid #fde68a;
  border-radius: .375rem;
  background: #fffbeb;
  color: #b45309;
  font-size: .875rem;
  font-weight: 600;
}

/* Badges de ligne (convention fratrie) */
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
.badge.ok { background: #f0fdf4; color: #15803d; }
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
.data-table tbody tr:last-child td { border-bottom: 0; }
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  overflow-wrap: anywhere;
}

@media (max-width: 640px) {
  .lo-title { align-items: flex-start; }
}
</style>
