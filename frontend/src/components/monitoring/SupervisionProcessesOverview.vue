<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquette 04_supervision_view) :
//   1. bannière santé (titre statique + badge + sous-ligne dynamique)
//   2. carte « Contexte technique » (Mode de connexion / Source des données / Accès aux données)
//   3. deux cartes features cliquables → emit goto('system' | 'user')
// Anti-fabrication : tout chiffre vient des props ; textes statiques = maquette (FR).
// Latence de collecte (« 49ms » en maquette) absente des props → « — » (même
// convention que la barre de stats de l'onglet système).
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  systemSummary: {
    count: number
    memoryMb: number
    avgMb: number
    essential: number
    essentialTotal: number
  }
  userCount: number
  /** Score des Processus (score_domains « Processus ») — bandeau de la bannière. */
  score: number | null
  /** Noms des processus essentiels réellement présents (v$process live). */
  essentialPresent: string[]
}>()

const emit = defineEmits<{ goto: ['system' | 'user'] }>()

/** MB avec 1 décimal (convention fmtMb de l'onglet système). */
function fmtMb(v: number): string {
  if (!Number.isFinite(v)) return '—'
  return String(Math.round(v * 10) / 10)
}

/** Badge carte système : maquette « 12 en service ». */
const systemBadge = computed(() => `${props.systemSummary.count} en service`)

/** Badge carte utilisateur : maquette « aucune » à 0, sinon format symétrique. */
const userBadge = computed(() => (props.userCount > 0 ? `${props.userCount} en service` : 'aucune'))

/** Bandes du score (échelle maquette : ≥80 Excellent / ≥60 Bon / ≥40 Attention). */
const scoreLabel = computed(() => {
  const s = props.score
  if (s == null) return '—'
  return `${s}% — ${s >= 80 ? 'Excellent' : s >= 60 ? 'Bon' : s >= 40 ? 'Attention' : 'Critique'}`
})
const scoreTone = computed(() => {
  const s = props.score
  if (s == null) return 'slate'
  return s >= 80 ? 'good' : s >= 60 ? 'warn' : s >= 40 ? 'orange' : 'crit'
})

