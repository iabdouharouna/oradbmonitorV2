<script setup lang="ts">
// A3 — onglet « Processus utilisateur » (maquette 04_supervision_view3).
// États : (a) sessions non vides → table existante conservée (SID/User/Status/
// Program/Machine/SQL ID/Event/Wait + bouton Voir → dialog détail) ; (b)
// sessions vides → état vide maquette (carte centrée + panneau « Pourquoi 0
// session ? ») ; (c) collecte absente (hasReal=false) → carte minimale, sans
// résumé ni pills (convention A1/A2, le parent affiche déjà son alerte).
// Anti-fabrication : la ligne résumé lit summary/sessions (props) uniquement,
// aucun compteur KPI inventé (le hero parent ne fournit plus Total/actives/
// inactives/bloquées) ; textes statiques repris de la maquette (FR).
import { computed, ref } from 'vue'
import Dialog from 'primevue/dialog'

const props = defineProps<{
  hasReal: boolean
  summary: Record<string, any>
  sessions: Array<Record<string, any>>
}>()

const detail = ref<Record<string, any> | null>(null)
const detailVisible = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null
  }
})

/**
 * Textes du panneau « Pourquoi 0 session ? » — maquette
 * UI_maquette/04_supervision_view3.htm (extraits en Phase 2 par l'orchestrateur).
 */
const WHY_BULLETS: string[] = [
  "Aucune application n'est connectée à la base en ce moment",
  "Les connexions de supervision oradbmon sont automatiquement exclues du tableau pour ne pas fausser le diagnostic métier",
  "Selon vos privilèges, certaines sessions applicatives peuvent ne pas être visibles"
]

/** Ligne résumé (maquette) : N = total_sessions, X = background_sessions, Y = lignes sessions. */
const nTotal = computed(() => (props.hasReal ? (props.summary.total_sessions ?? '—') : '—'))
const nSystem = computed(() => (props.hasReal ? (props.summary.background_sessions ?? '—') : '—'))
const nApp = computed(() => (props.hasReal ? props.sessions.length : '—'))
</script>

<template>
  <div class="tab-pane" title="Sessions utilisateur actives et connexions">
    <article class="content-card">
      <!-- État : collecte absente (carte minimale, convention A1/A2 — pas de résumé ni de pills) -->
      <template v-if="!hasReal">
        <div class="card-head row">
          <div>
            <h3>Sessions actives</h3>
            <p>Source: V$SESSION (dernière collecte)</p>
          </div>
        </div>
        <div class="muted">Aucune donnée collectée.</div>
      </template>

      <template v-else>
        <!-- État vide (maquette 04_supervision_view3) : carte centrée, sans card-head -->
        <template v-if="sessions.length === 0">
          <div class="empty-block">
            <div class="empty-circle">
              <i class="pi pi-users" aria-hidden="true"></i>
            </div>
            <h3 class="empty-title">Aucune session utilisateur détectée</h3>
            <p class="empty-text">
              Aucune session applicative n'est active sur cette base pour le moment. Le nombre de
              sessions visibles dépend de l'activité de la base et de vos privilèges de lecture, pas
              du poste depuis lequel oradbmon se connecte.
            </p>
            <div class="why-wrap">
              <div class="why-panel">
                <div class="why-head">
                  <i class="pi pi-info-circle" aria-hidden="true"></i>
                  <span class="why-title">Pourquoi 0 session ?</span>
                </div>
                <ul v-if="WHY_BULLETS.length" class="why-list">
                  <li v-for="(b, i) in WHY_BULLETS" :key="i">{{ b }}</li>
                </ul>
              </div>
            </div>
          </div>
        </template>

        <!-- État non vide : table existante conservée, alignée sur la maquette -->
        <template v-else>
          <div class="card-head row">
            <div>
              <h3>Sessions actives</h3>
              <p>{{ sessions.length }} ligne(s) retournée(s)</p>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>SID</th><th>User</th><th>Status</th><th>Program</th><th>Machine</th><th>SQL ID</th><th>Event</th><th>Wait</th><th></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="s in sessions" :key="String(s.sid ?? '') + '-' + String(s.serial ?? '')">
                  <td>{{ s.sid }}</td>
                  <td>{{ s.username }}</td>
                  <td><span class="badge good">{{ s.status }}</span></td>
                  <td>{{ s.program }}</td>
                  <td>{{ s.machine }}</td>
                  <td>{{ s.sql_id }}</td>
                  <td>{{ s.event }}</td>
                  <td>{{ s.wait_class }}</td>
                  <td><button type="button" class="ghost-btn sm" @click="detail = s">Voir</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- Ligne résumé (props uniquement) : N sessions détectées → X système, Y applicative(s) -->
        <p class="summary-line">
          <strong>{{ nTotal }}</strong> sessions détectées
          <span class="sum-arrow" aria-hidden="true">→</span>
          <strong>{{ nSystem }}</strong> système,
          <strong>{{ nApp }}</strong> applicative(s)
        </p>

        <!-- Pills en bas (maquette view3 : Mode + processus système actifs + Source) -->
        <div class="card-foot">
          <span class="foot-pill">Mode : supervision à distance</span>
          <span class="foot-pill">{{ nSystem }} processus système actifs</span>
          <span class="foot-pill">Source: V$SESSION / V$PROCESS (lecture seule)</span>
          <span class="foot-pill">Temps de collecte: —</span>
        </div>
      </template>
    </article>

    <Dialog
      v-model:visible="detailVisible"
      modal
      header="Détail session"
      :style="{ width: 'min(720px,94vw)' }"
    >
      <div v-if="detail" class="detail-dialog">
        <div class="kv-grid two">
          <div
            v-for="k in ['sid','serial','username','status','osuser','machine','program','module','sql_id','event','wait_class','seconds_in_wait','logon_time']"
            :key="k"
            class="kv"
          >
            <span>{{ k }}</span>
            <strong>{{ detail[k] ?? '—' }}</strong>
          </div>
        </div>
      </div>
    </Dialog>
  </div>
