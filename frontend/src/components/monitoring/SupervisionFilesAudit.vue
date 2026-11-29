<script setup lang="ts">
// A3 — onglet « Audit Configuration » (maquette 09_supervision_view3.htm).
// Carte « Audit de Configuration Oracle » : 5 checks réels dérivés du payload,
// chaque ligne = critère + valeur réelle + état (badge « OK » / « À renforcer »).
// Carte « Contexte de volumétrie » : 4 chiffres dérivés du payload uniquement.
//
// GAPS documentés (zéro donnée inventée) :
//  1. Extraction maquette impossible en session : le <body> de la vue3 tient
//     dans une ligne >2000 caractères (truncation Read/Grep en début de ligne),
//     bash est refusé (permission deny) et les sous-agents sont indisponibles
//     (profondeur) → textes repris verbatim du contrat : titres
//     « Audit de Configuration Oracle » / « Contexte de volumétrie », libellés
//     des checks (SPFILE présent, Control Files ≥3, Redo multiplexé,
//     Autoextend datafiles, Log mode), libellés volumétrie (nb fichiers,
//     taille totale, nb groupes redo distincts, nb controlfiles), badges
//     « OK » / « À renforcer ».
//  2. En-tête maquette non repris (non demandés par le contrat) : sous-titre
//     « 4 critères scorés + 1 contrôle complémentaire non scoré », score 85 %
//     et « 2 critères optimalux, 2 à renforcer » — le score est déjà géré par
//     le hero du parent.
//  3. Règle Log mode : « OK » si database.log_mode = ARCHIVELOG (règle établie
//     du projet, cf. SupervisionLogging*.vue), sinon « À renforcer ».
//  4. Redo multiplexé : valeur réelle = members minimum des groupes (critère
//     « tous members ≥ 2 ») ; tableau vide → état « À renforcer » (parité hero
//     parent) et valeur « — ».
//  5. Taille totale toujours en GB à 1 décimale (contrat), même si < 1 GB.
// Anti-fabrication : données = payload uniquement ; « — » si clé absente ;
// !hasReal → « Aucune donnée collectée. »
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

/** Tableau du payload si la clé est présente (absente → null → « — »). */
function rows(key: string): Array<Record<string, any>> | null {
  const value = props.payload?.[key]
  return Array.isArray(value) ? (value as Array<Record<string, any>>) : null
}

