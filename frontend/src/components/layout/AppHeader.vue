<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'

defineProps<{
  sidebarOpen: boolean
}>()

const emit = defineEmits<{
  toggleSidebar: []
}>()

const route = useRoute()
const { t } = useI18n()

const pageTitle = computed(() => {
  const key = route.meta.titleKey as string | undefined
  if (key) return t(key)
  return (route.meta.title as string | undefined) ?? t('app.title')
})
</script>

<template>
  <header class="app-header">
    <div class="header-left">
      <Button
        class="menu-button"
        type="button"
        text
        severity="secondary"
        aria-label="Toggle navigation"
        @click="emit('toggleSidebar')"
      >
        <i class="pi pi-bars" aria-hidden="true"></i>
      </Button>
      <div class="title-wrap">
        <h1 class="page-title">{{ pageTitle }}</h1>
        <p class="page-subtitle">{{ t('common.placeholder') }}</p>
      </div>
    </div>

    <div class="header-right">
      <span class="env-badge" aria-label="environment-placeholder">MVP foundation</span>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(6px);
  border-bottom: 1px solid var(--oradbmon-border);
  padding: 0.75rem 1rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}
.menu-button {
  display: none;
}
.page-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: #111827;
  line-height: 1.2;
}
.page-subtitle {
  margin: 0;
  font-size: 0.78rem;
  color: var(--oradbmon-text-muted);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.env-badge {
  font-size: 0.72rem;
  font-weight: 600;
  color: #9a3412;
  background: #ffedd5;
  border: 1px solid #fed7aa;
  padding: 0.25rem 0.5rem;
  border-radius: 999px;
  white-space: nowrap;
}

@media (max-width: 1023px) {
  .menu-button {
    display: inline-flex;
  }
}
@media (max-width: 640px) {
  .page-subtitle {
    display: none;
  }
  .app-header {
    padding: 0.6rem 0.75rem;
  }
}
</style>