</template>

<style scoped>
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

/* État vide (maquette : carte centrée) */
.empty-block {
  text-align: center;
  padding: 1.5rem 0 0.5rem;
}
.empty-circle {
  width: 4rem;
  height: 4rem;
  margin: 0 auto 1rem;
  border-radius: 999px;
  background: #f3f4f6;
  display: flex;
  align-items: center;
  justify-content: center;
}
.empty-circle i {
  font-size: 2rem;
  color: #9ca3af;
}
.empty-title {
  margin: 0 0 0.5rem;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}
.empty-text {
  margin: 0 auto 0.5rem;
  max-width: 28rem;
  font-size: 0.875rem;
  line-height: 1.5;
  color: #6b7280;
}

/* Panneau bleu « Pourquoi 0 session ? » (bg-blue-50 / border-blue-200 convertis) */
.why-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-width: 32rem;
  margin: 1.25rem auto 0;
  text-align: left;
}
.why-panel {
  padding: 1rem;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 0.5rem;
}
.why-head {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
}
.why-head i {
  color: #2563eb;
  margin-top: 0.1rem;
}
.why-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: #1e3a8a;
}
.why-list {
  margin: 0.6rem 0 0;
  padding-left: 1.15rem;
  color: #1e40af;
  font-size: 0.84rem;
  line-height: 1.6;
}
.why-list li + li {
  margin-top: 0.25rem;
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

/* Badge + bouton (classes canoniques) */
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

/* Ligne résumé : N sessions détectées → X système, Y applicative(s) */
.summary-line {
  max-width: 40rem;
  margin: 1.25rem auto 0;
  padding-top: 1rem;
  border-top: 1px solid #edf2f7;
  text-align: center;
  font-size: 0.875rem;
  color: #374151;
}
.summary-line strong {
  color: #111827;
  font-weight: 700;
}
.sum-arrow {
  margin: 0 0.35rem;
  color: #9ca3af;
}

/* Pills en bas */
.card-foot {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #edf2f7;
}
.foot-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.65rem;
  border: 1px solid #e5e7eb;
  border-radius: 999px;
  background: #f9fafb;
  font-size: 0.75rem;
  color: #4b5563;
}

/* Dialogue détail */
.detail-dialog {
  min-width: 0;
}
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
  text-transform: capitalize;
}
.kv strong {
  font-size: 0.88rem;
  color: #111827;
  word-break: break-word;
}

@media (max-width: 640px) {
  .kv-grid.two {
    grid-template-columns: 1fr;
  }
  .card-foot {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
