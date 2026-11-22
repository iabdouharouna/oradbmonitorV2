<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import SupervisionDetailShell from './SupervisionDetailShell.vue'
import SupervisionHelpGuide from './SupervisionHelpGuide.vue'
import { useSupervisionDetail } from '@/composables/useSupervisionDetail'
import secUsersData from '@/data/securityUsers.json'
import secPrivsData from '@/data/securityPrivileges.json'

const d = useSupervisionDetail()
const { t, target, latest, ui, refreshing, scoreDialogVisible, scoreHover, scoreTab, lastCheck, fmtRelative, envLabel, load, refresh, goNav } = d
type Tab='overview'|'users'|'audit'|'findings'|'help'
const tab = ref<Tab>('overview')

type Row = string[]
const userRows = (secUsersData as Row[]).slice(1)
const privRows = (secPrivsData as Row[]).slice(1)
const userHeaders = (secUsersData as Row[])[0] || []
const privHeaders = (secPrivsData as Row[])[0] || []

const userQ = ref(''); const userStatus = ref('all'); const userType = ref('all'); const userPage = ref(1); const pageSize = 15
const filteredUsers = computed(() => userRows.filter(r => {
  const q = userQ.value.trim().toLowerCase()
  if (userStatus.value !== 'all' && r[1] !== userStatus.value) return false
  if (userType.value !== 'all' && r[5] !== userType.value) return false
  if (!q) return true
  return r.join(' ').toLowerCase().includes(q)
}))
const userPages = computed(() => Math.max(1, Math.ceil(filteredUsers.value.length / pageSize)))
const pagedUsers = computed(() => filteredUsers.value.slice((userPage.value-1)*pageSize, userPage.value*pageSize))
watch([userQ,userStatus,userType], () => { userPage.value = 1 })

const privQ = ref(''); const privRisk = ref('all'); const privPage = ref(1)
const filteredPrivs = computed(() => privRows.filter(r => {
  const q = privQ.value.trim().toLowerCase()
  if (privRisk.value !== 'all' && r[3] !== privRisk.value) return false
  if (!q) return true
  return r.join(' ').toLowerCase().includes(q)
}))
const privPages = computed(() => Math.max(1, Math.ceil(filteredPrivs.value.length / pageSize)))
const pagedPrivs = computed(() => filteredPrivs.value.slice((privPage.value-1)*pageSize, privPage.value*pageSize))
watch([privQ,privRisk], () => { privPage.value = 1 })

