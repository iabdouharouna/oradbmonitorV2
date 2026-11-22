<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Dialog from 'primevue/dialog'
import Password from 'primevue/password'
import Button from 'primevue/button'
import Message from 'primevue/message'

import { useAuthStore } from '@/stores/auth'

const props = defineProps<{
  onNavigate?: () => void
}>()

const emit = defineEmits<{
  'update:locale': [locale: 'fr' | 'en']
}>()

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const auth = useAuthStore()

interface NavItem { name: string; labelKey: string; descKey?: string; icon: string }

const langOpen = ref(false)
const userMenuOpen = ref(false)
const navRoot = ref<HTMLElement | null>(null)
const changePwdVisible = ref(false)
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const pwdError = ref('')

const overviewItems = computed<NavItem[]>(() => [
  { name: 'supervision', labelKey: 'nav.supervision', descKey: 'nav.supervisionDesc', icon: 'pi pi-chart-bar' },
  { name: 'alerts-history', labelKey: 'nav.alertsHistory', descKey: 'nav.alertsHistoryDesc', icon: 'pi pi-bell' },
  { name: 'alert-log-analysis', labelKey: 'nav.alertLog', descKey: 'nav.alertLogDesc', icon: 'pi pi-exclamation-triangle' }
])

const systemItems = computed<NavItem[]>(() => [
  { name: 'settings', labelKey: 'nav.settings', icon: 'pi pi-cog' },
  { name: 'users', labelKey: 'nav.users', icon: 'pi pi-users' }
])

const userLabel = computed(() => auth.displayName.value || t('nav.profile'))
const userRoleLabel = computed(() => {
  const role = (auth.state.user?.role || '').toLowerCase()
  if (role === 'admin') return t('nav.roles.admin')
  if (role === 'operator') return t('nav.roles.operator')
  if (role === 'viewer') return t('nav.roles.viewer')
  return auth.state.user?.role || t('nav.roles.user')
})
const localeLabel = computed(() => (locale.value === 'fr' ? t('nav.french') : t('nav.english')))

function isActive(name: string): boolean { return route.name === name }
function handleNavigate(): void { props.onNavigate?.() }
function closeMenus(): void { langOpen.value = false; userMenuOpen.value = false }
function setLocale(next: 'fr' | 'en'): void { locale.value = next; emit('update:locale', next); closeMenus() }
function onDocumentClick(event: MouseEvent): void {
  const target = event.target as Node | null
  if (target && navRoot.value && !navRoot.value.contains(target)) closeMenus()
}
onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))

async function handleLogout(): Promise<void> {
  closeMenus()
  await auth.logout({ remote: true })
  await router.replace({ name: 'login' })
  handleNavigate()
}

function openChangePassword(): void {
  closeMenus()
  pwdError.value = ''
  pwdForm.oldPassword = ''
  pwdForm.newPassword = ''
  pwdForm.confirmPassword = ''
  changePwdVisible.value = true
}

function submitChangePassword(): void {
  if (!pwdForm.oldPassword || !pwdForm.newPassword || !pwdForm.confirmPassword) {
    pwdError.value = t('auth.changePassword.required')
    return
  }
  if (pwdForm.newPassword !== pwdForm.confirmPassword) {
    pwdError.value = t('auth.changePassword.mismatch')
    return
  }
  pwdError.value = t('auth.changePassword.mvpUnavailable')
}
</script>

