<script setup lang="ts">
// A3 — onglet « Actions Recommandées » (maquette 12_supervision_view3.htm).
//
// Verbatims maquette portés (extraction de la ligne >2000 car) :
//   - titre de carte : « Actions recommandées » ;
//   - sous-titre    : « 0 action identifiée sur 6 groupes · 24 dernières heures »
//                     (compteur dynamique, pluriel au-delà de 1 → reste verbatim à 0) ;
//   - état vide maquette : « Aucune action spécifique requise » (existant dans la maquette,
//                     non retenu : le contrat impose « Aucune action recommandée. »).
//
// Gaps d'extraction (bash refusé → extraction python impossible, sous-agents bloqués) :
//   - texte de la note de pied (rangée icône info sous l'entête) non lisible → rangée non portée ;
//   - titres des 6 groupes non lisibles : la maquette est figée à 0 action, les cartes de groupes
//     ne sont pas rendues → groupes sobres définis ici, strictement conditionnés aux levels/codes
//     réellement présents dans `alerts` (anti-fabrication : condition fausse → carte absente).
//
// Anti-fabrication : aucun chiffre inventé (tout vient des props), aucun conseil Oracle fabriqué ;
// chaque carte ne porte que l'état constaté + un renvoi factuel vers l'onglet Analyse détaillée.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  alerts: Array<Record<string, any>>
}>()

/** Lignes d'alertes exploitables (garde-fou contre tableaux/entrées invalides). */
const rows = computed<Array<Record<string, any>>>(() =>
  Array.isArray(props.alerts)
    ? props.alerts.filter((a) => a != null && typeof a === 'object')
    : []
)

/** message_level → number, sinon null. */
function levelOf(a: Record<string, any>): number | null {
  const n = Number(a.message_level)
  return Number.isFinite(n) ? n : null
}

/** Horodatage → ms, sinon null (même parse que le parent). */
function parseTs(v: unknown): number | null {
  if (v == null || v === '') return null
  const t = Date.parse(String(v).replace(' ', 'T'))
  return Number.isFinite(t) ? t : null
}

/** Alertes de niveau critique (severity 1, seuil parent : level <= 1). */
const critCount = computed(
  () => rows.value.filter((a) => { const l = levelOf(a); return l != null && l <= 1 }).length
)
/** Alertes de niveau 2 (barème Deynao : « warnings » = level2). */
const warnCount = computed(
  () => rows.value.filter((a) => levelOf(a) === 2).length
)
/** Alertes de la dernière heure (règle parent : horodatage >= now-1h). */
const recentCount = computed(() => {
  const cutoff = Date.now() - 3600000
  return rows.value.filter((a) => {
    const t = parseTs(a.originating_timestamp)
    return t != null && t >= cutoff
  }).length
})
/** Codes ORA-\d{5} distincts présents dans message_text. */
const oraCodes = computed<string[]>(() => {
  const set = new Set<string>()
  for (const a of rows.value) {
    const found = String(a.message_text ?? '').match(/ORA-\d{5}/g)
    if (found) for (const c of found) set.add(c)
  }
  return Array.from(set).sort()
})
/** Messages distincts (définition « codes uniques » du parent). */
const uniqueCodes = computed(
  () => new Set(rows.value.map((a) => String(a.message_text ?? ''))).size
)

interface ActionGroup {
  id: string
  title: string
  icon: string
  tone: 'crit' | 'err' | 'warn' | 'info' | 'slate'
  count: number
  state: string
  detail?: string
}

/** Renvoi factuel vers l'onglet voisin (texte sobre, aucun conseil fabriqué). */
const HINT = "Détail des messages dans l'onglet Analyse détaillée."

/**
 * 6 groupes de la maquette, redéfinis en états sobres : chaque carte n'existe que si
 * sa condition est vraie sur les données réellement collectées.
 */
const groups = computed<ActionGroup[]>(() => {
  const out: ActionGroup[] = []
  const total = rows.value.length

  if (critCount.value > 0) {
    out.push({
      id: 'critiques',
      title: 'Critiques (severity 1)',
      icon: 'pi-exclamation-circle',
      tone: 'crit',
      count: critCount.value,
      state: `${critCount.value} alerte(s) severity1 sur la fenêtre 24 h.`
    })
  }
  if (warnCount.value > 0) {
    out.push({
      id: 'warnings',
      title: 'Warnings (niveau 2)',
      icon: 'pi-exclamation-triangle',
      tone: 'err',
      count: warnCount.value,
      state: `${warnCount.value} alerte(s) de niveau 2 sur la fenêtre 24 h.`
    })
  }
  if (recentCount.value > 0) {
    out.push({
      id: 'recentes',
      title: 'Récentes (< 1 h)',
      icon: 'pi-clock',
      tone: 'warn',
      count: recentCount.value,
      state: `${recentCount.value} alerte(s) la dernière heure.`
    })
  }
  if (oraCodes.value.length > 0) {
    out.push({
      id: 'codes-ora',
      title: 'Codes ORA détectés',
      icon: 'pi-hashtag',
      tone: 'info',
      count: oraCodes.value.length,
      state: `${oraCodes.value.length} code(s) ORA distinct(s) sur la fenêtre 24 h.`,
      detail: oraCodes.value.join(' · ')
    })
  }
  if (total > 10) {
    out.push({
      id: 'volume',
      title: 'Volume élevé',
      icon: 'pi-bars',
      tone: 'slate',
      count: total,
      state: `${total} alertes sur la fenêtre 24 h (seuil > 10).`
    })
  }
  if (uniqueCodes.value > 10) {
    out.push({
      id: 'diversite',
      title: 'Diversité de codes',
      icon: 'pi-tags',
      tone: 'slate',
      count: uniqueCodes.value,
      state: `${uniqueCodes.value} messages distincts sur la fenêtre 24 h (seuil > 10).`
    })
  }
  return out
})

