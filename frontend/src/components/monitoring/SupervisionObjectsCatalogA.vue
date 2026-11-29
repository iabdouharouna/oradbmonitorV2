<script setup lang="ts">
// A2 — onglets « Schémas » / « Tables » / « Index » (maquettes
// 10_supervision_view2/3/4 — parité Deynao, série10).
//
// GAPS documentés (zéro donnée inventée) :
//  1. Extraction maquette impossible en session : le <body> des vues2-4 tient
//     dans une ligne >2000 car (truncation Read/Grep en début de ligne) et
//     bash est refusé (permission deny) → textes repris verbatim du contrat +
//     fragments lisibles des maquettes : barre de filtres view2/3 (« Type de
//     schéma: », « Schémas utilisateur », « Schémas système », « Tous les
//     types », « Schéma: », « Tous »), « Tables sans statistiques » (view13),
//     libellés d'onglets du parent (« Schémas », « Tables », « Index »),
//     KPI hero « Index inutilisables ».
//  2. Schémas : last_ddl_time absent du group-by payload.summary → récence
//     « Modifié il y a Nj » et badge « Inactif (+1 an) » non dérivables → non
//     affichés (sobriété, conformément au contrat). Badge « À surveiller »
//     dérivé : owner possédant ≥1 ligne summary dont status ≠ VALID.
//     Compteur carte = Σ object_count par owner distinct (« N objets »,
//     pluriel façon fraternité « N fichiers ») ; icône pi-users (non extraite).
//  3. Colonnes tables/index : en-têtes maquette non extractibles → composés
//     verbatim : « Schéma » (filtre view2/3), « Statut » (champ status du
//     payload), « Tables »/« Index » (libellés d'onglets). Tri owner asc,
//     puis status.
//  4. Strips compteurs : tables_stats{total,no_stats} → « Tables » /
//     « Tables sans statistiques » ; indexes_status{unusable,invalid} →
//     « Index inutilisables » / « Index invalides » (composition KPI + onglet ;
//     ton0→vert / >0→rouge = règle badge OK/Attention du hero). Absents → « — ».
//  5. Filtres maquette (Type de schéma / Schéma / Activité) non rendus :
//     sélection hors périmètre du contrat A2 (payload agrégé, aucun état filtre).
//  6. États vides (hasReal mais 0 ligne) → convention fratrie
//     « Aucune donnée collectée. » ; section inconnue → muted.
// Anti-fabrication : données = payload uniquement ; « — » si absente.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
  section: 'schemas' | 'tables' | 'index'
}>()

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

/** « N objets » / « 1 objet » (pluriel façon fraternité « N fichiers »). */
function objLabel(n: number): string {
  return `${n} objet${n === 1 ? '' : 's'}`
}

const summaryRows = computed<Array<Record<string, any>>>(() => {
  const s = props.payload?.summary
  return Array.isArray(s) ? s : []
})

const tablesStats = computed<Record<string, any> | null>(() => {
  const t = props.payload?.tables_stats
  return t && typeof t === 'object' ? (t as Record<string, any>) : null
})

const indexesStatus = computed<Record<string, any> | null>(() => {
  const s = props.payload?.indexes_status
  return s && typeof s === 'object' ? (s as Record<string, any>) : null
})

// ——— Schémas (view2) : owners distincts + compteurs réels ———

interface SchemaCard {
  owner: string
  count: number | null
  watch: boolean
}

const schemaCards = computed<SchemaCard[]>(() => {
  const map = new Map<string, { count: number | null; invalid: boolean }>()
  for (const r of summaryRows.value) {
    const owner = String(r?.owner ?? '').trim()
    if (!owner) continue
    const entry = map.get(owner) ?? { count: null as number | null, invalid: false }
    const n = num(r?.object_count)
    if (n != null) entry.count = (entry.count ?? 0) + n
    const st = String(r?.status ?? '').trim().toUpperCase()
    if (st !== '' && st !== 'VALID') entry.invalid = true
    map.set(owner, entry)
  }
  return [...map.entries()]
    .map(([owner, v]) => ({ owner, count: v.count, watch: v.invalid }))
    .sort((a, b) => a.owner.localeCompare(b.owner))
})

