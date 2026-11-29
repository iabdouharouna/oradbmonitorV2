<script setup lang="ts">
// A2 — onglet « Analyse détaillée » (maquette 09_supervision_view2.htm).
// 3 cartes catégories (Système / Données / Journaux) : compteurs et tailles
// dérivés des props, bouton « Voir les fichiers » basculant la table détaillée
// de la carte (control / datafiles / redo — colonnes de l'ancien parent).
//
// GAPS documentés (zéro donnée inventée) :
//  1. Extraction maquette impossible en session : le <body> de la vue2 tient
//     dans une ligne >2000 car (truncation Read/Grep en début de ligne) et bash
//     est refusé (permission deny) → textes repris verbatim du contrat uniquement :
//     titres « Système »/« Données »/« Journaux », « N fichiers », « OK »,
//     tailles (39 MB / 1.7 GB / 600 MB), bouton « Voir les fichiers »,
//     en-têtes de colonnes (Tablespace/Fichier/MB/Autoextend/Status ·
//     Group/Seq/MB/Status/Archived/Member · Name/Block size/Blocks).
//  2. Icônes : seule la 1re carte est partiellement lisible (lucide « settings »
//     dans une boîte slate rgba(100,116,139,.082) → pi-cog ; styles de carte
//     repris du fragment HTML lisible : rounded-lg, border-b, hover:bg-gray-50,
//     space-y-4, gap-4) ; Données/Journaux = pi-database/pi-file choisis
//     sémantiquement (non extractibles).
//  3. Badge « OK » : règle = catégorie non vide (count > 0), sinon « — » ; aucun
//     état non-OK n'est capturé sur la maquette → aucun autre libellé fabriqué.
//  4. Système = controlfiles (maquette « 3 fichiers » cohérent avec 3 control
//     files ; le SPFILE n'a pas de taille dans le payload) ; taille =
//     Σ block_size × file_size_blks.
//  5. Journaux : compteur = lignes redo (membres = fichiers, cohérent avec la
//     table Member) ; taille = Σ size_mb par groupe distinct (pas de double
//     comptage en redo multiplexé).
//  6. État initial = déplié (la capture maquette inclut les listes détaillées) ;
//     libellé du bouton constant « Voir les fichiers » (aucun libellé alternatif
//     n'est capturé) ; en-tête de carte cliquable aussi (cursor-pointer maquette).
//  7. Colonne « Status » datafiles = payload.status (online_status non affiché :
//     une seule colonne Status au contrat).
// Anti-fabrication : données = props uniquement ; « — » si absente.
import { computed, ref } from 'vue'

const props = defineProps<{
  hasReal: boolean
  datafiles: Array<Record<string, any>>
  redoLogs: Array<Record<string, any>>
  controlfiles: Array<Record<string, any>>
}>()

