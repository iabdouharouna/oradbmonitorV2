<script setup lang="ts">
// A2 — onglet « Chaînes de blocage » (maquette07_supervision_view2).
// États : (a) collecte absente (hasReal=false) → carte minimale « Aucune
// donnée collectée. » (le parent affiche déjà son alerte) ; (b) vide →
// état vide bundle (carte verte centrée, textes FR verbatim) ; (c) lignes
// présentes → cartes de chaînes groupées par blocking_session (structure
// déduite : la maquette ne montre que l'état vide).
// Anti-fabrication : données = props uniquement, « — » si absente ;
// « Type de verrou » dérivé de `event` (« enq: TX … » → « TX »), calcul local
// pur ; « Objet » absent du payload → « — » (V$LOCKED_OBJECT non collecté).
import { computed, ref } from 'vue'

const props = defineProps<{
  hasReal: boolean
  blocked: Array<Record<string, any>>
}>()

/** Une chaîne = un session bloquante (blocking_session) + ses sessions en attente. */
interface Chain {
  blocker: string
  waiters: Array<Record<string, any>>
}

/** Regroupement local par blocking_session (ordre d'entrée préservé). */
const chains = computed<Chain[]>(() => {
  const order: string[] = []
  const byBlocker = new Map<string, Array<Record<string, any>>>()
  for (const row of props.blocked ?? []) {
    const key = txt(row?.blocking_session)
    if (!byBlocker.has(key)) {
      byBlocker.set(key, [])
      order.push(key)
    }
    byBlocker.get(key)?.push(row)
  }
  return order.map((blocker) => ({ blocker, waiters: byBlocker.get(blocker) ?? [] }))
})

/** Valeur cellule : « — » si absente (règle anti-fabrication). */
function txt(v: unknown): string {
  if (v == null) return '—'
  const s = String(v).trim()
  return s === '' ? '—' : s
}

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

/** Type de verrou dérivé de `event` : « enq: TX - row lock contention » → « TX ». */
function lockType(event: unknown): string {
  const m = /^enq:\s*([A-Za-z0-9]+)/.exec(String(event ?? '').trim())
  return m ? m[1].toUpperCase() : '—'
}

/** Commande d'arrêt (maquette07_view5) construite depuis sid + serial# de la ligne. */
function killCmd(row: Record<string, any>): string {
  const sid = txt(row?.sid)
  const serial = txt(row?.['serial#'])
  if (sid === '—' || serial === '—') return '—'
  return `ALTER SYSTEM KILL SESSION '${sid},${serial}' IMMEDIATE;`
}

// Affichage masqué/visible de la commande d'arrêt (par ligne de chaîne).
const openCmds = ref<Record<string, boolean>>({})

function cmdKey(blocker: string, row: Record<string, any>, i: number): string {
  return `${blocker}|${txt(row?.sid)}|${txt(row?.['serial#'])}|${i}`
}
function isCmdOpen(blocker: string, row: Record<string, any>, i: number): boolean {
  return openCmds.value[cmdKey(blocker, row, i)] === true
}
function toggleCmd(blocker: string, row: Record<string, any>, i: number): void {
  const k = cmdKey(blocker, row, i)
  openCmds.value[k] = !openCmds.value[k]
}
</script>

<template>
  <div class="tab-pane">
    <!-- (a) Collecte absente : carte minimale (convention A1/A2) -->
    <article v-if="!hasReal" class="content-card">
      <div class="card-head"><h3>Chaînes de blocage actives</h3></div>
      <div class="muted">Aucune donnée collectée.</div>
    </article>

    <!-- (b) État vide — bundle : textes FR verbatim -->
    <div v-else-if="chains.length === 0" class="empty-card">
      <div class="empty-inner">
        <i class="pi pi-check-circle empty-icon" aria-hidden="true"></i>
        <p class="empty-title">Aucune chaîne de blocage détectée</p>
        <p class="empty-text">
          Aucune session ne bloque actuellement d'autres sessions. C'est un bon signe pour
          les performances du système.
        </p>
        <p class="empty-source">Source : V$SESSION (blocking_session)</p>
      </div>
    </div>

    <!-- (c) État non vide : cartes de chaînes (structure déduite de la capture) -->
    <article v-else class="content-card">
      <div class="card-head">
        <h3>Chaînes de blocage actives</h3>
        <p>{{ chains.length }} chaîne(s) de blocage active(s) · {{ blocked.length }} session(s) en attente.</p>
      </div>

      <div class="chains">
        <section v-for="chain in chains" :key="chain.blocker" class="chain-card">
          <header class="chain-head">
            <h4><i class="pi pi-link" aria-hidden="true"></i>Chaîne de blocage</h4>
            <span class="chain-count">{{ chain.waiters.length }} session(s) en attente</span>
          </header>

          <div v-for="(w, i) in chain.waiters" :key="chain.blocker + '-' + i" class="chain-link">
            <p class="chain-flow">
              <span class="chain-node blocker">Session bloquante SID {{ chain.blocker }}</span>
              <i class="pi pi-arrow-right chain-arrow" aria-hidden="true"></i>
              <span class="chain-node waiter">Session en attente SID {{ txt(w.sid) }}</span>
            </p>

            <dl class="chain-meta">
              <div class="meta-item">
                <dt>Type de verrou</dt>
                <dd>{{ lockType(w.event) }}</dd>
              </div>
              <div class="meta-item">
                <dt>Objet</dt>
                <dd>—</dd>
              </div>
              <div class="meta-item">
                <dt>Utilisateur</dt>
                <dd>{{ txt(w.username) }}</dd>
              </div>
              <div class="meta-item">
                <dt>Programme</dt>
                <dd>{{ txt(w.program) }}</dd>
              </div>
              <div class="meta-item">
                <dt>Événement</dt>
                <dd>{{ txt(w.event) }}</dd>
              </div>
              <div class="meta-item">
                <dt>Attente</dt>
                <dd>{{ fmtDur(w.seconds_in_wait) }}</dd>
              </div>
              <div class="meta-item">
                <dt>Statut du blocage</dt>
                <dd>{{ txt(w.blocking_session_status) }}</dd>
              </div>
              <div class="meta-item">
                <dt>SQL ID</dt>
                <dd>{{ txt(w.sql_id) }}</dd>
              </div>
            </dl>

            <button
              type="button"
              class="chain-cmd-btn"
              :aria-expanded="isCmdOpen(chain.blocker, w, i)"
              @click="toggleCmd(chain.blocker, w, i)"
            >
              <i class="pi pi-eye" aria-hidden="true"></i>
              <span>Voir commande d'arrêt</span>
              <i
                class="pi pi-chevron-down chain-cmd-chevron"
                :class="{ open: isCmdOpen(chain.blocker, w, i) }"
                aria-hidden="true"
              ></i>
            </button>
            <pre v-if="isCmdOpen(chain.blocker, w, i)" class="chain-cmd"><code>{{ killCmd(w) }}</code></pre>
          </div>
        </section>
      </div>

      <p class="card-source">Source : V$SESSION (blocking_session)</p>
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

