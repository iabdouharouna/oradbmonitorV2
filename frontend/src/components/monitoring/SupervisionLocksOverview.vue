<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquettes 07_supervision_view.htm + 07_supervision_view11.htm) :
//   1. bannière « Diagnostic des verrous » — texte dynamique selon l'état :
//      sain (maquette07 verbatim) / contention active / sessions longues (textes bundle Deynao FR).
//   2. carte « Distribution des types de verrous » (badge « Instantané »).
// Vérifié sur les 2 captures : exactement 2 <h3> et 1 carte — aucun autre bloc.
// Anti-fabrication : chiffres = props uniquement ; le contrat payload n'expose aucun
// type de verrou (lock_types) → corps de carte « — ». deadlocksTotal inutilisé ici
// (la bannière maquette ne mentionne pas les deadlocks ; KPI hero côté parent).
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  summary: Record<string, any>
  blocked: Array<Record<string, any>>
  longSessions: Array<Record<string, any>>
  deadlocksTotal: number | null
  /** Distribution v$lock : [{type, count}] (collectée Phase 0b). */
  lockTypes: Array<{ type: string; count: number }>
}>()

/**
 * Descriptions FR des types de verrous — texte du bundle Deynao
 * (`lockTypeDescription`, dictionnaire fr verbatim). Fallback bundle :
 * « Verrou Oracle interne » pour les types hors dictionnaire (ex. AE).
 */
const LOCK_TYPE_DESC: Record<string, string> = {
  TX: 'Transaction Lock — Verrou de ligne/transaction lors de INSERT, UPDATE, DELETE. Le plus fréquent en OLTP',
  TM: 'Table Lock — Verrou de table pour les opérations DDL (ALTER, DROP) ou DML avec verrouillage explicite',
  UL: 'User Lock — Verrou applicatif créé par DBMS_LOCK. Contrôlé par l’application',
  KT: 'Verrou interne Oracle (type KT) — non documenté publiquement, transitoire et généralement sans impact',
  CF: 'Control File Lock — Verrou sur le fichier de contrôle Oracle (métadonnées de la base)',
  CI: 'Cross Instance Lock — Verrou de coordination entre instances Oracle RAC',
  TS: 'Temporary Segment — Verrou de gestion des segments temporaires (tri, tables temporaires)',
  XR: 'Quiesce / Force Logging — Verrou d’administration Oracle (mise en quiescence, force logging)',
  RS: 'Reclaimable Space — Verrou interne de gestion d’espace récupérable',
  RD: 'Verrou interne Oracle (type RD) — non documenté publiquement, transitoire et généralement sans impact',
  MR: 'Media Recovery Lock — Verrou lors d’une récupération de média (RMAN restore)',
  RT: 'Redo Thread Lock — Verrou de coordination des threads redo en RAC',
  FB: 'Format Block Lock — Verrou de formatage de bloc Oracle (allocation espace)',
  DX: 'Distributed Transaction Lock — Verrou de transaction distribuée (2-phase commit)',
  ST: 'Space Transaction Lock — Verrou d’allocation d’espace dans les segments',
  HW: 'High Water Mark Lock — Verrou de gestion du high water mark des segments',
  PW: 'PreWarm — Verrou de préchargement du buffer cache Oracle'
}

/** Lignes de distribution : count + % (count/total_locks) + description. */
const typeRows = computed(() => {
  const total = totalLocks.value ?? 0
  return (props.lockTypes || []).map((r) => ({
    type: r.type,
    count: r.count,
    pct: total > 0 ? (r.count / total) * 100 : 0,
    desc: LOCK_TYPE_DESC[r.type] ?? 'Verrou Oracle interne'
  }))
})

/** total_locks → « N verrou(x) Oracle actif(s) » (absent → « — »). */
const totalLocks = computed(() => {
  const v = props.summary?.total_locks
  return typeof v === 'number' ? v : null
})

/** blocking_locks (V$LOCK BLOCK=1) → état de contention. */
const blockingLocks = computed(() => Number(props.summary?.blocking_locks ?? 0))

/** Sessions longues (> 1h) → état de surveillance. */
const longCount = computed(() => props.longSessions.length)

/**
 * Bannière dynamique (priorité identique au bundle Deynao) :
 * contention > sessions longues > sain.
 * `blocked.length` = sessions impactées (« we » du texte bundle = sessions en attente bloquées).
 */
