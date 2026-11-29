<script setup lang="ts">
// A2 — onglet « Processus système » (maquette 04_supervision_view2).
// Anti-fabrication : mémoire / compteurs viennent des props uniquement ;
// textes statiques repris de la maquette (FR). Durée & temps de collecte
// absents des props → « — ».
import { computed, ref } from 'vue'
import Dialog from 'primevue/dialog'
import { isEssentialProcess, totalProcessMemoryMb, type ProcessRow } from '@/utils/processFormat'

const props = defineProps<{
  hasReal: boolean
  processes: ProcessRow[]
  summary: { count: number; memoryMb: number; avgMb: number; essential: number; essentialTotal: number }
}>()

/** Descriptions FR de la maquette (hors ARC géré par préfixe). */
const PROC_DESCRIPTIONS: Record<string, string> = {
  PMON: "Surveille et nettoie les processus défaillants, libère les ressources (verrous, mémoire) et enregistre l'instance dans le listener",
  SMON: "Effectue la récupération d'instance au démarrage, nettoie les segments temporaires et fusionne l'espace libre des tablespaces",
  LGWR: "Écrit les entrées du buffer de redo log vers les fichiers redo log sur disque, garantissant la durabilité des transactions",
  DBW0: "Premier processus d'écriture des blocs modifiés du buffer cache vers les fichiers de données",
  CKPT: "Coordonne les points de contrôle et met à jour les en-têtes des fichiers de données et de contrôle",
  MMON: "Collecte les statistiques de performance et gère l'Automatic Workload Repository (AWR)",
  MMNL: "Assiste MMON dans la collecte des métriques et l'écriture des statistiques",
  RECO: "Résout automatiquement les transactions distribuées en échec et nettoie les transactions pendantes",
  ARC: "Archive les fichiers redo log pour permettre la récupération complète de la base"
}

/** Description des processus live hors maquette (sobre, sans invention). */
const GENERIC_DESCRIPTION = "Processus d'arrière-plan Oracle"

const ARC_NAME_TIP = 'ARC non visible ? La base est peut-être en mode NOARCHIVELOG'
const STATUS_TIP =
  'Présent et non terminé dans V$PROCESS. Inclut les attentes idle — c\'est normal pour un processus système.'
const MEM_STATS_TIP =
  "Mémoire Oracle (PGA) utilisée par les processus système. Ce n'est pas la RAM totale du serveur."
const HEADER_HELP_TIP =
  'Essentiel = processus cœur Oracle (doit exister). Monitoring/Récupération = services de support.'

type ProcFilter = 'all' | 'essential' | 'arc'
type RowBadge = { label: string; kind: 'info' | 'slate'; tip?: string }

type RowView = {
  idx: number
  row: ProcessRow
  badge: RowBadge | null
  description: string
  isArc: boolean
  nameTip?: string
  memLabel: string
  pctLabel: string
  pctTip?: string
}

const query = ref('')
const filter = ref<ProcFilter>('all')
const detail = ref<ProcessRow | null>(null)

const detailVisible = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null
  }
})

/** Total PGA des processus listés (helper partagé, lecture seule). */
const totalMb = computed(() => totalProcessMemoryMb(props.processes))

/** Nombre de processus ARC détectés (bannière si plusieurs). */
const arcCount = computed(
  () => props.processes.filter((p) => p.name.trim().toUpperCase().startsWith('ARC')).length
)

function fmtMb(v: number): string {
  if (!Number.isFinite(v)) return '—'
  return String(Math.round(v * 10) / 10)
}

function descriptionFor(upper: string): string {
  // Les archivages live (ARC0, ARC1…) partagent la description maquette « ARC ».
  if (upper.startsWith('ARC')) return PROC_DESCRIPTIONS.ARC
  return PROC_DESCRIPTIONS[upper] ?? GENERIC_DESCRIPTION
}

function badgeFor(upper: string, essential: boolean): RowBadge | null {
  if (essential) return { label: 'Essentiel', kind: 'info' }
  if (upper.startsWith('ARC')) {
    return { label: 'Archivage', kind: 'slate', tip: 'Archivage redo log — Absent si NOARCHIVELOG' }
  }
  if (upper === 'MMON') {
    return { label: 'Monitoring', kind: 'slate', tip: 'Collecte AWR/statistiques — Selon configuration Oracle' }
  }
  if (upper === 'MMNL') {
    return { label: 'Monitoring', kind: 'slate', tip: 'Assiste MMON dans la collecte des métriques' }
  }
  if (upper === 'RECO') {
    return {
      label: 'Récupération',
      kind: 'slate',
      tip: 'Transactions distribuées — Peut être absent si pas de base distante/standby'
    }
  }
  return null
}

