<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import AppNavigation from '@/components/layout/AppNavigation.vue'

defineProps<{
  mobileOpen: boolean
}>()

const emit = defineEmits<{
  close: []
  'update:locale': [locale: 'fr' | 'en']
}>()

const { t } = useI18n()

function onNavigate(): void {
  emit('close')
}
</script>

<template>
  <aside class="app-sidebar" :class="{ 'is-open': mobileOpen }" aria-label="Sidebar">
    <div class="sidebar-brand">
      <div class="brand-mark" aria-hidden="true">
        <span class="brand-ring"></span>
        <span class="brand-dot"></span>
      </div>
      <div class="brand-text">
        <div class="brand-title">{{ t('app.title') }}</div>
        <div class="brand-subtitle">{{ t('app.subtitle') }}</div>
      </div>
    </div>

    <AppNavigation :on-navigate="onNavigate" @update:locale="emit('update:locale', $event)" />

    <div class="sidebar-footer">
      <div class="status-pill" role="status" aria-live="polite">
        <i class="pi pi-circle-fill status-dot-icon" aria-hidden="true"></i>
        <div>
          <div class="status-label">{{ t('app.systemReady') }}</div>
          <div class="status-sub">{{ t('app.systemOperational') }}</div>
        </div>
      </div>
      <div class="sidebar-version">{{ t('app.version') }}</div>
    </div>
  </aside>
</template>

<style scoped>
.app-sidebar {
  width: var(--oradbmon-sidebar-width, 280px);
  flex: 0 0 var(--oradbmon-sidebar-width, 280px);
  background: linear-gradient(180deg, var(--oradbmon-sidebar-bg-start), var(--oradbmon-sidebar-bg-end));
  color: var(--oradbmon-sidebar-text);
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  position: sticky;
  top: 0;
  z-index: 40;
}
.sidebar-brand {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 1rem 1rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--oradbmon-brand-gradient, linear-gradient(135deg, var(--oradbmon-primary-start), var(--oradbmon-primary-end)));
  position: relative;
  flex-shrink: 0;
}
.brand-ring {
  position: absolute;
  inset: 7px;
  border: 3px solid rgba(255, 255, 255, 0.95);
  border-bottom-color: transparent;
  border-radius: 999px;
  transform: rotate(-20deg);
}
.brand-dot {
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #fff;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}
.brand-title { font-weight: 700; line-height: 1.1; }
.brand-subtitle { font-size: 0.75rem; color: var(--oradbmon-sidebar-muted); line-height: 1.2; }
.sidebar-footer {
  padding: 0.75rem 1rem 1rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.status-pill { display: flex; gap: 0.5rem; align-items: flex-start; font-size: 0.8rem; }
.status-dot-icon { font-size: 0.55rem; color: #22c55e; margin-top: 0.35rem; filter: drop-shadow(0 0 0 rgba(34,197,94,.35)); }
.status-label { font-weight: 600; color: #86efac; }
.status-sub { color: var(--oradbmon-sidebar-muted); font-size: 0.72rem; }
.sidebar-version { margin-top: 0.5rem; font-size: 0.72rem; color: var(--oradbmon-sidebar-muted); }

@media (max-width: 1023px) {
  .app-sidebar {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    transform: translateX(-100%);
    transition: transform 0.25s ease;
    box-shadow: var(--oradbmon-shadow-md);
  }
  .app-sidebar.is-open { transform: translateX(0); }
}
</style>
