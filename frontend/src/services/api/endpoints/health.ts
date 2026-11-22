import { http } from '../http'

export interface HealthStatus {
  status?: string
  [key: string]: unknown
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const { data } = await http.get<HealthStatus>('/health')
  return data
}
