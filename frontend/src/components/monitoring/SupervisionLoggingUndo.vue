<script setup lang="ts">
// Onglet UNDO (maquette05_view4 — « Configuration UNDO »).
// Textes FR repris verbatim de la maquette ; données = props uniquement (anti-fabrication).
// Payload undo (Phase 0b) : retention_seconds, tablespace, management, file_count, total_mb,
// max_mb (MB), used_mb, used_pct, autoextend, active_segments, ssolderrcnt_24h,
// max_query_seconds, ora30036_24h, files[{file_name, size_mb, autoextensible, max_mb}].
import { computed, ref } from 'vue'
import {
  undoRetentionScript,
  UNDO_SCRIPT_META
} from '@/utils/journalisationScripts'

const props = defineProps<{
  hasReal: boolean
  undo: Record<string, any> | null
}>()

/* ---------- Script SQL de la reco (Deynao undo_retention) ---------- */

const openScript = ref(false)
const copied = ref(false)
// Calculé depuis props directement (indépendant de l'ordre des computeds).
const recoScript = computed(() => {
  const sec = num(props.undo?.retention_seconds)
  const min = sec != null ? Math.floor(sec / 60) : null
  return undoRetentionScript({
    tablespace: props.undo?.tablespace,
    retentionSec: sec,
    retentionMin: min
  })
})
async function copyRecoScript(): Promise<void> {
  try {
    await navigator.clipboard.writeText(recoScript.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    /* presse-papiers indisponible : silencieux */
  }
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

type Tone = 'good' | 'warn' | 'bad' | 'info' | 'muted-b'
interface Status {
  label: string
  tone: Tone
}

/* ---------- Rétention (bandeau + politique) ---------- */

const retentionSec = computed(() => num(props.undo?.retention_seconds))
const retentionMin = computed(() =>
  retentionSec.value != null ? Math.floor(retentionSec.value / 60) : null
)
// Barème (contrat) : ≥30 min Optimal / ≥15 min Surveiller / <15 min Attention.
const retentionBadge = computed<Status>(() => {
  const m = retentionMin.value
  if (m == null) return { label: '—', tone: 'muted-b' }
  if (m >= 30) return { label: 'Optimal', tone: 'good' }
  if (m >= 15) return { label: 'Surveiller', tone: 'warn' }
  return { label: 'Attention', tone: 'bad' }
})
const retentionChip = computed(() =>
  retentionMin.value != null ? `${retentionMin.value}min` : '—'
)
// Sous la cible (< 1800 s) : textes maquette « Rétention standard… » / « Standard — … ».
const underTarget = computed(() => retentionSec.value != null && retentionSec.value < 1800)
const retentionValue = computed(() =>
  retentionSec.value != null && retentionMin.value != null
    ? `${retentionSec.value}s (${retentionMin.value}min)`
    : '—'
)
const retentionBoxTone = computed(() => {
  const s = retentionSec.value
  if (s == null) return 'gray'
  return s < 1800 ? 'yellow' : 'green'
})
const retentionValueTone = computed<Tone>(() => {
  const s = retentionSec.value
  if (s == null) return 'muted-b'
  return s < 1800 ? 'warn' : 'good'
})

/* ---------- État du tablespace (espace) ---------- */

const usedMb = computed(() => num(props.undo?.used_mb))
const totalMb = computed(() => num(props.undo?.total_mb))
const maxMb = computed(() => num(props.undo?.max_mb))
const usedPct = computed(() => num(props.undo?.used_pct))
const ssolderrcnt = computed(() => num(props.undo?.ssolderrcnt_24h))

// Espace sain : used_pct < 70 et aucune erreur ORA-01555 sur 24 h (contrat).
const spaceHealthy = computed(
  () => usedPct.value != null && usedPct.value < 70 && (ssolderrcnt.value ?? 0) === 0
)
// La maquette n'expose que l'état sain ; sinon vocabulaire de statut de la page.
const spaceLabel = computed(() => {
  if (usedPct.value == null) return '—'
  return spaceHealthy.value ? 'Espace sain' : 'Attention'
})
const spaceTone = computed<Tone>(() => {
  if (usedPct.value == null) return 'muted-b'
  return spaceHealthy.value ? 'good' : 'bad'
})

// % de la capacité max autoextend (maquette : « <0.1% » + title détaillé).
const pctMax = computed(() => {
  const max = maxMb.value
  const used = usedMb.value
  if (max == null || max <= 0 || used == null) return null
  return (used / max) * 100
})
const pctMaxLabel = computed(() => {
  const p = pctMax.value
  if (p == null) return '—'
  return p < 0.1 ? '<0.1%' : `${p.toFixed(1)}%`
})
const pctTitle = computed(() => {
  const current = usedPct.value
  const max = pctMax.value
  if (current == null || max == null) return undefined
  return `${Math.round(current)} % du fichier actuel · ${Math.round(max)} % de la limite MAXSIZE`
})
const barWidth = computed(() => {
  const p = usedPct.value
  if (p == null) return 0
  return Math.min(100, Math.max(0, p))
})

/* ---------- Formats (MB → TB/GB lisible) ---------- */

const usedLabel = computed(() => (usedMb.value != null ? `${usedMb.value} MB` : '—'))
const totalLabel = computed(() => (totalMb.value != null ? `${totalMb.value} MB` : '—'))
const maxLabel = computed(() => {
  const v = maxMb.value
  if (v == null) return '—'
  if (v >= 1048576) return `${Math.round(v / 1048576)} TB`
  if (v >= 1024) return `${Math.round(v / 1024)} GB`
  return `${Math.round(v)} MB`
})
const tablespaceLabel = computed(() => String(props.undo?.tablespace || '—'))
const fileCountLabel = computed(() => {
  const v = num(props.undo?.file_count)
  return v != null ? String(v) : '—'
})
const managementLabel = computed(() => String(props.undo?.management || '—'))
const segmentsLabel = computed(() => {
  const v = num(props.undo?.active_segments)
  return v != null ? String(v) : '—'
})
const filePaths = computed<string[]>(() => {
  const files = props.undo?.files
  if (!Array.isArray(files)) return []
  return files
    .map((f: Record<string, any>) => String(f?.file_name ?? ''))
    .filter((p) => p.length > 0)
})

/* ---------- Configuration & Sécurité ---------- */

const autoextend = computed<boolean | null>(() => {
  const v = props.undo?.autoextend
  if (v == null) return null
  return Boolean(v)
})
const autoextendLabel = computed(() => {
  const a = autoextend.value
  return a == null ? '—' : a ? 'Activé' : 'Désactivé'
})
const autoextendTone = computed<Tone>(() => {
  const a = autoextend.value
  return a == null ? 'muted-b' : a ? 'good' : 'bad'
})
const autoextendBoxTone = computed(() => {
  const a = autoextend.value
  return a == null ? 'gray' : a ? 'green' : 'red'
})

// ORA-30036 : 0 → « Aucun risque » + texte maquette ; sinon nombre d'occurrences (payload).
const ora30036 = computed(() => num(props.undo?.ora30036_24h))
const ora30036Ok = computed(() => ora30036.value === 0)
const ora30036Label = computed(() => {
  const n = ora30036.value
  if (n == null) return '—'
  return n === 0 ? 'Aucun risque' : String(n)
})
const ora30036Tone = computed<Tone>(() => {
  const n = ora30036.value
  if (n == null) return 'muted-b'
  return n === 0 ? 'good' : 'bad'
})
const ora30036BoxTone = computed(() => {
  const n = ora30036.value
  return n == null ? 'gray' : n === 0 ? 'green' : 'red'
})

/* ---------- Recommandation (seulement si rétention < 1800 s) ---------- */

const showRec = computed(() => underTarget.value)
const recDesc = computed(() => {
  const s = retentionSec.value
  const m = retentionMin.value
  if (s == null || m == null) return '—'
  return (
    `La rétention UNDO est de ${s}s (${m}min). ` +
    'Cible recommandée : ≥1800s (30min) pour éviter ORA-01555 sur les requêtes longues.'
  )
})
</script>

<template>
  <div class="tab-pane">
    <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>
    <div v-else-if="!undo" class="muted">Données UNDO non collectées.</div>

    <div v-else class="lu-stack">
      <!-- Bandeau rétention (maquette : carte jaune + badges + texte ORA-01555) -->
      <section class="lu-banner" :class="`t-${retentionBadge.tone}`">
        <div class="lu-banner-head">
          <div class="lu-banner-title">
            <i class="pi pi-history" aria-hidden="true"></i>
            <h3>Configuration UNDO</h3>
          </div>
          <div class="lu-banner-badges">
            <span class="badge" :class="retentionBadge.tone">{{ retentionBadge.label }}</span>
            <span class="badge chip">{{ retentionChip }}</span>
          </div>
        </div>
        <p v-if="underTarget" class="lu-banner-text">Rétention standard — Cible recommandée : ≥30 minutes pour protéger les requêtes longues (ORA-01555)</p>
      </section>

      <!-- État du tablespace + Configuration & Sécurité (maquette : grid grid-cols-1 gap-4) -->
      <div class="lu-grid">
        <article class="content-card mini">
          <div class="card-head row">
            <h4>
              <i class="pi pi-database lu-ico blue" aria-hidden="true"></i>État du tablespace
            </h4>
            <span class="badge info lu-mono">{{ tablespaceLabel }}</span>
          </div>

          <div class="lu-health">
            <div class="lu-health-row">
              <span class="lu-health-label" :class="spaceTone">{{ spaceLabel }}</span>
              <strong
                class="lu-health-value" :class="spaceTone"
                :title="pctTitle"
              >{{ pctMaxLabel }}</strong>
            </div>
            <div
              class="lu-bar" role="progressbar"
              aria-valuemin="0" aria-valuemax="100"
              :aria-valuenow="Math.round(barWidth)"
              aria-label="Utilisation de l'espace UNDO"
            >
              <div class="lu-bar-fill" :class="spaceTone" :style="{ width: `${barWidth}%` }"></div>
            </div>
            <div class="lu-meta">
              <span>Utilisé: {{ usedLabel }}</span>
              <span>Total: {{ totalLabel }}</span>
              <span>Capacité max (autoextend): {{ maxLabel }}</span>
            </div>
          </div>

          <div class="lu-rows">
            <div class="lu-row">
              <span class="lu-label">Nombre de fichiers</span>
              <strong class="lu-value">{{ fileCountLabel }}</strong>
            </div>
            <div class="lu-row">
              <span class="lu-label">Mode de gestion</span>
              <span class="badge" :class="managementLabel === '—' ? 'muted-b' : 'info'">
                {{ managementLabel }}
              </span>
            </div>
            <div class="lu-row">
              <span class="lu-label">Segments actifs</span>
              <strong class="lu-value">{{ segmentsLabel }}</strong>
            </div>
            <div class="lu-row col">
              <span class="lu-label sm">Emplacement des fichiers de données</span>
              <template v-if="filePaths.length">
                <p v-for="p in filePaths" :key="p" class="lu-path" :title="p">{{ p }}</p>
              </template>
              <p v-else class="lu-path">—</p>
            </div>
          </div>
        </article>

        <article class="content-card mini">
          <div class="card-head">
            <h4>
              <i class="pi pi-cog lu-ico gray" aria-hidden="true"></i>Configuration & Sécurité
            </h4>
          </div>

          <div class="lu-boxes">
            <!-- Politique de rétention -->
            <div class="lu-box" :class="retentionBoxTone">
              <div class="lu-box-head">
                <span class="lu-box-label">Politique de rétention</span>
                <strong class="lu-box-value" :class="retentionValueTone">{{ retentionValue }}</strong>
              </div>
              <p v-if="underTarget" class="lu-box-text warn">
                Standard — Augmenter à ≥1800s pour les requêtes longues
              </p>
              <div class="lu-box-note">Cible recommandée : ≥1800s (30min)</div>
            </div>

            <!-- Extension automatique -->
            <div class="lu-box" :class="autoextendBoxTone">
              <div class="lu-box-head">
                <span class="lu-box-label">Extension automatique</span>
                <span class="badge" :class="autoextendTone">{{ autoextendLabel }}</span>
              </div>
              <p v-if="autoextend" class="lu-box-text green">
                Croissance automatique en cas de besoin
              </p>
              <div class="lu-box-note md">Taille maximale: {{ maxLabel }}</div>
            </div>

            <!-- Risque saturation UNDO (ORA-30036) -->
            <div class="lu-box" :class="ora30036BoxTone">
              <div class="lu-box-head">
                <span class="lu-box-label">Risque saturation UNDO (ORA-30036)</span>
                <span class="badge" :class="ora30036Tone">{{ ora30036Label }}</span>
              </div>
              <p v-if="ora30036Ok" class="lu-box-text green">
                Aucune erreur de saturation observée sur les dernières 24 h
              </p>
            </div>
          </div>
        </article>
      </div>

      <!-- Recommandations (carte « Optimiser la rétention UNDO », seulement si < 1800 s) -->
      <section v-if="showRec" class="lu-reco">
        <h4 class="lu-reco-title">Recommandations</h4>
        <div class="lu-reco-card">
          <div class="lu-reco-body">
            <i class="pi pi-info-circle lu-reco-ico" aria-hidden="true"></i>
            <div class="lu-reco-main">
              <div class="lu-reco-head">
                <span class="lu-reco-name">Optimiser la rétention UNDO</span>
                <span class="badge info sm">Optimisation</span>
              </div>
              <p class="lu-reco-text">{{ recDesc }}</p>
              <div class="lu-reco-action">
                <i class="pi pi-arrow-right" aria-hidden="true"></i>
                <p>Augmenter UNDO_RETENTION à 1800 secondes (30 minutes)</p>
              </div>
              <div class="lu-reco-foot">
                <span class="lu-reco-gain">Gain potentiel : +5%</span>
                <button
                  type="button"
                  class="lu-reco-btn"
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
                  <span class="sql-badge" :class="UNDO_SCRIPT_META.online ? 'ok' : 'dur'">{{ UNDO_SCRIPT_META.online ? '✓ En ligne' : 'Arrêt requis' }}</span>
                  <span v-if="UNDO_SCRIPT_META.sysdba" class="sql-badge" style="background:#faf5ff;color:#7e22ce;border-color:#e9d5ff">SYSDBA</span>
                  <span class="sql-badge dur">{{ UNDO_SCRIPT_META.duration }}</span>
                  <span class="sql-badge ver">Oracle {{ UNDO_SCRIPT_META.minVersion }}+</span>
                  <span class="sql-badge prereq">{{ UNDO_SCRIPT_META.prerequisites }}</span>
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
.card-head{margin-bottom:1rem}
.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:center}
.card-head h4{margin:0;display:flex;align-items:center;gap:.375rem;font-size:.875rem;font-weight:600;color:#111827}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700;white-space:nowrap}
.badge.good{background:#ecfdf5;color:#15803d}
.badge.warn{background:#fffbeb;color:#b45309}
.badge.bad{background:#fef2f2;color:#dc2626}
.badge.info{background:#eff6ff;color:#2563eb}
.badge.muted-b{background:#f3f4f6;color:#4b5563}
.badge.sm{font-size:.68rem;padding:.1rem .4rem}
.badge.chip{background:#f9fafb;color:#4b5563;border:1px solid #d1d5db}
.muted{color:#6b7280;font-size:.88rem}

/* Structure onglet UNDO (maquette05_view4) */
.lu-stack{display:flex;flex-direction:column;gap:1rem}
.lu-grid{display:grid;grid-template-columns:1fr;gap:1rem}
.lu-ico.blue{color:#2563eb}
.lu-ico.gray{color:#6b7280}

/* Bandeau rétention (maquette : bg-yellow-50 / border-yellow-200) */
.lu-banner{padding:1rem;border:1px solid;border-radius:.5rem}
.lu-banner.t-good{background:#f0fdf4;border-color:#bbf7d0}
.lu-banner.t-warn{background:#fefce8;border-color:#fde68a}
.lu-banner.t-bad{background:#fef2f2;border-color:#fecaca}
.lu-banner.t-muted-b{background:#f9fafb;border-color:#e5e7eb}
.lu-banner-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;margin-bottom:.25rem}
.lu-banner-title{display:flex;align-items:center;gap:.5rem;min-width:0}
.lu-banner-title i{font-size:1.25rem}
.lu-banner.t-good .lu-banner-title i{color:#16a34a}
.lu-banner.t-warn .lu-banner-title i{color:#ca8a04}
.lu-banner.t-bad .lu-banner-title i{color:#dc2626}
.lu-banner.t-muted-b .lu-banner-title i{color:#9ca3af}
.lu-banner-title h3{margin:0;font-size:1.125rem;font-weight:600;color:#111827}
.lu-banner-badges{display:flex;align-items:center;gap:.5rem}
.lu-banner-text{margin:.25rem 0 0;font-size:.875rem;line-height:1.45}
.lu-banner.t-good .lu-banner-text{color:#166534}
.lu-banner.t-warn .lu-banner-text{color:#854d0e}
.lu-banner.t-bad .lu-banner-text{color:#b91c1c}
.lu-banner.t-muted-b .lu-banner-text{color:#4b5563}

/* État du tablespace : espace sain + jauge + méta */
.lu-health{display:flex;flex-direction:column;gap:.5rem;margin-bottom:.75rem}
.lu-health-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.lu-health-label{font-size:.875rem;font-weight:500}
.lu-health-value{font-size:.875rem;font-weight:700}
.lu-health-label.good,.lu-health-value.good{color:#16a34a}
.lu-health-label.bad,.lu-health-value.bad{color:#dc2626}
.lu-health-label.muted-b,.lu-health-value.muted-b{color:#6b7280}
.lu-bar{width:100%;height:.5rem;background:#e5e7eb;border-radius:999px;overflow:hidden}
.lu-bar-fill{height:100%;border-radius:999px;transition:width .3s}
.lu-bar-fill.good{background:#22c55e}
.lu-bar-fill.bad{background:#ef4444}
.lu-bar-fill.muted-b{background:#94a3b8}
.lu-meta{display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap;font-size:.75rem;color:#6b7280}

/* Lignes divisées (maquette : divide-y divide-gray-100) */
.lu-rows{display:flex;flex-direction:column}
.lu-row{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.5rem 0}
.lu-row + .lu-row{border-top:1px solid #f3f4f6}
.lu-row.col{display:block}
.lu-label{font-size:.875rem;color:#4b5563}
.lu-label.sm{font-size:.75rem;color:#6b7280}
.lu-value{font-size:.875rem;font-weight:600;color:#111827}
.lu-path{margin:.125rem 0 0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.75rem;color:#374151;word-break:break-all}
.lu-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}

/* Configuration & Sécurité : 3 encarts */
.lu-boxes{display:flex;flex-direction:column;gap:.75rem}
.lu-box{padding:.75rem;border:1px solid;border-radius:.5rem}
.lu-box.yellow{background:#fefce8;border-color:#fde68a}
.lu-box.green{background:#f0fdf4;border-color:#bbf7d0}
.lu-box.red{background:#fef2f2;border-color:#fecaca}
.lu-box.gray{background:#f9fafb;border-color:#e5e7eb}
.lu-box-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.25rem}
.lu-box-label{font-size:.875rem;font-weight:500;color:#111827}
.lu-box-value{font-size:.875rem;font-weight:700}
.lu-box-value.warn{color:#a16207}
.lu-box-value.good{color:#15803d}
.lu-box-value.bad{color:#b91c1c}
.lu-box-value.muted-b{color:#6b7280}
.lu-box-text{margin:0;font-size:.75rem;line-height:1.5}
.lu-box-text.warn{color:#a16207}
.lu-box-text.green{color:#15803d}
.lu-box-note{margin-top:.375rem;font-size:.625rem;color:#9ca3af}
.lu-box-note.md{font-size:.75rem;color:#6b7280}

/* Recommandations (maquette : carte bleue info) */
.lu-reco{display:flex;flex-direction:column;gap:.5rem}
.lu-reco-title{margin:0;font-size:.75rem;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:.025em}
.lu-reco-card{border:1px solid #bfdbfe;border-radius:.5rem;background:#eff6ff;overflow:hidden}
.lu-reco-body{display:flex;align-items:flex-start;gap:.625rem;padding:.75rem}
.lu-reco-ico{color:#1d4ed8;margin-top:.1rem}
.lu-reco-main{flex:1;min-width:0}
.lu-reco-head{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin-bottom:.25rem}
.lu-reco-name{font-size:.875rem;font-weight:600;color:#111827}
.lu-reco-text{margin:0;font-size:.75rem;color:#4b5563;line-height:1.625}
.lu-reco-action{display:flex;align-items:center;gap:.375rem;margin-top:.375rem}
.lu-reco-action i{font-size:.75rem;color:#9ca3af}
.lu-reco-action p{margin:0;font-size:.75rem;font-weight:500;color:#374151}
.lu-reco-foot{display:flex;align-items:center;gap:.75rem;margin-top:.5rem}
.lu-reco-gain{font-size:.625rem;color:#9ca3af}
.lu-reco-btn{display:inline-flex;align-items:center;gap:.25rem;margin-left:auto;padding:0;border:0;background:none;font:inherit;font-size:.625rem;font-weight:500;color:#ea580c;cursor:pointer;transition:color .15s}
.lu-reco-btn:hover{color:#c2410c}
.lu-reco-btn:focus-visible{outline:2px solid #f59e0b;outline-offset:2px}
.lu-reco-btn i.pi-chevron-down{transition:transform .15s ease;font-size:.6rem}
.lu-reco-btn i.pi-chevron-down.open{transform:rotate(180deg)}

@media (max-width:640px){
  .lu-banner-head{flex-direction:column;align-items:flex-start}
  .lu-meta{flex-direction:column;gap:.25rem}
}
</style>
