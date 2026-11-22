<script setup lang="ts">
import { RouterView } from 'vue-router'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <div class="auth-layout">
    <div class="auth-panel">
      <div class="auth-brand">
        <div class="brand-mark" aria-hidden="true"></div>
        <div>
          <div class="brand-title">{{ t('app.title') }}</div>
          <div class="brand-subtitle">{{ t('app.subtitle') }}</div>
        </div>
      </div>
      <RouterView />
    </div>
  </div>
</template>

<style scoped>
.auth-layout {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  background:
    radial-gradient(circle at top right, rgba(249, 115, 22, 0.12), transparent 35%),
    radial-gradient(circle at bottom left, rgba(239, 68, 68, 0.1), transparent 30%),
    #f8fafc;
}
.auth-panel {
  width: 100%;
  max-width: 460px;
  background: #fff;
  border: 1px solid var(--oradbmon-border);
  border-radius: 16px;
  box-shadow: var(--oradbmon-shadow-md);
  padding: 1.25rem;
}
.auth-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.brand-mark {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--oradbmon-primary-start), var(--oradbmon-primary-end));
}
.brand-title {
  font-weight: 700;
}
.brand-subtitle {
  color: var(--oradbmon-text-muted);
  font-size: 0.8rem;
}

@media (max-width: 640px) {
  .auth-layout {
    padding: 0.75rem;
    align-items: stretch;
  }
  .auth-panel {
    max-width: none;
    border-radius: 12px;
  }
}
</style>
