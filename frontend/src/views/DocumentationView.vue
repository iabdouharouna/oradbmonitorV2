<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const howTo = computed(() => [
  { q: 'Ajouter une base à superviser', a: "Le Parc, sur la page d'accueil", to: '/supervision', icon: 'pi-database' },
  { q: "Voir l'état de santé de toutes les bases", a: "Le Parc, sur la page d'accueil", to: '/supervision', icon: 'pi-heart' },
  { q: 'Lire une note de santé et sa couverture', a: 'Le scénario 3, plus bas sur cette page', to: '#scenario-3', icon: 'pi-chart-bar', anchor: true },
  { q: 'Retrouver les alertes passées ou en cours', a: "L'écran Historique des alertes", to: '/alerts-history', icon: 'pi-bell' },
  { q: "Comprendre les règles d'alerte et leurs seuils", a: 'Historique des alertes, bouton « Comment fonctionnent les alertes ? »', to: '/alerts-history', icon: 'pi-sliders-h' },
  { q: 'Recevoir les alertes par e-mail', a: 'Paramètres, section Messagerie', to: '/settings', icon: 'pi-envelope' },
  { q: 'Vérifier que les e-mails partent bien', a: 'Paramètres, carte Journal des envois', badge: 'Administrateur', to: '/settings', icon: 'pi-send' },
  { q: "Analyser le journal Oracle d'une base (alert.log)", a: "L'écran Alertes Oracle, dans la barre latérale", to: '/alert-log-analysis', icon: 'pi-file-search' },
  { q: 'Activer ou vérifier la licence', a: 'Paramètres, section Licence', to: '/settings', icon: 'pi-key' },
  { q: 'Gérer les comptes utilisateurs', a: "L'écran Utilisateurs", badge: 'Administrateur', to: '/users', icon: 'pi-users' },
  { q: 'Créer le compte Oracle de supervision', a: 'Le guide « Le compte de supervision », section Prise en main', icon: 'pi-user-plus' },
  { q: 'Installer oradbmon en service Windows', a: 'Le guide « Installation serveur », section Prise en main', icon: 'pi-cog' }
])

const situations = [
  {
    n: '1', icon: 'pi-bell', title: 'Une alerte arrive',
    body: "L'alerte est levée par l'une des 11 règles de supervision. Elle apparaît dans l'écran Historique des alertes, et vous la recevez par e-mail si la messagerie est configurée dans Paramètres. Tant qu'elle reste active, un rappel est envoyé si besoin.",
    blocks: [
      { label: 'Ce que vous voyez', text: "Elle nomme la base concernée, la règle déclenchée, sa sévérité et le constat du moteur. Dans l'Historique, filtrez par base, par sévérité ou par période pour retrouver l'alerte et celles qui l'entourent." },
      { label: 'Comment lire le statut', text: "« Actif » tant que la condition persiste, « Résolu » quand la condition a cessé et que sa levée a été confirmée dans la durée. « Supervision arrêtée » signale une fermeture administrative." },
      { label: 'Ce qu\'il faut faire', text: "Pour savoir ce que chaque règle surveille et avec quels seuils, ouvrez « Comment fonctionnent les alertes ? » depuis l'Historique : la description lit les seuils réels du moteur." }
    ]
  },
  {
    n: '2', icon: 'pi-exclamation-circle', title: 'Une base passe en orange',
    body: "Sur le Parc, la couleur d'une base suit le verdict de sa note de santé. L'orange correspond au verdict « Attention » : la note est passée sous 60 sans descendre sous 40. Ce n'est pas une panne ; au moins un point mesuré appelle votre attention.",
    blocks: [
      { label: 'Où regarder', text: "Ouvrez la supervision de la base depuis le Parc. La note globale, en tête d'écran, détaille les domaines qui la composent ; la Vue d'ensemble montre l'état de chacun. Le domaine qui a fait bouger la note s'y lit directement." },
      { label: 'Dégradation ou perte de mesure', text: "Un domaine que oradbmon n'a pas pu mesurer sort du calcul de la note ; il n'est jamais compté zéro. La note porte alors le marqueur « partiel » avec le nombre de domaines couverts." },
      { label: 'Ce qu\'il faut faire', text: "Traitez d'abord le domaine dégradé. Si la couverture est partielle, vérifiez aussi la connectivité ou les droits du compte de supervision." }
    ]
  },
  {
    n: '3', icon: 'pi-chart-line', title: 'Lire une note et sa couverture', id: 'scenario-3',
    body: "La note de santé va de 0 à 100 et porte un verdict : « Excellent » à partir de 80, « Bon » à partir de 60, « Attention » à partir de 40, « Critique » en dessous.",
    blocks: [
      { label: 'La couverture', text: "Le marqueur « partiel · N/M domaines » dit sur quoi la note repose : N domaines mesurés sur M attendus. Les domaines non mesurés sont exclus du calcul, jamais comptés zéro. Une absence de mesure n'est pas une absence de problème." },
      { label: 'Quand la note est indisponible', text: "Quand moins de 60 % du barème a pu être mesuré, oradbmon refuse d'établir la note : elle s'affiche « Indisponible » même si la base répond. oradbmon ne fabrique pas une note sur trop peu de mesures." },
      { label: 'À ne pas confondre', text: "Une note sous 60 est un jugement : l'état de la base appelle votre attention. Une couverture sous 60 % est un refus de juger : oradbmon n'a pas assez mesuré pour se prononcer." }
    ]
  }
]

