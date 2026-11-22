import { computed, ref } from 'vue'

export type UiViewState = 'idle' | 'loading' | 'success' | 'empty' | 'error'

export interface UiStateOptions {
  initial?: UiViewState
  emptyWhen?: () => boolean
}

export function useUiState(options: UiStateOptions = {}) {
  const state = ref<UiViewState>(options.initial ?? 'idle')
  const errorMessage = ref<string | null>(null)
  const loadingMessage = ref<string | null>(null)

  const isLoading = computed(() => state.value === 'loading')
  const isError = computed(() => state.value === 'error')
  const isEmpty = computed(() => state.value === 'empty')
  const isSuccess = computed(() => state.value === 'success')
  const isIdle = computed(() => state.value === 'idle')

  function setLoading(message: string | null = null): void {
    loadingMessage.value = message
    errorMessage.value = null
    state.value = 'loading'
  }

  function setError(message: string | null = null): void {
    errorMessage.value = message
    state.value = 'error'
  }

  function setEmpty(): void {
    errorMessage.value = null
    state.value = 'empty'
  }

  function setSuccess(): void {
    errorMessage.value = null
    state.value = 'success'
  }

  function setIdle(): void {
    errorMessage.value = null
    loadingMessage.value = null
    state.value = 'idle'
  }

  function resolveFromData<T>(data: T[] | null | undefined, opts?: { treatNullAsEmpty?: boolean }): void {
    const treatNullAsEmpty = opts?.treatNullAsEmpty ?? true
    if (data == null) {
      state.value = treatNullAsEmpty ? 'empty' : 'success'
      return
    }
    if (Array.isArray(data) && data.length === 0) {
      setEmpty()
      return
    }
    if (options.emptyWhen?.()) {
      setEmpty()
      return
    }
    setSuccess()
  }

  async function run<T>(task: () => Promise<T>, opts?: { loadingMessage?: string; emptyCheck?: (value: T) => boolean }): Promise<T> {
    setLoading(opts?.loadingMessage ?? null)
    try {
      const result = await task()
      if (opts?.emptyCheck?.(result)) {
        setEmpty()
      } else if (Array.isArray(result) && result.length === 0) {
        setEmpty()
      } else {
        setSuccess()
      }
      return result
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Une erreur est survenue'
      setError(message)
      throw err
    }
  }

  return {
    state,
    errorMessage,
    loadingMessage,
    isLoading,
    isError,
    isEmpty,
    isSuccess,
    isIdle,
    setLoading,
    setError,
    setEmpty,
    setSuccess,
    setIdle,
    resolveFromData,
    run
  }
}
