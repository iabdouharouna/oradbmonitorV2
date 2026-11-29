<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » (maquettes 05_supervision_view + 05_supervision_view11) :
//   1. Indicateurs opérationnels — 3 cartes statut (ARCHIVELOG / REDO LOG / UNDO)
//   2. Capacité de récupération — 4 tuiles d'évaluation
//   3. Recommandations prioritaires — items conditionnels (payload)
// Anti-fabrication : chiffres = payload uniquement ; `—` si clé absente ; textes statiques = maquette (FR).
// Badges/tuiles : seuils repris de la maquette (< 4/h, ≥ 30 min) et des règles KPI du parent
// (Phase 0) — aucun seuil inventé. La maquette ne documente pas les variantes « bon état » de
// certaines tuiles : textes statiques + couleur dynamique (même convention que l'onglet Processus).
import { computed, ref } from 'vue'
import {
  undoRetentionScript,
  redoMultiplexScript,
  firstSingleMemberGroupNo,
  UNDO_SCRIPT_META,
  REDO_SCRIPT_META
} from '@/utils/journalisationScripts'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

const db = computed<Record<string, any>>(() => props.payload?.database || {})
const redo = computed<any[]>(() => props.payload?.redo || [])
const arch = computed<Record<string, any>>(() => props.payload?.archived_log_stats || {})
const fra = computed<Record<string, any>>(() => props.payload?.fra || {})
const undo = computed<Record<string, any> | null>(() => props.payload?.undo || null)
const switches24h = computed<number | null>(() => {
  const v = props.payload?.switches_24h
  return typeof v === 'number' && Number.isFinite(v) ? v : null
})

const isArchivelog = computed(() => String(db.value.log_mode || '').toUpperCase() === 'ARCHIVELOG')

/* ---------- Carte ARCHIVELOG ---------- */

/** Durée depuis la dernière archive (« 16h 6min » en maquette). */
const lastArchiveLabel = computed(() => {
  const raw = arch.value.last_completion_time
  if (typeof raw !== 'string' || !raw) return '—'
  // Le backend sérialise un datetime naive (« YYYY-MM-DD HH:MM:SS[.ffffff] »).
  const iso = raw.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1')
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return '—'
  const diffMin = Math.floor((Date.now() - ts) / 60000)
  if (!Number.isFinite(diffMin) || diffMin < 0) return '—'
  const d = Math.floor(diffMin / 1440)
  const h = Math.floor((diffMin % 1440) / 60)
  const m = diffMin % 60
  if (d > 0) return `${d}j ${h}h`
  if (h > 0) return `${h}h ${m}min`
  return `${m}min`
})

const fraName = computed(() => fra.value.name || '—')
const fraUsedGb = computed(() =>
  typeof fra.value.used_gb === 'number' ? `${fra.value.used_gb} GB` : '—'
)

/* ---------- Carte REDO LOG ---------- */

const redoTotalMb = computed<number | null>(() => {
  if (!redo.value.length) return null
  return redo.value.reduce((sum, g) => sum + (Number(g?.size_mb) || 0), 0)
})
const redoMultiplexed = computed(
  () => redo.value.length > 0 && redo.value.every((g) => Number(g?.members) >= 2)
)
const minMembers = computed<number | null>(() => {
  if (!redo.value.length) return null
  return redo.value.reduce((min, g) => Math.min(min, Number(g?.members) || 0), Infinity)
})
const switchPerHour = computed<number | null>(() =>
  switches24h.value != null ? Math.round((switches24h.value / 24) * 10) / 10 : null
)

/* ---------- Carte UNDO ---------- */

const retentionSec = computed<number | null>(() => {
  const v = undo.value?.retention_seconds
  return typeof v === 'number' && Number.isFinite(v) ? v : null
})
const retentionMin = computed<number | null>(() =>
  retentionSec.value != null ? Math.floor(retentionSec.value / 60) : null
)
const usedPct = computed<number | null>(() => {
  const v = undo.value?.used_pct
  return typeof v === 'number' && Number.isFinite(v) ? v : null
})
const maxLabel = computed(() => {
  const v = undo.value?.max_mb
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—'
  if (v >= 1048576) return `${Math.round(v / 1048576)} TB`
  if (v >= 1024) return `${Math.round(v / 1024)} GB`
  return `${Math.round(v)} MB`
})
const autoextendLabel = computed(() => {
  const v = undo.value?.autoextend
  if (v == null) return '—'
  return v ? 'OUI' : 'NON'
})