const riskClass = (r:string) => r === 'Élevé' ? 'bad' : r === 'Moyen' ? 'warn' : r === 'Faible' ? 'info' : 'muted-b'
</script>
<template>
  <SupervisionDetailShell active-id="securite" :target="target" :latest="latest" :ui="ui" :t="t" :refreshing="refreshing" :score-dialog-visible="scoreDialogVisible" :score-hover="scoreHover" :score-tab="scoreTab" :fmt-relative="fmtRelative" :env-label="envLabel" :last-check="lastCheck"
    @load="load" @refresh="refresh" @go-nav="goNav($event)" @back="d.router.push({name:'supervision'})" @update:score-dialog-visible="scoreDialogVisible=$event" @update:score-hover="scoreHover=$event" @update:score-tab="scoreTab=$event">
    <section class="page-intro panel"><div><h2 class="intro-title">Sécurité Oracle</h2><p class="intro-sub">Contrôles sécurité, utilisateurs et privilèges</p></div><div class="intro-right"><div class="score-badge"><div class="sb-label">Score Sécurité</div><div class="sb-value warn">65%</div></div></div></section>
    <section class="kpi-cards-wrap"><div class="kpi-cards">
      <article class="kpi-card tone-slate"><div class="kpi-top"><div class="kpi-label">Comptes OPEN</div><span class="kpi-tag info">Info</span></div><div class="kpi-main-row"><div class="kpi-value">9</div><div class="kpi-icon-box slate"><i class="pi pi-users"></i></div></div><div class="kpi-sub">39 comptes total</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Comptes à risque</div><span class="kpi-tag warn">Attention</span></div><div class="kpi-main-row"><div class="kpi-value">0</div><div class="kpi-icon-box amber"><i class="pi pi-exclamation-triangle"></i></div></div><div class="kpi-sub">Sous-ensemble connectables</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Audit Oracle</div><span class="kpi-tag warn">Partiel</span></div><div class="kpi-main-row"><div class="kpi-value sm">Actif</div><div class="kpi-icon-box amber"><i class="pi pi-eye"></i></div></div><div class="kpi-sub">AUDIT_SYS_OPERATIONS à vérifier</div></article>
      <article class="kpi-card tone-amber"><div class="kpi-top"><div class="kpi-label">Privilèges sensibles</div><span class="kpi-tag warn">Revue</span></div><div class="kpi-main-row"><div class="kpi-value">59</div><div class="kpi-icon-box amber"><i class="pi pi-key"></i></div></div><div class="kpi-sub">17 comptes concernés</div></article>
    </div></section>
    <section class="perf-tabs panel">
      <div class="tab-bar" role="tablist"><button v-for="x in [{id:'overview',l:'Vue d\'ensemble'},{id:'users',l:'Utilisateurs',i:'pi-users'},{id:'audit',l:'Audit',i:'pi-eye'},{id:'findings',l:'Constats',i:'pi-exclamation-triangle'},{id:'help',l:'Aide',i:'pi-book'}]" :key="x.id" type="button" :class="['tab-btn',{active:tab===x.id}]" @click="tab=x.id as Tab"><i class="pi tab-ico" :class="x.i"></i><span>{{x.l}}</span></button></div>
      <div class="tab-content">
        <div v-if="tab==='overview'" class="tab-pane">
          <div class="alert warn"><i class="pi pi-exclamation-triangle"></i><div><strong>Diagnostic sécurité</strong><p>Sécurité correcte — 4/5 contrôles conformes. Améliorations possibles : politique MDP non configurée.</p></div></div>
          <div class="two-col">
            <article class="content-card"><div class="card-head"><h3>Synthèse des comptes</h3><p>39 comptes</p></div><div class="kv-grid two"><div class="kv"><span>Comptes OPEN</span><strong>9</strong></div><div class="kv"><span>Comptes verrouillés</span><strong>30</strong></div><div class="kv"><span>Comptes expirés</span><strong>0</strong></div><div class="kv"><span>Jamais connectés (OPEN)</span><strong>2</strong></div></div></article>
            <article class="content-card"><div class="card-head"><h3>Contrôles de conformité</h3><p>80%</p></div><div class="list"><div class="list-item"><span>Audit activé</span><span class="badge good">Conforme</span></div><div class="list-item"><span>Politique de mots de passe forte</span><span class="badge bad">Non conforme</span></div><div class="list-item"><span>Aucun mot de passe par défaut</span><span class="badge good">Conforme</span></div><div class="list-item"><span>Principe du moindre privilège</span><span class="badge good">Conforme</span></div><div class="list-item"><span>Verrouillage après échecs</span><span class="badge good">Conforme</span></div></div></article>
          </div>
        </div>
        <div v-else-if="tab==='users'" class="tab-pane"><article class="content-card"><div class="card-head row"><div><h3>Comptes Oracle</h3><p>{{ filteredUsers.length }} / {{ userRows.length }} comptes</p></div></div>
          <div class="filter-row"><input v-model="userQ" class="filter-input" placeholder="Rechercher utilisateur, profil, type..." /><select v-model="userStatus" class="filter-select"><option value="all">Tous statuts</option><option value="Actif">Actif</option><option value="Verrouillé">Verrouillé</option><option value="Expiré & Verrouillé">Expiré & Verrouillé</option></select><select v-model="userType" class="filter-select"><option value="all">Tous types</option><option value="Système">Système</option><option value="Applicatif">Applicatif</option></select></div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th v-for="h in userHeaders" :key="h">{{h}}</th></tr></thead><tbody><tr v-for="r in pagedUsers" :key="r[0]"><td><strong>{{r[0]}}</strong></td><td><span class="badge" :class="r[1]==='Actif'?'good':r[1].includes('Verrouillé')?'warn':'info'">{{r[1]}}</span></td><td>{{r[2]}}</td><td>{{r[3]}}</td><td>{{r[4]}}</td><td>{{r[5]}}</td><td>{{r[6]}}</td><td>{{r[7]}}</td><td><span class="badge" :class="riskClass(r[8])">{{r[8]}}</span></td></tr></tbody></table></div>
          <div class="pager"><button class="ghost-btn sm" :disabled="userPage<=1" @click="userPage--">Précédent</button><span class="muted">Page {{userPage}} / {{userPages}}</span><button class="ghost-btn sm" :disabled="userPage>=userPages" @click="userPage++">Suivant</button></div>
        </article></div>
        <div v-else-if="tab==='audit'" class="tab-pane"><article class="content-card"><div class="card-head"><h3>Diagnostic audit</h3><p>Audit actif — aucune tentative échouée. AUDIT_SYS_OPERATIONS non activé. Mode DB standard (DB,EXTENDED recommandé). Couverture améliorable.</p></div>
          <div class="kv-grid two"><div class="kv"><span>AUDIT_TRAIL</span><strong class="warn-t">NONE</strong><small>Désactivé — aucune trace conservée</small></div><div class="kv"><span>AUDIT_SYS_OPERATIONS</span><strong class="warn-t">FALSE</strong><small>Les opérations SYS ne sont pas tracées</small></div><div class="kv"><span>Couverture des connexions (Unified Audit)</span><strong>Aucune</strong></div><div class="kv"><span>Traçabilité retenue par le score</span><strong>Aucune</strong></div></div>
          <div class="tip-box mt16"><strong>Couverture de base</strong><p>Audit minimal — Étendre la traçabilité (DB,EXTENDED ou politique unified) + audit_sys_operations. Source : V$PARAMETER.</p></div>
          <article class="content-card mini mt16"><div class="card-head row"><h3>Tentatives de connexion échouées</h3><span class="badge info">Charger 7 jours</span></div><p class="muted">0 en 24h — aucune tentative échouée observée dans la fenêtre courante.</p></article>
        </article></div>
        <div v-else-if="tab==='findings'" class="tab-pane"><article class="content-card"><div class="card-head row"><div><h3>Analyse de sécurité</h3><p>{{ filteredPrivs.length }} / {{ privRows.length }} privilèges sensibles affichés · 1 écart détecté (1 configuration à risque).</p></div></div>
          <div class="stats-row"><div class="stat-pill good"><strong>0</strong><span>Critiques</span></div><div class="stat-pill warn"><strong>1</strong><span>Élevées</span></div><div class="stat-pill info"><strong>0</strong><span>Moyennes</span></div><div class="stat-pill info"><strong>0</strong><span>Faibles</span></div></div>
          <div class="tip-box mt12">Chaque écart inclut une recommandation et un script SQL adaptable. "Critique" = exposition directe exploitable, "Élevée" = configuration à risque pour la production, "Moyenne" = écart de bonnes pratiques Oracle. Vérifiez les dépendances applicatives avant toute remédiation.</div>
          <div class="filter-row mt12"><input v-model="privQ" class="filter-input" placeholder="Rechercher bénéficiaire, privilège..." /><select v-model="privRisk" class="filter-select"><option value="all">Tous risques</option><option value="Élevé">Élevé</option><option value="Moyen">Moyen</option><option value="Faible">Faible</option></select></div>
          <div class="table-wrap"><table class="data-table"><thead><tr><th v-for="h in privHeaders" :key="h">{{h}}</th></tr></thead><tbody><tr v-for="(r,i) in pagedPrivs" :key="i+'-'+r[0]+r[1]"><td>{{r[0]}}</td><td><strong>{{r[1]}}</strong></td><td>{{r[2]}}</td><td><span class="badge" :class="riskClass(r[3])">{{r[3]}}</span></td></tr></tbody></table></div>
          <div class="pager"><button class="ghost-btn sm" :disabled="privPage<=1" @click="privPage--">Précédent</button><span class="muted">Page {{privPage}} / {{privPages}}</span><button class="ghost-btn sm" :disabled="privPage>=privPages" @click="privPage++">Suivant</button></div>
          <div class="muted mt12">Source : DBA_ROLE_PRIVS, DBA_SYS_PRIVS, DBA_TAB_PRIVS</div>
        </article></div>
        <div v-else class="tab-pane"><SupervisionHelpGuide domain="security" title="Guide de Sécurité Oracle" /></div></div>
    </section>
  </SupervisionDetailShell>
