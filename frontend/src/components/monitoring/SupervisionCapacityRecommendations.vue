<script setup lang="ts">
import { computed, ref } from 'vue'
import { mbLabel, n, type TspaceRow } from '@/utils/capacityFormat'
import { classifyTablespace } from '@/utils/capacityClassify'
import { buildCapacityRecommendations, type CapacityReco, type CapacityRecoPriority } from '@/utils/capacityRecos'

// Capacity tab — "Recommandations" (maquette 03_supervision_view4.htm).
// The engine runs locally on the collected rows: no backend round-trip, so the
// tab always agrees with the hero KPI counters built on the same classifier.
const props = defineProps<{
  hasReal: boolean
  tablespaces: TspaceRow[]
}>()

interface RecoCard {
  reco: CapacityReco
  row: TspaceRow | undefined
}

interface RecoSection {
  key: 'crit' | 'watch' | 'prep'
  title: string
  icon: string
  planLabel: string
  cards: RecoCard[]
}

/** Narrows a pane row to the shape the shared classifier accepts. */
function classify(row: TspaceRow) {
  return classifyTablespace({
    name: row.name,
    used_pct: Number(row.pct),
    auto: row.auto,
    space_remaining_mb: typeof row.space_remaining_mb === 'number' ? row.space_remaining_mb : undefined,
    can_grow: typeof row.can_grow === 'boolean' ? row.can_grow : undefined,
  })
}

const critCount = computed(() => props.tablespaces.filter((t) => classify(t).critical).length)
const monCount = computed(() => props.tablespaces.filter((t) => classify(t).monitoring).length)
const attCount = computed(() => props.tablespaces.filter((t) => classify(t).attention).length)

const recos = computed(() => buildCapacityRecommendations(props.tablespaces))

const cards = computed<RecoCard[]>(() =>
  recos.value.map((reco) => ({
    reco,
    row: props.tablespaces.find((t) => t.name === reco.tablespace_name),
  }))
)

// Maquette sections: urgent / reinforced monitoring / preventive watch.
const sections = computed<RecoSection[]>(() => {
  const all: RecoSection[] = [
    {
      key: 'crit',
      title: 'Actions urgentes',
      icon: 'pi pi-exclamation-triangle',
      planLabel: "Plan d'action :",
      cards: cards.value.filter((c) => c.reco.priority === 'HIGH'),
    },
    {
      key: 'watch',
      title: 'Surveillance renforcée (avec autoextend actif)',
      icon: 'pi pi-eye',
      planLabel: 'Plan de surveillance :',
      cards: cards.value.filter((c) => c.reco.priority === 'MEDIUM'),
    },
    {
      key: 'prep',
      title: 'Veille préventive',
      icon: 'pi pi-clock',
      planLabel: 'Plan de surveillance :',
      cards: cards.value.filter((c) => c.reco.priority === 'LOW'),
    },
  ]
  return all.filter((s) => s.cards.length > 0)
})

const summaryNote = computed(() => {
  if (critCount.value > 0) return `Situation critique. ${critCount.value} tablespace(s) nécessitent une action urgente.`
  if (monCount.value > 0) return `Situation sous contrôle. ${monCount.value} tablespace(s) nécessitent une surveillance régulière.`
  if (attCount.value > 0) return `Situation sous contrôle. ${attCount.value} tablespace(s) nécessitent une surveillance préventive.`
  return 'Situation sous contrôle. Aucune action requise sur les tablespaces.'
})

// Collapsible "Pourquoi / SQL" panel — one open at a time, keyed by tablespace.
const openKey = ref<string | null>(null)
const copied = ref(false)

function toggleScript(key: string) {
  openKey.value = openKey.value === key ? null : key
  copied.value = false
}

async function copyScript(script: string) {
  try {
    await navigator.clipboard.writeText(script)
    copied.value = true
  } catch {
    copied.value = false
  }
}

function priorityLabel(priority: CapacityRecoPriority): string {
  if (priority === 'HIGH') return 'Urgent'
  if (priority === 'MEDIUM') return 'Surveillance'
  return 'Préventif'
}

function isAuto(row: TspaceRow | undefined): boolean {
  return String(row?.auto ?? '').toUpperCase() === 'YES'
}

