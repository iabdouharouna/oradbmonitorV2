<script setup lang="ts">
import { reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Checkbox from 'primevue/checkbox'
import InputSwitch from 'primevue/inputswitch'
import Textarea from 'primevue/textarea'
import Dropdown from 'primevue/dropdown'
import Message from 'primevue/message'

const { t } = useI18n()

const form = reactive({
  enabled: false,
  host: '',
  port: '587',
  user: '',
  password: '',
  tls: 'auto',
  sender: '',
  emailLang: 'fr',
  recipients: '',
  dailyReport: false,
  testTo: '',
  licenseKey: ''
})

const tlsOptions = [
  { value: 'auto', labelKey: 'settingsPage.mail.tlsAuto' },
  { value: 'required', labelKey: 'settingsPage.mail.tlsRequired' },
  { value: 'off', labelKey: 'settingsPage.mail.tlsOff' }
]
const langOptions = [{ value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }]
</script>

<template>
  <section class="settings-page">
    <div class="settings-container">
      <header class="page-head">
        <div class="page-head-left">
          <div class="page-icon"><i class="pi pi-cog"></i></div>
          <div>
            <h1>{{ t('settingsPage.title') }}</h1>
            <p class="subtitle">{{ t('settingsPage.subtitle') }}</p>
          </div>
        </div>
      </header>

      <Message severity="warn" :closable="false" class="mvp-note">
        <template #icon><i class="pi pi-exclamation-triangle"></i></template>
        {{ t('settingsPage.mail.mvpNote') }}
      </Message>

      <div class="settings-grid">
        <div class="main-col">
          <section class="panel panel-anim" style="--d:0ms">
            <div class="panel-head">
              <div class="panel-head-left">
                <div class="panel-icon mail"><i class="pi pi-envelope"></i></div>
                <div>
                  <h2>{{ t('settingsPage.mail.title') }}</h2>
                  <p>{{ t('settingsPage.mail.desc') }}</p>
                </div>
              </div>
            </div>
            <div class="panel-body">
              <div class="info-box">
                <i class="pi pi-info-circle"></i>
                <span>{{ t('settingsPage.mail.configNote') }}</span>
              </div>

              <label class="toggle-row card-row">
                <InputSwitch v-model="form.enabled" />
                <div>
                  <div class="toggle-title">{{ t('settingsPage.mail.enable') }}</div>
                  <div class="muted">{{ t('settingsPage.mail.enableDesc') }}</div>
                </div>
              </label>

              <div class="form-grid">
                <label class="field">
                  <span><i class="pi pi-server field-icon"></i>{{ t('settingsPage.mail.server') }}</span>
                  <InputText v-model="form.host" class="w-full" placeholder="smtp.example.com" />
                </label>
                <label class="field">
                  <span><i class="pi pi-hashtag field-icon"></i>{{ t('settingsPage.mail.port') }}</span>
                  <InputText v-model="form.port" class="w-full" />
                </label>
                <label class="field">
                  <span><i class="pi pi-user field-icon"></i>{{ t('settingsPage.mail.user') }}</span>
                  <InputText v-model="form.user" class="w-full" />
                </label>
                <label class="field">
                  <span><i class="pi pi-lock field-icon"></i>{{ t('settingsPage.mail.password') }}</span>
                  <Password v-model="form.password" class="w-full" inputClass="w-full" :feedback="false" toggleMask />
                </label>
              </div>

              <label class="field">
                <span><i class="pi pi-shield field-icon"></i>{{ t('settingsPage.mail.tls') }}</span>
                <Dropdown v-model="form.tls" :options="tlsOptions" optionValue="value" class="w-full">
                  <template #value="{ value }">{{ t(tlsOptions.find(o => o.value === value)?.labelKey || tlsOptions[0].labelKey) }}</template>
                  <template #option="{ option }">{{ t(option.labelKey) }}</template>
                </Dropdown>
                <small class="muted">{{ t('settingsPage.mail.tlsHint') }}</small>
              </label>

              <div class="form-grid">
                <label class="field">
                  <span><i class="pi pi-at field-icon"></i>{{ t('settingsPage.mail.sender') }}</span>
                  <InputText v-model="form.sender" class="w-full" placeholder="oradbmon@example.com" />
                </label>
                <label class="field">
                  <span><i class="pi pi-language field-icon"></i>{{ t('settingsPage.mail.lang') }}</span>
                  <Dropdown v-model="form.emailLang" :options="langOptions" optionLabel="label" optionValue="value" class="w-full" />
                  <small class="muted">{{ t('settingsPage.mail.langHint') }}</small>
                </label>
              </div>

              <label class="field">
                <span><i class="pi pi-users field-icon"></i>{{ t('settingsPage.mail.recipients') }}</span>
                <Textarea v-model="form.recipients" rows="2" class="w-full" autoResize placeholder="dba@example.com, ops@example.com" />
                <small class="muted">{{ t('settingsPage.mail.recipientsHint') }}</small>
              </label>

              <div class="subpanel">
                <label class="check-row">
                  <Checkbox v-model="form.dailyReport" :binary="true" inputId="daily" />
                  <label for="daily" class="check-label">
                    <div class="toggle-title"><i class="pi pi-calendar field-icon"></i>{{ t('settingsPage.mail.daily') }}</div>
                    <div class="muted">{{ t('settingsPage.mail.dailyDesc') }}</div>
                  </label>
                </label>

                <div class="test-row">
                  <div>
                    <div class="toggle-title">{{ t('settingsPage.mail.sendNow') }}</div>
                    <div class="muted">{{ t('settingsPage.mail.sendNowDesc') }}</div>
                  </div>
                  <Button icon="pi pi-send" :label="t('settingsPage.mail.sendNow')" outlined size="small" disabled />
                </div>

                <label class="field">
                  <span><i class="pi pi-envelope field-icon"></i>{{ t('settingsPage.mail.testTo') }}</span>
                  <InputText v-model="form.testTo" class="w-full" placeholder="test@example.com" />
                  <small class="muted">{{ t('settingsPage.mail.testToHint') }}</small>
                </label>
              </div>

              <div class="info-box subtle">
                <i class="pi pi-info-circle"></i>
                <span>{{ t('settingsPage.mail.testButtonsHint') }}</span>
              </div>

              <div class="actions-row">
                <Button icon="pi pi-link" :label="t('settingsPage.mail.check')" outlined size="small" disabled />
                <Button icon="pi pi-send" :label="t('settingsPage.mail.test')" outlined size="small" disabled />
                <div class="spacer"></div>
                <Button :label="t('settingsPage.mail.cancel')" text severity="secondary" size="small" disabled />
                <Button icon="pi pi-save" :label="t('settingsPage.mail.save')" class="btn-save" size="small" disabled />
              </div>
            </div>
          </section>
        </div>

        <div class="side-col">
          <section class="panel panel-anim" style="--d:60ms">
            <div class="panel-head">
              <div class="panel-head-left">
                <div class="panel-icon license"><i class="pi pi-id-card"></i></div>
                <div>
                  <h2>{{ t('settingsPage.license.title') }}</h2>
                  <p>{{ t('settingsPage.license.desc') }}</p>
                </div>
              </div>
            </div>
            <div class="panel-body">
              <div class="kv-grid">
                <div class="kv"><span>{{ t('settingsPage.license.status') }}</span><strong class="status-pill ok"><i class="pi pi-check-circle"></i>{{ t('settingsPage.license.valid') }}</strong></div>
                <div class="kv"><span>{{ t('settingsPage.license.edition') }}</span><strong>{{ t('settingsPage.license.evaluation') }}</strong></div>
                <div class="kv"><span>{{ t('settingsPage.license.customer') }}</span><strong>idcorp</strong></div>
                <div class="kv"><span>{{ t('settingsPage.license.expiry') }}</span><strong>02/12/2026 — 23 jours restants</strong></div>
                <div class="kv"><span>{{ t('settingsPage.license.instances') }}</span><strong>5</strong></div>
                <div class="kv"><span>{{ t('settingsPage.license.features') }}</span><strong class="features-val">alerting, multibase</strong></div>
              </div>
              <label class="field mt">
                <span><i class="pi pi-key field-icon"></i>{{ t('settingsPage.license.pasteKey') }}</span>
                <Textarea v-model="form.licenseKey" rows="3" class="w-full" autoResize placeholder="XXXXX-XXXXX-XXXXX-XXXXX" />
              </label>
              <Button icon="pi pi-check" :label="t('settingsPage.license.activate')" class="btn-save w-full mt" size="small" disabled />
            </div>
          </section>

          <section class="panel panel-anim" style="--d:120ms">
            <div class="panel-head">
              <div class="panel-head-left">
                <div class="panel-icon health"><i class="pi pi-heart"></i></div>
                <div>
                  <h2>{{ t('settingsPage.health.title') }}</h2>
                  <p>{{ t('settingsPage.health.desc') }}</p>
                </div>
              </div>
            </div>
            <div class="panel-body">
              <div class="health-status">
                <span class="pulse-dot" aria-hidden="true"></span>
                <div>
                  <div class="health-title">{{ t('settingsPage.health.operational') }}</div>
                  <div class="muted">{{ t('settingsPage.health.status') }}: {{ t('settingsPage.health.operational') }}</div>
                </div>
              </div>

              <div class="health-metrics">
                <div class="metric"><div class="metric-icon"><i class="pi pi-tag"></i></div><div><span class="metric-label">{{ t('settingsPage.health.version') }}</span><strong>1.0.3</strong></div></div>
                <div class="metric"><div class="metric-icon"><i class="pi pi-clock"></i></div><div><span class="metric-label">{{ t('settingsPage.health.uptime') }}</span><strong>3 h 47 min</strong></div></div>
                <div class="metric"><div class="metric-icon ok"><i class="pi pi-database"></i></div><div><span class="metric-label">{{ t('settingsPage.health.database') }}</span><strong class="ok">{{ t('settingsPage.health.dbOk') }}</strong></div></div>
                <div class="metric"><div class="metric-icon ok"><i class="pi pi-sync"></i></div><div><span class="metric-label">{{ t('settingsPage.health.migrations') }}</span><strong class="ok">{{ t('settingsPage.health.migrationsOk') }}</strong></div></div>
                <div class="metric"><div class="metric-icon ok"><i class="pi pi-bolt"></i></div><div><span class="metric-label">{{ t('settingsPage.health.collector') }}</span><strong class="ok">{{ t('settingsPage.health.collectorActive') }}</strong><div class="muted tiny">{{ t('settingsPage.health.collectorHeartbeat') }}</div></div></div>
                <div class="metric"><div class="metric-icon ok"><i class="pi pi-inbox"></i></div><div><span class="metric-label">{{ t('settingsPage.health.mailQueue') }}</span><strong class="ok">{{ t('settingsPage.health.mailQueueOk') }}</strong></div></div>
              </div>

              <div class="footer-row">
                <span class="muted"><i class="pi pi-clock footer-icon"></i>{{ t('settingsPage.health.lastCheck') }}</span>
                <Button icon="pi pi-refresh" text rounded size="small" disabled aria-label="refresh" />
              </div>
            </div>
          </section>

          <section class="panel panel-anim" style="--d:180ms">
            <div class="panel-head">
              <div class="panel-head-left">
                <div class="panel-icon journal"><i class="pi pi-list"></i></div>
                <div>
                  <h2>{{ t('settingsPage.journal.title') }}</h2>
                  <p>{{ t('settingsPage.journal.desc') }}</p>
                </div>
              </div>
            </div>
            <div class="panel-body">
              <div class="empty-journal">
                <div class="empty-icon"><i class="pi pi-inbox"></i></div>
                <span>{{ t('settingsPage.journal.empty') }}</span>
              </div>
              <div class="footer-row">
                <span class="muted"><i class="pi pi-clock footer-icon"></i>{{ t('settingsPage.journal.lastCheck') }}</span>
                <div class="row-actions">
                  <Button :label="t('settingsPage.journal.viewAll')" text size="small" disabled />
                  <Button icon="pi pi-refresh" text rounded size="small" disabled aria-label="refresh" />
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.settings-page { background: linear-gradient(180deg,#f8fafc 0%,#f3f4f6 100%); min-height:100%; }
.settings-container { max-width:88rem; margin:0 auto; padding:1.5rem; }
.page-head { margin-bottom:1rem; }
.page-head-left { display:flex; align-items:center; gap:.875rem; }
.page-icon { width:48px; height:48px; border-radius:14px; background:linear-gradient(135deg,#ef4444,#f97316); color:#fff; display:flex; align-items:center; justify-content:center; font-size:1.35rem; box-shadow:0 8px 20px rgba(249,115,22,.25); }
.page-head h1 { margin:0; font-size:clamp(1.75rem,1.4rem + 1vw,2.2rem); font-weight:800; color:#111827; letter-spacing:-.02em; }
.subtitle { margin:.25rem 0 0; color:#4b5563; font-size:.95rem; }
.mvp-note { margin:0 0 1rem; border-radius:.75rem; }
.mvp-note :deep(.p-message-wrapper) { align-items:flex-start; }

.settings-grid { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,1fr); gap:1rem; align-items:start; }
.main-col,.side-col { display:flex; flex-direction:column; gap:1rem; min-width:0; }
.panel { background:#fff; border:1px solid #e5e7eb; border-radius:1rem; box-shadow:0 1px 2px rgba(0,0,0,.04); overflow:hidden; transition:box-shadow .25s, transform .25s, border-color .25s; }
.panel:hover { box-shadow:0 10px 30px rgba(17,24,39,.06); border-color:#e5e7eb; }
.panel-anim { animation: fadeUp .45s cubic-bezier(.2,.8,.2,1) both; animation-delay: var(--d, 0ms); }
@keyframes fadeUp { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }

.panel-head { padding:1.1rem 1.25rem; border-bottom:1px solid #f3f4f6; background:linear-gradient(180deg,#fff,#fcfcfd); }
.panel-head-left { display:flex; gap:.75rem; align-items:flex-start; }
.panel-icon { width:40px; height:40px; border-radius:.625rem; display:flex; align-items:center; justify-content:center; font-size:1.05rem; flex-shrink:0; }
.panel-icon.mail { background:#eff6ff; color:#2563eb; }
.panel-icon.license { background:#fff7ed; color:#ea580c; }
.panel-icon.health { background:#fef2f2; color:#dc2626; }
.panel-icon.journal { background:#f5f3ff; color:#7c3aed; }
.panel-head h2 { margin:0; font-size:1.12rem; font-weight:700; color:#111827; }
.panel-head p { margin:.2rem 0 0; font-size:.84rem; color:#6b7280; line-height:1.45; }
.panel-body { padding:1.25rem; display:flex; flex-direction:column; gap:1rem; }

.info-box { display:flex; gap:.6rem; align-items:flex-start; padding:.8rem .9rem; border-radius:.625rem; background:#fff7ed; border:1px solid #fed7aa; color:#9a3412; font-size:.84rem; line-height:1.5; }
.info-box.subtle { background:#f8fafc; border-color:#e5e7eb; color:#4b5563; }
.info-box i { margin-top:.12rem; color:#ea580c; }
.info-box.subtle i { color:#64748b; }

.toggle-row,.check-row { display:flex; gap:.75rem; align-items:flex-start; }
.card-row { padding:.875rem 1rem; background:#f9fafb; border:1px solid #eef2f7; border-radius:.75rem; }
.check-label { cursor:pointer; }
.toggle-title { font-weight:600; color:#111827; font-size:.9rem; display:flex; align-items:center; gap:.35rem; }
.muted { color:#6b7280; font-size:.82rem; line-height:1.45; }
.tiny { font-size:.75rem; margin-top:.1rem; }

.form-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.875rem; }
.field { display:flex; flex-direction:column; gap:.4rem; font-size:.84rem; color:#374151; font-weight:550; }
.field > span { display:flex; align-items:center; gap:.4rem; }
.field-icon { color:#9ca3af; font-size:.82rem; width:14px; }
.field :deep(.p-inputtext), .field :deep(.p-password-input), .field :deep(.p-dropdown), .field :deep(.p-inputtextarea) { width:100%; transition:border-color .2s, box-shadow .2s; }
.field :deep(.p-inputtext:focus), .field :deep(.p-password-input:focus), .field :deep(.p-dropdown.p-focus), .field :deep(.p-inputtextarea:focus) { border-color:#fdba74; box-shadow:0 0 0 3px rgba(254,215,170,.35); }
.w-full { width:100%; }

.subpanel { border:1px solid #e5e7eb; border-radius:.75rem; padding:1rem; display:flex; flex-direction:column; gap:1rem; background:linear-gradient(180deg,#fcfcfd,#fff); }
.test-row { display:flex; gap:1rem; align-items:flex-start; justify-content:space-between; padding:.75rem 0; border-top:1px dashed #e5e7eb; border-bottom:1px dashed #e5e7eb; }
.actions-row { display:flex; gap:.5rem; align-items:center; flex-wrap:wrap; padding-top:.25rem; border-top:1px solid #f3f4f6; }
.spacer { flex:1; }
.btn-save { background:linear-gradient(90deg,#ef4444,#f97316) !important; border:0 !important; box-shadow:0 6px 16px rgba(249,115,22,.22); transition:transform .2s, box-shadow .2s, filter .2s !important; }
.btn-save:not(:disabled):hover { filter:brightness(.97); transform:translateY(-1px); }
.btn-save:disabled { opacity:.55 !important; }

.kv-grid { display:flex; flex-direction:column; gap:0; border:1px solid #f3f4f6; border-radius:.75rem; overflow:hidden; }
.kv { display:flex; justify-content:space-between; gap:1rem; font-size:.85rem; padding:.65rem .75rem; background:#fff; }
.kv + .kv { border-top:1px solid #f3f4f6; }
.kv span { color:#6b7280; }
.kv strong { color:#111827; text-align:right; font-weight:600; }
.features-val { font-size:.8rem; }
.status-pill { display:inline-flex; align-items:center; gap:.35rem; padding:.18rem .55rem; border-radius:999px; font-size:.75rem; font-weight:700; }
.status-pill.ok { background:#f0fdf4; color:#15803d; border:1px solid #dcfce7; }
.ok { color:#15803d; }
.mt { margin-top:.25rem; }

.health-status { display:flex; gap:.75rem; align-items:center; padding:.875rem 1rem; border-radius:.75rem; background:linear-gradient(135deg,#f0fdf4,#ecfdf5); border:1px solid #dcfce7; }
.pulse-dot { width:12px; height:12px; border-radius:999px; background:#22c55e; position:relative; flex-shrink:0; }
.pulse-dot::after { content:''; position:absolute; inset:-4px; border-radius:999px; background:rgba(34,197,94,.25); animation:pulse 1.8s ease-out infinite; }
@keyframes pulse { 0% { transform:scale(.6); opacity:.8; } 70%,100% { transform:scale(1.8); opacity:0; } }
.health-title { font-weight:700; color:#166534; font-size:.95rem; }

.health-metrics { display:flex; flex-direction:column; gap:.625rem; }
.metric { display:flex; gap:.65rem; align-items:flex-start; padding:.25rem 0; }
.metric-icon { width:32px; height:32px; border-radius:.5rem; background:#f3f4f6; color:#6b7280; display:flex; align-items:center; justify-content:center; font-size:.85rem; flex-shrink:0; }
.metric-icon.ok { background:#f0fdf4; color:#16a34a; }
.metric-label { display:block; font-size:.75rem; color:#6b7280; margin-bottom:.05rem; }
.metric strong { font-size:.875rem; color:#111827; font-weight:600; }
.metric strong.ok { color:#15803d; }

.footer-row { display:flex; align-items:center; justify-content:space-between; gap:.5rem; padding-top:.5rem; border-top:1px solid #f3f4f6; font-size:.78rem; }
.footer-icon { margin-right:.35rem; font-size:.75rem; color:#9ca3af; }
.empty-journal { display:flex; flex-direction:column; align-items:center; gap:.5rem; color:#6b7280; font-size:.875rem; padding:1.25rem .5rem; background:#fafafa; border:1px dashed #e5e7eb; border-radius:.75rem; }
.empty-icon { width:44px; height:44px; border-radius:999px; background:#f3f4f6; color:#9ca3af; display:flex; align-items:center; justify-content:center; font-size:1.1rem; }
.row-actions { display:flex; align-items:center; gap:.1rem; }

@media (max-width: 1100px) { .settings-grid { grid-template-columns:1fr; } }
@media (max-width: 640px) {
  .settings-container { padding:1rem; }
  .form-grid { grid-template-columns:1fr; }
  .test-row,.actions-row { flex-direction:column; align-items:stretch; }
  .actions-row :deep(.p-button) { width:100%; justify-content:center; }
  .spacer { display:none; }
  .page-head-left { align-items:flex-start; }
}
@media (prefers-reduced-motion: reduce) {
  .panel-anim, .pulse-dot::after, .panel, .btn-save, .field :deep(.p-inputtext) { animation:none !important; transition:none !important; }
}
</style>