</template>
<style scoped>
.panel,.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03)}.page-intro{padding:1.5rem 1.75rem 1.25rem;display:flex;justify-content:space-between;gap:1.5rem;align-items:flex-start;border-bottom:0;border-radius:.625rem .625rem 0 0;position:relative}.page-intro::before{content:"";position:absolute;left:0;right:0;top:0;height:8px;background:linear-gradient(90deg,#f59e0b,#d97706);border-radius:.625rem .625rem 0 0}
.intro-title{margin:0;font-size:2rem;color:#111827;font-weight:800}.intro-sub{margin:.45rem 0 0;color:#4b5563}.score-badge{text-align:right}.sb-label{font-size:.9rem;color:#6b7280}.sb-value{font-size:3rem;font-weight:800;color:#d97706;line-height:1}
.kpi-cards-wrap{margin-bottom:1rem}.kpi-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem;padding:0 1.5rem 1.5rem;background:#fff;border:1px solid #e5e7eb;border-top:0;border-radius:0 0 .625rem .625rem}.kpi-card{border:1px solid #dbe3ea;border-radius:.75rem;padding:1rem;background:#f8fafc;min-height:140px}.kpi-card.tone-slate{background:linear-gradient(180deg,#f8fafc,#eef2f6);border-color:#dbe3ea}.kpi-card.tone-amber{background:linear-gradient(180deg,#fffdf5,#fff7ed);border-color:#fde68a}
.kpi-top{display:flex;justify-content:space-between;margin-bottom:.35rem}.kpi-label{font-size:.95rem;color:#4b5563}.kpi-tag{padding:.2rem .55rem;border-radius:.3rem;font-size:.72rem;font-weight:600}.kpi-tag.info{background:rgba(255,255,255,.75);color:#475569}.kpi-tag.warn{background:rgba(255,255,255,.75);color:#b45309}.kpi-main-row{display:flex;justify-content:space-between}.kpi-value{font-size:2rem;font-weight:700;color:#111827;line-height:1.05;margin-bottom:.35rem}.kpi-value.sm{font-size:1.5rem}.kpi-icon-box{width:42px;height:42px;display:grid;place-items:center}.kpi-icon-box i{font-size:1.5rem}.kpi-icon-box.slate{color:#64748b}.kpi-icon-box.amber{color:#d97706}.kpi-sub{font-size:.82rem;color:#6b7280}
.perf-tabs{overflow:hidden}.tab-bar{display:flex;border-bottom:1px solid #e5e7eb;background:#f8fafc;overflow-x:auto;padding:0 .5rem}.tab-btn{border:0;background:transparent;padding:1rem 1.2rem;font-size:1rem;color:#4b5563;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap;display:inline-flex;align-items:center;gap:.45rem}.tab-btn.active{color:#ea580c;background:#fff;border-bottom-color:#ea580c}.tab-ico{font-size:.95rem;color:#9ca3af}.tab-btn.active .tab-ico{color:#ea580c}.tab-content{padding:1.5rem}.content-card{padding:1.5rem}.card-head{margin-bottom:1rem}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.alert{display:flex;gap:.75rem;padding:1rem;border-radius:.65rem;border:1px solid #fde68a;background:#fffbeb;color:#92400e;margin-bottom:1rem}.alert p{margin:.2rem 0 0;font-size:.86rem}.two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
.kv-grid{display:grid;gap:.75rem}.kv-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}.kv{padding:.7rem .75rem;background:#f9fafb;border:1px solid #f3f4f6;border-radius:.5rem}.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}.kv strong{font-size:.88rem;color:#111827}.warn-t{color:#d97706}
.list{display:flex;flex-direction:column;gap:.65rem}.list-item{display:flex;justify-content:space-between;gap:1rem;padding:.8rem 1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;align-items:center}.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}.badge.good{background:#ecfdf5;color:#15803d}.badge.warn{background:#fffbeb;color:#b45309}.badge.bad{background:#fef2f2;color:#dc2626}.badge.info{background:#eff6ff;color:#2563eb}.badge.muted-b{background:#f3f4f6;color:#4b5563}
.table-wrap{overflow:auto;max-height:52vh}.data-table{width:100%;border-collapse:collapse;font-size:.86rem}.data-table th,.data-table td{padding:.75rem .65rem;border-bottom:1px solid #edf2f7;text-align:left;vertical-align:top}.data-table th{font-size:.75rem;color:#6b7280;text-transform:uppercase;background:#f9fafb;position:sticky;top:0;z-index:1}.gbody{font-size:.88rem;color:#4b5563;line-height:1.65}.gbody p{margin:0}
.tip-box{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;font-size:.84rem;color:#4b5563}.tip-box p{margin:.35rem 0 0}
.filter-row{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin-bottom:.75rem}.filter-input,.filter-select{height:38px;border:1px solid #d1d5db;border-radius:.5rem;padding:0 .75rem;font-size:.84rem;background:#fff}.filter-input{min-width:260px;flex:1}
.pager{display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;margin-top:.75rem}.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:34px;padding:0 .75rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.82rem;font-weight:600;cursor:pointer}.ghost-btn:disabled{opacity:.5;cursor:not-allowed}
.stats-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.75rem;margin-bottom:.5rem}.stat-pill{padding:.85rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb;text-align:center}.stat-pill strong{display:block;font-size:1.4rem;color:#111827}.stat-pill span{font-size:.78rem;color:#6b7280}.stat-pill.good{background:#f0fdf4;border-color:#bbf7d0}.stat-pill.warn{background:#fffbeb;border-color:#fde68a}
.kv small{display:block;font-size:.72rem;color:#6b7280;margin-top:.15rem;font-weight:400}.content-card.mini{padding:1rem}.mt12{margin-top:.75rem}.mt16{margin-top:1rem}
@media (max-width:1200px){.kpi-cards,.stats-row{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:900px){.two-col{grid-template-columns:1fr}.card-head.row{flex-direction:column;align-items:flex-start}}@media (max-width:640px){.kpi-cards,.kv-grid.two,.stats-row{grid-template-columns:1fr}.page-intro{flex-direction:column}.filter-input{min-width:0;width:100%}}
</style>