/** MAXSIZE margin, "—" when the collector did not provide it. */
function marginLabel(row: TspaceRow | undefined): string {
  const value = row?.space_remaining_mb
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return mbLabel(value)
}
</script>

<template>
  <div class="tab-pane">
    <article class="content-card">
      <div class="card-head">
        <h3>Recommandations</h3>
        <p>Basées sur les dernières métriques collectées</p>
      </div>

      <div v-if="!hasReal" class="muted">Collectez les métriques de capacité pour générer des recommandations.</div>

      <div v-else class="cap-recos">
        <!-- Maquette : "Analyse de vos N tablespaces" -->
        <section class="cr-summary">
          <div class="cr-summary-icon"><i class="pi pi-chart-bar" aria-hidden="true"></i></div>
          <div class="cr-summary-body">
            <h4>Analyse de vos {{ tablespaces.length }} tablespaces</h4>
            <div class="cr-counters">
              <div class="cr-counter">
                <span class="cr-counter-ico crit"><i class="pi pi-exclamation-circle" aria-hidden="true"></i></span>
                <span><b class="crit">{{ critCount }}</b><small>actions urgentes</small></span>
              </div>
              <div class="cr-counter">
                <span class="cr-counter-ico watch"><i class="pi pi-eye" aria-hidden="true"></i></span>
                <span><b class="watch">{{ monCount }}</b><small>surveillances</small></span>
              </div>
              <div class="cr-counter">
                <span class="cr-counter-ico prep"><i class="pi pi-clock" aria-hidden="true"></i></span>
                <span><b class="prep">{{ attCount }}</b><small>préventives</small></span>
              </div>
            </div>
            <div class="cr-note">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              <p>{{ summaryNote }}</p>
            </div>
          </div>
        </section>

        <!-- Maquette : cartes de reco par groupe de priorité -->
        <section v-for="section in sections" :key="section.key" class="cr-group" :class="section.key">
          <div class="cr-group-head">
            <i :class="section.icon" aria-hidden="true"></i>
            <h4>{{ section.title }}</h4>
          </div>
          <div class="cr-group-body">
            <article
              v-for="(card, idx) in section.cards"
              :key="card.reco.tablespace_name"
              class="cr-item"
              :class="section.key"
            >
              <div class="cr-item-head">
                <h5>{{ idx + 1 }}. {{ card.reco.title }}</h5>
                <span class="cr-prio" :class="section.key">{{ priorityLabel(card.reco.priority) }}</span>
              </div>

              <div class="cr-facts">
                <span class="cr-margin">
                  <i class="pi pi-bolt" aria-hidden="true"></i>{{ marginLabel(card.row) }}
                </span>
                <span class="cr-auto" :class="isAuto(card.row) ? 'on' : 'off'">
                  <i class="pi" :class="isAuto(card.row) ? 'pi-check-circle' : 'pi-times-circle'" aria-hidden="true"></i>
                  {{ isAuto(card.row) ? 'Autoextend' : 'Autoextend désactivé' }}
                </span>
              </div>

              <p class="cr-meta">
                Utilisation actuelle : {{ n(card.row?.pct, 2) }}% • Marge avant MAXSIZE : {{ marginLabel(card.row) }}
              </p>

              <div class="cr-plan">
                <p class="cr-plan-title">{{ section.planLabel }}</p>
                <ul>
                  <li>{{ card.reco.action }}</li>
                </ul>
              </div>

              <button
                v-if="card.reco.sql_script"
                type="button"
                class="cr-script-btn"
                :aria-expanded="openKey === card.reco.tablespace_name"
                @click="toggleScript(card.reco.tablespace_name)"
              >
                <i
                  class="pi pi-chevron-down cr-script-chevron"
                  :class="{ open: openKey === card.reco.tablespace_name }"
                  aria-hidden="true"
                ></i>
                <span>{{ openKey === card.reco.tablespace_name ? 'Masquer les détails' : 'Voir les détails (Pourquoi, Conséquences, SQL)' }}</span>
              </button>

              <div
                v-if="card.reco.sql_script && openKey === card.reco.tablespace_name"
                class="cr-script-panel"
              >
                <div class="cr-script-toolbar"><span class="cr-script-label">Pourquoi</span></div>
                <p class="cr-script-text">{{ card.reco.description }}</p>
                <div class="cr-script-toolbar">
                  <span class="cr-script-label">Script SQL</span>
                  <button
                    type="button"
                    class="cr-script-copy"
                    title="Copier le script"
                    aria-label="Copier le script"
                    @click="copyScript(card.reco.sql_script)"
                  >
                    <i class="pi" :class="copied ? 'pi-check' : 'pi-copy'" aria-hidden="true"></i>
                  </button>
                </div>
                <pre class="cr-script-pre">{{ card.reco.sql_script }}</pre>
              </div>
            </article>
          </div>
        </section>

        <div v-if="recos.length === 0" class="alert ok">
          <i class="pi pi-check-circle"></i>
          <div>
            <strong>Pas d'action immédiate détectée</strong>
            <p>Les tablespaces collectés sont sous les seuils de surveillance.</p>
          </div>
        </div>

        <div class="cr-foot">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <p>Pour plus d'informations sur la gestion de l'espace et les bonnes pratiques, consultez l'onglet Aide.</p>
        </div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}