const visibleGroups = computed<ActionGroup[]>(() =>
  props.hasReal ? groups.value : []
)

/** Sous-titre verbatim de la maquette, compteur dynamique (0 → verbatim exact). */
const summary = computed(() => {
  if (!props.hasReal) return '—'
  const n = visibleGroups.value.length
  const plural = n > 1 ? 's' : ''
  return `${n} action${plural} identifiée${plural} sur 6 groupes · 24 dernières heures`
})
</script>

<template>
  <div class="tab-pane">
    <article class="ac-card">
      <!-- Entête (maquette : bande orange + icône + titre/sous-titre verbatim) -->
      <header class="ac-head">
        <i class="pi pi-bolt ac-head-ico" aria-hidden="true"></i>
        <div class="ac-head-text">
          <p class="ac-title">Actions recommandées</p>
          <p class="ac-sub">{{ summary }}</p>
        </div>
      </header>

      <!-- État : collecte absente -->
      <div v-if="!hasReal" class="ac-empty">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Aucune donnée collectée.</span>
      </div>

      <!-- État : aucune condition vraie -->
      <div v-else-if="visibleGroups.length === 0" class="ac-empty">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Aucune action recommandée.</span>
      </div>

      <!-- Groupes conditionnés (une carte = une condition vraie) -->
      <div v-else class="ac-grid">
        <article
          v-for="g in visibleGroups" :key="g.id"
          class="ac-item" :class="`t-${g.tone}`"
        >
          <div class="ac-item-head">
            <i class="pi ac-item-ico" :class="g.icon" aria-hidden="true"></i>
            <h3 class="ac-item-title">{{ g.title }}</h3>
            <span class="ac-badge">{{ g.count }}</span>
          </div>
          <p class="ac-state">{{ g.state }}</p>
          <p v-if="g.detail" class="ac-detail">{{ g.detail }}</p>
          <p class="ac-hint">{{ HINT }}</p>
        </article>
      </div>
    </article>
  </div>
</template>

<style scoped>
/* Carte principale (maquette : bordure orange, entête orange-50) */
.ac-card {
  background: #fff;
  border: 1px solid #fed7aa;
  border-radius: 0.5rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
  overflow: hidden;
}
.ac-head {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  background: #fff7ed;
}
.ac-head-ico {
  font-size: 1.25rem;
  color: #ea580c;
  margin-top: 0.125rem;
}
.ac-head-text { min-width: 0; }
.ac-title {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: #111827;
}
.ac-sub {
  margin: 0.125rem 0 0;
  font-size: 0.75rem;
  color: #4b5563;
}

/* États sobres */
.ac-empty {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem;
  font-size: 0.8125rem;
  color: #6b7280;
}
.ac-empty i { font-size: 0.875rem; color: #9ca3af; }

/* Grille des groupes */
.ac-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
  gap: 0.75rem;
  padding: 1rem;
}
.ac-item {
  --tone: #64748b;
  --tint: #f8fafc;
  border: 1px solid #e5e7eb;
  border-left: 3px solid var(--tone);
  border-radius: 0.5rem;
  background: #fff;
  padding: 0.75rem;
}
.ac-item.t-crit  { --tone: #dc2626; --tint: #fef2f2; }
.ac-item.t-err   { --tone: #ea580c; --tint: #fff7ed; }
.ac-item.t-warn  { --tone: #ca8a04; --tint: #fffbeb; }
.ac-item.t-info  { --tone: #2563eb; --tint: #eff6ff; }
.ac-item.t-slate { --tone: #64748b; --tint: #f8fafc; }

.ac-item-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.ac-item-ico {
  font-size: 0.9375rem;
  color: var(--tone);
}
.ac-item-title {
  margin: 0;
  flex: 1;
  min-width: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #111827;
}
.ac-badge {
  font-size: 0.6875rem;
  font-weight: 600;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: var(--tint);
  color: var(--tone);
  border: 1px solid var(--tone);
  white-space: nowrap;
}
.ac-state {
  margin: 0.375rem 0 0;
  font-size: 0.75rem;
  color: #374151;
}
.ac-detail {
  margin: 0.25rem 0 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.6875rem;
  color: #4b5563;
  word-break: break-word;
}
.ac-hint {
  margin: 0.375rem 0 0;
  font-size: 0.6875rem;
  color: #9ca3af;
}

@media (max-width: 640px) {
  .ac-grid { grid-template-columns: 1fr; }
}
</style>