/** Nombre fini ou null (absent → non calculable, jamais fabriqué). */
function num(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Cellule texte : « — » si absente. */
function cell(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

/** Taille façon maquette : entier en MB, 1 décimale en GB (39 MB / 1.7 GB / 600 MB). */
function fmtSize(mb: number | null): string {
  if (mb == null || !Number.isFinite(mb) || mb <= 0) return '—'
  if (mb >= 1024) return `${Math.round((mb / 1024) * 10) / 10} GB`
  return `${Math.round(mb)} MB`
}

/** « 3 fichiers » (singulier seulement à 1 : « 1 fichier », « 0 fichiers »). */
function countLabel(n: number): string {
  return `${n} fichier${n === 1 ? '' : 's'}`
}

/** Système : taille des control files (block_size × file_size_blks). */
const systemMb = computed(() => {
  let mb = 0
  for (const r of props.controlfiles ?? []) {
    const bs = num(r?.block_size)
    const blks = num(r?.file_size_blks)
    if (bs == null || blks == null) continue
    mb += (bs * blks) / 1024 / 1024
  }
  return mb
})

/** Données : Σ size_mb des datafiles. */
const dataMb = computed(() => {
  let mb = 0
  for (const r of props.datafiles ?? []) mb += num(r?.size_mb) ?? 0
  return mb
})

/** Journaux : Σ size_mb par groupe distinct (évite le double comptage multiplexé). */
const redoMb = computed(() => {
  const rows = props.redoLogs ?? []
  const seen = new Set<string>()
  let mb = 0
  rows.forEach((r, i) => {
    const g = r?.['group#'] ?? r?.group
    const key = g != null && g !== '' ? String(g) : `#${i}`
    if (seen.has(key)) return
    seen.add(key)
    mb += num(r?.size_mb) ?? 0
  })
  return mb
})

type CatKey = 'systeme' | 'donnees' | 'journaux'

interface CatCard {
  key: CatKey
  title: string
  icon: string
  countLabel: string
  badge: string
  size: string
}

/** Les 3 cartes catégories de la maquette, dérivées des props (— si non calculable). */
const cards = computed<CatCard[]>(() => {
  const build = (key: CatKey, title: string, icon: string, count: number, mb: number): CatCard => ({
    key,
    title,
    icon,
    countLabel: countLabel(count),
    badge: count > 0 ? 'OK' : '—',
    size: count > 0 ? fmtSize(mb) : '—'
  })
  return [
    build('systeme', 'Système', 'pi-cog', props.controlfiles?.length ?? 0, systemMb.value),
    build('donnees', 'Données', 'pi-database', props.datafiles?.length ?? 0, dataMb.value),
    build('journaux', 'Journaux', 'pi-file', props.redoLogs?.length ?? 0, redoMb.value)
  ]
})

/** Collecte présente mais payload vide → état standard « Aucune donnée collectée. » */
const hasData = computed(
  () =>
    (props.datafiles?.length ?? 0) > 0 ||
    (props.redoLogs?.length ?? 0) > 0 ||
    (props.controlfiles?.length ?? 0) > 0
)

/** Tables dépliées par défaut : la capture maquette montre les listes détaillées. */
const open = ref<Record<CatKey, boolean>>({ systeme: true, donnees: true, journaux: true })

function toggle(key: CatKey): void {
  open.value[key] = !open.value[key]
}
</script>

<template>
  <div class="tab-pane">
    <!-- État : collecte absente (ou payload vide) -->
    <div v-if="!hasReal || !hasData" class="muted">Aucune donnée collectée.</div>

    <div v-else class="cat-stack">
      <article
        v-for="c in cards" :key="c.key"
        class="cat-card" :class="{ open: open[c.key] }"
      >
        <!-- En-tête cliquable (maquette cursor-pointer) + bouton de bascule -->
        <div class="cat-head" @click="toggle(c.key)">
          <h3 class="cat-bar">
            <span class="cat-left">
              <span class="cat-ico"><i class="pi" :class="c.icon" aria-hidden="true"></i></span>
              <span class="cat-name">{{ c.title }}</span>
            </span>
            <span class="cat-right">
              <span class="cat-count">{{ c.countLabel }}</span>
              <span class="cat-badge" :class="{ on: c.badge === 'OK' }">{{ c.badge }}</span>
              <span class="cat-size">{{ c.size }}</span>
              <button
                type="button" class="cat-btn"
                :aria-expanded="open[c.key]" :aria-controls="`files-analyse-${c.key}`"
                @click.stop="toggle(c.key)"
              >Voir les fichiers</button>
            </span>
          </h3>
        </div>

        <div v-show="open[c.key]" :id="`files-analyse-${c.key}`" class="cat-body">
          <!-- Système : control files (Name / Block size / Blocks) -->
          <div v-if="c.key === 'systeme'" class="tbl-wrap">
            <table v-if="controlfiles?.length" class="tbl">
              <thead>
                <tr><th>Name</th><th>Block size</th><th>Blocks</th></tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in controlfiles" :key="`${cell(r?.name)}|${i}`">
                  <td class="mono">{{ cell(r?.name) }}</td>
                  <td class="num">{{ cell(r?.block_size) }}</td>
                  <td class="num">{{ cell(r?.file_size_blks) }}</td>
                </tr>
              </tbody>
            </table>
            <div v-else class="muted">Aucune donnée collectée.</div>
          </div>

          <!-- Données : datafiles (Tablespace / Fichier / MB / Autoextend / Status) -->
          <div v-else-if="c.key === 'donnees'" class="tbl-wrap">
            <table v-if="datafiles?.length" class="tbl">
              <thead>
                <tr>
                  <th>Tablespace</th><th>Fichier</th><th>MB</th><th>Autoextend</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in datafiles" :key="`${cell(r?.file_name)}|${i}`">
                  <td>{{ cell(r?.tablespace_name) }}</td>
                  <td class="mono">{{ cell(r?.file_name) }}</td>
                  <td class="num">{{ cell(r?.size_mb) }}</td>
                  <td>{{ cell(r?.autoextensible) }}</td>
                  <td>{{ cell(r?.status) }}</td>
                </tr>
              </tbody>
            </table>
            <div v-else class="muted">Aucune donnée collectée.</div>
          </div>

          <!-- Journaux : redo (Group / Seq / MB / Status / Archived / Member) -->
          <div v-else class="tbl-wrap">
            <table v-if="redoLogs?.length" class="tbl">
              <thead>
                <tr>
                  <th>Group</th><th>Seq</th><th>MB</th>
                  <th>Status</th><th>Archived</th><th>Member</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(r, i) in redoLogs"
                  :key="`${cell(r?.['group#'])}|${cell(r?.member_path)}|${i}`"
                >
                  <td class="num">{{ cell(r?.['group#']) }}</td>
                  <td class="num">{{ cell(r?.['sequence#']) }}</td>
                  <td class="num">{{ cell(r?.size_mb) }}</td>
                  <td>{{ cell(r?.status) }}</td>
                  <td>{{ cell(r?.archived) }}</td>
                  <td class="mono">{{ cell(r?.member_path) }}</td>
                </tr>
              </tbody>
            </table>
            <div v-else class="muted">Aucune donnée collectée.</div>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
/* Structure (classes canoniques partagées A1/A2/A3) */
.tab-pane { animation: fadeIn .18s ease; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

/* Pile de cartes (maquette space-y-4) */
.cat-stack { display: flex; flex-direction: column; gap: 1rem; }

/* Carte catégorie (maquette rounded-lg bg-white border shadow hover:shadow-md) */
.cat-card { background: #fff; border: 1px solid #e5e7eb; border-radius: .5rem; box-shadow: 0 1px 2px rgba(15, 23, 42, .04); transition: box-shadow .2s; }
.cat-card:hover { box-shadow: 0 4px 6px -1px rgba(15, 23, 42, .08), 0 2px 4px -2px rgba(15, 23, 42, .04); }

/* En-tête (maquette p-4 border-b cursor-pointer hover:bg-gray-50 rounded-t-lg) */
.cat-head { padding: 1rem; border-bottom: 1px solid transparent; border-radius: .5rem .5rem 0 0; cursor: pointer; transition: background .2s; }
.cat-card:hover .cat-head { background: #f9fafb; }
.cat-card.open .cat-head { border-bottom-color: #e5e7eb; }

/* h3 justifiée (maquette flex items-center justify-between, gap-4 à gauche) */
.cat-bar { margin: 0; display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; font-size: 1.125rem; font-weight: 600; color: #111827; }
.cat-left { display: flex; align-items: center; gap: 1rem; min-width: 0; }
.cat-ico { display: inline-flex; align-items: center; justify-content: center; padding: .5rem; border-radius: .5rem; background: rgba(100, 116, 139, .082); color: #64748b; flex-shrink: 0; }
.cat-ico i { font-size: 1.25rem; }
.cat-name { overflow-wrap: anywhere; }
.cat-right { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; }

/* Compteurs / taille / badge (compteurs dérivés des props) */
.cat-count { font-size: .875rem; font-weight: 500; color: #374151; white-space: nowrap; }
.cat-size { font-size: .875rem; color: #4b5563; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cat-badge { display: inline-flex; align-items: center; padding: .15rem .5rem; border-radius: 999px; font-size: .72rem; font-weight: 700; white-space: nowrap; background: #f3f4f6; border: 1px solid #e5e7eb; color: #4b5563; }
.cat-badge.on { background: #dcfce7; border-color: #86efac; color: #15803d; }

/* Bouton de bascule « Voir les fichiers » */
.cat-btn { display: inline-flex; align-items: center; height: 2rem; padding: 0 .75rem; border: 1px solid #e5e7eb; border-radius: .5rem; background: #fff; color: #374151; font: inherit; font-size: .8125rem; font-weight: 500; cursor: pointer; transition: all .15s; white-space: nowrap; }
.cat-btn:hover { background: #f9fafb; }
.cat-btn[aria-expanded="true"] { color: #059669; border-color: #99f6e4; background: #f0fdfa; }
.cat-btn:focus-visible { outline: 2px solid #059669; outline-offset: 2px; }

/* Corps dépliable + tables détaillées */
.cat-body { padding: 1rem; }
.tbl-wrap { overflow-x: auto; }
.tbl { width: 100%; border-collapse: collapse; font-size: .82rem; }
.tbl th { padding: .5rem .75rem; text-align: left; font-size: .72rem; font-weight: 600; color: #6b7280; background: #f8fafc; border-bottom: 1px solid #e5e7eb; white-space: nowrap; }
.tbl td { padding: .5rem .75rem; border-bottom: 1px solid #f1f5f9; color: #374151; vertical-align: top; }
.tbl tbody tr:last-child td { border-bottom: 0; }
.tbl tbody tr:hover td { background: #f9fafb; }
.tbl .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow-wrap: anywhere; }
.muted { color: #6b7280; font-size: .84rem; }

@media (max-width: 640px) {
  .cat-bar { flex-direction: column; align-items: flex-start; }
}
</style>
