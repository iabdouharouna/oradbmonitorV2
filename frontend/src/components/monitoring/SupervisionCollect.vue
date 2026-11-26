<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import ProgressBar from 'primevue/progressbar'
import Message from 'primevue/message'
import { getTarget } from '@/services/api/endpoints/targets'
import { collectTargetMonitoring } from '@/services/api/endpoints/monitoring'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const targetId = String(route.params.targetId || '')
const targetName = ref('')
const error = ref('')
const phase = ref<'collecting' | 'processing' | 'error'>('collecting')

const ALLOWED_NEXT_ROUTES = new Set([
  'supervision-overview', 'supervision-performance', 'supervision-capacity', 'supervision-processes',
  'supervision-logging', 'supervision-waits', 'supervision-locks', 'supervision-jobs', 'supervision-files',
  'supervision-objects', 'supervision-backups', 'supervision-oracle-alerts', 'supervision-security',
  'supervision-licences', 'supervision-recommendations',
])
const nextRoute = computed(() => {
  const raw = String(route.query.next || 'supervision-overview')
  return ALLOWED_NEXT_ROUTES.has(raw) ? raw : 'supervision-overview'
})

const COLLECTION_DOMAINS = [
  'connectivity', 'instance', 'capacity', 'sessions', 'waits', 'jobs', 'locks',
  'storage', 'backup', 'alerts', 'objects', 'security', 'licenses',
  'performance', 'logging', 'recommendations',
]

async function run() {
  error.value = ''
  phase.value = 'collecting'
  try {
    if (!targetId) throw new Error(t('supervisionOverview.collect.missingTarget'))

    getTarget(targetId).then((tgt) => { targetName.value = tgt.name }).catch(() => {})
    const result = await collectTargetMonitoring(targetId, { domains: COLLECTION_DOMAINS, timeout_seconds: 20 })
    phase.value = 'processing'

    const status = String(result?.status || '')
    if (status === 'failed' || status === 'not_found' || status === 'not_configured') {
      const first = (result?.errors || [])[0] as any
      throw new Error(first?.message || t('common.error'))
    }

    await router.replace({ name: nextRoute.value, params: { targetId }, query: { collected: '1' } })
  } catch (e) {
    phase.value = 'error'
    error.value = e instanceof Error ? e.message : t('common.error')
  }
}

onMounted(() => { void run() })
</script>

<template>
  <section class="collect-page">
    <div class="collect-card">
      <div class="collect-icon"><i class="pi pi-sync pi-spin"></i></div>
      <h1>{{ t('supervisionOverview.collect.title') }}</h1>
      <p class="collect-sub">
        {{ phase === 'processing' ? t('supervisionOverview.collect.processing') : t('supervisionOverview.collect.collecting') }}
        <strong v-if="targetName"> — {{ targetName }}</strong>
      </p>
      <ProgressBar mode="indeterminate" class="collect-progress" />
      <div class="collect-steps">
        <div class="step" :class="{ active: phase === 'collecting', done: phase === 'processing' || phase === 'error' }"><i class="pi pi-download"></i><span>{{ t('supervisionOverview.collect.stepCollect') }}</span></div>
        <div class="step" :class="{ active: phase === 'processing', done: false }"><i class="pi pi-cog"></i><span>{{ t('supervisionOverview.collect.stepProcess') }}</span></div>
        <div class="step"><i class="pi pi-chart-bar"></i><span>{{ t('supervisionOverview.collect.stepDashboard') }}</span></div>
      </div>

      <Message v-if="phase === 'error'" severity="error" :closable="false" class="collect-error">{{ error }}</Message>
      <div v-if="phase === 'error'" class="collect-actions">
        <Button :label="t('supervision.actions.retry')" icon="pi pi-refresh" @click="run" />
        <Button :label="t('supervisionOverview.backToPark')" icon="pi pi-arrow-left" text severity="secondary" @click="router.push({ name: 'supervision' })" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.collect-page { min-height:100%; display:grid; place-items:center; padding:2rem; background:radial-gradient(circle at top,#fff7ed,#f8fafc 55%,#f3f4f6); }
.collect-card { width:min(680px,100%); background:#fff; border:1px solid #e5e7eb; border-radius:1.25rem; padding:2rem; box-shadow:0 20px 50px rgba(17,24,39,.08); text-align:center; animation:up .35s ease; }
@keyframes up { from {opacity:0; transform:translateY(10px)} to {opacity:1; transform:none} }
.collect-icon { width:72px; height:72px; margin:0 auto 1rem; border-radius:20px; background:linear-gradient(135deg,#ef4444,#f97316); color:#fff; display:grid; place-items:center; font-size:1.8rem; box-shadow:0 12px 30px rgba(249,115,22,.28); }
h1 { margin:0; font-size:1.7rem; color:#111827; }
.collect-sub { margin:.6rem 0 1.25rem; color:#4b5563; }
.collect-progress { height:.6rem; border-radius:999px; overflow:hidden; }
.collect-progress :deep(.p-progressbar-value) { background:linear-gradient(90deg,#ef4444,#f97316); }
.collect-steps { display:grid; grid-template-columns:repeat(3,1fr); gap:.75rem; margin-top:1.25rem; text-align:left; }
.step { display:flex; gap:.5rem; align-items:center; padding:.75rem; border:1px solid #e5e7eb; border-radius:.75rem; color:#6b7280; font-size:.85rem; background:#fafafa; }
.step i { color:#9ca3af; }
.step.active { border-color:#fdba74; background:#fff7ed; color:#c2410c; font-weight:600; }
.step.active i, .step.done i { color:#ea580c; }
.step.done { border-color:#fed7aa; color:#9a3412; background:#fff; }
.collect-error { margin-top:1rem; text-align:left; }
.collect-actions { display:flex; gap:.5rem; justify-content:center; margin-top:1rem; flex-wrap:wrap; }
@media (max-width:640px){ .collect-card{padding:1.25rem;} .collect-steps{grid-template-columns:1fr;} }
</style>