/* État vide (bundle + maquette : border-green-200, py-16, icône green-500) */
.empty-card{background:#fff;border:1px solid #bbf7d0;border-radius:.5rem;box-shadow:0 1px 3px 0 rgba(0,0,0,.1),0 1px 2px -1px rgba(0,0,0,.1);padding:4rem 1rem}
.empty-inner{text-align:center}
.empty-icon{display:block;width:3.5rem;height:3.5rem;margin:0 auto .75rem;font-size:3.5rem;line-height:3.5rem;color:#22c55e}
.empty-title{margin:0;font-size:1.125rem;font-weight:600;color:#14532d}
.empty-text{max-width:32rem;margin:.5rem auto 0;font-size:.875rem;line-height:1.5;color:#4b5563}
.empty-source{margin:1rem 0 0;font-size:.75rem;color:#9ca3af}

/* Cartes de chaînes */
.chains{display:flex;flex-direction:column;gap:1rem}
.chain-card{border:1px solid #fed7aa;border-radius:.5rem;background:#fff;overflow:hidden}
.chain-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;padding:.75rem 1rem;background:linear-gradient(to right,#fff7ed,#fff);border-bottom:1px solid #fed7aa}
.chain-head h4{margin:0;display:flex;align-items:center;gap:.5rem;font-size:.95rem;font-weight:600;color:#9a3412}
.chain-head h4 i{color:#ea580c}
.chain-count{font-size:.72rem;font-weight:600;color:#c2410c;background:#fff7ed;border:1px solid #fed7aa;border-radius:999px;padding:.15rem .625rem;white-space:nowrap}
.chain-link{padding:1rem;border-bottom:1px solid #f3f4f6}
.chain-link:last-child{border-bottom:0}

/* Ligne « bloquant → en attente » */
.chain-flow{display:flex;align-items:center;gap:.625rem;flex-wrap:wrap;margin:0 0 .75rem}
.chain-node{display:inline-flex;align-items:center;padding:.3rem .625rem;border:1px solid;border-radius:.375rem;font-size:.8rem;font-weight:600;white-space:nowrap}
.chain-node.blocker{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.chain-node.waiter{background:#fffbeb;border-color:#fde68a;color:#92400e}
.chain-arrow{color:#ea580c;font-size:.9rem}

/* Métadonnées de la chaîne */
.chain-meta{display:grid;grid-template-columns:repeat(auto-fill,minmax(10rem,1fr));gap:.625rem 1rem;margin:0}
.meta-item{min-width:0}
.meta-item dt{margin:0;font-size:.68rem;text-transform:uppercase;letter-spacing:.03em;color:#9ca3af}
.meta-item dd{margin:.15rem 0 0;font-size:.82rem;color:#111827;overflow-wrap:anywhere}

/* Commande d'arrêt (masquée par défaut) */
.chain-cmd-btn{display:inline-flex;align-items:center;gap:.4rem;margin-top:.875rem;padding:.45rem .75rem;border:1px solid #fed7aa;background:#fff7ed;color:#c2410c;border-radius:.375rem;font:inherit;font-size:.78rem;font-weight:600;cursor:pointer;transition:background .15s}
.chain-cmd-btn:hover{background:#ffedd5}
.chain-cmd-btn:focus-visible{outline:2px solid #ea580c;outline-offset:2px}
.chain-cmd-chevron{font-size:.7rem;transition:transform .15s}
.chain-cmd-chevron.open{transform:rotate(180deg)}
.chain-cmd{margin:.625rem 0 0;padding:.75rem;background:#1e293b;color:#e2e8f0;border-radius:.5rem;font-size:.78rem;line-height:1.5;overflow-x:auto;white-space:pre-wrap;overflow-wrap:anywhere}
.chain-cmd code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}

/* Source sous les cartes (texte verbatim maquette) */
.card-source{margin:1rem 0 0;font-size:.75rem;color:#9ca3af}

@media (max-width:640px){
  .chain-head{flex-direction:column;align-items:flex-start}
  .chain-meta{grid-template-columns:1fr 1fr}
}
</style>