/* ---------- Badges des 3 cartes (seuils maquette + règles KPI parent) ---------- */

type Tone = 'good' | 'warn' | 'orange' | 'bad' | 'slate'
interface Badge {
  label: string
  tone: Tone
}

const archBadge = computed<Badge>(() => {
  if (!db.value.log_mode) return { label: '—', tone: 'slate' }
  return isArchivelog.value ? { label: 'Optimal', tone: 'good' } : { label: 'Attention', tone: 'orange' }
})
// Seuil maquette : « Cible recommandée : < 4/h ».
const redoBadge = computed<Badge>(() => {
  if (switchPerHour.value == null) return { label: '—', tone: 'slate' }
  return switchPerHour.value < 4 ? { label: 'Optimal', tone: 'good' } : { label: 'Attention', tone: 'orange' }
})
// Barème parent (Phase 0) : ≥30 min Optimal / ≥15 min Surveiller / sinon Attention.
const undoBadge = computed<Badge>(() => {
  if (retentionMin.value == null) return { label: '—', tone: 'slate' }
  if (retentionMin.value >= 30) return { label: 'Optimal', tone: 'good' }
  if (retentionMin.value >= 15) return { label: 'Surveiller', tone: 'warn' }
  return { label: 'Attention', tone: 'orange' }
})

/* ---------- 3 cartes statut (maquette : grid-cols-3) ---------- */

interface Kv {
  label: string
  value: string
  tone?: 'good' | 'bad'
}
interface IndCard {
  key: string
  icon: string
  iconTone: Tone
  name: string
  title: string
  badge: Badge
  value: string
  suffix: string
  valueTone: Tone | 'plain'
  note: string
  kvs: Kv[]
  bar: number | null
}

const indCards = computed<IndCard[]>(() => [
  {
    key: 'archivelog',
    icon: 'pi-save',
    // Icône = mode (verte si ARCHIVELOG) : la maquette affiche l'icône verte pour un mode actif.
    iconTone: isArchivelog.value ? 'good' : 'bad',
    name: 'ARCHIVELOG',
    title:
      "Mode ARCHIVELOG actif — Archives générées automatiquement. Dernier switch indique le rythme d'archivage. Cliquez pour voir les détails.",
    badge: archBadge.value,
    value: lastArchiveLabel.value,
    suffix: '',
    valueTone: 'plain',
    note: 'Dernier switch log',
    kvs: [
      { label: 'Destination', value: fraName.value },
      { label: 'Espace utilisé', value: fraUsedGb.value }
    ],
    bar: null
  },
  {
    key: 'redo',
    icon: 'pi-database',
    iconTone: redoBadge.value.tone,
    name: 'REDO LOG',
    title: 'Fréquence REDO optimale. La taille des redo logs est adaptée à la charge d\'écriture.',
    badge: redoBadge.value,
    value: switchPerHour.value != null ? String(switchPerHour.value) : '—',
    suffix: switchPerHour.value != null ? ' switch/h' : '',
    valueTone: redoBadge.value.tone,
    note: 'Cible recommandée : < 4/h',
    kvs: [
      { label: 'Taille totale', value: redoTotalMb.value != null ? `${redoTotalMb.value} MB` : '—' },
      redo.value.length
        ? {
            label: 'Multiplexé',
            value: redoMultiplexed.value ? 'OUI' : 'NON',
            tone: redoMultiplexed.value ? 'good' : 'bad'
          }
        : { label: 'Multiplexé', value: '—' }
    ],
    bar: null
  },
  {
    key: 'undo',
    icon: 'pi-history',
    iconTone: undoBadge.value.tone,
    name: 'UNDO',
    title: 'UNDO optimal — Espace suffisant pour les transactions et rollbacks.',
    badge: undoBadge.value,
    value: usedPct.value != null ? (usedPct.value < 1 ? '<1' : String(usedPct.value)) : '—',
    suffix: usedPct.value != null ? '%' : '',
    valueTone: undoBadge.value.tone,
    note: 'Utilisation espace UNDO',
    kvs: [
      autoextendLabel.value === '—'
        ? { label: 'Autoextend', value: '—' }
        : {
            label: 'Autoextend',
            value: autoextendLabel.value,
            tone: autoextendLabel.value === 'OUI' ? 'good' : 'bad'
          },
      { label: 'Capacité max', value: maxLabel.value }
    ],
    bar: usedPct.value
  }
])

/* ---------- Capacité de récupération (4 tuiles) ---------- */