.card-head h3{margin:0;font-size:1.2rem;color:#111827}
.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.muted{color:#6b7280;font-size:.82rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #e5e7eb;margin-bottom:1rem}
.alert i{margin-top:.1rem}
.alert.ok{background:#f0fdf4;border-color:#bbf7d0;color:#166534}
.alert strong{font-size:.95rem}
.alert p{margin:.2rem 0 0;font-size:.86rem;line-height:1.5}

/* Summary block — maquette indigo card */
.cr-summary{display:flex;gap:1rem;align-items:flex-start;padding:1.25rem 1rem;border:1px solid #c7d2fe;border-radius:.65rem;background:linear-gradient(to right,#eef2ff,#eff6ff,#eef2ff);margin-bottom:1rem}
.cr-summary-icon{flex-shrink:0;width:3rem;height:3rem;border-radius:999px;background:#e0e7ff;color:#4f46e5;display:flex;align-items:center;justify-content:center;font-size:1.25rem}
.cr-summary-body{flex:1;min-width:0}
.cr-summary-body h4{margin:0 0 .75rem;font-size:1.05rem;color:#111827}
.cr-counters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;margin-bottom:.75rem}
.cr-counter{display:flex;align-items:center;gap:.5rem;min-width:0}
.cr-counter-ico{flex-shrink:0;width:2.25rem;height:2.25rem;border-radius:.5rem;display:flex;align-items:center;justify-content:center;font-size:1.05rem;border:2px solid transparent}
.cr-counter-ico.crit{background:#fee2e2;color:#dc2626}
.cr-counter-ico.watch{background:#ffedd5;color:#ea580c;border-color:#fdba74;box-shadow:0 1px 2px rgba(15,23,42,.06)}
.cr-counter-ico.prep{background:#fef9c3;color:#ca8a04;border-color:#fde047;box-shadow:0 1px 2px rgba(15,23,42,.06)}
.cr-counter b{display:block;font-size:1.35rem;line-height:1.2}
.cr-counter b.crit{color:#dc2626}
.cr-counter b.watch{color:#ea580c}
.cr-counter b.prep{color:#ca8a04}
.cr-counter small{display:block;font-size:.72rem;color:#4b5563}
.cr-note{display:flex;gap:.5rem;align-items:flex-start;background:rgba(255,255,255,.7);border:1px solid #e0e7ff;border-radius:.5rem;padding:.6rem .7rem}
.cr-note i{color:#4f46e5;margin-top:.15rem}
.cr-note p{margin:0;font-size:.82rem;color:#374151;line-height:1.5}

/* Recommendation groups */
.cr-group{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden;margin-bottom:1rem;background:#fff}
.cr-group-head{display:flex;align-items:center;gap:.5rem;padding:.85rem 1rem;border-bottom:1px solid #e5e7eb}
.cr-group-head i{font-size:1rem}
.cr-group-head h4{margin:0;font-size:1rem}
.cr-group.crit .cr-group-head{background:#fef2f2;border-color:#fecaca;color:#991b1b}
.cr-group.watch .cr-group-head{background:#fff7ed;border-color:#fed7aa;color:#9a3412}
.cr-group.prep .cr-group-head{background:#fefce8;border-color:#fde68a;color:#854d0e}
.cr-group-body{padding:1rem;display:flex;flex-direction:column;gap:1rem}

/* Recommendation card */
.cr-item{border-left:4px solid #f97316;border-radius:0 .4rem .4rem 0;padding:.75rem .9rem}
.cr-item.crit{border-left-color:#dc2626;background:rgba(254,242,242,.55)}
.cr-item.watch{border-left-color:#f97316;background:rgba(255,247,237,.35)}
.cr-item.prep{border-left-color:#eab308;background:rgba(254,252,204,.45)}
.cr-item-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;flex-wrap:wrap;margin-bottom:.5rem}
.cr-item-head h5{margin:0;font-size:.95rem;font-weight:600;color:#111827}
.cr-prio{display:inline-flex;align-items:center;padding:.15rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600;color:#fff;background:#f97316;white-space:nowrap}
.cr-prio.crit{background:#dc2626}
.cr-prio.watch{background:#f97316}
.cr-prio.prep{background:#ca8a04}
.cr-facts{display:flex;align-items:center;flex-wrap:wrap;gap:.5rem}
.cr-margin{display:inline-flex;align-items:center;gap:.4rem;padding:.2rem .5rem;background:#fff;border:2px solid #fed7aa;border-radius:.4rem;font-size:.75rem;font-weight:500;color:#374151}
.cr-auto{display:inline-flex;align-items:center;gap:.3rem;padding:.15rem .5rem;border-radius:.3rem;font-size:.72rem;font-weight:600}
.cr-auto.on{background:#dcfce7;color:#166534}
.cr-auto.off{background:#fee2e2;color:#991b1b}
.cr-meta{margin:.5rem 0 0;font-size:.82rem;color:#9a3412}
.cr-plan{margin-top:.6rem;background:#fff7ed;border-radius:.4rem;padding:.6rem .7rem}
.cr-plan-title{margin:0 0 .3rem;font-size:.8rem;font-weight:600;color:#9a3412}
.cr-plan ul{margin:0;padding-left:1.05rem;list-style:disc;font-size:.8rem;color:#9a3412;line-height:1.5}

/* Collapsible "Pourquoi / SQL" panel (SupervisionPerformance pattern, own styles) */
.cr-script-btn{display:flex;align-items:center;gap:.35rem;margin-top:.75rem;appearance:none;border:0;background:transparent;padding:0;color:#ea580c;font-weight:500;font-size:.72rem;cursor:pointer;transition:color .15s ease}
.cr-script-btn:hover{color:#c2410c}
.cr-script-chevron{transition:transform .15s ease;font-size:.65rem}
.cr-script-chevron.open{transform:rotate(180deg)}
.cr-script-panel{margin-top:.5rem;border:1px solid #fed7aa;border-radius:.5rem;overflow:hidden;background:#fff}
.cr-script-toolbar{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.375rem .625rem;background:#fff7ed;border-bottom:1px solid #fed7aa}
.cr-script-label{font-size:.6875rem;font-weight:600;color:#c2410c}
.cr-script-copy{display:flex;align-items:center;justify-content:center;width:1.5rem;height:1.5rem;appearance:none;border:1px solid #fed7aa;border-radius:.375rem;background:#fff;color:#ea580c;font-size:.6875rem;cursor:pointer;transition:background .15s ease}
.cr-script-copy:hover{background:#ffedd5}
.cr-script-text{margin:0;padding:.625rem .75rem;font-size:.78rem;line-height:1.55;color:#374151}
.cr-script-pre{margin:0;padding:.625rem .75rem;max-height:16rem;overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.6875rem;line-height:1.55;color:#1f2937;white-space:pre;text-align:left}

/* Footer pointer to the Aide tab */
.cr-foot{display:flex;gap:.6rem;align-items:flex-start;padding:.75rem 1rem;border:1px solid #e5e7eb;border-radius:.5rem;background:#f9fafb;color:#4b5563}
.cr-foot i{margin-top:.15rem;color:#6b7280}
.cr-foot p{margin:0;font-size:.8rem;line-height:1.5}

@media (max-width:900px){
  .cr-counters{grid-template-columns:1fr}
}
</style>