<template>
  <nav ref="navRoot" class="app-navigation" aria-label="Navigation principale">
    <div class="nav-section">
      <div class="nav-section-label">{{ t('nav.overview') }}</div>
      <RouterLink v-for="item in overviewItems" :key="item.name" :to="{ name: item.name }" class="nav-item" :class="{ active: isActive(item.name) }" @click="handleNavigate">
        <span class="nav-icon"><i :class="item.icon" aria-hidden="true"></i></span>
        <span class="nav-content">
          <span class="nav-label">{{ t(item.labelKey) }}</span>
          <span v-if="item.descKey" class="nav-desc">{{ t(item.descKey) }}</span>
        </span>
      </RouterLink>
    </div>

    <div class="nav-section">
      <div class="nav-section-label">{{ t('nav.help') }}</div>
      <RouterLink :to="{ name: 'documentation' }" class="nav-item nav-item-compact" :class="{ active: isActive('documentation') }" @click="handleNavigate">
        <span class="nav-icon"><i class="pi pi-book" aria-hidden="true"></i></span>
        <span class="nav-label">{{ t('nav.documentation') }}</span>
      </RouterLink>
    </div>

    <div class="nav-section">
      <div class="nav-section-label">{{ t('nav.system') }}</div>
      <RouterLink v-for="item in systemItems" :key="item.name" :to="{ name: item.name }" class="nav-item nav-item-compact" :class="{ active: isActive(item.name) }" @click="handleNavigate">
        <span class="nav-icon"><i :class="item.icon" aria-hidden="true"></i></span>
        <span class="nav-label">{{ t(item.labelKey) }}</span>
      </RouterLink>

      <div class="menu-anchor">
        <button type="button" class="nav-item nav-item-compact nav-button" :aria-expanded="langOpen" aria-haspopup="menu" @click.stop="langOpen = !langOpen; userMenuOpen = false">
          <span class="nav-icon"><i class="pi pi-globe" aria-hidden="true"></i></span>
          <span class="nav-label">{{ localeLabel }}</span>
          <i class="pi pi-chevron-down menu-caret" :class="{ open: langOpen }" aria-hidden="true"></i>
        </button>
        <div v-if="langOpen" class="dropdown-menu" role="menu">
          <button type="button" class="dropdown-item" :class="{ active: locale === 'fr' }" @click="setLocale('fr')">{{ t('nav.french') }}</button>
          <button type="button" class="dropdown-item" :class="{ active: locale === 'en' }" @click="setLocale('en')">{{ t('nav.english') }}</button>
        </div>
      </div>

      <div class="user-menu-wrap menu-anchor">
        <button type="button" class="nav-item nav-item-compact nav-button user-trigger" aria-haspopup="menu" :aria-expanded="userMenuOpen" @click.stop="userMenuOpen = !userMenuOpen; langOpen = false">
          <span class="user-avatar" aria-hidden="true">{{ (userLabel[0] || 'U').toUpperCase() }}</span>
          <span class="nav-content user-copy">
            <span class="nav-label">{{ userLabel }}</span>
            <span class="nav-desc">{{ userRoleLabel }}</span>
          </span>
          <i class="pi pi-chevron-up menu-caret" :class="{ open: userMenuOpen }" aria-hidden="true"></i>
        </button>
        <div v-if="userMenuOpen" class="dropdown-menu dropdown-menu-user" role="menu">
          <div class="user-menu-head">{{ userLabel }} · {{ userRoleLabel }}</div>
          <button type="button" class="dropdown-item" @click="openChangePassword"><i class="pi pi-key"></i><span>{{ t('common.changePassword') }}</span></button>
          <button type="button" class="dropdown-item danger" @click="handleLogout"><i class="pi pi-sign-out"></i><span>{{ t('common.logout') }}</span></button>
        </div>
      </div>
    </div>

    <Dialog v-model:visible="changePwdVisible" modal :closable="true" :showHeader="false" class="change-pwd-dialog" :style="{ width: 'min(520px, calc(100vw - 2rem))' }">
      <div class="pwd-shell">
        <div class="pwd-head">
          <div class="pwd-icon"><i class="pi pi-key"></i></div>
          <div><h2>{{ t('auth.changePassword.title') }}</h2><p>{{ t('auth.changePassword.subtitle') }}</p></div>
          <button type="button" class="dialog-close" aria-label="close" @click="changePwdVisible = false"><i class="pi pi-times"></i></button>
        </div>
        <div class="pwd-body">
          <Message v-if="pwdError" severity="warn" :closable="false">{{ pwdError }}</Message>
          <label class="field"><span>{{ t('auth.changePassword.oldPassword') }}</span><Password v-model="pwdForm.oldPassword" class="w-full" inputClass="w-full" :feedback="false" toggleMask /></label>
          <label class="field"><span>{{ t('auth.changePassword.newPassword') }}</span><Password v-model="pwdForm.newPassword" class="w-full" inputClass="w-full" :feedback="false" toggleMask /><small class="muted">{{ t('auth.changePassword.passwordHint') }}</small></label>
          <label class="field"><span>{{ t('auth.changePassword.confirmPassword') }}</span><Password v-model="pwdForm.confirmPassword" class="w-full" inputClass="w-full" :feedback="false" toggleMask /></label>
        </div>
        <div class="pwd-foot">
          <Button :label="t('common.cancel')" text severity="secondary" @click="changePwdVisible = false" />
          <Button icon="pi pi-check" :label="t('auth.changePassword.submit')" class="btn-primary" @click="submitChangePassword" />
        </div>
      </div>
    </Dialog>
  </nav>
</template>

