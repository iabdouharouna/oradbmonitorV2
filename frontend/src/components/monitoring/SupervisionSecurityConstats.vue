<script setup lang="ts">
// A4 — onglet « Constats » de la page Sécurité (maquette 13_supervision_view4.htm).
//
// Extraction maquette (mêmes limites que le lot alertes) : bash refusé (permission
// deny hors router.sh), sous-agents bloqués (profondeur max = 1) → extraction
// python impossible ; lecture limitée à 2000 caractères sur la ligne 86 du HTML
// (contenu monolithique >2000 car, <64 Ko).
//
// Porté de la maquette (extraits lisibles de la ligne 86) :
//   - bandeau « Analyse de sécurité » : bg orange-50, bordure orange-300 (left-4),
//     icône triangle-alert orange-600 (lucide → pi-exclamation-triangle, nom
//     primeicons éprouvé du projet), titre text-sm bold orange-900 ;
//   - phrase dynamique verbatim : « N écart(s) détecté(s) (regroupant M
//     recommandation(s)) : …. À auditer selon le contexte. » (squelette exact,
//     écart = groupe de sévérité, recommandation = carte) ;
//   - cartes à bordure latérale colorée + badges de sévérité (vocabulaire produit
//     extractible sur 14_supervision_view4.htm : « à vérifier en priorité » /
//     « à vérifier » ; cartes icon-box p-2 bg-*-50).
//   - recommandation prudente par constat (le contrat couvre « constats et
//     recommandations », titre d'onglet du parent) : libellé produit
//     « Recommandation prudente : » (fratrie14_view4), textes composés — aucun
//     chiffre inventé, conseils standards Oracle limités aux faits constatés.
//
// Gaps d'extraction (non portés) :
//   - rangée grid-cols-4 de 4 compteurs sous le bandeau : libellés hors des
//     2000 premiers caractères → non portée (libellés inconnus = fabrication) ;
//   - titres/textes exacts des cartes de la maquette séquence13 : non lisibles →
//     textes factuels dérivés des conditions réelles et du barème Deynao
//     (backend parity.py score_security) ;
//   - libellés de catégories du bandeau (ex. « configuration à risque ») : non
//     lisibles → regroupement par sévérité (cohérent avec les badges).
//
// Anti-fabrication : chaque constat n'existe que si sa condition est VRAIE sur
// `payload` (aucun chiffre inventé — tout est mesuré ou dérivé du barème) ;
// inactifs>30% exigible uniquement si `users` est présent (ratio vérifiable).
import { computed } from 'vue'

const props = defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

type Sev = 'high' | 'medium'

interface Constat {
  id: string
  order: number // ordre thématique (barème : comptes → audit → MDP → pouvoir)
  sev: Sev
  icon: string
  title: string
  state: string
  detail?: string
  reco: string
}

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

function plural(n: number): string {
  return n > 1 ? 's' : ''
}

const summary = computed<Record<string, unknown>>(() => {
  const p = props.payload as Record<string, unknown> | null | undefined
  const s = p != null && typeof p === 'object' ? p.summary : undefined
  return s != null && typeof s === 'object' && !Array.isArray(s)
    ? (s as Record<string, unknown>)
    : {}
})

/** `users` exploitable (sinon : ratio inactifs non vérifiable → constat absent). */
const users = computed<Array<Record<string, unknown>> | null>(() => {
  const p = props.payload as Record<string, unknown> | null | undefined
  const u = p != null && typeof p === 'object' ? p.users : undefined
  if (!Array.isArray(u)) return null
  return u.filter((x): x is Record<string, unknown> => x != null && typeof x === 'object')
})

// Audit configuré = audit_trail ∈ jeux connus du barème (parity.py : complet ou
// partiel → composante > 0 ; sinon « aucun » → 0/25 = constat).
const AUDIT_CONFIGURED = new Set(['UNIFIED', 'DB_EXTENDED', 'OS_EXTENDED', 'TRUE', 'DB', 'OS', 'DB_EXTENDED_FALLBACK'])

