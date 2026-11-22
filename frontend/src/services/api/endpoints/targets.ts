import { http } from '../http'
import type {
  TargetConnectionTestRequest,
  TargetConnectionTestResponse,
  TargetCreateRequest,
  TargetListResponse,
  TargetSummary,
  TargetUpdateRequest
} from '@/types/api'

export async function listTargets(): Promise<TargetSummary[]> {
  const { data } = await http.get<TargetListResponse>('/targets')
  return data.data ?? []
}

export async function getTarget(targetId: string): Promise<TargetSummary> {
  const { data } = await http.get<TargetSummary>(`/targets/${targetId}`)
  return data
}

export async function createTarget(payload: TargetCreateRequest): Promise<TargetSummary> {
  const { data } = await http.post<TargetSummary>('/targets', payload)
  return data
}

export async function updateTarget(targetId: string, payload: TargetUpdateRequest): Promise<TargetSummary> {
  const { data } = await http.put<TargetSummary>(`/targets/${targetId}`, payload)
  return data
}

export async function deleteTarget(targetId: string): Promise<void> {
  await http.delete(`/targets/${targetId}`)
}

export async function testSavedTargetConnection(targetId: string): Promise<TargetConnectionTestResponse> {
  const { data } = await http.post<TargetConnectionTestResponse>(`/targets/${targetId}/test-connection`)
  return data
}

export async function testTargetConnection(payload: TargetConnectionTestRequest): Promise<TargetConnectionTestResponse> {
  const { data } = await http.post<TargetConnectionTestResponse>('/targets/test-connection', payload)
  return data
}