/** Lignes visibles = recherche par nom + filtre (Tous / Essentiels / ARC). */
const viewRows = computed<RowView[]>(() => {
  const total = totalMb.value
  const q = query.value.trim().toLowerCase()
  const f = filter.value
  const out: RowView[] = []

  props.processes.forEach((row, idx) => {
    const name = row.name.trim()
    const upper = name.toUpperCase()
    const essential = isEssentialProcess(name)
    const isArc = upper.startsWith('ARC')

    if (f === 'essential' && !essential) return
    if (f === 'arc' && !isArc) return
    if (q && !name.toLowerCase().includes(q)) return

    const pga = row.pga_used_mb
    const pct = pga != null && total > 0 ? Math.round((pga / total) * 100) : null

    out.push({
      idx,
      row,
      badge: badgeFor(upper, essential),
      description: descriptionFor(upper),
      isArc,
      nameTip: isArc ? ARC_NAME_TIP : undefined,
      memLabel: pga != null ? `${fmtMb(pga)} MB` : '—',
      pctLabel: pct != null ? `${pct}% du total` : '—',
      pctTip:
        pct != null
          ? `% du total PGA Oracle observé sur les processus listés (${fmtMb(total)} MB via V$PROCESS)`
          : undefined
    })
  })

  return out
})
</script>

