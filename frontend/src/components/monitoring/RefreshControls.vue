<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  refreshMode,
  refreshModeLabel,
  refreshIntervalMs,
  setRefreshMode,
  formatAge,
  type RefreshMode
} from '@/composables/useRefreshMode'

// Cluster d'actualisation de l'en-tête — aligné sur Deynao (composant MCe) :
// fraîcheur (tick 1 s) + menu de modes (Manuel/30 s/1 min/5 min) + bouton refresh,
// avec auto-actualisation selon le mode choisi.
const props = defineProps<{
  lastCheck?: string | null
  refreshing: boolean
}>()

const emit = defineEmits<{ refresh: [] }>()

const MODES: RefreshMode[] = ['manual', '30s', '1min', '5min']
const MODE_LABELS: Record<RefreshMode, string> = {
  manual: 'Manuel',
  '30s': '30 s',
  '1min': '1 min',
  '5min': '5 min'
}

/* ---------- Menu déroulant ---------- */

const open = ref(false)
const root = ref<HTMLElement | null>(null)

function pick(m: RefreshMode): void {
  setRefreshMode(m)
  open.value = false
}
function onDocClick(e: MouseEvent): void {
  if (!open.value) return
  if (root.value && !root.value.contains(e.target as Node)) open.value = false
}
function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') open.value = false
}
onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKeydown)
})

/* ---------- Fraîcheur (tick 1 s tant qu'une date existe) ---------- */

const now = ref(Date.now())
let ageTimer: number | null = null

watch(
  () => props.lastCheck,
  (v) => {
    if (ageTimer != null) window.clearInterval(ageTimer)
    ageTimer = null
    if (v) {
      now.value = Date.now()
      ageTimer = window.setInterval(() => {
        now.value = Date.now()
      }, 1000)
    }
  },
  { immediate: true }
)

const freshnessLabel = computed(() => {
  const age = formatAge(props.lastCheck, now.value)
  return age ? `Actualisé il y a ${age}` : '—'
})

const freshnessTitle = computed(() => {
  if (!props.lastCheck) return undefined
  const d = new Date(props.lastCheck)
  if (Number.isNaN(d.getTime())) return undefined
  return `Dernière mise à jour : ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
})

/* ---------- Auto-actualisation selon le mode ---------- */

let autoTimer: number | null = null

watch(
  refreshIntervalMs,
  (ms) => {
    if (autoTimer != null) window.clearInterval(autoTimer)
    autoTimer = null
    if (ms != null) {
      autoTimer = window.setInterval(() => {
        if (!props.refreshing) emit('refresh')
      }, ms)
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  if (autoTimer != null) window.clearInterval(autoTimer)
  if (ageTimer != null) window.clearInterval(ageTimer)
})
</script>

<template>
  <div ref="root" class="refresh-controls">
    <span class="freshness" aria-live="polite" :title="freshnessTitle">
      <i class="pi pi-clock" aria-hidden="true"></i>
      <span>{{ freshnessLabel }}</span>
    </span>
    <div class="mode-wrap">
      <button
        type="button"
        class="mode-trigger"
        aria-haspopup="menu"
        :aria-expanded="open"
        :aria-label="`Actualisation : ${refreshModeLabel}`"
        @click="open = !open"
      >
        <span>Actualisation : {{ refreshModeLabel }}</span>
        <i class="pi pi-chevron-down mode-chevron" aria-hidden="true"></i>
      </button>
      <div v-if="open" class="mode-menu" role="menu">
        <button
          v-for="m in MODES"
          :key="m"
          type="button"
          role="menuitemradio"
          :aria-checked="refreshMode === m"
          class="mode-item"
          @click="pick(m)"
        >
          <i class="pi pi-check mode-check" :class="{ on: refreshMode === m }" aria-hidden="true"></i>
          <span>{{ MODE_LABELS[m] }}</span>
        </button>
      </div>
    </div>
    <button
      type="button"
      class="refresh-btn"
      :disabled="refreshing"
      title="Actualiser maintenant"
      aria-label="Actualiser maintenant"
      @click="emit('refresh')"
    >
      <i class="pi" :class="refreshing ? 'pi-spin pi-spinner' : 'pi-refresh'" aria-hidden="true"></i>
    </button>
  </div>
</template>

<style scoped>
.refresh-controls { display: flex; align-items: center; gap: .5rem; }

.freshness {
  display: flex;
  align-items: center;
  gap: .25rem;
  font-size: .75rem;
  color: #4b5563;
  white-space: nowrap;
}
.freshness i { color: #9ca3af; font-size: .875rem; }

.mode-wrap { position: relative; }

.mode-trigger {
  display: inline-flex;
  align-items: center;
  gap: .375rem;
  padding: .375rem .625rem;
  font-size: .75rem;
  line-height: 1;
  color: #374151;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: .375rem;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color .15s ease, color .15s ease;
}
.mode-trigger:hover,
.mode-trigger[aria-expanded='true'] { border-color: #fdba74; color: #c2410c; }
.mode-trigger:focus-visible { outline: 2px solid #f59e0b; outline-offset: 2px; }

.mode-chevron {
  width: .875rem;
  height: .875rem;
  font-size: .7rem;
  color: #9ca3af;
  transition: transform .15s ease, color .15s ease;
}
.mode-trigger:hover .mode-chevron { color: #f97316; }
.mode-trigger[aria-expanded='true'] .mode-chevron { transform: rotate(180deg); color: #f97316; }

.mode-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 120;
  min-width: 160px;
  padding: .375rem;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: .75rem;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, .1), 0 4px 6px -4px rgba(0, 0, 0, .1);
  animation: mode-menu-in .12s ease;
}
@keyframes mode-menu-in {
  from { opacity: 0; transform: scale(.95); }
  to { opacity: 1; transform: scale(1); }
}

.mode-item {
  display: flex;
  align-items: center;
  gap: .625rem;
  width: 100%;
  padding: .5rem .75rem;
  font-size: .875rem;
  line-height: 1.25rem;
  color: #374151;
  background: none;
  border: 0;
  border-radius: .375rem;
  cursor: pointer;
  text-align: left;
  transition: background-color .12s ease, color .12s ease;
}
.mode-item:hover,
.mode-item:focus-visible { background: #fff7ed; color: #c2410c; outline: none; }

.mode-check {
  width: 1rem;
  height: 1rem;
  font-size: .875rem;
  flex-shrink: 0;
  color: transparent;
}
.mode-check.on { color: #ea580c; }

.refresh-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: .375rem;
  color: #6b7280;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: .375rem;
  cursor: pointer;
  transition: border-color .15s ease, color .15s ease, background-color .15s ease;
}
.refresh-btn i { width: 1rem; height: 1rem; font-size: .875rem; }
.refresh-btn:hover:not(:disabled) { border-color: #fdba74; background: #fff7ed; color: #ea580c; }
.refresh-btn:disabled { cursor: not-allowed; opacity: .6; }
.refresh-btn:focus-visible { outline: 2px solid #f59e0b; outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) {
  .mode-chevron, .mode-menu { transition: none; animation: none; }
}
</style>
