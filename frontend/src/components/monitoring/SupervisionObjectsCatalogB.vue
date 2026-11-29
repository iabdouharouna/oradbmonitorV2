<script setup lang="ts">
// A3 — onglets « Vues » / « Procédures » / « Synonymes » / « Autres »
// (maquettes 10_supervision_view5-8 — parité Deynao, série10).
//
// GAPS documentés (zéro donnée inventée) :
//  1. Extraction maquette : le <body> des vues5-8 tient dans une ligne >2000 car
//     (truncation Read/Grep en début de ligne, record rg >64 Ko) et bash est
//     refusé (permission deny) → extraction par sondes ciblées. Extraits
//     verbatim des maquettes :
//       - libellés d'onglets (barre du parent) : « Vues », « Procédures »,
//         « Synonymes », « Autres » ;
//       - en-têtes <th> confirmés dans view5/6/7/8 : « Utilisateur », « Type »,
//         « Statut » ;
//       - bandeau view8 : « Autres objets Oracle » + « Cet onglet affiche les
//         objets non couverts par les autres onglets : Triggers, Types PL/SQL,
//         Objets Java, Vues Matérialisées, Séquences, etc. » ;
//       - barre de filtres view5-7 : « Type de schéma: », « Schéma: », « Type: »
//         (non rendus : sélection hors périmètre du contrat A3, aucun état filtre).
//  2. 4e en-tête (colonne count) non extractible → composé depuis le champ
//     payload object_count : « Nombre d'objets ».
//     (CatalogA emploie « Schéma » là où la maquette expose « Utilisateur » :
//      divergence documentée, à arbitrer par l'orchestrateur.)
//  3. « Autres » = objets non couverts par les autres onglets (bandeau view8) :
//     exclut VIEW, PROCEDURE, PACKAGE, SYNONYM, TABLE, INDEX → conserve
//     FUNCTION, TRIGGER, SEQUENCE, TYPE, PACKAGE BODY, LOB, MATERIALIZED VIEW,
//     JAVA CLASS, etc. « avec compteurs » → strip de compteurs par type (Σ
//     object_count) au-dessus du tableau.
//  4. États : !hasReal → « Aucune donnée collectée. » (contrat) ; section vide
//     → « Aucun objet à afficher. » (muted sobre) ; section inconnue → « — ».
// Anti-fabrication : données = payload.summary uniquement ; « — » si absente.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
  section: 'vues' | 'procedures' | 'synonymes' | 'autres'
}>()

/** Titres de section = libellés d'onglets maquette (verbatim) + icônes parent. */
const SECTION: Record<string, { title: string; icon: string }> = {
  vues: { title: 'Vues', icon: 'pi-eye' },
  procedures: { title: 'Procédures', icon: 'pi-code' },
  synonymes: { title: 'Synonymes', icon: 'pi-link' },
  autres: { title: 'Autres objets Oracle', icon: 'pi-ellipsis-h' }
}

/** Note verbatim maquette view8 (bandeau « Autres objets Oracle »). */
const AUTRES_NOTE =
  'Cet onglet affiche les objets non couverts par les autres onglets : Triggers, Types PL/SQL, Objets Java, Vues Matérialisées, Séquences, etc.'

/** Types couverts par les autres onglets de la page (schémas = owners, pas un type). */
const COVERED_ELSEWHERE = ['VIEW', 'PROCEDURE', 'PACKAGE', 'SYNONYM', 'TABLE', 'INDEX']