const constats = computed<Constat[]>(() => {
  const s = summary.value
  const out: Constat[] = []

  // 1) Comptes à mot de passe par défaut (defpwd_count > 0 ; -15 pts/ch.).
  const defpwd = num(s.defpwd_count)
  if (defpwd > 0) {
    out.push({
      id: 'defpwd',
      order: 0,
      sev: 'high',
      icon: 'pi-key',
      title: 'Comptes avec mot de passe par défaut',
      state: `${defpwd} compte(s) avec mot de passe par défaut détecté(s).`,
      detail: `defpwd_count = ${defpwd}`,
      reco: 'Remplacez les mots de passe par défaut (ALTER USER … IDENTIFIED BY) ou verrouillez les comptes inutiles (ACCOUNT LOCK).'
    })
  }

  // 2) Comptes inactifs > 30% des comptes OPEN (barème : >30% → -5, >50% → -10).
  const rows = users.value
  if (rows) {
    const openCount = rows.filter(
      (u) => str(u.account_status).toUpperCase() === 'OPEN'
    ).length
    const inactive = num(s.inactive_open_count)
    if (openCount > 0 && inactive > 0) {
      const ratio = (inactive / openCount) * 100
      if (ratio > 30) {
        out.push({
          id: 'inactifs',
          order: 1,
          sev: ratio > 50 ? 'high' : 'medium',
          icon: 'pi-user-minus',
          title: 'Comptes inactifs ouverts',
          state: `${inactive} compte(s) OPEN sans session active sur ${openCount} compte(s) ouverts — ${ratio.toFixed(1)} % > 30 %.`,
          detail: `inactive_open_count = ${inactive} · open_count = ${openCount}`,
          reco: 'Après validation métier, verrouillez ou supprimez les comptes OPEN inactifs (ALTER USER … ACCOUNT LOCK).'
        })
      }
    }
  }

  // 3) Audit non configuré (audit_trail hors jeux connus → composante 0/25).
  const auditRaw = str(s.audit_trail)
  if (!AUDIT_CONFIGURED.has(auditRaw.toUpperCase())) {
    out.push({
      id: 'audit',
      order: 2,
      sev: 'high',
      icon: 'pi-clipboard-check',
      title: 'Audit non configuré',
      state: auditRaw
        ? `audit_trail = ${auditRaw} — valeur non reconnue comme audit configuré (composante Audit : 0/25).`
        : 'Aucune valeur audit_trail — audit non configuré (composante Audit : 0/25).',
      detail: `audit_trail = ${auditRaw || '—'}`,
      reco: "Activez la journalisation d'audit (AUDIT_TRAIL = DB ou UNIFIED) puis relancez une actualisation."
    })
  }

  // 4) Politique MDP incomplète (profil DEFAULT : verify absent -10,
  //    LIFE UNLIMITED -8, FAILED UNLIMITED -7).
  const verify = str(s.verify_function)
  const life = str(s.password_life_time)
  const failed = str(s.failed_login_attempts)
  const verifyMissing = !verify
  const lifeUnl = life.toUpperCase() === 'UNLIMITED'
  const failedUnl = failed.toUpperCase() === 'UNLIMITED'
  const missing: string[] = []
  if (verifyMissing) missing.push('verify_function absent (fonction de vérification non appliquée)')
  if (lifeUnl) missing.push('password_life_time = UNLIMITED')
  if (failedUnl) missing.push('failed_login_attempts = UNLIMITED')
  if (missing.length) {
    // Pénalité MDP du barème : verify -10, LIFE -8, FAILED -7.
    const lost = (verifyMissing ? 10 : 0) + (lifeUnl ? 8 : 0) + (failedUnl ? 7 : 0)
    out.push({
      id: 'mdp',
      order: 3,
      sev: lost >= 10 ? 'high' : 'medium',
      icon: 'pi-lock',
      title: 'Politique de mots de passe incomplète',
      state: `Profil DEFAULT : ${missing.join(' ; ')}.`,
      detail: `verify_function = ${verify || '—'} · password_life_time = ${life || '—'} · failed_login_attempts = ${failed || '—'}`,
      reco: 'Renforcez le profil DEFAULT : fonction de vérification, durée de vie du mot de passe et tentatives de connexion avec des limites finies.'
    })
  }

  // 5) Comptes à pouvoir élevé (elevated_count > 2 ; paliers 3-5 → -5, ≥6 → -10…).
  const elevated = num(s.elevated_count)
  if (elevated > 2) {
    out.push({
      id: 'elevated',
      order: 4,
      sev: elevated >= 6 ? 'high' : 'medium',
      icon: 'pi-user-gear',
      title: 'Comptes à pouvoir élevé',
      state: `${elevated} compte(s) avec rôles critiques (DBA, EXP_FULL_DATABASE…) — au-delà du seuil 2.`,
      detail: `elevated_count = ${elevated}`,
      reco: 'Révoquez les rôles critiques inutiles (REVOKE … FROM …) après revue des besoins applicatifs.'
    })
  }

  // 6) Grants PUBLIC dangereux (public_dangerous_grants > 0 ; Pouvoir -5).
  const pub = num(s.public_dangerous_grants)
  if (pub > 0) {
    out.push({
      id: 'public',
      order: 5,
      sev: 'medium',
      icon: 'pi-globe',
      title: 'Grants PUBLIC dangereux (objets SYS)',
      state: `${pub} privilège(s) PUBLIC sur des objets SYS — pénalité Pouvoir : -5 point(s).`,
      detail: `public_dangerous_grants = ${pub}`,
      reco: 'Révoquez les privilèges PUBLIC sur les objets SYS sensibles (REVOKE … FROM PUBLIC).'
    })
  }

  // Tri : sévérité d'abord (priorité → à vérifier), puis ordre thématique.
  return out.sort((a, b) =>
    (a.sev === b.sev ? 0 : a.sev === 'high' ? -1 : 1) || a.order - b.order
  )
})

