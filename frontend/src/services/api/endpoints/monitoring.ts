import { http } from '../http'
import type {
  LatestTargetState,
  LatestTargetStatesResponse,
  MonitoringCollectRequest,
  MonitoringCollectResponse,
  MonitoringSnapshotsResponse
} from '@/types/api'

export async function listLatestStates(targetIds?: string[]): Promise<LatestTargetState[]> {
  const params = targetIds && targetIds.length ? { target_ids: targetIds } : undefined
  const { data } = await http.get<LatestTargetStatesResponse>('/monitoring/latest', { params })
  return data.data ?? []
}

export async function getLatestTargetState(targetId: string): Promise<LatestTargetState> {
  const { data } = await http.get<LatestTargetState>(`/monitoring/targets/${targetId}/latest`)
  return data
}

export async function collectTargetMonitoring(
  targetId: string,
  payload?: MonitoringCollectRequest
): Promise<MonitoringCollectResponse> {
  const { data } = await http.post<MonitoringCollectResponse>(`/monitoring/targets/${targetId}/collect`, payload ?? {})
  return data
}

export async function collectMonitoring(payload?: MonitoringCollectRequest): Promise<Record<string, unknown>> {
  const { data } = await http.post<Record<string, unknown>>('/monitoring/collect', payload ?? {})
  return data
}

export async function listMonitoringSnapshots(params?: {
  target_id?: string
  limit?: number
  offset?: number
}): Promise<MonitoringSnapshotsResponse> {
  const { data } = await http.get<MonitoringSnapshotsResponse>('/monitoring/snapshots', { params })
  return data
}