const guides = [
  { title: 'Le Parc, les scores et les domaines de supervision', type: 'Guide et film', icon: 'pi-th-large' },
  { title: 'Le compte de supervision', desc: 'Créer le compte Oracle dédié, en lecture seule, avec le script de privilèges fourni.', type: 'Guide', icon: 'pi-user-plus' },
  { title: 'Supervision autonome', desc: 'Surveillance continue, alertes par e-mail et rapport quotidien.', type: 'Guide et film', icon: 'pi-sync' },
  { title: 'Installation portable', desc: 'Le paquet portable, pour évaluer oradbmon sur un poste.', type: 'Guide et film', icon: 'pi-box' },
  { title: 'Installation serveur', desc: 'Le paquet serveur, installé en service Windows.', type: 'Guide et film', icon: 'pi-server' }
]

const domainGroups = [
  { title: 'Activité et performance', items: [
    { name: 'Performance', desc: "Le rythme de l'instance : mémoire, cache et activité des sessions.", path: 'Supervision · Performance · Aide', icon: 'pi-gauge' },
    { name: 'Processus', desc: "Les processus Oracle et les sessions ouvertes sur l'instance.", path: 'Supervision · Processus · Aide', icon: 'pi-sitemap' },
    { name: 'Attentes', desc: "Ce sur quoi l'instance passe son temps à attendre.", path: 'Supervision · Attentes · Aide', icon: 'pi-clock' },
    { name: 'Verrous', desc: 'Les verrous entre sessions et les blocages qui en découlent.', path: 'Supervision · Verrous · Aide', icon: 'pi-lock' }
  ]},
  { title: 'Capacité et contenu', items: [
    { name: 'Capacité', desc: "L'espace des tablespaces et des fichiers de données, et la marge qu'il reste.", path: 'Supervision · Capacité · Aide', icon: 'pi-chart-pie' },
    { name: 'Fichiers', desc: 'Les fichiers de la base : emplacement, taille et état.', path: 'Supervision · Fichiers · Aide', icon: 'pi-folder' },
    { name: 'Objets', desc: 'Les objets des schémas : tables, index, vues, procédures et objets invalides.', path: 'Supervision · Objets · Aide', icon: 'pi-objects-column' }
  ]},
  { title: 'Exploitation et continuité', items: [
    { name: 'Journalisation', desc: "Le mode d'archivage, les fichiers de journalisation et leur rotation.", path: 'Supervision · Journalisation · Aide', icon: 'pi-history' },
    { name: 'Jobs Oracle', desc: 'Les tâches planifiées de la base, leurs exécutions et leurs échecs.', path: 'Supervision · Jobs Oracle · Aide', icon: 'pi-calendar-clock' },
    { name: 'Sauvegardes', desc: 'Les sauvegardes RMAN, leur ancienneté et la zone de récupération.', path: 'Supervision · Sauvegardes · Aide', icon: 'pi-save' },
    { name: 'Alertes Oracle', desc: "Le journal alert.log de la base et les erreurs ORA qu'il contient.", path: 'Supervision · Alertes Oracle · Aide', icon: 'pi-exclamation-triangle' }
  ]},
  { title: 'Sécurité, conformité et synthèse', items: [
    { name: 'Sécurité', desc: "Les comptes, les profils, les privilèges et la politique d'audit.", path: 'Supervision · Sécurité · Aide', icon: 'pi-shield' },
    { name: 'Licences', desc: 'Les options et paquets Oracle utilisés, au regard de votre édition.', path: 'Supervision · Licences · Aide', icon: 'pi-verified', badge: 'Informatif' },
    { name: 'Recommandations', desc: 'La synthèse des constats des autres domaines, classée par priorité.', path: 'Supervision · Recommandations · Aide', icon: 'pi-lightbulb', badge: 'Informatif' }
  ]}
]