<style scoped>
.app-navigation { padding: 0.75rem; overflow-y: auto; flex: 1; }
.nav-section { margin-bottom: 1rem; }
.nav-section-label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--oradbmon-sidebar-muted); padding: 0 0.5rem; margin-bottom: 0.35rem; }
.nav-item { display: flex; align-items: flex-start; gap: 0.65rem; padding: 0.55rem 0.6rem; border-radius: 10px; color: #d1d5db; border: 1px solid transparent; transition: background-color .2s, border-color .2s, color .2s; margin-bottom: 0.25rem; width: 100%; text-align: left; background: transparent; cursor: pointer; text-decoration: none; }
.nav-item:hover { background: rgba(249,115,22,.08); border-color: rgba(251,146,60,.18); color:#fff; }
.nav-item.active { background: linear-gradient(90deg, rgba(254,215,170,.95), rgba(254,226,226,.92)); border-color: rgba(251,146,60,.35); color: #c2410c; box-shadow: inset 3px 0 0 #f97316; }
.nav-item.active .nav-label { color: #c2410c; font-weight: 700; }
.nav-item.active .nav-desc { color: #ea580c; }
.nav-item.active .nav-icon { color: #ea580c; }
.nav-item-compact { align-items: center; }
.nav-icon { width: 1.25rem; display:inline-flex; justify-content:center; margin-top:.1rem; color:#fb923c; flex-shrink: 0; }
.nav-item-compact .nav-icon { margin-top: 0; }
.nav-content { display:flex; flex-direction:column; min-width:0; flex: 1; }
.nav-label { font-size: .92rem; font-weight:500; line-height:1.2; }
.nav-desc { font-size: .72rem; color: var(--oradbmon-sidebar-muted); line-height:1.2; margin-top:.1rem; }
.menu-anchor { position: relative; }
.menu-caret { margin-left: auto; font-size: .75rem; color: #9ca3af; transition: transform .15s ease; }
.menu-caret.open { transform: rotate(180deg); }
.dropdown-menu { margin: 0.15rem 0 0.35rem 0.25rem; padding: 0.3rem; background: #fff; border: 1px solid #fed7aa; border-radius: 10px; box-shadow: 0 10px 30px rgba(17,24,39,.18); }
.user-menu-head { padding:.55rem .65rem; font-size:.78rem; font-weight:600; color:#6b7280; border-bottom:1px solid #f3f4f6; margin-bottom:.2rem; }
.dropdown-item { width: 100%; display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.6rem; border: 0; border-radius: 8px; background: transparent; color: #374151; font-size: 0.86rem; cursor: pointer; text-align: left; }
.dropdown-item:hover { background: #fff7ed; color: #c2410c; }
.dropdown-item.active { background: #ffedd5; color: #c2410c; font-weight: 600; }
.dropdown-item.danger { color: #dc2626; }
.dropdown-item.danger:hover { background: #fef2f2; color: #b91c1c; }
.user-menu-wrap { margin-top: 0.35rem; padding-top: 0.5rem; border-top: 1px solid rgba(255,255,255,0.1); }
.user-trigger { align-items: center; }
.user-avatar { width:28px; height:28px; border-radius:999px; background: var(--oradbmon-brand-gradient); color:#fff; display:inline-flex; align-items:center; justify-content:center; font-size:.75rem; font-weight:700; flex-shrink:0; }

.change-pwd-dialog :deep(.p-dialog-content) { padding:0; border-radius:1rem; overflow:hidden; }
.pwd-shell { display:flex; flex-direction:column; }
.pwd-head { display:flex; gap:.75rem; align-items:flex-start; padding:1.1rem 1.25rem; border-bottom:1px solid #f3f4f6; background:linear-gradient(180deg,#fff,#fcfcfd); }
.pwd-icon { width:42px; height:42px; border-radius:.625rem; background:#fff7ed; color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0; }
.pwd-head h2 { margin:0; font-size:1.2rem; font-weight:700; color:#111827; }
.pwd-head p { margin:.2rem 0 0; font-size:.84rem; color:#6b7280; }
.dialog-close { margin-left:auto; width:34px; height:34px; border:0; background:transparent; color:#6b7280; border-radius:.5rem; cursor:pointer; }
.dialog-close:hover { background:#f3f4f6; color:#111827; }
.pwd-body { padding:1.25rem; display:flex; flex-direction:column; gap:1rem; }
.field { display:flex; flex-direction:column; gap:.4rem; font-size:.84rem; font-weight:550; color:#374151; }
.field :deep(.p-inputtext), .field :deep(.p-password-input) { width:100%; }
.w-full { width:100%; }
.muted { color:#6b7280; font-size:.8rem; line-height:1.45; }
.pwd-foot { display:flex; justify-content:flex-end; gap:.5rem; padding:1rem 1.25rem; border-top:1px solid #f3f4f6; background:#fcfcfd; }
.btn-primary { background:linear-gradient(90deg,#ef4444,#f97316) !important; border:0 !important; }
</style>
