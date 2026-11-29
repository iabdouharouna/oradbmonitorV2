<script setup lang="ts">
// A1 — onglet « Vue d'ensemble » de la page Sécurité
// (maquettes 13_supervision_view.htm + 13_supervision_view11.htm).
//
// Extraction maquette : bash refusé en session (permission deny hors router.sh),
// sous-agents bloqués (profondeur max = 1) → extraction python impossible ;
// lecture de la ligne 86 (HTML monolithique > 2000 car) faite par scission de
// ligne réversible, puis RESTAURATION intégrale du fichier (90 lignes, zéro
// marker vérifié). Contenu de l'onglet extrait en entier jusqu'à </main>.
//
// Porté verbatim (textes FR maquette) :
//   1. Bannière « Diagnostic sécurité » (bg yellow-50, liseré jaune 4px) ;
//   2. Carte « Synthèse des comptes » (badge « N comptes », 5 lignes + note +
//      source DBA_USERS, DBA_PROFILES) ;
//   3. Carte « Contrôles de conformité » (badge « N% », 5 contrôles Conforme /
//      Non conforme + source DBA_PROFILES, V$PARAMETER, DBA_USERS) ;
//   4. Carte « Privilèges sensibles détectés » (badge « N affectations
//      sensibles », 4 tuiles, encadré ambre, tableau 4 colonnes + source
//      DBA_SYS_PRIVS) ;
//   5. Encadré « Conseil : » et note « Périmètre de l'analyse : … ».
//
// Chiffres = payload uniquement (règle anti-fabrication du lot) :
//   - Synthèse : total = users.length ; OPEN / verrouillés / expirés dérivés
//     de account_status ; « Jamais connectés » = summary.inactive_open_count ;
//     « Comptes à risque » = summary.defpwd_count ;
//   - Contrôles : audit_trail (jeu connu parity.py), verify_function +
//     password_life_time (barème MDP), defpwd_count, elevated_count ≤ 2 et
//     public_dangerous_grants = 0 (barème Pouvoir), failed_login_attempts
//     (UNLIMITED → non conforme) ;
//   - Privilèges : comptes concernés = elevated_count, affectations totales =
//     granted_sys_privs (DBA_SYS_PRIVS, cf. source verbatim).
//
// Gaps documentés (→ `—`, jamais inventé) :
//   - « dont N technique(s) Oracle exclu(s) du score » : le payload ne livre
//     que le COMPTE inactive_open_count, pas la composition du sous-ensemble →
//     nombre non dérivable → `—` ;
//   - split risque élevé / risque moyen du 3e tableau : aucune classification
//     de risque dans le payload → les 2 tuiles à `—` (les 4 tuiles restent
//     alignées sur la structure maquette) ;
//   - lignes du tableau des privilèges : aucune table de grants sensible dans
//     le payload → en-têtes maquette conservés + cellule « — » ;
//   - phrase « Affichage limité aux 10 premières affectations sur 59… » :
//     conditionnée à la présence de lignes (aucune) → non rendue ;
//   - lignes cliquables « Filtrer dans l'onglet Utilisateurs » : le contrat
//     n'expose ni emit ni navigation → lignes rendues non cliquables ;
//   - phrases d'« Améliorations possibles » : seul « politique MDP non
//     configurée » est verbatim maquette ; les 4 autres sont composées à partir
//     des libellés de contrôles (texte dynamique, aucun chiffre inventé) ;
//   - payload.roles[] et summary.audit_sysops : hors périmètre de cet onglet
//     (portés par A2 Utilisateurs / A3 Audit) → non rendus ici.
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

/** Chaîne normalisée (trim ; '' si absente). */
function str(v: unknown): string {
  if (v == null) return ''
  return typeof v === 'string' ? v.trim() : String(v)
}