const docs = [
  { title: 'Activer votre licence', meta: 'Guide administrateur · PDF · 0,1 Mo' },
  { title: 'Quel paquet choisir ?', meta: 'Portable ou service Windows · PDF · 0,2 Mo' },
  { title: 'FAQ et limites', meta: 'Mode portable, sur un poste · PDF · 0,2 Mo' },
  { title: 'Mise à jour pas à pas', meta: 'PDF · 0,9 Mo' },
  { title: 'Paramétrage e-mail (SMTP)', meta: 'Alertes et rapport quotidien : serveur, chiffrement, dépannage · PDF · 0,3 Mo' },
  { title: 'Prérequis réseau', meta: 'Matrice de flux et diagnostic · PDF · 0,3 Mo' },
  { title: 'Présentation de oradbmon', meta: 'Supervision et diagnostic Oracle on-premise · PDF · 0,1 Mo' },
  { title: "Règles d'alerte", meta: 'Ce que oradbmon surveille et signale · PDF · 0,2 Mo' },
  { title: 'Sécurité et confiance', meta: 'Pour votre équipe sécurité et informatique · PDF · 0,2 Mo' },
  { title: 'Transparence Oracle', meta: 'Privilèges requis et vues interrogées · PDF · 0,2 Mo' }
]
</script>

