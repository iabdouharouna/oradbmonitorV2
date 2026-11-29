<script setup lang="ts">
// A2 — onglet « Utilisateurs » (maquette13_supervision_view2).
// États : (a) collecte absente (hasReal=false) → carte minimale « Aucune
// donnée collectée. » (le parent affiche déjà son alerte) ; (b) lignes
// présentes → bandeau vert « Diagnostic comptes », recherche, filtres de
// statut (Tous/Actifs/Verrouillés/Expirés) et tableau des comptes.
// Anti-fabrication : données = props uniquement, « — » si absente ;
// « Dernière connexion » sans champ payload → « — » ; authentication_type
// sans libellé maquette → colonne non rendue ; phrase « Aucun compte à risque
// détecté. » non dérivable (defpwd_count hors props) → absente du bandeau.
import { computed, ref } from 'vue'

const props = defineProps<{
  hasReal: boolean
  users: Array<Record<string, any>>
}>()

/** Valeur cellule : « — » si absente (règle anti-fabrication). */
function txt(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

/** Date ISO (ou JJ…) → JJ/MM/YYYY [HH:MM:SS] ; présentation seule. */
function fmtDate(v: unknown): string {
  const s = txt(v)
  if (s === '—') return s
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2})?))?/.exec(s)
  if (!m) return s
  return m[4] ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : `${m[3]}/${m[2]}/${m[1]}`
}

/** Catégorie de statut dérivée d'account_status (compteurs OPEN/LOCKED/EXPIRED). */
type Cat = 'open' | 'locked' | 'expired' | 'other'

function cat(v: unknown): Cat {
  const s = String(v ?? '').trim().toUpperCase()
  // Priorité EXPIRED > LOCKED > OPEN : « EXPIRED & LOCKED » est compté une fois.
  if (s.includes('EXPIRED')) return 'expired'
  if (s.includes('LOCKED')) return 'locked'
  if (s.startsWith('OPEN')) return 'open'
  return 'other'
}

/** Libellé FR du badge statut (maquette : Actif / Verrouillé / Expiré). */
function statusLabel(v: unknown): string {
  const raw = String(v ?? '').trim()
  if (raw === '') return '—'
  const s = raw.toUpperCase()
  if (s.includes('EXPIRED') && s.includes('LOCKED')) return 'Expiré & Verrouillé'
  if (s.includes('EXPIRED')) return 'Expiré'
  if (s.includes('LOCKED')) return 'Verrouillé'
  if (s.startsWith('OPEN')) return 'Actif'
  return raw
}

/** Ton du badge : OPEN → vert, LOCKED → orange, EXPIRED → rouge. */
function statusTone(v: unknown): string {
  const c = cat(v)
  if (c === 'open') return 'good'
  if (c === 'locked') return 'warn'
  if (c === 'expired') return 'crit'
  return 'slate'
}

// Compteurs dérivés (OPEN/LOCKED/EXPIRED) sur l'ensemble des comptes.
const total = computed(() => props.users.length)
const openCount = computed(
  () => props.users.filter((u) => cat(u?.account_status) === 'open').length
)
const lockedCount = computed(
  () => props.users.filter((u) => cat(u?.account_status) === 'locked').length
)
const expiredCount = computed(
  () => props.users.filter((u) => cat(u?.account_status) === 'expired').length
)

/** Bandeau maquette : « N comptes Oracle analysés, M actifs. » */
const bannerText = computed(
  () => `${total.value} comptes Oracle analysés, ${openCount.value} actifs.`
)

// Recherche (maquette : « Rechercher par nom ou profil... ») + filtre statut.
const query = ref('')
type StatusFilter = 'all' | 'open' | 'locked' | 'expired'
const statusFilter = ref<StatusFilter>('all')

const filters = computed<Array<{ id: StatusFilter; label: string; count: number }>>(() => [
  { id: 'all', label: 'Tous', count: total.value },
  { id: 'open', label: 'Actifs', count: openCount.value },
  { id: 'locked', label: 'Verrouillés', count: lockedCount.value },
  { id: 'expired', label: 'Expirés', count: expiredCount.value }
])

/** Lignes affichées : filtre statut ∩ recherche (nom ou profil). */
const rows = computed(() => {
  const q = query.value.trim().toLowerCase()
  return props.users.filter((u) => {
    if (statusFilter.value !== 'all' && cat(u?.account_status) !== statusFilter.value) {
      return false
    }
    if (q === '') return true
    return (
      String(u?.username ?? '').toLowerCase().includes(q) ||
      String(u?.profile ?? '').toLowerCase().includes(q)
    )
  })
})
</script>