<template>
  <div class="tab-pane" title="Processus Oracle essentiels et système (PMON, SMON, LGWR...)">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3>Processus système</h3>
        <p>Source: V$PROCESS (dernière collecte)</p>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <template v-else>
      <!-- Barre de stats (maquette) -->
      <div class="stats-bar">
        <div class="stats-items">
          <span class="stat"><strong>{{ summary.count }}</strong> processus système</span>
          <span class="stat" :title="MEM_STATS_TIP">
            Mém. <strong>{{ fmtMb(summary.memoryMb) }} MB</strong>
            <span class="stat-dim">(Moy. {{ fmtMb(summary.avgMb) }} MB/proc.)</span>
          </span>
          <span class="stat">Mode <strong>supervision à distance</strong></span>
        </div>
        <span class="stat-time">—</span>
      </div>

      <article class="content-card">
        <div class="card-head row">
          <h3>Processus système</h3>
          <span class="badge count">{{ summary.count }} processus</span>
        </div>

        <!-- État : aucun processus collecté -->
        <div v-if="processes.length === 0" class="empty-big">
          <i class="pi pi-server" aria-hidden="true"></i>
          <h3>Aucun processus système détecté</h3>
          <p>Le collecteur n'a retourné aucun processus d'arrière-plan pour cette instance.</p>
        </div>

        <template v-else>
          <!-- Bannière ARC (plusieurs processus ARC) -->
          <div v-if="arcCount > 1" class="info-strip">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <div class="arc-body">
              <strong class="arc-title">Processus ARC multiples</strong>
              <p class="arc-text">
                Chaque processus ARC visible correspond à une session d'archivage active. Plusieurs
                processus ARC peuvent coexister pour améliorer les performances d'archivage.
              </p>
            </div>
          </div>

          <!-- Recherche + filtres -->
          <div class="controls">
            <div class="search-box">
              <i class="pi pi-search" aria-hidden="true"></i>
              <input
                v-model="query"
                type="text"
                placeholder="Rechercher un processus..."
                aria-label="Rechercher un processus"
              />
            </div>
            <button
              type="button"
              class="filter-btn"
              :class="{ active: filter === 'all' }"
              @click="filter = 'all'"
            >
              Tous
            </button>
            <button
              type="button"
              class="filter-btn"
              :class="{ active: filter === 'essential' }"
              @click="filter = 'essential'"
            >
              <i class="pi pi-shield" aria-hidden="true"></i>Essentiels
            </button>
            <button
              type="button"
              class="filter-btn"
              :class="{ active: filter === 'arc' }"
              @click="filter = 'arc'"
            >
              ARC
            </button>
          </div>

          <!-- Table -->
          <div v-if="viewRows.length === 0" class="muted empty-filter">
            Aucun processus ne correspond aux critères sélectionnés.
          </div>
          <div v-else class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>
                    <span class="th-label">
                      Processus
                      <i
                        class="pi pi-question-circle th-help"
                        :title="HEADER_HELP_TIP"
                        aria-hidden="true"
                      ></i>
                    </span>
                  </th>
                  <th>Statut</th>
                  <th>Mémoire (MB)</th>
                  <th>Durée</th>
                  <th>Détails</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in viewRows" :key="r.row.name + '-' + r.idx">
                  <td>
                    <div class="proc-name">
                      <span class="proc-dot" aria-hidden="true"></span>
                      <span class="proc-id" :class="{ arc: r.isArc }" :title="r.nameTip">{{
                        r.row.name
                      }}</span>
                      <span
                        v-if="r.badge"
                        class="badge"
                        :class="r.badge.kind"
                        :title="r.badge.tip"
                      >
                        {{ r.badge.label }}
                      </span>
                    </div>
                    <p class="proc-desc">{{ r.description }}</p>
                  </td>
                  <td>
                    <span class="badge good" :title="STATUS_TIP">En service</span>
                  </td>
                  <td>
                    <span class="mem-val">{{ r.memLabel }}</span>
                    <p class="mem-pct" :title="r.pctTip">{{ r.pctLabel }}</p>
                  </td>
                  <td><span class="dur">—</span></td>
                  <td>
                    <button type="button" class="ghost-btn sm" @click="detail = r.row">
                      <i class="pi pi-eye" aria-hidden="true"></i>Voir
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="card-foot">
            <span>Source: V$PROCESS / V$SESSION (lecture seule)</span>
            <span>Temps de collecte: —</span>
          </div>
        </template>
      </article>
    </template>

    <!-- Détail d'un processus (données = ProcessRow) -->
    <Dialog
      v-model:visible="detailVisible"
      modal
      header="Détail processus"
      :style="{ width: 'min(560px,94vw)' }"
    >
      <div v-if="detail" class="kv-grid two">
        <div class="kv">
          <span>Nom</span>
          <strong>{{ detail.name }}</strong>
        </div>
        <div class="kv">
          <span>PID</span>
          <strong>{{ detail.pid ?? '—' }}</strong>
        </div>
        <div class="kv">
          <span>Programme</span>
          <strong>{{ detail.program ?? '—' }}</strong>
        </div>
        <div class="kv">
          <span>Mémoire PGA</span>
          <strong>{{ detail.pga_used_mb != null ? `${fmtMb(detail.pga_used_mb)} MB` : '—' }}</strong>
        </div>
      </div>
    </Dialog>
  </div>
</template>

<style scoped>
/* Barre de stats (maquette : bandeau gris au-dessus de la carte) */
.stats-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.75rem 1.25rem;
  border: 1px solid #e2e8f0;
  border-radius: 0.75rem;
  background: #f8fafc;
  font-size: 0.875rem;
  color: #374151;
  margin-bottom: 1rem;
}
.stats-items {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem 1.5rem;
}
.stat strong {
  color: #1e293b;
}
.stat-dim {
  color: #9ca3af;
  margin-left: 0.25rem;
}
.stat-time {
  font-size: 0.75rem;
  color: #9ca3af;
}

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
.card-head.row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: center;
}
.card-head h3 {
  margin: 0;
  font-size: 1.2rem;
  color: #111827;
}
.card-head p {
  margin: 0.35rem 0 0;
  color: #6b7280;
  font-size: 0.84rem;
}
.muted {
  color: #6b7280;
  font-size: 0.85rem;
}
.empty-filter {
  padding: 1rem 0;
}

/* Badges (classe canonique + variantes maquette) */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
}
.badge.good {
  background: #ecfdf5;
  color: #15803d;
}
.badge.info {
  background: #eff6ff;
  color: #2563eb;
}
.badge.slate {
  background: #f8fafc;
  color: #64748b;
  border: 1px solid #e2e8f0;
}
.badge.count {
  background: #f3f4f6;
  color: #374151;
  font-weight: 600;
}