<template>
  <section class="doc-page">
    <div class="doc-container">
      <header class="hero">
        <div class="hero-badge"><i class="pi pi-book"></i><span>Centre d'aide</span></div>
        <h1>{{ t('nav.documentation') }}</h1>
        <p class="hero-lead">Où trouver ce dont vous avez besoin : les réponses rapides, la conduite quand quelque chose arrive, la prise en main, les domaines de supervision et les documents de référence.</p>
      </header>

      <section class="panel">
        <div class="panel-head">
          <div class="panel-icon"><i class="pi pi-list-check"></i></div>
          <div>
            <h2>Comment faire pour…</h2>
            <p>La réponse rapide : chaque question mène à l'écran ou au guide qui la traite.</p>
          </div>
        </div>
        <div class="howto-grid">
          <component
            :is="item.anchor ? 'a' : (item.to ? RouterLink : 'div')"
            v-for="item in howTo" :key="item.q"
            :to="!item.anchor && item.to ? item.to : undefined"
            :href="item.anchor ? item.to : undefined"
            class="howto-card" :class="{ clickable: !!item.to }"
          >
            <div class="howto-icon"><i class="pi" :class="item.icon"></i></div>
            <div class="howto-body">
              <div class="howto-q-row">
                <span class="howto-q">{{ item.q }}</span>
                <span v-if="item.badge" class="badge admin">{{ item.badge }}</span>
              </div>
              <div class="howto-a">{{ item.a }}</div>
            </div>
            <i v-if="item.to" class="pi pi-chevron-right howto-arrow" aria-hidden="true"></i>
          </component>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div class="panel-icon warn"><i class="pi pi-compass"></i></div>
          <div>
            <h2>Quand quelque chose arrive</h2>
            <p>Trois situations courantes : où regarder d'abord, comment lire ce que vous voyez, quoi faire ensuite.</p>
          </div>
        </div>
        <div class="situations">
          <article v-for="s in situations" :key="s.n" class="sit-card" :id="s.id">
            <div class="sit-top">
              <span class="sit-num">{{ s.n }}</span>
              <div class="sit-title-wrap">
                <h3>{{ s.title }}</h3>
                <p class="sit-intro">{{ s.body }}</p>
              </div>
            </div>
            <div class="sit-blocks">
              <div v-for="b in s.blocks" :key="b.label" class="sit-block">
                <div class="sit-block-label">{{ b.label }}</div>
                <p>{{ b.text }}</p>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div class="panel-icon green"><i class="pi pi-play-circle"></i></div>
          <div>
            <h2>Prise en main</h2>
            <p>Des guides pas à pas illustrés. Ils sont publiés sur oradbmon.fr, espace Documentation ; oradbmon vous les transmet aussi sur simple demande.</p>
          </div>
        </div>
        <div class="guides-grid">
          <article v-for="g in guides" :key="g.title" class="guide-card">
            <div class="guide-top">
              <div class="guide-icon"><i class="pi" :class="g.icon"></i></div>
              <span class="guide-type">{{ g.type }}</span>
            </div>
            <h3>{{ g.title }}</h3>
            <p v-if="g.desc">{{ g.desc }}</p>
          </article>
        </div>
        <div class="panel-cta"><button type="button" class="btn-soft" disabled><i class="pi pi-external-link"></i><span>Ouvrir l'espace Documentation</span></button></div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div class="panel-icon blue"><i class="pi pi-objects-column"></i></div>
          <div>
            <h2>Comprendre les domaines</h2>
            <p>oradbmon observe 14 domaines : 12 pondérés dans le score de santé, 2 informatifs. Chaque domaine porte son propre onglet Aide dans la supervision.</p>
          </div>
        </div>
        <div v-for="group in domainGroups" :key="group.title" class="domain-group">
          <h3 class="group-title">{{ group.title }}</h3>
          <div class="domain-grid">
            <article v-for="item in group.items" :key="item.name" class="domain-card">
              <div class="domain-icon"><i class="pi" :class="item.icon"></i></div>
              <div class="domain-body">
                <div class="domain-head"><h4>{{ item.name }}</h4><span v-if="item.badge" class="badge muted">{{ item.badge }}</span></div>
                <p class="domain-desc">{{ item.desc }}</p>
                <div class="domain-path"><i class="pi pi-arrow-right"></i><span>{{ item.path }}</span></div>
              </div>
            </article>
          </div>
        </div>
        <div class="panel-cta"><RouterLink class="btn-primary-link" to="/supervision"><i class="pi pi-desktop"></i><span>Ouvrir la supervision</span></RouterLink></div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div class="panel-icon slate"><i class="pi pi-file-pdf"></i></div>
          <div>
            <h2>Documents de référence</h2>
            <p>Documents livrés avec oradbmon : présentation, prérequis réseau, sécurité, exploitation, licence. Consultables sans accès Internet.</p>
          </div>
        </div>
        <div class="docs-list">
          <article v-for="d in docs" :key="d.title" class="doc-ref">
            <div class="doc-ref-icon"><i class="pi pi-file-pdf"></i></div>
            <div class="doc-ref-body">
              <h3>{{ d.title }}</h3>
              <p>{{ d.meta }}</p>
            </div>
            <span class="doc-action" aria-hidden="true"><i class="pi pi-download"></i></span>
          </article>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.doc-page { background:#f3f4f6; min-height:100%; }
.doc-container { max-width:76rem; margin:0 auto; padding:1.5rem; display:flex; flex-direction:column; gap:1.25rem; }
.hero { padding:.5rem 0 .25rem; }
.hero-badge { display:inline-flex; align-items:center; gap:.4rem; padding:.3rem .7rem; border-radius:999px; background:#fff7ed; color:#c2410c; font-size:.75rem; font-weight:700; border:1px solid #fed7aa; margin-bottom:.75rem; }
.hero h1 { margin:0 0 .5rem; font-size:clamp(1.8rem,1.4rem + 1vw,2.4rem); font-weight:800; color:#111827; letter-spacing:-.02em; }
.hero-lead { margin:0; max-width:58rem; color:#4b5563; font-size:1rem; line-height:1.65; }
.panel { background:#fff; border:1px solid #e5e7eb; border-radius:1rem; box-shadow:0 1px 2px rgba(0,0,0,.04); overflow:hidden; }
.panel-head { display:flex; gap:.875rem; align-items:flex-start; padding:1.25rem 1.5rem; border-bottom:1px solid #f3f4f6; background:linear-gradient(180deg,#fff,#fcfcfd); }
.panel-icon { width:40px; height:40px; border-radius:.625rem; background:#fff7ed; color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:1.05rem; flex-shrink:0; }
.panel-icon.warn { background:#fffbeb; color:#d97706; }
.panel-icon.green { background:#f0fdf4; color:#16a34a; }
.panel-icon.blue { background:#eff6ff; color:#2563eb; }
.panel-icon.slate { background:#f8fafc; color:#475569; }
.panel-head h2 { margin:0; font-size:1.2rem; font-weight:700; color:#111827; }
.panel-head p { margin:.2rem 0 0; font-size:.875rem; color:#6b7280; line-height:1.5; max-width:52rem; }
.howto-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.625rem; padding:1rem 1.25rem 1.25rem; }
.howto-card { display:flex; align-items:center; gap:.75rem; padding:.875rem 1rem; border:1px solid #e5e7eb; border-radius:.75rem; background:#fff; color:inherit; text-decoration:none; transition:all .18s; }
.howto-card.clickable:hover { border-color:#fdba74; background:#fffaf5; box-shadow:0 4px 12px rgba(234,88,12,.06); transform:translateY(-1px); }
.howto-icon { width:36px; height:36px; border-radius:.5rem; background:#f9fafb; color:#6b7280; display:flex; align-items:center; justify-content:center; flex-shrink:0; font-size:.95rem; }
.howto-card.clickable:hover .howto-icon { background:#fff7ed; color:#ea580c; }
.howto-body { min-width:0; flex:1; }
.howto-q-row { display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; }
.howto-q { font-size:.88rem; font-weight:600; color:#111827; line-height:1.35; }
.howto-a { font-size:.8rem; color:#6b7280; margin-top:.2rem; line-height:1.4; }
.howto-arrow { color:#d1d5db; font-size:.75rem; transition:all .18s; }
.howto-card.clickable:hover .howto-arrow { color:#ea580c; transform:translateX(2px); }
.badge { display:inline-flex; padding:.12rem .45rem; border-radius:999px; font-size:.67rem; font-weight:700; white-space:nowrap; }
.badge.admin { background:#fff7ed; color:#c2410c; border:1px solid #fed7aa; }
.badge.muted { background:#f3f4f6; color:#4b5563; border:1px solid #e5e7eb; }
.situations { padding:1rem 1.25rem 1.25rem; display:flex; flex-direction:column; gap:1rem; }
.sit-card { border:1px solid #e5e7eb; border-radius:.875rem; padding:1.25rem; background:#fcfcfd; }
.sit-top { display:flex; gap:.875rem; align-items:flex-start; margin-bottom:1rem; }
.sit-num { width:34px; height:34px; border-radius:999px; background:linear-gradient(135deg,#ef4444,#f97316); color:#fff; font-weight:800; font-size:.9rem; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; box-shadow:0 4px 10px rgba(249,115,22,.25); }
.sit-title-wrap h3 { margin:0; font-size:1.05rem; font-weight:700; color:#111827; }
.sit-intro { margin:.35rem 0 0; font-size:.875rem; color:#4b5563; line-height:1.6; }
.sit-blocks { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.75rem; }
.sit-block { background:#fff; border:1px solid #eef2f7; border-radius:.625rem; padding:.875rem; }
.sit-block-label { font-size:.68rem; font-weight:800; text-transform:uppercase; letter-spacing:.05em; color:#9a3412; margin-bottom:.35rem; }
.sit-block p { margin:0; font-size:.83rem; color:#4b5563; line-height:1.55; }
.guides-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:.875rem; padding:1rem 1.25rem 0; }
.guide-card { border:1px solid #e5e7eb; border-radius:.75rem; padding:1.1rem; background:#fff; transition:all .2s; }
.guide-card:hover { border-color:#fed7aa; box-shadow:0 6px 16px rgba(0,0,0,.05); }
.guide-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:.75rem; gap:.5rem; }
.guide-icon { width:38px; height:38px; border-radius:.5rem; background:#fff7ed; color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:1rem; }
.guide-type { font-size:.68rem; font-weight:700; text-transform:uppercase; letter-spacing:.04em; color:#ea580c; background:#fff7ed; padding:.2rem .45rem; border-radius:999px; border:1px solid #ffedd5; }
.guide-card h3 { margin:0 0 .35rem; font-size:.95rem; color:#111827; font-weight:650; line-height:1.35; }
.guide-card p { margin:0; font-size:.83rem; color:#6b7280; line-height:1.5; }
.panel-cta { padding:1rem 1.25rem 1.25rem; }
.btn-soft, .btn-primary-link { display:inline-flex; align-items:center; gap:.45rem; padding:.6rem 1rem; border-radius:.5rem; font-size:.875rem; font-weight:600; text-decoration:none; transition:all .2s; }
.btn-soft { border:1px solid #e5e7eb; background:#fff; color:#6b7280; cursor:not-allowed; }
.btn-primary-link { background:linear-gradient(90deg,#ef4444,#f97316); color:#fff; box-shadow:0 4px 12px rgba(249,115,22,.2); }
.btn-primary-link:hover { filter:brightness(.97); transform:translateY(-1px); }
.domain-group { padding:1rem 1.25rem 0; }
.group-title { margin:0 0 .65rem; font-size:.72rem; font-weight:800; text-transform:uppercase; letter-spacing:.06em; color:#6b7280; }
.domain-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.75rem; }
.domain-card { display:flex; gap:.75rem; padding:1rem; border:1px solid #e5e7eb; border-radius:.75rem; background:#fff; }
.domain-icon { width:36px; height:36px; border-radius:.5rem; background:#f8fafc; color:#475569; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.domain-body { min-width:0; flex:1; }
.domain-head { display:flex; align-items:center; gap:.5rem; margin-bottom:.3rem; flex-wrap:wrap; }
.domain-card h4 { margin:0; font-size:.93rem; font-weight:650; color:#111827; }
.domain-desc { margin:0; font-size:.83rem; color:#4b5563; line-height:1.5; }
.domain-path { margin-top:.55rem; display:flex; gap:.35rem; align-items:flex-start; font-size:.74rem; color:#9a3412; line-height:1.4; }
.domain-path i { font-size:.65rem; margin-top:.2rem; flex-shrink:0; }
.docs-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.625rem; padding:1rem 1.25rem 1.25rem; }
.doc-ref { display:flex; align-items:center; gap:.75rem; padding:.875rem 1rem; border:1px solid #e5e7eb; border-radius:.75rem; background:#fff; transition:all .18s; }
.doc-ref:hover { border-color:#fed7aa; background:#fffaf5; }
.doc-ref-icon { width:40px; height:40px; border-radius:.625rem; background:#fff7ed; color:#ea580c; display:flex; align-items:center; justify-content:center; flex-shrink:0; font-size:1rem; }
.doc-ref-body { min-width:0; flex:1; }
.doc-ref-body h3 { margin:0; font-size:.9rem; font-weight:600; color:#111827; }
.doc-ref-body p { margin:.2rem 0 0; font-size:.77rem; color:#6b7280; line-height:1.4; }
.doc-action { width:32px; height:32px; border-radius:.5rem; display:inline-flex; align-items:center; justify-content:center; color:#9ca3af; background:#f9fafb; }
.doc-ref:hover .doc-action { color:#ea580c; background:#fff7ed; }
@media (max-width: 1100px) { .situations .sit-blocks { grid-template-columns:1fr; } .guides-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width: 860px) { .howto-grid,.domain-grid,.docs-list,.guides-grid { grid-template-columns:1fr; } }
@media (max-width: 640px) { .doc-container { padding:1rem; gap:1rem; } .panel-head,.howto-grid,.situations,.domain-group,.guides-grid,.docs-list,.panel-cta { padding-left:1rem; padding-right:1rem; } .panel-head { padding-top:1rem; padding-bottom:1rem; } .sit-top { flex-direction:column; gap:.5rem; } }
</style>
