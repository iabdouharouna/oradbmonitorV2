<script setup lang="ts">
// A2 — onglet « En direct » (maquette06_supervision_view2).
// États : (a) collecte absente (hasReal=false) → carte minimale « Aucune
// donnée collectée. » (le parent affiche déjà son alerte) ; (b) vides →
// état vide maquette (carte verte centrée, textes FR verbatim) ; (c) lignes
// présentes → table des sessions en attente (structure déduite : la
// maquette ne montre que l'état vide).
// Anti-fabrication : données = props uniquement, « — » si absente ;
// durée = seconds_in_wait formatée (s/min/h), pure function.
defineProps<{
  hasReal: boolean
  currentWaits: Array<Record<string, any>>
}>()

/** seconds_in_wait → format lisible s/min/h (ex. : « 45s », « 2min 5s », « 1h 3min »). */
function fmtDur(v: unknown): string {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0) return '—'
  if (n >= 3600) {
    const h = Math.floor(n / 3600)
    const m = Math.floor((n % 3600) / 60)
    return m > 0 ? `${h}h ${m}min` : `${h}h`
  }
  if (n >= 60) {
    const m = Math.floor(n / 60)
    const s = Math.round(n % 60)
    return s > 0 ? `${m}min ${s}s` : `${m}min`
  }
  return `${Math.round(n)}s`
}

/** Valeur cellule : « — » si absente (règle anti-fabrication). */
function txt(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}
</script>

<template>
  <div class="tab-pane">
    <!-- (a) Collecte absente : carte minimale (convention A1/A2) -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head"><h3>Sessions en attente</h3></div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <!-- (b) État vide — maquette view2 : carte verte centrée, textes verbatim -->
    <div v-else-if="currentWaits.length === 0" class="empty-card">
      <div class="empty-inner">
        <i class="pi pi-check-circle empty-icon" aria-hidden="true"></i>
        <p class="empty-title">Aucune session en attente</p>
        <p class="empty-text">
          Excellent ! Aucune session utilisateur n'est actuellement bloquée par un événement
          d'attente. Aucun goulot d'attente à cet instant.
        </p>
        <p class="empty-source">Source : V$SESSION (sessions non-idle)</p>
      </div>
    </div>

    <!-- (c) État non vide : table des sessions en attente (structure déduite) -->
    <article v-else class="content-card">
      <div class="card-head">
        <h3>Sessions en attente</h3>
        <p>{{ currentWaits.length }} session(s) en attente active.</p>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>SID</th>
              <th>Utilisateur</th>
              <th>Événement</th>
              <th>Classe</th>
              <th>Durée</th>
              <th>Programme</th>
              <th>SQL ID</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="w in currentWaits"
              :key="String(w.sid ?? '') + '-' + String(w.serial ?? '')"
            >
              <td>{{ txt(w.sid) }}</td>
              <td>{{ txt(w.username) }}</td>
              <td>{{ txt(w.event) }}</td>
              <td>{{ txt(w.wait_class) }}</td>
              <td>{{ fmtDur(w.seconds_in_wait) }}</td>
              <td>{{ txt(w.program) }}</td>
              <td>{{ txt(w.sql_id) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="card-source">Source : V$SESSION (sessions non-idle)</p>
    </article>
  </div>
</template>

<style scoped>
/* Carte (classe canonique) */
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}
.card-head h3{margin:0;font-size:1.2rem;color:#111827}
.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.muted{color:#6b7280;font-size:.85rem}

/* État vide (maquette : border-green-200, py-16, icône green-500) */
.empty-card{background:#fff;border:1px solid #bbf7d0;border-radius:.5rem;box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px -1px rgba(0,0,0,.1);padding:1rem 1rem 4rem}
.empty-inner{text-align:center}
.empty-icon{display:block;width:3.5rem;height:3.5rem;margin:0 auto .75rem;font-size:3.5rem;line-height:3.5rem;color:#22c55e}
.empty-title{margin:0;font-size:1.125rem;font-weight:600;color:#14532d}
.empty-text{max-width:32rem;margin:.5rem auto 0;font-size:.875rem;line-height:1.5;color:#4b5563}
.empty-source{margin:.75rem 0 0;font-size:.75rem;color:#9ca3af}

/* Table (classes canoniques) */
.table-wrap{overflow:auto}
.data-table{width:100%;border-collapse:collapse;font-size:.86rem}
.data-table th,.data-table td{padding:.8rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;vertical-align:top}
.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb}
.data-table tbody tr:hover{background:#f9fafb}

/* Source sous la table (texte verbatim maquette) */
.card-source{margin:1rem 0 0;font-size:.75rem;color:#9ca3af}
</style>