type CapState = 'ok' | 'warn' | 'crit'
interface CapTile {
  key: string
  state: CapState
  title: string
  name: string
  desc: string
}

const capTiles = computed<CapTile[]>(() => {
  const modeState: CapState = !db.value.log_mode ? 'warn' : isArchivelog.value ? 'ok' : 'crit'
  return [
    {
      key: 'hot-backup',
      state: modeState,
      title: 'Sauvegarde pendant que la base fonctionne — nécessite le mode ARCHIVELOG',
      name: 'Sauvegarde à chaud',
      desc: 'Sauvegarde possible sans arrêt de la base'
    },
    {
      key: 'pitr',
      state: modeState,
      title: 'Restauration de la base à un instant précis dans le passé',
      name: 'Récupération point-in-time',
      desc: "Restauration à n'importe quel instant possible (PITR)"
    },
    {
      key: 'rollback',
      state: retentionMin.value != null && retentionMin.value >= 30 ? 'ok' : 'warn',
      title: 'Annulation des transactions et cohérence des lectures longues',
      name: 'Protection rollback',
      // « 15min » est une mesure (undo.retention_seconds) → payload ; reste = texte maquette.
      desc:
        retentionMin.value != null
          ? `Rétention ${retentionMin.value}min — Requêtes longues à risque`
          : '—'
    },
    {
      key: 'multiplex',
      state: redo.value.length > 0 && redoMultiplexed.value ? 'ok' : 'warn',
      title:
        'Multiplexage Oracle : plusieurs membres par groupe REDO pour la protection des données',
      name: 'Multiplexage journaux',
      // Variante « multiplexés » absente de la maquette → texte statique + couleur dynamique.
      desc: 'Groupes ≥3 mais non multiplexés — Perte possible sur crash disque'
    }
  ]
})

/* ---------- Recommandations prioritaires (items conditionnels) ---------- */

interface Rec {
  key: string
  tone: 'warn' | 'info'
  icon: string
  title: string
  badge: string
  desc: string
  action: string
  gain: string
  sql: string
}

const openScriptKey = ref<string | null>(null)
function toggleScript(key: string): void {
  openScriptKey.value = openScriptKey.value === key ? null : key
}
const copied = ref(false)
async function copyScript(script: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(script)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    /* presse-papiers indisponible : silencieux */
  }
}

function recMeta(rec: Rec): { online: boolean; sysdba: boolean; duration: string; minVersion: string; prerequisites: string } {
  return rec.key === 'undo-retention' ? UNDO_SCRIPT_META : REDO_SCRIPT_META
}

const recs = computed<Rec[]>(() => {
  const out: Rec[] = []
  if (redo.value.length > 0 && !redoMultiplexed.value) {
    const m = minMembers.value ?? 1
    out.push({
      key: 'redo-multiplex',
      tone: 'warn',
      icon: 'pi-eye',
      title: 'REDO LOG non multiplexés',
      badge: 'Surveillance',
      desc:
        `Chaque groupe REDO n'a qu'une seule copie (${m} membre${m > 1 ? 's' : ''}). ` +
        'En cas de perte du disque contenant les fichiers REDO, les transactions en cours seront ' +
        'perdues et la base pourrait nécessiter une restauration complète.',
      action: 'Ajouter un membre à chaque groupe REDO sur un disque séparé',
      gain: 'Gain potentiel sur le score journalisation : +5%',
      sql: redoMultiplexScript(firstSingleMemberGroupNo(redo.value))
    })
  }
  // Seuil maquette : « Cible recommandée : ≥1800s (30min) ».
  if (retentionSec.value != null && retentionSec.value < 1800) {
    out.push({
      key: 'undo-retention',
      tone: 'info',
      icon: 'pi-info-circle',
      title: 'Optimiser la rétention UNDO',
      badge: 'Optimisation',
      desc:
        `La rétention UNDO est de ${retentionSec.value}s (${retentionMin.value}min). ` +
        'Cible recommandée : ≥1800s (30min) pour éviter ORA-01555 sur les requêtes longues.',
      action: 'Augmenter UNDO_RETENTION à 1800 secondes (30 minutes)',
      gain: 'Gain potentiel sur le score journalisation : +5%',
      sql: undoRetentionScript({
        tablespace: undo.value?.tablespace,
        retentionSec: retentionSec.value,
        retentionMin: retentionMin.value
      })
    })
  }
  return out
})
</script>

