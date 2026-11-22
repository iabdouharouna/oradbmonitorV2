import { computed } from 'vue'

import { getApiBaseUrl } from '@/services/api'

export function useApiBase() {
  const apiBaseUrl = computed(() => getApiBaseUrl())
  return { apiBaseUrl }
}
