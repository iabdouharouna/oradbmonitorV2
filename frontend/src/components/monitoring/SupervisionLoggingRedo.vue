<script setup lang="ts">
// Onglet REDO LOG (maquette05_view3 — enrichi par A3).
// Textes FR repris verbatim de la maquette ; valeurs calculées uniquement depuis les props.
import { computed, ref } from 'vue'
import {
  redoMultiplexScript,
  firstSingleMemberGroupNo,
  REDO_SCRIPT_META
} from '@/utils/journalisationScripts'

const props = defineProps<{
  hasReal: boolean
  redo: Array<Record<string, any>>
  redoMembers: Array<Record<string, any>>
  switches24h: number | null
}>()

/* ---------- Script SQL de la reco (Deynao redo_multiplexing) ---------- */

const openScript = ref(false)
const copied = ref(false)
const recoScript = computed(() => redoMultiplexScript(firstSingleMemberGroupNo(props.redo)))
async function copyRecoScript(): Promise<void> {
  try {
    await navigator.clipboard.writeText(recoScript.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    /* presse-papiers indisponible : silencieux */
  }
}

const groupCount = computed(() => props.redo.length)
// Libellé pluriel maquette (« 3 groupes ») avec grammaire au singulier.
const groupsLabel = computed(() =>
  `${groupCount.value} groupe${groupCount.value > 1 ? 's' : ''}`
)

const totalMb = computed<number | null>(() => {
  const sizes = props.redo
    .map((g) => Number(g.size_mb))
    .filter((n) => Number.isFinite(n))
  return sizes.length ? sizes.reduce((s, n) => s + n, 0) : null
})

// « Taille par groupe » : valeur unique uniquement si toutes les tailles sont identiques.
const uniformMb = computed<number | null>(() => {
  const sizes = props.redo
    .map((g) => Number(g.size_mb))
    .filter((n) => Number.isFinite(n))
  if (!sizes.length) return null
  return sizes.every((n) => n === sizes[0]) ? sizes[0] : null
})

const multiplexed = computed(() =>
  props.redo.length > 0 && props.redo.every((g) => Number(g.members) >= 2)
)

const physicalFiles = computed(() => {
  if (props.redoMembers.length) return props.redoMembers.length
  return props.redo.reduce((s, g) => s + (Number(g.members) || 0), 0)
})

// Note switch/h : switches_24h / 24, arrondi 1 décimale (maquette « 0.1 switch/h »).
const switchPerHour = computed(() =>
  props.switches24h != null
    ? Math.round((props.switches24h / 24) * 10) / 10
    : null
)

// Impact : la maquette n'expose que « Faible impact » sous la cible (< 4/h) → « » sinon.
const impactLabel = computed(() =>
  switchPerHour.value != null && switchPerHour.value < 4 ? 'Faible impact' : '—'
)
const impactTone = computed(() =>
  switchPerHour.value != null && switchPerHour.value < 4 ? 'good' : 'muted-b'
)

function membersOf(groupNo: unknown): Array<Record<string, any>> {
  return props.redoMembers.filter(
    (m) => String(m['group#']) === String(groupNo)
  )
}

// Traductions V$LOG.status fournies par la maquette ; statut inconnu → brut (donnée réelle).
function statusLabel(status: unknown): string {
  const s = String(status ?? '').toUpperCase()
  if (s === 'CURRENT') return 'En cours'
  if (s === 'INACTIVE') return 'En attente'
  return s || '—'
}
function statusTone(status: unknown): string {
  const s = String(status ?? '').toUpperCase()
  if (s === 'CURRENT') return 'good'
  if (!s || s === 'INACTIVE') return 'muted-b'
  return 'info'
}
function isCurrent(status: unknown): boolean {
  return String(status ?? '').toUpperCase() === 'CURRENT'
}
</script>

<template>
  <div class="tab-pane">
    <div v-if="!hasReal || !redo.length" class="muted">Aucune donnée collectée.</div>

    <div v-else class="lr-stack">
      <!-- Synthèse (maquette : carte verte d'entête) -->
      <section class="lr-synth">
        <div class="lr-synth-head">
          <div class="lr-synth-title">
            <i class="pi pi-database" aria-hidden="true"></i>
            <h3>Configuration REDO LOG</h3>
          </div>
          <span class="badge good">Optimal</span>
        </div>
        <p v-if="!multiplexed" class="lr-synth-text">
          Groupes suffisants mais non multiplexés — Risque en cas de panne disque
        </p>
      </section>

      <!-- Structure + Activité (grid grid-cols-1 gap-4) -->
      <div class="lr-grid">
        <article class="content-card mini">
          <div class="lr-card-head">
            <h4><i class="pi pi-shield lr-ico blue" aria-hidden="true"></i>Structure</h4>
            <span class="badge muted-b">{{ groupsLabel }}</span>
          </div>
          <div class="lr-rows">
            <div class="lr-row">
              <span class="lr-label">Taille totale</span>
              <strong class="lr-value">{{ totalMb != null ? `${totalMb} MB` : '—' }}</strong>
            </div>
            <div class="lr-row">
              <span class="lr-label">Taille par groupe</span>
              <strong class="lr-value">{{ uniformMb != null ? `${uniformMb} MB` : '—' }}</strong>
            </div>
            <div class="lr-row">
              <span class="lr-label">Multiplexage</span>
              <span class="badge" :class="multiplexed ? 'good' : 'bad'">
                {{ multiplexed ? 'multiplexé' : 'non multiplexé' }}
              </span>
            </div>
            <div class="lr-row">
              <span class="lr-label">Fichiers physiques</span>
              <strong class="lr-value">{{ physicalFiles > 0 ? physicalFiles : '—' }}</strong>
            </div>
          </div>
          <p v-if="!multiplexed" class="lr-alert">
            <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
            <span>Sans multiplexage, une panne disque peut provoquer la perte des journaux de transactions actifs</span>
          </p>
        </article>

        <article class="content-card mini">
          <div class="lr-card-head">
            <h4><i class="pi pi-bolt lr-ico amber" aria-hidden="true"></i>Activité</h4>
            <span class="badge good">{{ switchPerHour != null ? `${switchPerHour}/h` : '—' }}</span>
          </div>
          <div class="lr-rows">
            <div class="lr-row">
              <span class="lr-label">
                Fréquence de commutation <span class="lr-sub">(24h glissantes)</span>
              </span>
              <strong class="lr-value" :class="switchPerHour != null ? 'lr-good' : 'lr-plain'">
                {{ switchPerHour != null ? `${switchPerHour} switch/h` : '—' }}
              </strong>
            </div>
            <div class="lr-row">
              <span class="lr-label">Cible recommandée</span>
              <span class="lr-value lr-plain">{{ '< 4/h' }}</span>
            </div>
            <div class="lr-row">
              <span class="lr-label">Impact performance</span>
              <span class="badge" :class="impactTone">{{ impactLabel }}</span>
            </div>
          </div>
        </article>
      </div>

      <!-- Détail des groupes REDO (lignes de groupes + membres) -->
      <article class="content-card mini">
        <div class="lr-card-head">
          <h4><i class="pi pi-file lr-ico gray" aria-hidden="true"></i>Détail des groupes REDO</h4>
          <span class="badge muted-b">{{ groupsLabel }}</span>
        </div>
        <p class="lr-hint">
          Chaque groupe contient un ou plusieurs membres (copies physiques). Oracle écrit
          simultanément dans tous les membres d'un groupe pour le multiplexage.
        </p>
        <div class="lr-groups">
          <div
            v-for="g in redo" :key="String(g['group#'])"
            class="lr-group" :class="{ current: isCurrent(g.status) }"
          >
            <div class="lr-group-left">
              <span class="lr-num">{{ g['group#'] ?? '—' }}</span>
              <div class="lr-group-id">
                <div class="lr-group-name">Groupe #{{ g['group#'] ?? '—' }}</div>
                <template v-if="membersOf(g['group#']).length">
                  <div
                    v-for="m in membersOf(g['group#'])" :key="String(m.member)"
                    class="lr-path" :title="String(m.member ?? '')"
                  >{{ m.member || '—' }}</div>
                </template>
                <div v-else class="lr-path">—</div>
              </div>
            </div>
            <div class="lr-group-right">
              <span class="lr-size">{{ g.size_mb != null ? `${g.size_mb} MB` : '—' }}</span>
              <span class="badge" :class="statusTone(g.status)">{{ statusLabel(g.status) }}</span>
              <span
                class="lr-raw"
                :title="g.status ? `Oracle V$LOG STATUS: ${g.status}` : undefined"
              >({{ g.status || '—' }})</span>
            </div>
          </div>
        </div>
      </article>

      <!-- Carte « configuration optimale » (maquette) -->
      <section v-if="groupCount >= 3" class="lr-opt">
        <div class="lr-opt-head">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          <p>Votre configuration est optimale</p>
        </div>
        <ul class="lr-opt-list">
          <li>Maintenez cette configuration - elle protège efficacement vos données</li>
          <li>Surveillez l'évolution de l'activité dans le temps</li>
          <li>Vérifiez que les membres de chaque groupe restent sur des disques distincts</li>
        </ul>
      </section>

      <!-- Recommandations (maquette : carte jaune, état non multiplexé) -->
      <section v-if="!multiplexed" class="lr-reco">
        <h4 class="lr-reco-title">Recommandations</h4>
        <div class="lr-reco-card">
          <div class="lr-reco-body">
            <i class="pi pi-eye lr-reco-ico" aria-hidden="true"></i>
            <div class="lr-reco-main">
              <div class="lr-reco-head">
                <span class="lr-reco-name">REDO LOG non multiplexés</span>
                <span class="badge warn sm">Surveillance</span>
              </div>
              <p class="lr-reco-text">
                Chaque groupe REDO n'a qu'une seule copie (1 membre). En cas de perte du disque
                contenant les fichiers REDO, les transactions en cours seront perdues et la base
                pourrait nécessiter une restauration complète.
              </p>
              <div class="lr-reco-action">
                <i class="pi pi-arrow-right" aria-hidden="true"></i>
                <p>Ajouter un membre à chaque groupe REDO sur un disque séparé</p>
              </div>
              <div class="lr-reco-foot">
                <span class="lr-reco-gain">Gain potentiel : +5%</span>
                <button
                  type="button"
                  class="lr-reco-btn"
                  :aria-expanded="openScript"
                  @click="openScript = !openScript"
                >
                  <i class="pi pi-code" aria-hidden="true"></i>
                  <span>{{ openScript ? 'Masquer le script' : 'Voir le script SQL' }}</span>
                  <i class="pi pi-chevron-down" :class="{ open: openScript }" aria-hidden="true"></i>
                </button>
              </div>
              <div v-if="openScript" class="sql-script-panel">
                <div class="sql-script-note">
                  <i class="pi pi-info-circle" aria-hidden="true"></i>
                  <span><strong>Exemples de commandes SQL à adapter</strong> — Remplacez les valeurs selon votre environnement avant exécution.</span>
                </div>
                <div class="sql-script-meta">
                  <span class="sql-badge" :class="REDO_SCRIPT_META.online ? 'ok' : 'dur'">{{ REDO_SCRIPT_META.online ? '✓ En ligne' : 'Arrêt requis' }}</span>
                  <span v-if="REDO_SCRIPT_META.sysdba" class="sql-badge" style="background:#faf5ff;color:#7e22ce;border-color:#e9d5ff">SYSDBA</span>
                  <span class="sql-badge dur">{{ REDO_SCRIPT_META.duration }}</span>
                  <span class="sql-badge ver">Oracle {{ REDO_SCRIPT_META.minVersion }}+</span>
                  <span class="sql-badge prereq">{{ REDO_SCRIPT_META.prerequisites }}</span>
                  <button type="button" class="sql-script-copy" :class="{ copied }" title="Copier le script" aria-label="Copier le script" @click="copyRecoScript"><i class="pi" :class="copied ? 'pi-check' : 'pi-copy'" aria-hidden="true"></i></button>
                </div>
                <pre class="sql-script-pre">{{ recoScript }}</pre>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* Canoniques (copiées verbatim) */
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.content-card.mini{padding:1rem}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}
.badge.good{background:#ecfdf5;color:#15803d}
.badge.warn{background:#fffbeb;color:#b45309}
.badge.bad{background:#fef2f2;color:#dc2626}
.badge.info{background:#eff6ff;color:#2563eb}
.badge.muted-b{background:#f3f4f6;color:#4b5563}
.badge.sm{font-size:.68rem;padding:.1rem .4rem}
.muted{color:#6b7280;font-size:.82rem}

/* Structure onglet REDO (maquette05_view3) */
.lr-stack{display:flex;flex-direction:column;gap:1rem}
.lr-synth{padding:1rem;border:1px solid #bbf7d0;background:#f0fdf4;border-radius:.5rem}
.lr-synth-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.25rem}
.lr-synth-title{display:flex;align-items:center;gap:.5rem;min-width:0}
.lr-synth-title i{color:#16a34a;font-size:1.25rem}
.lr-synth-title h3{margin:0;font-size:1.125rem;font-weight:600;color:#111827}
.lr-synth-text{margin:0;font-size:.875rem;color:#166534}
.lr-grid{display:grid;grid-template-columns:1fr;gap:1rem}
.lr-card-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.75rem}
.lr-card-head h4{margin:0;display:flex;align-items:center;gap:.375rem;font-size:.875rem;font-weight:600;color:#111827}
.lr-ico.blue{color:#2563eb}
.lr-ico.amber{color:#f59e0b}
.lr-ico.gray{color:#4b5563}
.lr-rows{display:flex;flex-direction:column}
.lr-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.625rem 0;border-bottom:1px solid #f3f4f6}
.lr-row:last-child{border-bottom:0}
.lr-label{font-size:.875rem;color:#4b5563}
.lr-sub{font-size:.75rem;color:#9ca3af}
.lr-value{font-size:.875rem;font-weight:600;color:#111827}
.lr-good{color:#16a34a}
.lr-plain{font-weight:400;color:#6b7280}
.lr-alert{display:flex;align-items:flex-start;gap:.375rem;margin:.75rem 0 0;padding:.5rem;border:1px solid #fee2e2;border-radius:.25rem;background:#fef2f2;font-size:.75rem;color:#b91c1c}
.lr-alert i{font-size:.75rem;margin-top:.1rem}
.lr-hint{margin:0 0 .75rem;font-size:.75rem;color:#6b7280;line-height:1.5}
.lr-groups{display:flex;flex-direction:column;gap:.5rem}
.lr-group{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.75rem;border:1px solid #e5e7eb;border-radius:.5rem;background:rgba(249,250,251,.3)}
.lr-group.current{border-color:#bbf7d0;background:rgba(240,253,244,.3)}
.lr-group-left{display:flex;align-items:center;gap:.75rem;min-width:0}
.lr-num{display:flex;align-items:center;justify-content:center;width:2rem;height:2rem;flex-shrink:0;border-radius:999px;background:#f3f4f6;font-size:.875rem;font-weight:700;color:#4b5563}
.lr-group.current .lr-num{background:#dcfce7;color:#16a34a}
.lr-group-id{min-width:0}
.lr-group-name{font-size:.875rem;font-weight:500;color:#111827}
.lr-path{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.75rem;color:#6b7280;max-width:28rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lr-group-right{display:flex;align-items:center;gap:.5rem;flex-shrink:0}
.lr-size{font-size:.875rem;color:#4b5563}
.lr-raw{font-size:.625rem;color:#9ca3af;margin-left:.25rem}
.lr-opt{padding:1rem;border:1px solid #bbf7d0;border-radius:.5rem;background:#f0fdf4}
.lr-opt-head{display:flex;align-items:flex-start;gap:.75rem}
.lr-opt-head i{color:#16a34a;font-size:1.25rem;margin-top:.1rem}
.lr-opt-head p{margin:0;font-size:.875rem;font-weight:500;color:#14532d}
.lr-opt-list{margin:.375rem 0 0;padding-left:1rem;list-style:disc;color:#15803d;font-size:.75rem;line-height:1.6}
.lr-reco{display:flex;flex-direction:column;gap:.5rem}
.lr-reco-title{margin:0;font-size:.75rem;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:.02em}
.lr-reco-card{border:1px solid #fde047;border-radius:.5rem;background:#fefce8;overflow:hidden}
.lr-reco-body{display:flex;align-items:flex-start;gap:.625rem;padding:.75rem}
.lr-reco-ico{color:#a16207;margin-top:.1rem}
.lr-reco-main{flex:1;min-width:0}
.lr-reco-head{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:.25rem}
.lr-reco-name{font-size:.875rem;font-weight:600;color:#111827}
.lr-reco-text{margin:0;font-size:.75rem;color:#4b5563;line-height:1.5}
.lr-reco-action{display:flex;align-items:center;gap:.375rem;margin-top:.375rem}
.lr-reco-action i{font-size:.75rem;color:#9ca3af}
.lr-reco-action p{margin:0;font-size:.75rem;font-weight:500;color:#374151}
.lr-reco-foot{display:flex;align-items:center;gap:.75rem;margin-top:.5rem}
.lr-reco-gain{font-size:.625rem;color:#9ca3af}
.lr-reco-btn{display:inline-flex;align-items:center;gap:.25rem;margin-left:auto;padding:0;border:0;background:none;font:inherit;font-size:.625rem;font-weight:500;color:#ea580c;cursor:pointer;transition:color .15s}
.lr-reco-btn:hover{color:#c2410c}
.lr-reco-btn:focus-visible{outline:2px solid #f59e0b;outline-offset:2px}
.lr-reco-btn i.pi-chevron-down{transition:transform .15s ease;font-size:.6rem}
.lr-reco-btn i.pi-chevron-down.open{transform:rotate(180deg)}
@media (max-width:640px){
  .lr-group{flex-direction:column;align-items:flex-start}
  .lr-path{max-width:100%}
}
</style>