<template>
  <div class="tab-pane">
    <article class="content-card">
      <template v-if="hasReal">
        <!-- 1. Indicateurs opérationnels (maquette : grid-cols-3, cartes statut) -->
        <section class="ov-section">
          <h3 class="ov-title">Indicateurs opérationnels</h3>
          <p class="ov-sub">
            Activité et utilisation à la dernière actualisation — Complémentaire aux statuts ci-dessus
          </p>
          <div class="ind-grid">
            <div v-for="card in indCards" :key="card.key" class="ind-card" :title="card.title">
              <div class="ind-head">
                <span class="ind-id">
                  <i class="pi ind-ico" :class="[card.icon, `t-${card.iconTone}`]" aria-hidden="true"></i>
                  <span class="ind-name">{{ card.name }}</span>
                </span>
                <span class="badge" :class="card.badge.tone">{{ card.badge.label }}</span>
              </div>
              <p class="ind-value" :class="card.valueTone === 'plain' ? 'plain' : `t-${card.valueTone}`">
                {{ card.value }}<span v-if="card.suffix" class="ind-suffix">{{ card.suffix }}</span>
              </p>
              <div v-if="card.bar != null" class="ind-bar">
                <div
                  class="ind-bar-fill"
                  :class="`t-${card.badge.tone}`"
                  :style="{ width: `${Math.min(100, Math.max(0, card.bar ?? 0))}%` }"
                ></div>
              </div>
              <p class="ind-note">{{ card.note }}</p>
              <div class="kv-grid two">
                <div v-for="kv in card.kvs" :key="kv.label" class="kv">
                  <span>{{ kv.label }}</span>
                  <strong :class="kv.tone ? `t-${kv.tone}` : undefined">{{ kv.value }}</strong>
                </div>
              </div>
              <span class="ind-more">Voir détails<i class="pi pi-chevron-right" aria-hidden="true"></i></span>
            </div>
          </div>
        </section>

        <!-- 2. Capacité de récupération (maquette view11 : grid-cols-4) -->
        <section class="ov-section">
          <h3 class="ov-title"><i class="pi pi-shield" aria-hidden="true"></i>Capacité de récupération</h3>
          <p class="ov-sub">Évaluation de la protection de vos données en cas d'incident</p>
          <div class="cap-grid">
            <div
              v-for="tile in capTiles"
              :key="tile.key"
              class="cap-tile"
              :class="tile.state"
              :title="tile.title"
            >
              <i
                class="pi"
                :class="tile.state === 'ok' ? 'pi-check-circle' : 'pi-exclamation-triangle'"
                aria-hidden="true"
              ></i>
              <div class="cap-txt">
                <p class="cap-name">{{ tile.name }}</p>
                <p class="cap-desc">{{ tile.desc }}</p>
              </div>
            </div>
          </div>
        </section>

        <!-- 3. Recommandations prioritaires (maquette view11 : carte + badge compteur) -->
        <section v-if="recs.length" class="rec-card">
          <div class="rec-head">
            <h3><i class="pi pi-lightbulb" aria-hidden="true"></i>Recommandations prioritaires</h3>
            <span class="rec-count">{{ recs.length }}</span>
          </div>
          <div class="rec-body">
            <div v-for="rec in recs" :key="rec.key" class="rec-item" :class="`tone-${rec.tone}`">
              <i class="pi ri-ico" :class="rec.icon" aria-hidden="true"></i>
              <div class="ri-main">
                <div class="ri-top">
                  <span class="ri-title">{{ rec.title }}</span>
                  <span class="ri-badge" :class="`tone-${rec.tone}`">{{ rec.badge }}</span>
                </div>
                <p class="ri-desc">{{ rec.desc }}</p>
                <div class="ri-action">
                  <i class="pi pi-arrow-right" aria-hidden="true"></i>
                  <p>{{ rec.action }}</p>
                </div>
                <div class="ri-foot">
                  <span class="ri-gain">{{ rec.gain }}</span>
                  <button
                    type="button"
                    class="ri-script"
                    :aria-expanded="openScriptKey === rec.key"
                    @click="toggleScript(rec.key)"
                  >
                    <i class="pi pi-code" aria-hidden="true"></i>
                    {{ openScriptKey === rec.key ? 'Masquer le script' : 'Voir le script SQL' }}
                    <i class="pi pi-chevron-down" :class="{ open: openScriptKey === rec.key }" aria-hidden="true"></i>
                  </button>
                </div>
                <div v-if="openScriptKey === rec.key" class="sql-script-panel">
                  <div class="sql-script-note">
                    <i class="pi pi-info-circle" aria-hidden="true"></i>
                    <span><strong>Exemples de commandes SQL à adapter</strong> — Remplacez les valeurs selon votre environnement avant exécution.</span>
                  </div>
                  <div class="sql-script-meta">
                    <span class="sql-badge" :class="recMeta(rec).online ? 'ok' : 'dur'">{{ recMeta(rec).online ? '✓ En ligne' : 'Arrêt requis' }}</span>
                    <span v-if="recMeta(rec).sysdba" class="sql-badge" style="background:#faf5ff;color:#7e22ce;border-color:#e9d5ff">SYSDBA</span>
                    <span class="sql-badge dur">{{ recMeta(rec).duration }}</span>
                    <span class="sql-badge ver">Oracle {{ recMeta(rec).minVersion }}+</span>
                    <span class="sql-badge prereq">{{ recMeta(rec).prerequisites }}</span>
                    <button type="button" class="sql-script-copy" :class="{ copied }" title="Copier le script" aria-label="Copier le script" @click="copyScript(rec.sql)"><i class="pi" :class="copied ? 'pi-check' : 'pi-copy'" aria-hidden="true"></i></button>
                  </div>
                  <pre class="sql-script-pre">{{ rec.sql }}</pre>
                </div>
              </div>
            </div>
          </div>
        </section>
      </template>
      <div v-else class="muted">Aucune donnée collectée.</div>
    </article>
  </div>