/** Nombre fini ou null (valeur absente / non exploitable). */
function num(value: unknown): number | null {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

type Tone = 'good' | 'warn' | 'muted-b'

interface Check {
  key: string
  label: string
  value: string
  state: string
  tone: Tone
  mono?: boolean
}

/** Clé absente du payload → valeur et état « — » (aucun état fabriqué). */
const UNKNOWN: Pick<Check, 'value' | 'state' | 'tone'> = {
  value: '—',
  state: '—',
  tone: 'muted-b'
}

/** Les 5 checks de la carte Audit, dérivés du payload. */
const checks = computed<Check[]>(() => {
  const p = props.payload ?? {}
  const out: Check[] = []

  // 1. SPFILE présent — payload.spfile (chemin | null).
  if ('spfile' in p) {
    const raw = p.spfile
    const path = raw != null && String(raw).trim() !== '' ? String(raw) : null
    out.push({
      key: 'spfile',
      label: 'SPFILE présent',
      value: path ?? '—',
      state: path ? 'OK' : 'À renforcer',
      tone: path ? 'good' : 'warn',
      mono: true
    })
  } else {
    out.push({ key: 'spfile', label: 'SPFILE présent', ...UNKNOWN })
  }

  // 2. Control Files ≥3 — controlfiles.length.
  const cf = rows('controlfiles')
  if (cf) {
    const ok = cf.length >= 3
    out.push({
      key: 'control',
      label: 'Control Files ≥3',
      value: String(cf.length),
      state: ok ? 'OK' : 'À renforcer',
      tone: ok ? 'good' : 'warn'
    })
  } else {
    out.push({ key: 'control', label: 'Control Files ≥3', ...UNKNOWN })
  }

  // 3. Redo multiplexé — tous redo_logs.members ≥ 2 (valeur = members min).
  const rl = rows('redo_logs')
  if (rl) {
    const members = rl.map((r) => num(r?.members)).filter((m): m is number => m != null)
    const min = members.length ? Math.min(...members) : null
    const ok = rl.length > 0 && rl.every((r) => (num(r?.members) ?? 0) >= 2)
    out.push({
      key: 'redo',
      label: 'Redo multiplexé',
      value: min != null ? `${min} membre${min === 1 ? '' : 's'}` : '—',
      state: ok ? 'OK' : 'À renforcer',
      tone: ok ? 'good' : 'warn'
    })
  } else {
    out.push({ key: 'redo', label: 'Redo multiplexé', ...UNKNOWN })
  }

  // 4. Autoextend datafiles — autoextensible YES (valeur = N/M fichiers).
  const df = rows('datafiles')
  if (df) {
    const n = df.length
    const yes = df.filter((f) => String(f?.autoextensible ?? '').toUpperCase() === 'YES').length
    const ok = n > 0 && yes === n
    out.push({
      key: 'autoextend',
      label: 'Autoextend datafiles',
      value: `${yes}/${n} fichiers`,
      state: ok ? 'OK' : 'À renforcer',
      tone: ok ? 'good' : 'warn'
    })
  } else {
    out.push({ key: 'autoextend', label: 'Autoextend datafiles', ...UNKNOWN })
  }

  // 5. Log mode — database.log_mode (OK = ARCHIVELOG, cf. SupervisionLogging*).
  const db = p.database != null && typeof p.database === 'object'
    ? (p.database as Record<string, any>)
    : null
  const lm = db != null && 'log_mode' in db ? db.log_mode : undefined
  if (lm != null && String(lm).trim() !== '') {
    const mode = String(lm)
    const ok = mode.toUpperCase() === 'ARCHIVELOG'
    out.push({
      key: 'logmode',
      label: 'Log mode',
      value: mode,
      state: ok ? 'OK' : 'À renforcer',
      tone: ok ? 'good' : 'warn'
    })
  } else {
    out.push({ key: 'logmode', label: 'Log mode', ...UNKNOWN })
  }

  return out
})

interface Stat {
  label: string
  value: string
}

/** Les 4 chiffres de la carte Volumétrie, dérivés du payload uniquement. */
const stats = computed<Stat[]>(() => {
  const df = rows('datafiles')
  const rl = rows('redo_logs')
  const cf = rows('controlfiles')

  // Taille totale : Σ size_mb → GB à 1 décimale (« — » si aucune valeur).
  let total = '—'
  if (df) {
    let sum: number | null = null
    for (const r of df) {
      const mb = num(r?.size_mb)
      if (mb != null) sum = (sum ?? 0) + mb
    }
    if (sum != null) total = `${Math.round((sum / 1024) * 10) / 10} GB`
  }

  // Groupes redo distincts (group# / group ; ligne sans groupe = groupe propre).
  let groups = '—'
  if (rl) {
    const seen = new Set<string>()
    rl.forEach((r, i) => {
      const g = r?.['group#'] ?? r?.group
      seen.add(g != null && g !== '' ? String(g) : `#${i}`)
    })
    groups = String(seen.size)
  }

  return [
    { label: 'nb fichiers', value: df ? String(df.length) : '—' },
    { label: 'taille totale', value: total },
    { label: 'nb groupes redo distincts', value: groups },
    { label: 'nb controlfiles', value: cf ? String(cf.length) : '—' }
  ]
})
</script>

<template>
  <div class="tab-pane fa-pane">
    <!-- État : collecte absente -->
    <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

    <template v-else>
      <!-- Carte « Audit de Configuration Oracle » (maquette 09_supervision_view3) -->
      <article class="content-card">
        <div class="card-head">
          <h3>Audit de Configuration Oracle</h3>
        </div>
        <ul class="check-list">
          <li v-for="c in checks" :key="c.key" class="check-row">
            <span class="check-label">{{ c.label }}</span>
            <span
              class="check-value"
              :class="[{ mono: c.mono }, { 'is-empty': c.value === '—' }]"
            >{{ c.value }}</span>
            <span class="badge" :class="c.tone">{{ c.state }}</span>
          </li>
        </ul>
      </article>

      <!-- Carte « Contexte de volumétrie » (chiffres payload uniquement) -->
      <article class="content-card">
        <div class="card-head">
          <h3>Contexte de volumétrie</h3>
        </div>
        <div class="vol-grid">
          <div v-for="s in stats" :key="s.label" class="vol-cell">
            <strong class="vol-value" :class="{ 'is-empty': s.value === '—' }">{{ s.value }}</strong>
            <p class="vol-label">{{ s.label }}</p>
          </div>
        </div>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Racine : empilement Audit → Volumétrie */
.fa-pane {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.tab-pane {
  animation: fadeIn 0.18s ease;
}
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* Carte (classe canonique — alignée SupervisionFilesOverview.vue) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1.5rem;
}
.card-head {
  margin-bottom: 1rem;
  padding-bottom: 0.875rem;
  border-bottom: 1px solid #f3f4f6;
}
.card-head h3 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}
.muted {
  color: #6b7280;
  font-size: 0.85rem;
}

/* Lignes de checks : critère + valeur réelle + état */
.check-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}
.check-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 0;
  border-bottom: 1px solid #f3f4f6;
}
.check-row:first-child {
  padding-top: 0;
}
.check-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.check-label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 500;
  color: #374151;
}
.check-value {
  flex: 0 1 auto;
  max-width: 55%;
  text-align: right;
  font-size: 0.875rem;
  color: #111827;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.check-value.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.8rem;
}
.check-value.is-empty {
  color: #9ca3af;
}

/* Badges d'état (classes canoniques du projet) */
.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
  flex-shrink: 0;
}
.badge.good {
  background: #ecfdf5;
  color: #15803d;
}
.badge.warn {
  background: #fffbeb;
  color: #b45309;
}
.badge.muted-b {
  background: #f3f4f6;
  color: #4b5563;
}

/* Volumétrie : 4 chiffres payload */
.vol-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}
.vol-cell {
  padding: 0.875rem 0.75rem;
  background: #f9fafb;
  border: 1px solid #f3f4f6;
  border-radius: 0.5rem;
  text-align: center;
}
.vol-value {
  display: block;
  font-size: 1.375rem;
  font-weight: 700;
  color: #111827;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.vol-value.is-empty {
  color: #9ca3af;
}
.vol-label {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
  color: #6b7280;
}

@media (max-width: 640px) {
  .content-card {
    padding: 1rem;
  }
  .vol-grid {
    grid-template-columns: 1fr;
  }
  .check-row {
    flex-wrap: wrap;
  }
  .check-label {
    flex: 1 1 100%;
  }
  .check-value {
    margin-left: auto;
    max-width: none;
  }
}
</style>
