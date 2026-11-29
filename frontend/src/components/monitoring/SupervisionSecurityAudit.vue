<script setup lang="ts">
// A3 — onglet « Audit » de la page Sécurité (maquette 13_supervision_view3.htm).
//
// Extraction maquette (mêmes limites que le lot alertes/fichiers) : bash refusé
// (permission deny hors router.sh), sous-agents indisponibles (profondeur max = 1)
// → extraction python impossible ; lecture limitée à 2000 caractères sur la ligne 86
// du HTML (contenu monolithique >2000 car, <64 Ko). Sondes grep ciblées sur la
// ligne 86 pour localiser les textes au-delà de la fenêtre.
//
// Porté de la maquette (extraits confirmés sur la ligne 86 / KPI héros ligne 71) :
//   - titre carte 1 : « Configuration de l'audit » (icône engrenage lucide-settings
//     dans le h3 de la carte, extractible) ;
//   - libellés de lignes carte 1 : `audit_trail`, `audit_sys_operations` (en
//     minuscules, présents dans la ligne 86) ;
//   - titre carte 2 : « Politique MDP » + mention « Profil DEFAULT » (libellés du
//     KPI héros « Politique MDP » / sous-titre « Profil DEFAULT : … » du même
//     fichier maquette — la carte MDP n'existe pas dans view3, cf. gaps) ;
//   - valeurs techniques affichées telles quelles (UNIFIED, FALSE, 180, …).
//
// Gaps d'extraction (non portés) :
//   1. Bandeau rouge « Diagnostic audit » (titre + phrase) : phrase dynamique
//      « Audit actif — aucune tentative échouée. AUDIT_SYS_OPERATIONS non activé.
//      Mode DB standard (DB,EXTENDED recommandé). Couverture améliorable. » non
//      portée — deux segments non dérivables du payload (compteur de tentatives
//      échouées absent ; jugement « Couverture améliorable ») → non portée plutôt
//      que fabriquée ;
//   2. Lignes supplémentaires visibles dans la carte 1 de la maquette
//      (« Traçabilité », « Fenêtre », « tentatives échouées »/24h, valeurs
//      UNIFIED / FALSE / Aucune / (24h)) : hors périmètre du contrat (limité à
//      audit_trail + audit_sys_operations) et clés absentes du payload → zéro
//      donnée inventée ;
//   3. Badges maquette « Actif » / « Désactivé » non repris : le contrat impose
//      les états OK / Attention ;
//   4. Titre + icône de la carte 2 non extractibles de view3 (section absente de
//      la maquette view3) : titre repris du KPI héros du même fichier ;
//   5. États : OK / Attention uniquement (contrat), dérivés du barème Deynao
//      (backend parity.py score_security).
//
// Anti-fabrication : valeurs = summary du payload uniquement ; « — » si clé
// absente ou valeur nulle ; !hasReal → « Aucune donnée collectée. »
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

type Tone = 'good' | 'warn' | 'muted-b'

interface Row {
  key: string
  label: string
  value: string
  state: string
  tone: Tone
}

/** Clé absente du payload → valeur et état « — » (aucun état fabriqué). */
const UNKNOWN: Pick<Row, 'value' | 'state' | 'tone'> = {
  value: '—',
  state: '—',
  tone: 'muted-b'
}

/** Chaîne normalisée (trim ; '' si nulle). */
function str(v: unknown): string {
  if (v == null) return ''
  return typeof v === 'string' ? v.trim() : String(v)
}

const summary = computed<Record<string, unknown>>(() => {
  const p = props.payload as Record<string, unknown> | null | undefined
  const s = p != null && typeof p === 'object' ? p.summary : undefined
  return s != null && typeof s === 'object' && !Array.isArray(s)
    ? (s as Record<string, unknown>)
    : {}
})

// Règles du barème Deynao (parity.py score_security) — reprises telles quelles.
// Audit 25 : UNIFIED/DB_EXTENDED/OS_EXTENDED/TRUE → 25 ; DB/OS/DB_EXTENDED_FALLBACK
// → 15 ; sinon 0. MDP 25 : verify NULL → −10 ; LIFE UNLIMITED → −8 ; FAILED UNLIMITED → −7.
const AUDIT_OK = new Set([
  'UNIFIED',
  'DB_EXTENDED',
  'OS_EXTENDED',
  'TRUE',
  'DB',
  'OS',
  'DB_EXTENDED_FALLBACK'
])

/** Drapeau Oracle façon parity._is_true (YES/Y/TRUE/1). */
function isTrueFlag(v: unknown): boolean {
  return ['YES', 'Y', 'TRUE', '1'].includes(str(v).toUpperCase())
}

/** Carte 1 — configuration audit : audit_trail + audit_sys_operations. */
const auditRows = computed<Row[]>(() => {
  const s = summary.value
  const out: Row[] = []

  // audit_trail — mode reconnu par le barème → OK ; sinon (NONE, vide, inconnu)
  // → Attention (composante Audit à 0/25). Valeur nulle affichée « — ».
  if ('audit_trail' in s) {
    const raw = str(s.audit_trail)
    const ok = AUDIT_OK.has(raw.toUpperCase())
    out.push({
      key: 'audit_trail',
      label: 'audit_trail',
      value: raw || '—',
      state: ok ? 'OK' : 'Attention',
      tone: ok ? 'good' : 'warn'
    })
  } else {
    out.push({ key: 'audit_trail', label: 'audit_trail', ...UNKNOWN })
  }

  // audit_sys_operations — flag vrai → OK ; FALSE/vide → Attention (barème : −5
  // si audit actif). Clé payload = audit_sysops, libellé maquette = audit_sys_operations.
  if ('audit_sysops' in s) {
    const raw = str(s.audit_sysops)
    const ok = isTrueFlag(raw)
    out.push({
      key: 'audit_sysops',
      label: 'audit_sys_operations',
      value: raw || '—',
      state: ok ? 'OK' : 'Attention',
      tone: ok ? 'good' : 'warn'
    })
  } else {
    out.push({ key: 'audit_sysops', label: 'audit_sys_operations', ...UNKNOWN })
  }

  return out
})