</template>

<style scoped>
/* Classes canoniques du projet (copiées verbatim) */
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.kv-grid{display:grid;gap:.75rem}
.kv-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem;min-width:0}
.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}
.kv strong{font-size:.88rem;color:#111827;word-break:break-word}
.kv strong.t-good{color:#15803d}
.kv strong.t-bad{color:#dc2626}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700;white-space:nowrap}
.badge.good{background:#ecfdf5;color:#15803d}
.badge.warn{background:#fffbeb;color:#b45309}
.badge.orange{background:#fff7ed;color:#c2410c}
.badge.bad{background:#fef2f2;color:#dc2626}
.badge.slate{background:#f3f4f6;color:#6b7280}
.muted{color:#6b7280;font-size:.88rem}

/* Sections (maquette : h3 uppercase gris + sous-titre) */
.ov-section + .ov-section{margin-top:1.5rem}
.ov-title{margin:0 0 .25rem;display:flex;align-items:center;gap:.4rem;font-size:.875rem;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:.025em}
.ov-title i{font-size:.85rem;color:#9ca3af}
.ov-sub{margin:0 0 .75rem;font-size:.75rem;color:#9ca3af}

/* 1. Indicateurs opérationnels (maquette : grid-cols-3 gap-4, cartes p-3) */
.ind-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}
.ind-card{display:flex;flex-direction:column;padding:.75rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;transition:box-shadow .15s}
.ind-card:hover{box-shadow:0 4px 10px rgba(15,23,42,.08)}
.ind-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.75rem}
.ind-id{display:flex;align-items:center;gap:.375rem;min-width:0}
.ind-ico{font-size:.9rem}
.ind-ico.t-good{color:#16a34a}
.ind-ico.t-warn{color:#ca8a04}
.ind-ico.t-orange{color:#ea580c}
.ind-ico.t-bad{color:#dc2626}
.ind-ico.t-slate{color:#9ca3af}
.ind-name{font-size:.8rem;font-weight:600;color:#111827}
.ind-value{margin:0;font-size:1.5rem;font-weight:700;line-height:1.1;color:#111827}
.ind-value.t-good{color:#16a34a}
.ind-value.t-warn{color:#ca8a04}
.ind-value.t-orange{color:#ea580c}
.ind-value.t-bad{color:#dc2626}
.ind-value.t-slate{color:#6b7280}
.ind-suffix{font-size:.8rem;font-weight:400;color:#9ca3af}
.ind-bar{width:100%;height:.375rem;margin-top:.4rem;background:#e5e7eb;border-radius:999px;overflow:hidden}
.ind-bar-fill{height:100%;border-radius:999px;transition:width .3s}
.ind-bar-fill.t-good{background:#22c55e}
.ind-bar-fill.t-warn{background:#eab308}
.ind-bar-fill.t-orange{background:#f97316}
.ind-bar-fill.t-bad{background:#ef4444}
.ind-bar-fill.t-slate{background:#94a3b8}
.ind-note{margin:.5rem 0 .5rem;font-size:.7rem;color:#9ca3af}
.ind-more{display:flex;align-items:center;gap:.25rem;margin-top:auto;padding-top:.5rem;font-size:.65rem;font-weight:500;color:#9ca3af}

/* 2. Capacité de récupération (maquette : grid-cols-4 gap-3, tuiles p-3) */
.cap-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.75rem}
.cap-tile{display:flex;align-items:flex-start;gap:.5rem;padding:.75rem;border:1px solid;border-radius:.5rem}
.cap-tile.ok{background:#f0fdf4;border-color:#bbf7d0}
.cap-tile.warn{background:#fefce8;border-color:#fde047}
.cap-tile.crit{background:#fef2f2;border-color:#fecaca}
.cap-tile > i{font-size:1.1rem;flex-shrink:0;margin-top:.1rem}
.cap-tile.ok > i{color:#22c55e}
.cap-tile.warn > i{color:#eab308}
.cap-tile.crit > i{color:#ef4444}
.cap-txt{min-width:0}
.cap-name{margin:0;font-size:.8rem;font-weight:500;color:#111827}
.cap-desc{margin:.15rem 0 0;font-size:.7rem;line-height:1.35;color:#4b5563}

/* 3. Recommandations prioritaires (maquette : carte bordée + entête + items) */
.rec-card{margin-top:1.5rem;background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}
.rec-head{display:flex;align-items:center;gap:.5rem;padding:1rem 1rem .75rem;border-bottom:1px solid #f3f4f6}
.rec-head h3{margin:0;display:flex;align-items:center;gap:.5rem;font-size:.95rem;font-weight:600;color:#111827}
.rec-head h3 i{color:#f59e0b}
.rec-count{margin-left:auto;padding:.1rem .5rem;background:#fff;border:1px solid #e5e7eb;border-radius:.25rem;font-size:.65rem;font-weight:400;color:#6b7280}
.rec-body{display:flex;flex-direction:column;gap:.75rem;padding:1rem}
.rec-item{display:flex;align-items:flex-start;gap:.625rem;padding:.75rem;border:1px solid;border-radius:.5rem;overflow:hidden}
.rec-item.tone-warn{background:#fefce8;border-color:#fde047}
.rec-item.tone-info{background:#eff6ff;border-color:#bfdbfe}
.ri-ico{flex-shrink:0;margin-top:.15rem;font-size:.9rem}
.rec-item.tone-warn .ri-ico{color:#a16207}
.rec-item.tone-info .ri-ico{color:#1d4ed8}
.ri-main{flex:1;min-width:0}
.ri-top{display:flex;align-items:center;gap:.5rem;margin-bottom:.25rem;flex-wrap:wrap}
.ri-title{font-size:.8rem;font-weight:600;color:#111827}
.ri-badge{padding:.1rem .4rem;border:1px solid;border-radius:.25rem;font-size:.6rem;font-weight:600;white-space:nowrap}
.ri-badge.tone-warn{background:#fef9c3;border-color:#fde047;color:#a16207}
.ri-badge.tone-info{background:#dbeafe;border-color:#93c5fd;color:#1d4ed8}
.ri-desc{margin:0 0 .375rem;font-size:.75rem;line-height:1.5;color:#4b5563}
.ri-action{display:flex;align-items:flex-start;gap:.375rem}
.ri-action i{font-size:.7rem;color:#9ca3af;margin-top:.2rem}
.ri-action p{margin:0;font-size:.75rem;font-weight:500;color:#374151}
.ri-foot{display:flex;align-items:center;gap:.75rem;margin-top:.5rem;flex-wrap:wrap}
.ri-gain{font-size:.65rem;color:#9ca3af}
.ri-script{display:inline-flex;align-items:center;gap:.25rem;margin-left:auto;padding:0;border:0;background:none;font:inherit;font-size:.65rem;font-weight:500;color:#ea580c;cursor:pointer;transition:color .15s}
.ri-script:hover{color:#c2410c}
.ri-script:focus-visible{outline:2px solid #f59e0b;outline-offset:2px}
.ri-script i{font-size:.65rem}
.ri-script i.pi-chevron-down{transition:transform .15s ease;font-size:.6rem}
.ri-script i.pi-chevron-down.open{transform:rotate(180deg)}

@media (max-width:1200px){
  .ind-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .cap-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:640px){
  .content-card{padding:1rem}
  .ind-grid,.cap-grid{grid-template-columns:1fr}
  .kv-grid.two{grid-template-columns:1fr}
}
</style>