/** Tuiles essentielles : nom + sous-titre statique de la maquette + présence live. */
const essentialTiles = computed(() => [
  { name: 'PMON', sub: 'Nettoyage processus' },
  { name: 'SMON', sub: 'Maintenance système' },
  { name: 'LGWR', sub: 'Écriture des journaux' },
  { name: 'DBW0', sub: 'Écriture des données' },
  { name: 'CKPT', sub: 'Points de contrôle' }
].map((t) => ({ ...t, present: props.essentialPresent.includes(t.name) })))
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-info-circle" aria-hidden="true"></i>Contexte technique</h3>
      </div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <template v-else>
      <!-- Bannière santé (maquette : bandeau vert sous le hero) -->
      <div class="ok-banner" :class="`tone-${scoreTone}`">
        <i class="pi pi-check-circle" aria-hidden="true"></i>
        <div class="ob-body">
          <div class="ob-top">
            <p class="ob-title">Tous les processus sont opérationnels — Aucune action requise</p>
            <span class="ob-badge" :class="`tone-${scoreTone}`">{{ scoreLabel }}</span>
          </div>
          <p class="ob-sub">
            {{ systemSummary.count }} processus détectés dont
            {{ systemSummary.essential }}/{{ systemSummary.essentialTotal }} essentiels —
            supervision à distance
          </p>
        </div>
      </div>

      <!-- Carte Contexte technique -->
      <article class="content-card">
        <div class="card-head">
          <h3><i class="pi pi-info-circle" aria-hidden="true"></i>Contexte technique</h3>
        </div>
        <div class="ctx-rows">
          <div class="ctx-row">
            <span class="ctx-label">Mode de connexion</span>
            <span class="ctx-value">Supervision à distance</span>
          </div>
          <div class="ctx-row">
            <span class="ctx-label">Source des données</span>
            <span class="ctx-value mono">V$SESSION, V$PROCESS · —</span>
          </div>
          <div class="ctx-row">
            <span class="ctx-label">Accès aux données</span>
            <span class="ctx-pills" title="V$SYSMETRIC">
              <span class="pill"><i class="pi pi-check" aria-hidden="true"></i>lecture seule</span>
              <span class="pill"><i class="pi pi-check" aria-hidden="true"></i>sur le serveur</span>
            </span>
          </div>
        </div>
      </article>

      <!-- Cartes features cliquables -->
      <div class="feat-grid">
        <button type="button" class="feat-card" @click="emit('goto', 'system')">
          <div class="feat-head">
            <span class="feat-ico sys"><i class="pi pi-server" aria-hidden="true"></i></span>
            <span class="feat-title">Processus système</span>
            <span class="feat-badge good">{{ systemBadge }}</span>
          </div>
          <div class="feat-num">{{ systemSummary.count }}</div>
          <div class="feat-mem">Mém. {{ fmtMb(systemSummary.memoryMb) }} MB</div>
        </button>

        <button type="button" class="feat-card" @click="emit('goto', 'user')">
          <div class="feat-head">
            <span class="feat-ico usr"><i class="pi pi-users" aria-hidden="true"></i></span>
            <span class="feat-title">Processus utilisateur</span>
            <span class="feat-badge" :class="{ good: userCount > 0 }">{{ userBadge }}</span>
          </div>
          <div class="feat-num">{{ userCount }}</div>
        </button>
      </div>

      <!-- Carte « Processus essentiels » (5 tuiles, maquette view) -->
      <article class="content-card ess-card">
        <div class="ess-head">
          <span class="ess-title"><i class="pi pi-shield" aria-hidden="true"></i>Processus essentiels</span>
          <span class="ess-chip" :class="{ warn: systemSummary.essential < systemSummary.essentialTotal }">
            {{ systemSummary.essential }}/{{ systemSummary.essentialTotal }} opérationnels
          </span>
        </div>
        <div class="ess-grid">
          <div
            v-for="tile in essentialTiles"
            :key="tile.name"
            class="ess-tile"
            :class="{ absent: !tile.present }"
            :title="tile.present ? `${tile.name} — actif (v$process)` : `${tile.name} — absent de v$process`"
          >
            <div class="ess-name">
              <span class="ess-dot" :class="{ on: tile.present }" aria-hidden="true"></span>
              <span class="ess-mono">{{ tile.name }}</span>
            </div>
            <p class="ess-sub">{{ tile.sub }}</p>
          </div>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Bannière santé (maquette : fond vert, liseré 4px, titre + badge + sous-ligne) */