/** Nombre fini, sinon 0 (comme _num côté backend). */
function num(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** Nombre affichable : `—` si la valeur n'existe pas dans le payload. */
function shown(v: unknown): string {
  if (v == null || v === '') return '—'
  const n = Number(v)
  return Number.isFinite(n) ? String(n) : '—'
}

const summary = computed<Record<string, unknown>>(() => {
  const p = props.payload as Record<string, unknown> | null | undefined
  const s = p != null && typeof p === 'object' ? p.summary : undefined
  return s != null && typeof s === 'object' && !Array.isArray(s)
    ? (s as Record<string, unknown>)
    : {}
})

/** `users` exploitable (sinon : compteurs non dérivables → `—`). */
const users = computed<Array<Record<string, unknown>> | null>(() => {
  const p = props.payload as Record<string, unknown> | null | undefined
  const u = p != null && typeof p === 'object' ? p.users : undefined
  if (!Array.isArray(u)) return null
  return u.filter((x): x is Record<string, unknown> => x != null && typeof x === 'object')
})

/* ------------------------------------------------------------------ */
/* Carte 1 — Synthèse des comptes                                      */
/* ------------------------------------------------------------------ */

const statusOf = (u: Record<string, unknown>): string => str(u.account_status).toUpperCase()

const totalAccounts = computed(() => (users.value ? users.value.length : null))
const openAccounts = computed(() =>
  users.value ? users.value.filter((u) => statusOf(u) === 'OPEN').length : null)
const lockedAccounts = computed(() =>
  users.value ? users.value.filter((u) => statusOf(u).includes('LOCKED')).length : null)
const expiredAccounts = computed(() =>
  users.value ? users.value.filter((u) => statusOf(u).includes('EXPIRED')).length : null)

interface SynthRow {
  id: string
  icon: string
  label: string
  value: string
  tone: 'neutral' | 'warn' | 'ok' | 'crit'
  /** Chevron maquette : présent sur les lignes « filtrantes » (structure). */
  chevron?: boolean
  sub?: string
}

const synthRows = computed<SynthRow[]>(() => {
  const s = summary.value
  const inactive = num(s.inactive_open_count)
  const defpwd = num(s.defpwd_count)
  return [
    { id: 'open', icon: 'pi-user', label: 'Comptes OPEN', value: shown(openAccounts.value), tone: 'neutral', chevron: true },
    { id: 'locked', icon: 'pi-lock', label: 'Comptes verrouillés', value: shown(lockedAccounts.value), tone: 'neutral', chevron: true },
    { id: 'expired', icon: 'pi-clock', label: 'Comptes expirés', value: shown(expiredAccounts.value), tone: 'neutral' },
    {
      id: 'never',
      icon: 'pi-user-minus',
      label: 'Jamais connectés (OPEN)',
      value: shown(s.inactive_open_count),
      tone: inactive > 0 ? 'warn' : 'ok',
      chevron: true,
      // Nombre de comptes techniques exclus : non dérivable (voir gaps).
      sub: 'Sous-ensemble des comptes OPEN, dont — technique(s) Oracle exclu(s) du score'
    },
    {
      id: 'risk',
      icon: 'pi-exclamation-triangle',
      label: 'Comptes à risque',
      value: shown(s.defpwd_count),
      tone: defpwd > 0 ? 'crit' : 'ok',
      sub: 'Sous-ensemble des comptes connectables'
    }
  ]
})

/** Note de bas de carte (maquette) — clause arithmétique si la somme tient. */
const synthNote = computed(() => {
  const tail = "Les autres lignes sont des sous-ensembles : elles ne s'additionnent pas."
  const total = totalAccounts.value
  const open = openAccounts.value
  const locked = lockedAccounts.value
  if (total == null || open == null || locked == null) return tail
  const head = open + locked === total
    ? `Total ${total} comptes = ${open} ouverts + ${locked} verrouillés.`
    : `Total ${total} comptes.`
  return `${head} ${tail}`
})

/* ------------------------------------------------------------------ */
/* Carte 2 — Contrôles de conformité                                   */
/* ------------------------------------------------------------------ */

// Jeu de valeurs « audit configuré » aligné sur le barème parity.py (score_security).
const AUDIT_CONFIGURED = new Set([
  'UNIFIED', 'DB_EXTENDED', 'OS_EXTENDED', 'TRUE', 'DB', 'OS', 'DB_EXTENDED_FALLBACK'
])

interface Control {
  id: string
  label: string
  ok: boolean
  /** Phrase d'amélioration pour le bandeau (bannière maquette). */
  fix: string
}

const controls = computed<Control[]>(() => {
  const s = summary.value
  const auditOk = AUDIT_CONFIGURED.has(str(s.audit_trail).toUpperCase())
  // Politique forte = fonction de vérification ET durée de vie finie (barème MDP :
  // verify NULL -10, LIFE UNLIMITED -8).
  const verifyOk = str(s.verify_function) !== ''
  const lifeUnl = str(s.password_life_time).toUpperCase() === 'UNLIMITED'
  const mdpOk = verifyOk && !lifeUnl
  const defpwdOk = num(s.defpwd_count) === 0
  // Pouvoir (barème : ≤ 2 comptes critiques = palier maximal, PUBLIC -5).
  const elevated = num(s.elevated_count)
  const pub = num(s.public_dangerous_grants)
  const leastOk = elevated <= 2 && pub === 0
  const leastFix = elevated > 2 ? 'pouvoir élevé à réduire' : 'grants PUBLIC dangereux à révoquer'
  const failed = str(s.failed_login_attempts)
  const lockoutOk = failed !== '' && failed.toUpperCase() !== 'UNLIMITED'
  return [
    { id: 'audit', label: 'Audit activé', ok: auditOk, fix: 'audit non activé' },
    { id: 'mdp', label: 'Politique de mots de passe forte', ok: mdpOk, fix: 'politique MDP non configurée' },
    { id: 'defpwd', label: 'Aucun mot de passe par défaut', ok: defpwdOk, fix: 'mots de passe par défaut détectés' },
    { id: 'least', label: 'Principe du moindre privilège', ok: leastOk, fix: leastFix },
    { id: 'lockout', label: 'Verrouillage après échecs', ok: lockoutOk, fix: 'verrouillage après échecs non configuré' }
  ]
})

const conformes = computed(() => controls.value.filter((c) => c.ok).length)
const conformPct = computed(() => Math.round((conformes.value / controls.value.length) * 100))

/** Bandeau maquette : « Sécurité correcte — N/5 contrôles conformes. … » */
const bannerText = computed(() => {
  const list = controls.value
  const ok = conformes.value
  const verdict = ok >= 4 ? 'Sécurité correcte' : 'Sécurité à améliorer'
  const fixes = list.filter((c) => !c.ok).map((c) => c.fix)
  const tail = fixes.length
    ? ` Améliorations possibles : ${fixes.join(', ')}.`
    : ''
  return `${verdict} — ${ok}/${list.length} contrôles conformes.${tail}`
})

/* ------------------------------------------------------------------ */
/* Carte 3 — Privilèges sensibles détectés                             */
/* ------------------------------------------------------------------ */

const privTiles = computed(() => {
  const s = summary.value
  return [
    { id: 'accounts', label: 'comptes concernés', value: shown(s.elevated_count), tone: 'neutral' },
    { id: 'high', label: 'affect. risque élevé', value: '—', tone: 'high' },
    { id: 'medium', label: 'affect. risque moyen', value: '—', tone: 'medium' },
    { id: 'total', label: 'affectations totales', value: shown(s.granted_sys_privs), tone: 'neutral' }
  ]
})

const privBadge = computed(() => {
  const v = summary.value.granted_sys_privs
  return `${shown(v)} affectations sensibles`
})
</script>

<template>
  <div class="tab-pane so-wrap">
    <!-- État : collecte absente (contrat) -->
    <div v-if="!hasReal" class="so-state">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>Aucune donnée collectée.</span>
    </div>

    <template v-else>
      <!-- Bannière « Diagnostic sécurité » (maquette : bg yellow-50 + liseré 4px) -->
      <section class="so-banner">
        <i class="pi pi-arrow-up so-banner-ico" aria-hidden="true"></i>
        <div class="so-banner-body">
          <h3 class="so-banner-title">Diagnostic sécurité</h3>
          <p class="so-banner-text">{{ bannerText }}</p>
        </div>
      </section>

      <div class="so-grid">
        <!-- Carte 1 : Synthèse des comptes -->
        <article class="so-card">
          <div class="so-card-head">
            <h3>
              <i class="pi pi-users" aria-hidden="true"></i>
              <span>Synthèse des comptes</span>
            </h3>
            <span class="so-badge neutral">{{ shown(totalAccounts) }} comptes</span>
          </div>
          <div class="so-card-body">
            <div class="so-rows">
              <div v-for="r in synthRows" :key="r.id" class="so-row" :class="`t-${r.tone}`">
                <div class="so-row-main">
                  <i class="pi" :class="r.icon" aria-hidden="true"></i>
                  <div class="so-row-text">
                    <span class="so-row-label">
                      {{ r.label }}
                      <i v-if="r.chevron" class="pi pi-chevron-right" aria-hidden="true"></i>
                    </span>
                    <p v-if="r.sub" class="so-row-sub">{{ r.sub }}</p>
                  </div>
                </div>
                <span class="so-row-value">{{ r.value }}</span>
              </div>
            </div>
            <p class="so-note">{{ synthNote }}</p>
            <p class="so-source">Source : DBA_USERS, DBA_PROFILES</p>
          </div>
        </article>

        <!-- Carte 2 : Contrôles de conformité -->
        <article class="so-card">
          <div class="so-card-head">
            <h3>
              <i class="pi pi-shield" aria-hidden="true"></i>
              <span>Contrôles de conformité</span>
            </h3>
            <span class="so-badge" :class="conformPct >= 100 ? 'ok' : 'warn'">{{ conformPct }}%</span>
          </div>
          <div class="so-card-body">
            <div class="so-ctrls">
              <div
                v-for="c in controls" :key="c.id"
                class="so-ctrl" :class="c.ok ? 'ok' : 'ko'"
              >
                <div class="so-ctrl-left">
                  <i class="pi" :class="c.ok ? 'pi-check-circle' : 'pi-times-circle'" aria-hidden="true"></i>
                  <span class="so-ctrl-label">{{ c.label }}</span>
                </div>
                <span class="so-ctrl-badge">{{ c.ok ? 'Conforme' : 'Non conforme' }}</span>
              </div>
            </div>
            <p class="so-source">Source : DBA_PROFILES, V$PARAMETER, DBA_USERS</p>
          </div>
        </article>

        <!-- Carte 3 : Privilèges sensibles détectés -->
        <article class="so-card">
          <div class="so-card-head">
            <h3>
              <i class="pi pi-key" aria-hidden="true"></i>
              <span>Privilèges sensibles détectés</span>
            </h3>
            <span class="so-badge accent">{{ privBadge }}</span>
          </div>
          <div class="so-card-body">
            <div class="so-tiles">
              <div v-for="t in privTiles" :key="t.id" class="so-tile" :class="`t-${t.tone}`">
                <div class="so-tile-value">{{ t.value }}</div>
                <div class="so-tile-label">{{ t.label }}</div>
              </div>
            </div>

            <div class="so-alert">
              <p>
                Ces privilèges permettent de modifier la structure, les données ou la
                configuration de la base. ALTER SYSTEM peut changer des paramètres
                critiques, DROP ANY TABLE peut supprimer n'importe quelle table. Risque
                « Élevé » = impact sur toute la base, « Moyen » = périmètre restreint.
                Certaines affectations peuvent être légitimes (comptes techniques éditeur).
              </p>
            </div>

            <!-- Tableau maquette : en-têtes verbatim, lignes absentes du payload -->
            <div class="so-table-wrap">
              <table class="so-table">
                <thead>
                  <tr>
                    <th>Bénéficiaire</th>
                    <th>Privilège</th>
                    <th class="center">Option Admin</th>
                    <th class="center">Risque</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colspan="4" class="so-empty">—</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="so-source">
              Source : DBA_SYS_PRIVS — Grants directs uniquement (hors rôles). Comptes hors
              SYS/SYSTEM/DBA.
            </p>
          </div>
        </article>

        <!-- Encadré Conseil (verbatim maquette) -->
        <aside class="so-advice">
          <p>
            <strong>Conseil :</strong> Ce score oradbmon est basé sur les bonnes pratiques
            Oracle (non certifié CIS/STIG). Pour une évaluation complète, consultez les
            onglets Utilisateurs, Audit et Constats pour investiguer chaque composante en
            détail.
          </p>
        </aside>

        <!-- Note de périmètre (verbatim maquette) -->
        <p class="so-scope">
          Périmètre de l'analyse : privilèges directs (DBA_SYS_PRIVS), rôles de premier
          niveau (DBA_ROLE_PRIVS), password file (V$PWFILE_USERS), profils de mot de passe
          (DBA_PROFILES), audit trail. Les accès système via groupes OS (dba, oper) et les
          rôles récursifs ne sont pas inclus.
        </p>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Structure (canon fratrie : tab-pane + colonne) */
.so-wrap{display:flex;flex-direction:column;gap:1.5rem}
.so-state{display:flex;align-items:center;gap:.6rem;padding:1.15rem 1.25rem;background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);color:#6b7280;font-size:.875rem}
.so-state i{color:#9ca3af;font-size:1rem}

/* Bannière Diagnostic sécurité (maquette : p-4 bg-yellow-50 border-l-4 yellow-300) */
.so-banner{display:flex;gap:.75rem;padding:1rem;background:#fefce8;border:1px solid #fde047;border-left-width:4px;border-radius:.5rem}
.so-banner-ico{color:#ca8a04;font-size:1.25rem;margin-top:.125rem;flex-shrink:0}
.so-banner-body{min-width:0}
.so-banner-title{margin:0 0 .25rem;font-size:.875rem;font-weight:700;color:#713f12}
.so-banner-text{margin:0;font-size:.875rem;color:#854d0e;line-height:1.625}

/* Grille de cartes (maquette : grid-cols-1 gap-6) */
.so-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:1.5rem}

/* Carte (canon content-card) */
.so-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);overflow:hidden}
.so-card-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;padding:1rem;border-bottom:1px solid #e5e7eb}
.so-card-head h3{margin:0;display:flex;align-items:center;gap:.5rem;font-size:1.125rem;font-weight:600;color:#111827}
.so-card-head h3 i{color:#f97316}
.so-card-body{padding:1rem}

/* Badges de carte */
.so-badge{display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid;border-radius:.25rem;font-size:.75rem;font-weight:600;white-space:nowrap}
.so-badge.neutral{background:#fff;border-color:#e5e7eb;color:#6b7280}
.so-badge.warn{background:#fefce8;border-color:#fde047;color:#a16207}
.so-badge.ok{background:#f0fdf4;border-color:#bbf7d0;color:#15803d}
.so-badge.accent{background:#fff7ed;border-color:#fed7aa;color:#c2410c}

/* Lignes de synthèse */
.so-rows{display:flex;flex-direction:column;gap:.5rem}
.so-row{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.625rem .625rem;border-radius:.5rem;background:#f9fafb}
.so-row.t-warn{background:#fefce8}
.so-row.t-ok{background:#f0fdf4}
.so-row.t-crit{background:#fef2f2}
.so-row-main{display:flex;align-items:center;gap:.625rem;min-width:0}
.so-row-main>i{font-size:1rem;color:#374151;flex-shrink:0}
.so-row.t-warn .so-row-main>i{color:#a16207}
.so-row.t-ok .so-row-main>i{color:#15803d}
.so-row.t-crit .so-row-main>i{color:#b91c1c}
.so-row-text{min-width:0}
.so-row-label{display:inline-flex;align-items:center;gap:.375rem;font-size:.875rem;color:#374151}
.so-row-label i{font-size:.75rem;color:#9ca3af}
.so-row-sub{margin:.15rem 0 0;font-size:.625rem;color:#6b7280;line-height:1.35}
.so-row-value{flex-shrink:0;font-size:.875rem;font-weight:700;color:#374151}
.so-row.t-warn .so-row-value{color:#a16207}
.so-row.t-ok .so-row-value{color:#15803d}
.so-row.t-crit .so-row-value{color:#b91c1c}

.so-note{margin:.75rem 0 0;font-size:.6875rem;color:#6b7280;line-height:1.5}
.so-source{margin:.75rem 0 0;font-size:.75rem;color:#9ca3af;text-align:center}

/* Contrôles de conformité */
.so-ctrls{display:flex;flex-direction:column;gap:.75rem}
.so-ctrl{display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.75rem;border-radius:.5rem;border:1px solid}
.so-ctrl.ok{background:#f0fdf4;border-color:#bbf7d0}
.so-ctrl.ko{background:#fef2f2;border-color:#fecaca}
.so-ctrl-left{display:flex;align-items:center;gap:.625rem;min-width:0}
.so-ctrl-left>i{font-size:1.125rem;flex-shrink:0}
.so-ctrl.ok .so-ctrl-left>i{color:#16a34a}
.so-ctrl.ko .so-ctrl-left>i{color:#dc2626}
.so-ctrl-label{font-size:.875rem;font-weight:500;word-break:break-word}
.so-ctrl.ok .so-ctrl-label{color:#14532d}
.so-ctrl.ko .so-ctrl-label{color:#7f1d1d}
.so-ctrl-badge{flex-shrink:0;display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid;border-radius:.25rem;font-size:.75rem;font-weight:600;white-space:nowrap}
.so-ctrl.ok .so-ctrl-badge{background:#dcfce7;border-color:#86efac;color:#15803d}
.so-ctrl.ko .so-ctrl-badge{background:#fee2e2;border-color:#fecaca;color:#b91c1c}

/* Tuiles de chiffres (maquette : grid-cols-2) */
.so-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem;margin-bottom:1rem}
.so-tile{padding:.625rem;border-radius:.5rem;text-align:center;background:#f9fafb}
.so-tile.t-high{background:#fff7ed}
.so-tile.t-medium{background:#fefce8}
.so-tile-value{font-size:1.125rem;font-weight:700;color:#111827}
.so-tile.t-high .so-tile-value{color:#c2410c}
.so-tile.t-high .so-tile-label{color:#ea580c}
.so-tile.t-medium .so-tile-value{color:#a16207}
.so-tile.t-medium .so-tile-label{color:#ca8a04}
.so-tile-label{font-size:.75rem;color:#6b7280}

/* Encadré ambre (maquette : bg-amber-50 border-amber-200) */
.so-alert{padding:.75rem;background:#fffbeb;border:1px solid #fde68a;border-radius:.5rem;margin-bottom:1rem}
.so-alert p{margin:0;font-size:.75rem;color:#92400e;line-height:1.55}

/* Tableau (structure maquette, lignes absentes du payload) */
.so-table-wrap{overflow-x:auto}
.so-table{width:100%;border-collapse:collapse;font-size:.875rem}
.so-table th{padding:.625rem 1rem;text-align:left;font-size:.75rem;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:.02em;background:#fff7ed;border-bottom:1px solid #e5e7eb}
.so-table th.center,.so-table td.center{text-align:center}
.so-table td{padding:.625rem 1rem;border-bottom:1px solid #f3f4f6;color:#374151}
.so-table .so-empty{text-align:center;color:#9ca3af}

/* Encadré Conseil (maquette : dégradé orange-50 → amber-50) */
.so-advice{padding:.75rem;background:linear-gradient(to right,#fff7ed,#fffbeb);border:1px solid #fed7aa;border-radius:.5rem}
.so-advice p{margin:0;font-size:.875rem;color:#9a3412;line-height:1.6}
.so-advice strong{font-weight:600}

/* Note de périmètre (maquette : text-[11px] gray-400 centré) */
.so-scope{margin:0;font-size:.6875rem;color:#9ca3af;text-align:center;line-height:1.5}

@media (max-width:640px){
  .so-card-head{flex-direction:column;align-items:flex-start}
  .so-tiles{grid-template-columns:1fr}
  .so-ctrl{flex-wrap:wrap}
}
</style>