// ——— Tables (view3) / Index (view4) : lignes summary filtrées ———

interface CatRow {
  owner: string
  status: string
  count: number | null
}

function rowsFor(type: string): CatRow[] {
  return summaryRows.value
    .filter((r) => String(r?.object_type ?? '').trim().toUpperCase() === type)
    .map((r) => ({
      owner: cell(r?.owner),
      status: cell(r?.status),
      count: num(r?.object_count)
    }))
    .sort(
      (a, b) => a.owner.localeCompare(b.owner) || a.status.localeCompare(b.status)
    )
}

const tableRows = computed(() => rowsFor('TABLE'))
const indexRows = computed(() => rowsFor('INDEX'))

/** Badge statut : VALID → good, INVALID → bad, sinon muted-b (valeur payload brute). */
function statusClass(status: string): string {
  const s = status.trim().toUpperCase()
  if (s === 'VALID') return 'good'
  if (s === 'INVALID') return 'bad'
  return 'muted-b'
}

// ——— Strips compteurs (— si absent du payload) ———

interface Stat {
  label: string
  icon: string
  value: string
  tone: 'good' | 'bad' | ''
}

/** Chip : valeur brute ; toneRule = règle hero (0→OK vert / >0→Attention rouge). */
function chip(v: unknown, label: string, icon: string, toneRule: boolean): Stat {
  const n = num(v)
  if (n == null) return { label, icon, value: '—', tone: '' }
  if (!toneRule) return { label, icon, value: String(n), tone: '' }
  return { label, icon, value: String(n), tone: n > 0 ? 'bad' : 'good' }
}

const tableChips = computed<Stat[]>(() => [
  chip(tablesStats.value?.total, 'Tables', 'pi-table', false),
  chip(tablesStats.value?.no_stats, 'Tables sans statistiques', 'pi-chart-bar', false)
])

const indexChips = computed<Stat[]>(() => [
  chip(indexesStatus.value?.unusable, 'Index inutilisables', 'pi-list', true),
  chip(indexesStatus.value?.invalid, 'Index invalides', 'pi-exclamation-triangle', true)
])
</script>

