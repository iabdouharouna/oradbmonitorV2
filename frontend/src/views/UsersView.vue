<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Dropdown from 'primevue/dropdown'
import Checkbox from 'primevue/checkbox'
import Message from 'primevue/message'

type Role = 'admin' | 'operator' | 'viewer'
interface UserRow { id: string; username: string; displayName: string; role: Role; active: boolean; lastLogin: string; isSelf?: boolean }

const { t } = useI18n()

const users = ref<UserRow[]>([
  { id: '1', username: 'admin', displayName: 'admin', role: 'admin', active: true, lastLogin: '09/11/2026 12:31:28', isSelf: true }
])

const dialogVisible = ref(false)
const form = reactive({ username: '', displayName: '', password: '', forceChange: true, role: 'viewer' as Role })
const roleOptions = computed(() => [
  { value: 'admin', label: t('usersPage.roles.admin') },
  { value: 'operator', label: t('usersPage.roles.operator') },
  { value: 'viewer', label: t('usersPage.roles.viewer') }
])

function openCreate() {
  form.username = ''; form.displayName = ''; form.password = ''; form.forceChange = true; form.role = 'viewer'
  dialogVisible.value = true
}
function createUser() { dialogVisible.value = false } // MVP UI placeholder
</script>

<template>
  <section class="users-page">
    <div class="users-container">
      <header class="page-head">
        <div class="head-left">
          <div class="page-icon"><i class="pi pi-users"></i></div>
          <div>
            <h1>{{ t('usersPage.title') }}</h1>
            <p class="subtitle">{{ t('usersPage.subtitle') }}</p>
          </div>
        </div>
        <Button icon="pi pi-user-plus" :label="t('usersPage.newUser')" class="btn-primary" @click="openCreate" />
      </header>

      <Message severity="warn" :closable="false" class="mvp-note">{{ t('usersPage.mvpNote') }}</Message>

      <div class="table-panel">
        <div class="table-wrap">
          <table class="users-table">
            <thead>
              <tr>
                <th>{{ t('usersPage.columns.username') }}</th>
                <th>{{ t('usersPage.columns.name') }}</th>
                <th>{{ t('usersPage.columns.role') }}</th>
                <th>{{ t('usersPage.columns.active') }}</th>
                <th>{{ t('usersPage.columns.lastLogin') }}</th>
                <th class="col-actions">{{ t('usersPage.columns.actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="u in users" :key="u.id">
                <td>
                  <div class="user-cell">
                    <span class="avatar">{{ u.username.slice(0,1).toUpperCase() }}</span>
                    <div>
                      <div class="username">{{ u.username }} <span v-if="u.isSelf" class="self-badge">{{ t('usersPage.you') }}</span></div>
                      <div class="user-sub">{{ u.displayName }}</div>
                    </div>
                  </div>
                </td>
                <td>{{ u.displayName }}</td>
                <td>
                  <Dropdown :modelValue="u.role" :options="roleOptions" optionLabel="label" optionValue="value" class="role-select" :disabled="u.isSelf" :title="u.isSelf ? t('usersPage.cannotChangeOwnRole') : undefined" />
                </td>
                <td>
                  <span class="status-pill" :class="u.active ? 'ok' : 'off'">
                    <span class="dot"></span>{{ u.active ? t('usersPage.active') : t('usersPage.inactive') }}
                  </span>
                </td>
                <td class="muted">{{ u.lastLogin || '—' }}</td>
                <td>
                  <div class="actions">
                    <button type="button" class="action-btn" :title="t('usersPage.actions.reset')"><i class="pi pi-key"></i><span>{{ t('usersPage.actions.reset') }}</span></button>
                    <button type="button" class="action-btn warn" :title="t('usersPage.actions.disable')" :disabled="u.isSelf"><i class="pi pi-ban"></i><span>{{ t('usersPage.actions.disable') }}</span></button>
                    <button type="button" class="action-btn danger" :title="t('usersPage.actions.delete')" :disabled="u.isSelf"><i class="pi pi-trash"></i><span>{{ t('usersPage.actions.delete') }}</span></button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <Dialog v-model:visible="dialogVisible" modal :closable="true" :showHeader="false" class="user-dialog" :style="{ width: 'min(560px, calc(100vw - 2rem))' }">
      <div class="dialog-shell">
        <div class="dialog-head">
          <div class="dialog-icon"><i class="pi pi-user-plus"></i></div>
          <div><h2>{{ t('usersPage.dialog.title') }}</h2><p>{{ t('usersPage.dialog.subtitle') }}</p></div>
          <button type="button" class="dialog-close" @click="dialogVisible = false" aria-label="close"><i class="pi pi-times"></i></button>
        </div>
        <div class="dialog-body">
          <label class="field"><span>{{ t('usersPage.dialog.username') }}</span><InputText v-model="form.username" class="w-full" /></label>
          <label class="field"><span>{{ t('usersPage.dialog.displayName') }}</span><InputText v-model="form.displayName" class="w-full" /></label>
          <label class="field"><span>{{ t('usersPage.dialog.password') }}</span><Password v-model="form.password" class="w-full" inputClass="w-full" :feedback="false" toggleMask /><small class="muted">{{ t('usersPage.dialog.passwordHint') }}</small></label>
          <div class="check-row">
            <Checkbox v-model="form.forceChange" :binary="true" inputId="forceChange" />
            <label for="forceChange" class="check-label">
              <div class="check-title">{{ t('usersPage.dialog.forceChange') }}</div>
              <div class="muted">{{ t('usersPage.dialog.forceChangeHint') }}</div>
            </label>
          </div>
          <label class="field"><span>{{ t('usersPage.dialog.role') }}</span><Dropdown v-model="form.role" :options="roleOptions" optionLabel="label" optionValue="value" class="w-full" /></label>
        </div>
        <div class="dialog-foot">
          <Button :label="t('usersPage.dialog.cancel')" text severity="secondary" @click="dialogVisible = false" />
          <Button icon="pi pi-check" :label="t('usersPage.dialog.create')" class="btn-primary" disabled @click="createUser" />
        </div>
      </div>
    </Dialog>
  </section>
</template>

<style scoped>
.users-page { min-height:100%; background:linear-gradient(180deg,#f8fafc 0%,#f3f4f6 100%); }
.users-container { max-width:78rem; margin:0 auto; padding:1.5rem; }
.page-head { display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; margin-bottom:1rem; }
.head-left { display:flex; align-items:center; gap:.875rem; }
.page-icon { width:48px; height:48px; border-radius:14px; background:linear-gradient(135deg,#ef4444,#f97316); color:#fff; display:flex; align-items:center; justify-content:center; font-size:1.3rem; box-shadow:0 8px 20px rgba(249,115,22,.25); }
h1 { margin:0; font-size:clamp(1.75rem,1.4rem + 1vw,2.2rem); font-weight:800; color:#111827; letter-spacing:-.02em; }
.subtitle { margin:.25rem 0 0; color:#4b5563; font-size:.95rem; }
.mvp-note { margin-bottom:1rem; border-radius:.75rem; }
.btn-primary { background:linear-gradient(90deg,#ef4444,#f97316) !important; border:0 !important; box-shadow:0 6px 16px rgba(249,115,22,.22); }

.table-panel { background:#fff; border:1px solid #e5e7eb; border-radius:1rem; box-shadow:0 1px 2px rgba(0,0,0,.04); overflow:hidden; animation:fadeUp .4s ease both; }
@keyframes fadeUp { from { opacity:0; transform:translateY(8px);} to { opacity:1; transform:translateY(0);} }
.table-wrap { overflow:auto; }
.users-table { width:100%; border-collapse:separate; border-spacing:0; min-width:900px; }
.users-table th { text-align:left; padding:.85rem 1rem; font-size:.72rem; font-weight:700; text-transform:uppercase; letter-spacing:.05em; color:#6b7280; background:#f9fafb; border-bottom:1px solid #e5e7eb; white-space:nowrap; }
.users-table td { padding:.85rem 1rem; font-size:.875rem; color:#374151; border-bottom:1px solid #f3f4f6; vertical-align:middle; }
.users-table tbody tr { transition:background .18s; }
.users-table tbody tr:hover td { background:#fffaf5; }
.users-table tbody tr:last-child td { border-bottom:0; }
.col-actions { text-align:right; }
.user-cell { display:flex; align-items:center; gap:.75rem; }
.avatar { width:36px; height:36px; border-radius:999px; background:linear-gradient(135deg,#fed7aa,#fdba74); color:#9a3412; font-weight:800; font-size:.85rem; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; }
.username { font-weight:600; color:#111827; display:flex; align-items:center; gap:.4rem; }
.user-sub { font-size:.75rem; color:#6b7280; }
.self-badge { font-size:.66rem; font-weight:700; padding:.08rem .4rem; border-radius:999px; background:#eff6ff; color:#2563eb; border:1px solid #dbeafe; }
.role-select { min-width:10rem; }
.role-select :deep(.p-dropdown) { width:100%; }
.status-pill { display:inline-flex; align-items:center; gap:.4rem; padding:.2rem .55rem; border-radius:999px; font-size:.75rem; font-weight:700; }
.status-pill .dot { width:7px; height:7px; border-radius:999px; background:currentColor; }
.status-pill.ok { background:#f0fdf4; color:#15803d; border:1px solid #dcfce7; }
.status-pill.off { background:#f3f4f6; color:#4b5563; border:1px solid #e5e7eb; }
.muted { color:#6b7280; }
.actions { display:flex; justify-content:flex-end; gap:.4rem; }
.action-btn { display:inline-flex; align-items:center; gap:.35rem; padding:.4rem .65rem; border:1px solid #e5e7eb; border-radius:.5rem; background:#fff; color:#374151; font-size:.78rem; font-weight:500; cursor:pointer; transition:all .18s; }
.action-btn:hover:not(:disabled) { border-color:#fdba74; color:#c2410c; background:#fff7ed; }
.action-btn.warn:hover:not(:disabled) { border-color:#fcd34d; color:#b45309; background:#fffbeb; }
.action-btn.danger:hover:not(:disabled) { border-color:#fca5a5; color:#dc2626; background:#fef2f2; }
.action-btn:disabled { opacity:.45; cursor:not-allowed; }

.user-dialog :deep(.p-dialog-content) { padding:0; border-radius:1rem; overflow:hidden; }
.dialog-shell { display:flex; flex-direction:column; }
.dialog-head { display:flex; gap:.75rem; align-items:flex-start; padding:1.1rem 1.25rem; border-bottom:1px solid #f3f4f6; background:linear-gradient(180deg,#fff,#fcfcfd); }
.dialog-icon { width:42px; height:42px; border-radius:.625rem; background:#fff7ed; color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0; }
.dialog-head h2 { margin:0; font-size:1.2rem; font-weight:700; color:#111827; }
.dialog-head p { margin:.2rem 0 0; font-size:.84rem; color:#6b7280; }
.dialog-close { margin-left:auto; width:34px; height:34px; border:0; background:transparent; color:#6b7280; border-radius:.5rem; cursor:pointer; }
.dialog-close:hover { background:#f3f4f6; color:#111827; }
.dialog-body { padding:1.25rem; display:flex; flex-direction:column; gap:1rem; }
.field { display:flex; flex-direction:column; gap:.4rem; font-size:.84rem; font-weight:550; color:#374151; }
.field :deep(.p-inputtext), .field :deep(.p-password-input), .field :deep(.p-dropdown) { width:100%; }
.w-full { width:100%; }
.check-row { display:flex; gap:.75rem; align-items:flex-start; padding:.75rem; background:#f9fafb; border:1px solid #eef2f7; border-radius:.625rem; }
.check-label { cursor:pointer; }
.check-title { font-size:.875rem; font-weight:500; color:#374151; }
.dialog-foot { display:flex; justify-content:flex-end; gap:.5rem; padding:1rem 1.25rem; border-top:1px solid #f3f4f6; background:#fcfcfd; }

@media (max-width: 900px) { .action-btn span { display:none; } .action-btn { padding:.45rem; } }
@media (max-width: 640px) { .users-container { padding:1rem; } .page-head { flex-direction:column; align-items:stretch; } }
@media (prefers-reduced-motion: reduce) { .table-panel, .action-btn { animation:none !important; transition:none !important; } }
</style>
