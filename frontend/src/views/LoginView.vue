<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Password from 'primevue/password'

import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const form = reactive({
  username: '',
  password: ''
})

const touched = reactive({
  username: false,
  password: false
})

const submitError = ref<string | null>(null)

const usernameError = computed(() => {
  if (!touched.username) return null
  if (!form.username.trim()) return t('auth.validationUsernameRequired')
  return null
})

const passwordError = computed(() => {
  if (!touched.password) return null
  if (!form.password) return t('auth.validationPasswordRequired')
  return null
})

const canSubmit = computed(() => Boolean(form.username.trim() && form.password) && !auth.state.loading)

const sessionExpiredNotice = computed(() => route.query.reason === 'session_expired' || auth.state.sessionExpired)

function resolveRedirectPath(): string {
  const redirect = route.query.redirect
  if (typeof redirect === 'string' && redirect.startsWith('/')) {
    return redirect
  }
  return '/supervision'
}

function validate(): boolean {
  touched.username = true
  touched.password = true
  return !usernameError.value && !passwordError.value && Boolean(form.username.trim() && form.password)
}

function mapLoginError(error: unknown): string {
  const err = error as { response?: { status?: number; data?: { detail?: unknown; message?: unknown } }; message?: string }
  const status = err?.response?.status
  if (status === 401) return t('auth.errorInvalidCredentials')
  if (status === 403) return t('auth.errorInactiveAccount')
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) return detail
  const message = err?.response?.data?.message
  if (typeof message === 'string' && message.trim()) return message
  return t('auth.errorGeneric')
}

async function onSubmit(): Promise<void> {
  submitError.value = null
  if (!validate()) return

  try {
    await auth.login({
      username: form.username.trim(),
      password: form.password
    })
    await router.replace(resolveRedirectPath())
  } catch (error) {
    submitError.value = mapLoginError(error)
  }
}

onMounted(async () => {
  await auth.bootstrap()
  if (auth.isAuthenticated.value) {
    await router.replace(resolveRedirectPath())
  }
})
</script>

<template>
  <section class="login-view">
    <header class="login-header">
      <h1>{{ t('auth.loginTitle') }}</h1>
      <p>{{ t('auth.loginSubtitle') }}</p>
    </header>

    <Message v-if="sessionExpiredNotice" severity="warn" :closable="false" class="login-message">
      {{ t('auth.sessionExpired') }}
    </Message>

    <Message v-if="submitError" severity="error" :closable="false" class="login-message">
      {{ submitError }}
    </Message>

    <form class="login-form" @submit.prevent="onSubmit" novalidate>
      <label class="field">
        <span>{{ t('auth.username') }}</span>
        <InputText
          v-model="form.username"
          type="text"
          autocomplete="username"
          :invalid="Boolean(usernameError)"
          :disabled="auth.state.loading"
          fluid
          @blur="touched.username = true"
        />
        <small v-if="usernameError" class="field-error">{{ usernameError }}</small>
      </label>

      <label class="field">
        <span>{{ t('auth.password') }}</span>
        <Password
          v-model="form.password"
          :feedback="false"
          toggle-mask
          :invalid="Boolean(passwordError)"
          :disabled="auth.state.loading"
          fluid
          @blur="touched.password = true"
        />
        <small v-if="passwordError" class="field-error">{{ passwordError }}</small>
      </label>

      <Button
        type="submit"
        :label="auth.state.loading ? t('auth.signingIn') : t('auth.signIn')"
        :loading="auth.state.loading"
        :disabled="!canSubmit"
        class="login-button"
      />
    </form>

    <p class="hint">{{ t('auth.securityHint') }}</p>
  </section>
</template>

<style scoped>
.login-view {
  display: grid;
  gap: 1rem;
}
.login-header h1 {
  margin: 0;
  font-size: 1.4rem;
  color: var(--oradbmon-text);
}
.login-header p {
  margin: 0.25rem 0 0;
  color: var(--oradbmon-text-muted);
}
.login-form {
  display: grid;
  gap: 0.9rem;
}
.field {
  display: grid;
  gap: 0.35rem;
  font-size: 0.9rem;
  color: #374151;
}
.field-error {
  color: #dc2626;
  font-size: 0.78rem;
}
.login-button {
  margin-top: 0.25rem;
  background: linear-gradient(90deg, var(--oradbmon-primary-start), var(--oradbmon-primary-end));
  border: none;
}
.login-message {
  margin: 0;
}
.hint {
  margin: 0;
  font-size: 0.78rem;
  color: var(--oradbmon-text-muted);
}
</style>