<template>
  <div class="tab-pane">
    <!-- (a) Collecte absente : carte minimale (convention A1/A2) -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head"><h3>Diagnostic comptes</h3></div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <!-- (b) Collecte présente -->
    <article v-else class="content-card">
      <!-- Bandeau vert (maquette) : titre verbatim + texte dérivé des props -->
      <div class="diag-banner">
        <i class="pi pi-check-circle diag-icon" aria-hidden="true"></i>
        <div class="diag-body">
          <h3 class="diag-title">Diagnostic comptes</h3>
          <p class="diag-text">{{ bannerText }}</p>
        </div>
      </div>

      <!-- Recherche + filtres de statut (maquette) -->
      <div class="toolbar">
        <div class="search-wrap">
          <i class="pi pi-search search-icon" aria-hidden="true"></i>
          <input
            v-model="query"
            type="search"
            class="search-input"
            placeholder="Rechercher par nom ou profil..."
            aria-label="Rechercher par nom ou profil..."
          />
        </div>
        <div class="chips" role="group" aria-label="Filtrer par statut">
          <button
            v-for="f in filters"
            :key="f.id"
            type="button"
            class="chip"
            :class="{ active: statusFilter === f.id }"
            :aria-pressed="statusFilter === f.id"
            @click="statusFilter = f.id"
          >
            <span class="chip-label">{{ f.label }}</span>
            <span class="chip-count">{{ f.count }}</span>
          </button>
        </div>
      </div>

      <!-- Tableau des comptes (colonnes extraites de la maquette) -->
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Utilisateur</th>
              <th>Statut</th>
              <th>Profil</th>
              <th>Créé le</th>
              <th>Verrouillage</th>
              <th>Expiration</th>
              <th>Dernière connexion</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(u, i) in rows"
              :key="String(u?.username ?? '') + '-' + i"
            >
              <td class="cell-user">{{ txt(u?.username) }}</td>
              <td>
                <span class="badge" :class="statusTone(u?.account_status)">
                  {{ statusLabel(u?.account_status) }}
                </span>
              </td>
              <td>{{ txt(u?.profile) }}</td>
              <td>{{ fmtDate(u?.created) }}</td>
              <td>{{ fmtDate(u?.lock_date) }}</td>
              <td>{{ fmtDate(u?.expiry_date) }}</td>
              <!-- Aucun champ payload (last login) : « — » (anti-fabrication). -->
              <td class="cell-muted">—</td>
            </tr>
            <tr v-if="rows.length === 0">
              <td class="cell-empty" colspan="7">—</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="card-source">Source : DBA_USERS</p>
    </article>
  </div>
</template>

<style scoped>
/* Carte (classe canonique) */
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
  font-size: 1.2rem;
  color: #111827;
}
.muted {
  color: #6b7280;
  font-size: 0.85rem;
}

/* Bandeau vert « Diagnostic comptes » (maquette : bg-green-50 border-l-4) */
.diag-banner {
  display: flex;
  gap: 0.75rem;
  padding: 1rem;
  background: #f0fdf4;
  border: 1px solid #86efac;
  border-left: 4px solid #22c55e;
  border-radius: 0.5rem;
}
.diag-icon {
  color: #16a34a;
  font-size: 1.25rem;
  margin-top: 0.1rem;
}
.diag-body {
  min-width: 0;
}
.diag-title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  color: #14532d;
}
.diag-text {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: #166534;
}

/* Barre d'outils : recherche + chips de statut */
.toolbar {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-top: 1rem;
}
.search-wrap {
  position: relative;
}
.search-icon {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: #9ca3af;
  font-size: 0.875rem;
  pointer-events: none;
}
.search-input {
  width: 100%;
  padding: 0.5rem 1rem 0.5rem 2.5rem;
  border: 1px solid #d1d5db;
  border-radius: 0.5rem;
  background: #fff;
  color: #111827;
  font: inherit;
  font-size: 0.875rem;
}
.search-input::placeholder {
  color: #9ca3af;
}
.search-input:focus {
  outline: none;
  border-color: #7c3aed;
  box-shadow: 0 0 0 2px rgba(124, 58, 237, 0.25);
}
.chips {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.75rem;
  border: 1px solid #e5e7eb;
  border-radius: 999px;
  background: #f9fafb;
  color: #4b5563;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.chip:hover {
  background: #f5f3ff;
  border-color: #c4b5fd;
}
.chip:focus-visible {
  outline: 2px solid #7c3aed;
  outline-offset: 2px;
}
.chip.active {
  background: #ede9fe;
  border-color: #7c3aed;
  color: #6d28d9;
}
.chip-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.4rem;
  padding: 0 0.35rem;
  border: 1px solid #e5e7eb;
  border-radius: 999px;
  background: #fff;
  color: #6b7280;
  font-size: 0.7rem;
  font-weight: 700;
}
.chip.active .chip-count {
  background: #7c3aed;
  border-color: #7c3aed;
  color: #fff;
}

/* Table (classes canoniques) */
.table-wrap {
  overflow: auto;
  margin-top: 1rem;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.86rem;
}
.data-table th,
.data-table td {
  padding: 0.8rem 0.65rem;
  border-bottom: 1px solid #edf2f7;
  text-align: left;
  vertical-align: top;
}
.data-table th {
  font-size: 0.75rem;
  color: #6b7280;
  text-transform: uppercase;
  background: #f9fafb;
}
.data-table tbody tr:hover {
  background: #f9fafb;
}
.cell-user {
  font-weight: 600;
  color: #111827;
}
.cell-muted {
  color: #9ca3af;
}
.cell-empty {
  text-align: center;
  color: #9ca3af;
}

/* Badge statut (classes canoniques) */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}
.badge.good {
  background: #ecfdf5;
  color: #15803d;
}
.badge.warn {
  background: #fffbeb;
  color: #a16207;
}
.badge.crit {
  background: #fef2f2;
  color: #b91c1c;
}
.badge.slate {
  background: #f3f4f6;
  color: #6b7280;
}

/* Source sous la carte (texte verbatim maquette) */
.card-source {
  margin: 1rem 0 0;
  font-size: 0.75rem;
  color: #9ca3af;
}

@media (max-width: 640px) {
  .data-table th,
  .data-table td {
    padding: 0.6rem 0.45rem;
  }
}
</style>