const SEV_LABEL: Record<Sev, string> = {
  high: 'À vérifier en priorité',
  medium: 'À vérifier'
}

/** Bandeau maquette : écarts = groupes de sévérité, recommandations = cartes. */
const banner = computed(() => {
  const list = constats.value
  const m = list.length
  const hi = list.filter((c) => c.sev === 'high').length
  const md = m - hi
  const parts: string[] = []
  if (hi > 0) parts.push(`${hi} à vérifier en priorité`)
  if (md > 0) parts.push(`${md} à vérifier`)
  const n = parts.length
  return `${n} écart${plural(n)} détecté${plural(n)} (regroupant ${m} recommandation${plural(m)}) : ${parts.join(', ')}. À auditer selon le contexte.`
})
</script>

<template>
  <div class="tab-pane sc-wrap">
    <!-- État : collecte absente (contrat) -->
    <div v-if="!hasReal" class="sc-state">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>Aucune donnée collectée.</span>
    </div>

    <!-- État : aucune condition vraie (contrat) -->
    <div v-else-if="constats.length === 0" class="sc-state">
      <i class="pi pi-inbox" aria-hidden="true"></i>
      <span>Aucun constat.</span>
    </div>

    <template v-else>
      <!-- Bandeau maquette (verbatims extraits de la ligne 86) -->
      <section class="sc-banner">
        <i class="pi pi-exclamation-triangle sc-banner-ico" aria-hidden="true"></i>
        <div class="sc-banner-body">
          <h3 class="sc-banner-title">Analyse de sécurité</h3>
          <p class="sc-banner-text">{{ banner }}</p>
        </div>
      </section>

      <!-- Cartes : une carte = une condition réelle vraie -->
      <div class="sc-list">
        <article
          v-for="c in constats" :key="c.id"
          class="sc-card" :class="`t-${c.sev}`"
        >
          <div class="sc-card-head">
            <span class="sc-ico"><i class="pi" :class="c.icon" aria-hidden="true"></i></span>
            <h4 class="sc-title">{{ c.title }}</h4>
            <span class="sc-badge" :class="c.sev">{{ SEV_LABEL[c.sev] }}</span>
          </div>
          <p class="sc-text">{{ c.state }}</p>
          <p v-if="c.detail" class="sc-detail">{{ c.detail }}</p>
          <p class="sc-reco">
            <i class="pi pi-lightbulb" aria-hidden="true"></i>
            <span><strong>Recommandation prudente :</strong> {{ c.reco }}</span>
          </p>
        </article>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* États sobres (convention frère « Aucune donnée collectée. ») */