/** Carte 2 — politique MDP du profil DEFAULT : 3 paramètres. */
const mdpRows = computed<Row[]>(() => {
  const s = summary.value
  const out: Row[] = []

  // verify_function — barème : NULL/vide → −10 → Attention (valeur mesurée réelle).
  if ('verify_function' in s) {
    const raw = str(s.verify_function)
    const ok = raw !== ''
    out.push({
      key: 'verify_function',
      label: 'verify_function',
      value: raw || '—',
      state: ok ? 'OK' : 'Attention',
      tone: ok ? 'good' : 'warn'
    })
  } else {
    out.push({ key: 'verify_function', label: 'verify_function', ...UNKNOWN })
  }

  // password_life_time — barème : UNLIMITED → −8 → Attention ; vide → non mesuré
  // (le barème ne pénalise que UNLIMITED, aucun état fabriqué sur valeur nulle).
  if ('password_life_time' in s) {
    const raw = str(s.password_life_time)
    if (raw === '') {
      out.push({ key: 'password_life_time', label: 'password_life_time', ...UNKNOWN })
    } else {
      const ok = raw.toUpperCase() !== 'UNLIMITED'
      out.push({
        key: 'password_life_time',
        label: 'password_life_time',
        value: raw,
        state: ok ? 'OK' : 'Attention',
        tone: ok ? 'good' : 'warn'
      })
    }
  } else {
    out.push({ key: 'password_life_time', label: 'password_life_time', ...UNKNOWN })
  }

  // failed_login_attempts — idem (barème : UNLIMITED → −7 → Attention).
  if ('failed_login_attempts' in s) {
    const raw = str(s.failed_login_attempts)
    if (raw === '') {
      out.push({ key: 'failed_login_attempts', label: 'failed_login_attempts', ...UNKNOWN })
    } else {
      const ok = raw.toUpperCase() !== 'UNLIMITED'
      out.push({
        key: 'failed_login_attempts',
        label: 'failed_login_attempts',
        value: raw,
        state: ok ? 'OK' : 'Attention',
        tone: ok ? 'good' : 'warn'
      })
    }
  } else {
    out.push({ key: 'failed_login_attempts', label: 'failed_login_attempts', ...UNKNOWN })
  }

  return out
})
</script>

<template>
  <div class="tab-pane sa-pane">
    <!-- État : collecte absente (contrat) -->
    <div v-if="!hasReal" class="sa-state">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>Aucune donnée collectée.</span>
    </div>

    <template v-else>
      <!-- Carte « Configuration de l'audit » (titre maquette, icône engrenage) -->
      <article class="content-card">
        <div class="card-head">
          <h3>
            <i class="pi pi-cog sa-ico" aria-hidden="true"></i>
            <span>Configuration de l'audit</span>
          </h3>
        </div>
        <ul class="check-list">
          <li v-for="r in auditRows" :key="r.key" class="check-row">
            <span class="check-label">{{ r.label }}</span>
            <span
              class="check-value mono"
              :class="{ 'is-empty': r.value === '—' }"
            >{{ r.value }}</span>
            <span class="badge" :class="r.tone">{{ r.state }}</span>
          </li>
        </ul>
      </article>

      <!-- Carte « Politique MDP » (titres KPI héros ; carte absente de view3) -->
      <article class="content-card">
        <div class="card-head">
          <h3>
            <i class="pi pi-lock sa-ico" aria-hidden="true"></i>
            <span>Politique MDP</span>
          </h3>
          <span class="card-tag">Profil DEFAULT</span>
        </div>
        <ul class="check-list">
          <li v-for="r in mdpRows" :key="r.key" class="check-row">
            <span class="check-label">{{ r.label }}</span>
            <span
              class="check-value mono"
              :class="{ 'is-empty': r.value === '—' }"
            >{{ r.value }}</span>
            <span class="badge" :class="r.tone">{{ r.state }}</span>
          </li>
        </ul>
      </article>
    </template>
  </div>
</template>

<style scoped>
/* Racine : empilement Configuration audit → Politique MDP */
.sa-pane {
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

/* État « Aucune donnée collectée. » (convention frère) */
.sa-state {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 1.15rem 1.25rem;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  color: #6b7280;
  font-size: 0.875rem;
}
.sa-state i {
  color: #9ca3af;
  font-size: 1rem;
}

/* Carte (classe canonique — alignée SupervisionFilesAudit.vue) */
.content-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 0.625rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  padding: 1.5rem;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
  padding-bottom: 0.875rem;
  border-bottom: 1px solid #f3f4f6;
}
.card-head h3 {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
}
.sa-ico {
  color: #7c3aed;
  font-size: 1.05rem;
}
.card-tag {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.5rem;
  border: 1px solid #e5e7eb;
  border-radius: 999px;
  background: #f9fafb;
  color: #6b7280;
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
}

/* Lignes de checks : paramètre + valeur réelle + état */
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
  overflow-wrap: anywhere;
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

@media (max-width: 640px) {
  .content-card {
    padding: 1rem;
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