/* Bannière ARC (info-strip canonique) */
.info-strip {
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  padding: 0.8rem 1rem;
  color: #1e40af;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-left: 4px solid #3b82f6;
  border-radius: 0.65rem;
  margin-bottom: 1rem;
  font-size: 0.86rem;
}
.info-strip i {
  flex-shrink: 0;
  margin-top: 0.1rem;
}
.arc-body {
  min-width: 0;
}
.arc-title {
  display: block;
  color: #1e3a8a;
  font-size: 0.875rem;
  font-weight: 600;
}
.arc-text {
  margin: 0.25rem 0 0;
  color: #1d4ed8;
  font-size: 0.78rem;
  line-height: 1.5;
}

/* Recherche + filtres */
.controls {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-bottom: 1rem;
}
.search-box {
  position: relative;
  flex: 1;
  min-width: 200px;
  max-width: 320px;
}
.search-box i {
  position: absolute;
  left: 0.6rem;
  top: 50%;
  transform: translateY(-50%);
  color: #9ca3af;
  font-size: 0.8rem;
  pointer-events: none;
}
.search-box input {
  width: 100%;
  padding: 0.4rem 0.75rem 0.4rem 2rem;
  border: 1px solid #e5e7eb;
  border-radius: 0.375rem;
  background: #fff;
  font-size: 0.875rem;
  color: #111827;
}
.search-box input:focus {
  outline: none;
  border-color: #fb923c;
  box-shadow: 0 0 0 1px #fb923c;
}
.filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.8rem;
  border: 1px solid #d1d5db;
  background: #fff;
  border-radius: 0.5rem;
  font-size: 0.82rem;
  color: #4b5563;
  cursor: pointer;
}
.filter-btn:hover {
  background: #f9fafb;
}
.filter-btn.active {
  background: #fff7ed;
  border-color: #fdba74;
  color: #c2410c;
  font-weight: 700;
}

/* Table (classes canoniques) */
.table-wrap {
  overflow: auto;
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
.th-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}
.th-help {
  color: #9ca3af;
  font-size: 0.75rem;
  cursor: help;
}

/* Ligne processus : nom mono + dot + badge + description */
.proc-name {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 0.25rem;
}
.proc-dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
  background: #22c55e;
  flex-shrink: 0;
  animation: procPulse 1.6s ease-in-out infinite;
}
@keyframes procPulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.4;
  }
}
.proc-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 600;
  color: #111827;
}
.proc-id.arc {
  color: #2563eb;
  cursor: help;
}
.proc-desc {
  margin: 0;
  color: #6b7280;
  font-size: 0.78rem;
  line-height: 1.45;
  max-width: 520px;
}
.mem-val {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.86rem;
  color: #111827;
}
.mem-pct {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
  color: #9ca3af;
}
.mem-pct[title] {
  cursor: help;
}
.dur {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.82rem;
  color: #4b5563;
}

/* Bouton détail */
.ghost-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  height: 34px;
  padding: 0 0.75rem;
  border: 1px solid #d1d5db;
  background: #fff;
  color: #374151;
  border-radius: 0.5rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}
.ghost-btn:hover {
  background: #f9fafb;
}
.ghost-btn.sm {
  height: 30px;
  padding: 0 0.65rem;
  font-size: 0.78rem;
}

/* Pied de carte */
.card-foot {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #edf2f7;
  font-size: 0.78rem;
  color: #6b7280;
}

/* État vide (classe canonique) */
.empty-big {
  text-align: center;
  padding: 2rem 1rem;
}
.empty-big i {
  font-size: 2.5rem;
  color: #9ca3af;
}
.empty-big h3 {
  margin: 0.75rem 0 0.5rem;
  color: #374151;
}
.empty-big p {
  max-width: 760px;
  margin: 0 auto;
  color: #6b7280;
  line-height: 1.6;
}

/* Dialogue détail */
.kv-grid {
  display: grid;
  gap: 0.75rem;
}
.kv-grid.two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.kv {
  padding: 0.7rem 0.75rem;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 0.5rem;
}
.kv span {
  display: block;
  font-size: 0.73rem;
  color: #6b7280;
  margin-bottom: 0.2rem;
}
.kv strong {
  font-size: 0.88rem;
  color: #111827;
  word-break: break-word;
}

@media (prefers-reduced-motion: reduce) {
  .proc-dot {
    animation: none;
  }
}
@media (max-width: 640px) {
  .kv-grid.two {
    grid-template-columns: 1fr;
  }
  .search-box {
    max-width: none;
  }
}
</style>