.ok-banner {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1.25rem;
  border-radius: 0.75rem;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-left: 4px solid #22c55e;
  color: #15803d;
  margin-bottom: 1rem;
}
.ok-banner.tone-warn { background: #fefce8; border-color: #fde047; border-left-color: #eab308; color: #854d0e; }
.ok-banner.tone-orange { background: #fff7ed; border-color: #fed7aa; border-left-color: #f97316; color: #9a3412; }
.ok-banner.tone-crit { background: #fef2f2; border-color: #fecaca; border-left-color: #ef4444; color: #991b1b; }
.ok-banner.tone-slate { background: #f9fafb; border-color: #e5e7eb; border-left-color: #94a3b8; color: #334155; }
.ok-banner > i {
  font-size: 1.5rem;
  color: #22c55e;
  margin-top: 0.1rem;
}
.ok-banner.tone-warn > i { color: #eab308; }
.ok-banner.tone-orange > i { color: #f97316; }
.ok-banner.tone-crit > i { color: #ef4444; }
.ok-banner.tone-slate > i { color: #94a3b8; }
.ob-body {
  flex: 1;
  min-width: 0;
}
.ob-top {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.ob-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: inherit;
}
.ob-badge {
  padding: 0.125rem 0.625rem;
  border-radius: 999px;
  background: #22c55e;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
  white-space: nowrap;
}
.ob-badge.tone-warn { background: #eab308; color: #422006; }
.ob-badge.tone-orange { background: #f97316; color: #fff; }
.ob-badge.tone-crit { background: #ef4444; color: #fff; }
.ob-badge.tone-slate { background: #94a3b8; color: #fff; }
.ob-sub {
  margin: 0.375rem 0 0;
  font-size: 0.875rem;
  color: inherit;
  opacity: 0.75;
}

/* Carte (classes canoniques du projet) */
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
  font-size: 1.05rem;
  color: #6b7280;
}
.muted {
  color: #6b7280;
  font-size: 0.85rem;
}

/* Contexte technique : lignes libellé / valeur */
.ctx-rows {
  display: flex;
  flex-direction: column;
}
.ctx-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  padding: 0.7rem 0;
  border-bottom: 1px solid #f3f4f6;
}
.ctx-row:first-child {
  padding-top: 0;
}
.ctx-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.ctx-label {
  font-size: 0.78rem;
  color: #6b7280;
}
.ctx-value {
  font-size: 0.88rem;
  font-weight: 600;
  color: #111827;
  text-align: right;
}
.ctx-value.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 500;
}
.ctx-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: flex-end;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #15803d;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}
.pill i {
  font-size: 0.7rem;
}

/* Cartes features (maquette : rounded-xl + border + hover:shadow) */
.feat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  margin-top: 1rem;
}
.feat-card {
  display: block;
  width: 100%;
  text-align: left;
  padding: 1.25rem;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.75rem;
  font: inherit;
  color: inherit;
  cursor: pointer;
  transition: box-shadow .15s, transform .15s, border-color .15s;
}
.feat-card:hover {
  box-shadow: 0 4px 10px rgba(15, 23, 42, 0.08);
  transform: scale(1.01);
  border-color: #d1d5db;
}
.feat-card:hover .feat-mem {
  color: #2563eb;
}
.feat-card:focus-visible {
  outline: 2px solid #f97316;
  outline-offset: 2px;
}
.feat-head {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.75rem;
}
.feat-ico {
  display: grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.5rem;
  flex-shrink: 0;
}
.feat-ico.sys {
  background: #eff6ff;
  color: #2563eb;
}
.feat-ico.usr {
  background: #f5f3ff;
  color: #7c3aed;
}
.feat-title {
  flex: 1;
  min-width: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: #111827;
}
.feat-badge {
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: #f3f4f6;
  color: #374151;
  font-size: 0.7rem;
  font-weight: 700;
  white-space: nowrap;
}
.feat-badge.good {
  background: #ecfdf5;
  color: #15803d;
}
.feat-num {
  font-size: 2rem;
  font-weight: 700;
  line-height: 1;
  color: #111827;
}
.feat-mem {
  margin-top: 0.35rem;
  font-size: 0.8rem;
  color: #6b7280;
}

/* Carte « Processus essentiels » (5 tuiles, maquette view) */
.ess-card { margin-top: 1rem; }
.ess-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.ess-title {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: #111827;
}
.ess-title i { color: #16a34a; }
.ess-chip {
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  background: #ecfdf5;
  border: 1px solid #bbf7d0;
  color: #15803d;
  font-size: 0.7rem;
  font-weight: 700;
  white-space: nowrap;
}
.ess-chip.warn { background: #fefce8; border-color: #fde047; color: #a16207; }
.ess-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.5rem;
}
.ess-tile {
  text-align: center;
  padding: 0.65rem 0.5rem;
  border: 1px solid #d1fae5;
  background: #f0fdf4;
  border-radius: 0.5rem;
  transition: box-shadow 0.15s;
}
.ess-tile:hover { box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08); }
.ess-tile.absent { background: #fef2f2; border-color: #fecaca; }
.ess-name {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  margin-bottom: 0.25rem;
}
.ess-dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
  background: #22c55e;
  flex-shrink: 0;
}
.ess-dot.on { box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2); }
.ess-tile.absent .ess-dot { background: #ef4444; box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.2); }
.ess-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.85rem;
  font-weight: 700;
  color: #166534;
}
.ess-tile.absent .ess-mono { color: #991b1b; }
.ess-sub {
  margin: 0;
  font-size: 0.7rem;
  line-height: 1.3;
  color: #4b5563;
}

@media (max-width: 640px) {
  .feat-grid {
    grid-template-columns: 1fr;
  }
  .ess-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ctx-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
  }
  .ctx-value {
    text-align: left;
  }
  .ctx-pills {
    justify-content: flex-start;
  }
}
</style>
