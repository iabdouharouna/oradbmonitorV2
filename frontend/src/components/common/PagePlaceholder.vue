<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import type { UiViewState } from '@/composables/useUiState'

const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    state?: UiViewState
    loadingMessage?: string | null
    errorMessage?: string | null
    emptyMessage?: string | null
  }>(),
  {
    title: '',
    description: '',
    state: 'idle',
    loadingMessage: null,
    errorMessage: null,
    emptyMessage: null
  }
)

const { t } = useI18n()

const resolvedLoading = computed(() => props.loadingMessage || t('common.loading'))
const resolvedError = computed(() => props.errorMessage || t('common.error'))
const resolvedEmpty = computed(() => props.emptyMessage || t('common.comingSoon'))
</script>

<template>
  <section class="page-placeholder" aria-label="page-placeholder">
    <header v-if="title || description || $slots.header || $slots.actions">
      <div class="header-row">
        <div class="header-text">
          <h1 v-if="title">{{ title }}</h1>
          <h1 v-else>{{ t('common.placeholder') }}</h1>
          <p>{{ description || t('common.comingSoon') }}</p>
        </div>
        <div v-if="$slots.actions" class="header-actions">
          <slot name="actions" />
        </div>
      </div>
      <slot name="header" />
    </header>

    <div class="placeholder-card" :data-state="state">
      <div v-if="state === 'loading'" class="state-block state-loading" role="status" aria-live="polite">
        <slot name="loading">
          <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
          <span>{{ resolvedLoading }}</span>
        </slot>
      </div>

      <div v-else-if="state === 'error'" class="state-block state-error" role="alert">
        <slot name="error" :message="resolvedError">
          <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
          <div>
            <p class="state-title">{{ t('common.error') }}</p>
            <p class="state-message">{{ resolvedError }}</p>
          </div>
        </slot>
      </div>

      <div v-else-if="state === 'empty'" class="state-block state-empty">
        <slot name="empty">
          <i class="pi pi-inbox" aria-hidden="true"></i>
          <p class="state-message">{{ resolvedEmpty }}</p>
        </slot>
      </div>

      <div v-else class="state-content">
        <slot>
          <p>{{ t('common.comingSoon') }}</p>
        </slot>
      </div>
    </div>
  </section>
</template>

<style scoped>
.page-placeholder { display: grid; gap: 0.75rem; }
.header-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
.header-text h1 { margin: 0; font-size: clamp(1.25rem, 1.1rem + 0.5vw, 1.75rem); font-weight: 700; color: var(--oradbmon-text, #111827); }
.header-text p { margin: 0.15rem 0 0; color: var(--oradbmon-text-muted, #6b7280); }
.header-actions { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
.placeholder-card {
  background: var(--oradbmon-surface, #fff);
  border: 1px solid var(--oradbmon-border, #e5e7eb);
  border-radius: var(--oradbmon-radius-lg, 14px);
  box-shadow: var(--oradbmon-shadow-sm, 0 1px 2px rgba(17,24,39,.06));
  padding: 1rem;
}
.state-block { display: flex; align-items: center; gap: 0.75rem; min-height: 72px; }
.state-loading { color: var(--oradbmon-text-secondary, #4b5563); }
.state-error { color: #b91c1c; align-items: flex-start; }
.state-empty { color: var(--oradbmon-text-muted, #6b7280); }
.state-title { margin: 0; font-weight: 600; color: #991b1b; }
.state-message { margin: 0; }
.state-error .state-message { color: #b91c1c; margin-top: 0.15rem; }
.state-content :deep(p) { margin: 0; color: var(--oradbmon-text-secondary, #4b5563); }
@media (max-width: 768px) { .placeholder-card { padding: 0.875rem; } }
</style>