<template>
  <div class="tab-pane">
    <!-- Collecte absente (convention A1/A2) -->
    <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

    <!-- Schémas (view2) : cartes propriétaires -->
    <div v-else-if="section === 'schemas'">
      <div v-if="schemaCards.length" class="schema-grid">
        <article v-for="c in schemaCards" :key="c.owner" class="schema-card">
          <div class="schema-top">
            <span class="schema-ico"><i class="pi pi-users" aria-hidden="true"></i></span>
            <div class="schema-meta">
              <span class="schema-name">{{ c.owner }}</span>
              <span class="schema-count">{{ c.count == null ? '—' : objLabel(c.count) }}</span>
            </div>
            <!-- Récence maquette « Modifié il y a Nj » / « Inactif (+1 an) » :
                 last_ddl_time absent du group-by → non dérivable, non affichée -->
            <span v-if="c.watch" class="badge warn">À surveiller</span>
          </div>
        </article>
      </div>
      <div v-else class="muted">Aucune donnée collectée.</div>
    </div>

    <!-- Tables (view3) : strip tables_stats + lignes summary object_type=TABLE -->
    <div v-else-if="section === 'tables'">
      <div class="stat-strip">
        <span v-for="s in tableChips" :key="s.label" class="stat-chip">
          <i class="pi" :class="s.icon" aria-hidden="true"></i>
          <span class="stat-label">{{ s.label }}</span>
          <strong class="stat-value" :class="s.tone ? `t-${s.tone}` : ''">{{ s.value }}</strong>
        </span>
      </div>
      <article class="content-card">
        <div class="card-head row">
          <div>
            <h3><i class="pi pi-table" aria-hidden="true"></i>Tables</h3>
            <p>{{ tableRows.length }} ligne(s)</p>
          </div>
        </div>
        <div v-if="!tableRows.length" class="muted">Aucune donnée collectée.</div>
        <div v-else class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Schéma</th><th>Statut</th><th>Tables</th></tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in tableRows" :key="`${r.owner}|${r.status}|${i}`">
                <td class="mono">{{ r.owner }}</td>
                <td><span class="badge" :class="statusClass(r.status)">{{ r.status }}</span></td>
                <td class="num">{{ r.count == null ? '—' : r.count }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </div>

    <!-- Index (view4) : strip indexes_status + lignes summary object_type=INDEX -->
    <div v-else-if="section === 'index'">
      <div class="stat-strip">
        <span v-for="s in indexChips" :key="s.label" class="stat-chip">
          <i class="pi" :class="s.icon" aria-hidden="true"></i>
          <span class="stat-label">{{ s.label }}</span>
          <strong class="stat-value" :class="s.tone ? `t-${s.tone}` : ''">{{ s.value }}</strong>
        </span>
      </div>
      <article class="content-card">
        <div class="card-head row">
          <div>
            <h3><i class="pi pi-list" aria-hidden="true"></i>Index</h3>
            <p>{{ indexRows.length }} ligne(s)</p>
          </div>
        </div>
        <div v-if="!indexRows.length" class="muted">Aucune donnée collectée.</div>
        <div v-else class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Schéma</th><th>Statut</th><th>Index</th></tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in indexRows" :key="`${r.owner}|${r.status}|${i}`">
                <td class="mono">{{ r.owner }}</td>
                <td><span class="badge" :class="statusClass(r.status)">{{ r.status }}</span></td>
                <td class="num">{{ r.count == null ? '—' : r.count }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </div>

    <!-- Section inconnue → muted -->
    <div v-else class="muted">—</div>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées A1/A2/A3) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

/* ——— Schémas : grille de cartes propriétaires ——— */
.schema-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 1rem; }
.schema-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1rem; transition: box-shadow .2s; }
.schema-card:hover { box-shadow: 0 4px 6px -1px rgba(15, 23, 42, .08), 0 2px 4px -2px rgba(15, 23, 42, .04); }
.schema-top { display: flex; align-items: center; gap: .75rem; }
.schema-ico { display: inline-flex; align-items: center; justify-content: center; width: 2.5rem; height: 2.5rem; border-radius: .5rem; background: rgba(100, 116, 139, .082); color: #64748b; flex-shrink: 0; }
.schema-ico i { font-size: 1.15rem; }
.schema-meta { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.schema-name { font-weight: 600; font-size: .95rem; color: #111827; overflow-wrap: anywhere; }
.schema-count { font-size: .8rem; color: #6b7280; font-variant-numeric: tabular-nums; }

/* ——— Strips compteurs (tables / index) ——— */
.stat-strip { display: flex; flex-wrap: wrap; gap: .75rem; margin-bottom: 1rem; }
.stat-chip { display: inline-flex; align-items: center; gap: .5rem; padding: .5rem .85rem; border: 1px solid #e5e7eb; border-radius: .5rem; background: #f9fafb; font-size: .8rem; color: #4b5563; }
.stat-chip i { color: #9ca3af; font-size: .9rem; }
.stat-label { white-space: nowrap; }
.stat-value { font-size: .95rem; color: #111827; font-variant-numeric: tabular-nums; }
.stat-value.t-good { color: #16a34a; }
.stat-value.t-bad { color: #dc2626; }

/* Carte + en-tête (classes canoniques) */
.content-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .625rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .03); padding: 1.5rem; }
.card-head { margin-bottom: 1rem; }
.card-head.row { display: flex; justify-content: space-between; gap: 1rem; align-items: center; }
.card-head h3 { margin: 0; display: flex; align-items: center; gap: .5rem; font-size: 1.2rem; color: #111827; }
.card-head h3 i { color: #ea580c; font-size: 1.05rem; }
.card-head p { margin: .35rem 0 0; color: #6b7280; font-size: .84rem; }
.muted { color: #6b7280; font-size: .84rem; }

/* Badges (convention fratrie) */
.badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; }
.badge.good { background: #ecfdf5; color: #15803d; }
.badge.warn { background: #fffbeb; color: #b45309; }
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
  .schema-grid { grid-template-columns: 1fr; }
  .card-head.row { flex-direction: column; align-items: flex-start; }
}
</style>