const banner = computed(() => {
  if (blockingLocks.value > 0) {
    return {
      tone: 'crit',
      message: `Contention active : ${blockingLocks.value} session(s) bloquante(s) impactant ${props.blocked.length} session(s). Consultez l'onglet Chaînes de blocage pour identifier les sessions racines.`
    }
  }
  if (longCount.value > 0) {
    return {
      tone: 'warn',
      message: `${longCount.value} session(s) active(s) depuis plus d'une heure. Le score des verrous reste excellent car aucune contention n'est détectée. Les sessions longues sont un indicateur de surveillance distinct.`
    }
  }
  return {
    tone: 'good',
    message: `Aucune contention détectée. ${totalLocks.value ?? '—'} verrou(x) Oracle actif(s) — activité transactionnelle normale. Aucun blocage actif.`
  }
})
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-lock" aria-hidden="true"></i>Diagnostic des verrous</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <template v-else>
      <!-- Bannière Diagnostic des verrous (maquette07 : liseré 4px, fond teinté par état) -->
      <div class="diag-banner" :class="`tone-${banner.tone}`">
        <i class="pi pi-shield" aria-hidden="true"></i>
        <div class="diag-body">
          <h3 class="diag-title">Diagnostic des verrous</h3>
          <p class="diag-text">{{ banner.message }}</p>
        </div>
      </div>

      <!-- Carte Distribution des types de verrous (badge « Instantané ») -->
      <article class="content-card">
        <div class="card-head row">
          <h3><i class="pi pi-lock" aria-hidden="true"></i>Distribution des types de verrous</h3>
          <span class="badge">Instantané</span>
        </div>
        <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>
        <div v-else-if="typeRows.length === 0" class="muted">—</div>
        <div v-else class="type-list">
          <div v-for="row in typeRows" :key="row.type" class="type-row">
            <div class="type-main">
              <div class="type-head">
                <span class="type-code">{{ row.type }}</span>
                <span class="type-desc">({{ row.desc }})</span>
              </div>
              <div class="type-nums">
                <span class="type-count">{{ row.count }} verrou(x)</span>
                <span class="type-pct">{{ row.pct.toFixed(1) }}%</span>
              </div>
            </div>
            <div class="type-bar"><div class="type-bar-fill" :style="{ width: row.pct + '%' }"></div></div>
          </div>
          <p class="type-astuce">
            <strong>Astuce :</strong> Les verrous sont normaux en Oracle — ils protègent l'intégrité des
            données. Seuls les verrous bloquants (en rouge) signalent une contention à investiguer.
            Attention : les verrous logiques applicatifs (ex. Liquibase DATABASECHANGELOGLOCK, Flyway)
            sont de simples données dans des tables — ils n'apparaissent pas ici et peuvent bloquer une
            application alors que la base est saine.
          </p>
          <p class="type-source">Source : V$LOCK + V$SESSION — Tous les types de verrous Oracle actifs</p>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Bannière (maquette07 : bg-green-50 + border-l-4 green-300 ; variantes bundle : orange/red-50) */
.diag-banner {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1rem;
  border-radius: 0.5rem;
  background: #f0fdf4;
  border-left: 4px solid #86efac;
  margin: 0 0 1.5rem;
}
.diag-banner.tone-warn { background: #fff7ed; border-left-color: #fdba74; }
.diag-banner.tone-crit { background: #fef2f2; border-left-color: #fca5a5; }
.diag-banner > i {
  font-size: 1.25rem;
  color: #16a34a;
  margin-top: 0.125rem;
  flex-shrink: 0;
}
.diag-banner.tone-warn > i { color: #ea580c; }
.diag-banner.tone-crit > i { color: #dc2626; }
.diag-body { min-width: 0; }
.diag-title {
  margin: 0 0 0.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  color: #14532d;
}
.diag-banner.tone-warn .diag-title { color: #7c2d12; }
.diag-banner.tone-crit .diag-title { color: #7f1d1d; }
.diag-text {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.625;
  color: #166534;
}
.diag-banner.tone-warn .diag-text { color: #9a3412; }
.diag-banner.tone-crit .diag-text { color: #991b1b; }

/* Distribution des types de verrous (maquette07 view) */
.type-list { display: flex; flex-direction: column; gap: 0.85rem; }
.type-row { display: flex; flex-direction: column; gap: 0.35rem; }
.type-main { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
.type-head { display: flex; align-items: baseline; gap: 0.5rem; min-width: 0; flex-wrap: wrap; }
.type-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.85rem;
  font-weight: 700;
  color: #111827;
}
.type-desc { font-size: 0.72rem; color: #9ca3af; line-height: 1.45; }
.type-nums { display: flex; align-items: baseline; gap: 0.75rem; flex-shrink: 0; }
.type-count { font-size: 0.75rem; color: #6b7280; }
.type-pct { font-size: 0.875rem; font-weight: 700; color: #16a34a; }
.type-bar { height: 8px; background: #f3f4f6; border-radius: 999px; overflow: hidden; }
.type-bar-fill { height: 100%; background: #22c55e; border-radius: 999px; transition: width 0.3s; }
.type-astuce {
  margin: 0.5rem 0 0;
  padding: 0.65rem 0.75rem;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  color: #4b5563;
  line-height: 1.55;
}
.type-astuce strong { color: #374151; }
.type-source { margin: 0; font-size: 0.68rem; color: #9ca3af; }

/* Cartes (classes canoniques du projet) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1.5rem;
}
.card-head { margin-bottom: 1rem; }
.card-head h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.2rem;
  color: #111827;
}
.card-head h3 i { color: #6b7280; }
/* Variante titre + badge (maquette : h3 justify-between) */
.card-head.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.card-head.row h3 { font-size: 1.125rem; font-weight: 600; }
.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  color: #4b5563;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}
.muted { color: #6b7280; font-size: 0.85rem; }

@media (max-width: 640px) {
  .card-head.row { flex-direction: column; align-items: flex-start; }
}
</style>