/** Nombre fini ou null (absent → non calculable, jamais fabriqué). */
function num(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Cellule texte : « — » si absente (0 reste « 0 »). */
function cell(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

const known = computed(() => props.section in SECTION)
const meta = computed(() => SECTION[props.section] ?? { title: '—', icon: 'pi-ellipsis-h' })

const summaryRows = computed<Array<Record<string, any>>>(() => {
  const s = props.payload?.summary
  return Array.isArray(s) ? s : []
})

interface CatRow {
  owner: string
  type: string
  status: string
  count: number | null
}

/** Lignes payload.summary filtrées par object_type selon la section. */
const rows = computed<CatRow[]>(() => {
  const s = props.section
  return summaryRows.value
    .filter((r) => {
      const t = String(r?.object_type ?? '').trim().toUpperCase()
      if (t === '') return false
      if (s === 'vues') return t === 'VIEW'
      if (s === 'procedures') return t === 'PROCEDURE' || t === 'PACKAGE'
      if (s === 'synonymes') return t === 'SYNONYM'
      if (s === 'autres') return !COVERED_ELSEWHERE.includes(t)
      return false
    })
    .map((r) => ({
      owner: cell(r?.owner),
      type: cell(r?.object_type),
      status: cell(r?.status),
      count: num(r?.object_count)
    }))
    .sort(
      (a, b) =>
        a.owner.localeCompare(b.owner) ||
        a.type.localeCompare(b.type) ||
        a.status.localeCompare(b.status)
    )
})

/** Compteurs par type restant (section « Autres » uniquement) : Σ object_count. */
const typeCounters = computed<Array<{ type: string; count: number | null }>>(() => {
  if (props.section !== 'autres') return []
  const map = new Map<string, number | null>()
  for (const r of rows.value) {
    const prev = map.get(r.type) ?? null
    if (r.count == null) map.set(r.type, prev)
    else map.set(r.type, (prev ?? 0) + r.count)
  }
  return [...map.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => {
      const av = a.count ?? -1
      const bv = b.count ?? -1
      return bv - av || a.type.localeCompare(b.type)
    })
})

/** Badge statut : VALID → good, INVALID → bad, sinon muted-b (valeur payload brute). */
function statusClass(status: string): string {
  const s = status.trim().toUpperCase()
  if (s === 'VALID') return 'good'
  if (s === 'INVALID') return 'bad'
  return 'muted-b'
}
</script>

<template>
  <div class="tab-pane">
    <!-- Collecte absente (contrat A3) -->
    <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

    <!-- Section inconnue → muted -->
    <div v-else-if="!known" class="muted">—</div>

    <template v-else>
      <!-- « Autres » (view8) : types restants avec compteurs -->
      <div v-if="typeCounters.length" class="stat-strip">
        <span v-for="c in typeCounters" :key="c.type" class="stat-chip">
          <i class="pi pi-ellipsis-h" aria-hidden="true"></i>
          <span class="stat-label">{{ c.type }}</span>
          <strong class="stat-value">{{ c.count == null ? '—' : c.count }}</strong>
        </span>
      </div>

      <article class="content-card">
        <div class="card-head row">
          <div>
            <h3>
              <i class="pi" :class="meta.icon" aria-hidden="true"></i>{{ meta.title }}
            </h3>
            <!-- Bandeau verbatim maquette view8 -->
            <p v-if="section === 'autres'" class="cb-note">{{ AUTRES_NOTE }}</p>
            <p>{{ rows.length }} ligne(s)</p>
          </div>
        </div>

        <!-- Section vide → muted sobre -->
        <div v-if="!rows.length" class="muted">Aucun objet à afficher.</div>
        <div v-else class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Utilisateur</th>
                <th>Type</th>
                <th>Statut</th>
                <th>Nombre d'objets</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in rows" :key="`${r.owner}|${r.type}|${r.status}|${i}`">
                <td class="mono">{{ r.owner }}</td>
                <td>{{ r.type }}</td>
                <td>
                  <span class="badge" :class="statusClass(r.status)">{{ r.status }}</span>
                </td>
                <td class="num">{{ r.count == null ? '—' : r.count }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées A1/A2/A3) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

/* ——— Strip compteurs (section « Autres ») ——— */
.stat-strip { display: flex; flex-wrap: wrap; gap: .75rem; margin-bottom: 1rem; }
.stat-chip { display: inline-flex; align-items: center; gap: .5rem; padding: .5rem .85rem; border: 1px solid #e5e7eb; border-radius: .5rem; background: #f9fafb; font-size: .8rem; color: #4b5563; }
.stat-chip i { color: #9ca3af; font-size: .9rem; }
.stat-label { white-space: nowrap; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.stat-value { font-size: .95rem; color: #111827; font-variant-numeric: tabular-nums; }

/* Carte + en-tête (classes canoniques) */
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.card-head { margin-bottom: 1rem; }
.card-head.row { display: flex; justify-content: space-between; gap: 1rem; align-items: center; }
.card-head h3 { margin: 0; display: flex; align-items: center; gap: .5rem; font-size: 1.2rem; color: #111827; }
.card-head h3 i { color: #ea580c; font-size: 1.05rem; }
.card-head p { margin: .35rem 0 0; color: #6b7280; font-size: .84rem; }

/* Bandeau verbatim view8 (tonalité maquette, sans texte inventé) */
.card-head .cb-note {
  margin: .6rem 0 0;
  padding: .75rem .9rem;
  background: #fff7ed;
  border: 1px solid #fed7aa;
  border-left: 4px solid #f97316;
  border-radius: .5rem;
  color: #9a3412;
  font-size: .82rem;
  line-height: 1.55;
}

.muted { color: #6b7280; font-size: .84rem; }

/* Badges (convention fratrie) */
.badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; }
.badge.good { background: #ecfdf5; color: #15803d; }
.badge.bad { background: #fef2f2; color: #dc2626; }
.badge.muted-b { background: #f3f4f6; color: #4b5563; }

/* Table (classes canoniques) */
.table-wrap { overflow: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: .86rem; }
.data-table th, .data-table td { padding: .8rem .65rem; border-bottom: 1px solid #edf2f7; text-align: left; vertical-align: top; }
.data-table th { font-size: .75rem; color: #6b7280; text-transform: uppercase; background: #f9fafb; white-space: nowrap; }
.data-table tbody tr:hover { background: #f9fafb; }
.data-table .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow-wrap: anywhere; }

@media (max-width: 640px) {
  .card-head.row { flex-direction: column; align-items: flex-start; }
}
</style>