.sc-wrap{display:flex;flex-direction:column;gap:1.5rem}
.sc-state{display:flex;align-items:center;gap:.6rem;padding:1.15rem 1.25rem;background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);color:#6b7280;font-size:.875rem}
.sc-state i{color:#9ca3af;font-size:1rem}

/* Bandeau maquette (bg-orange-50, border-orange-300 border-l-4, icône orange-600) */
.sc-banner{display:flex;gap:.75rem;padding:1rem;background:#fff7ed;border:1px solid #fdba74;border-left-width:4px;border-radius:.5rem}
.sc-banner-ico{color:#ea580c;font-size:1.25rem;margin-top:.125rem;flex-shrink:0}
.sc-banner-body{min-width:0}
.sc-banner-title{margin:0 0 .25rem;font-size:.875rem;font-weight:700;color:#7c2d12}
.sc-banner-text{margin:0;font-size:.875rem;color:#9a3412;line-height:1.625}

/* Liste de cartes (bordure latérale tonale, badges de sévérité) */
.sc-list{display:flex;flex-direction:column;gap:.75rem}
.sc-card{background:#fff;border:1px solid #e5e7eb;border-radius:.5rem;padding:1rem;box-shadow:0 1px 2px rgba(15,23,42,.05);transition:box-shadow .15s ease}
.sc-card:hover{box-shadow:0 4px 10px rgba(15,23,42,.08)}
.sc-card.t-high{--tone:#dc2626;--tint:#fef2f2;--line:#fecaca;border-color:var(--line);border-left:4px solid var(--tone)}
.sc-card.t-medium{--tone:#d97706;--tint:#fffbeb;--line:#fde68a;border-color:var(--line);border-left:4px solid var(--tone)}

.sc-card-head{display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
.sc-ico{display:inline-flex;align-items:center;justify-content:center;padding:.5rem;border-radius:.5rem;background:var(--tint);color:var(--tone);font-size:.9375rem;flex-shrink:0}
.sc-title{margin:0;flex:1;min-width:10rem;font-size:.875rem;font-weight:600;color:#111827;word-break:break-word}
.sc-badge{display:inline-flex;align-items:center;padding:.15rem .5rem;border:1px solid;border-radius:.25rem;font-size:.72rem;font-weight:600;white-space:nowrap}
.sc-badge.high{background:#fee2e2;border-color:#fecaca;color:#b91c1c}
.sc-badge.medium{background:#fef3c7;border-color:#fde68a;color:#b45309}

.sc-text{margin:.5rem 0 0;font-size:.8125rem;color:#374151;line-height:1.5}
.sc-detail{margin:.375rem 0 0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.6875rem;color:#4b5563;word-break:break-word}
.sc-reco{display:flex;align-items:flex-start;gap:.5rem;margin:.65rem 0 0;padding:.6rem .75rem;background:#f9fafb;border:1px solid #e5e7eb;border-radius:.5rem;font-size:.78rem;color:#374155;line-height:1.5}
.sc-reco i{color:#ea580c;margin-top:.1rem;flex-shrink:0}
.sc-reco strong{color:#111827;font-weight:600}

@media (max-width:640px){
  .sc-title{flex-basis:100%}
}
</style>
