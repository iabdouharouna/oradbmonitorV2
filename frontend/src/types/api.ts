export interface ApiErrorPayload {
  message?: string
  detail?: string | unknown
  code?: string
}

export interface ApiResponseMeta {
  requestId?: string
  [key: string]: unknown
}

export interface LoginRequest {
  username: string
  password: string
}

export interface UserSummary {
  id: string
  username: string
  display_name?: string | null
  role: string
  is_active: boolean
  locale?: string | null
}

export interface AuthUser extends UserSummary {
  last_login_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface LoginResponse {
  access_token: string
  token_type: string
  expires_in?: number | null
  user?: UserSummary
}

export interface LogoutResponse {
  message: string
}

export interface TargetSummary {
  id: string
  name: string
  host: string
  port: number
  service_name: string
  username: string
  environment?: string | null
  as_sysdba?: boolean
  description?: string | null
  supervision_status?: string | null
  status?: string | null
  last_checked_at?: string | null
  last_test_status?: string | null
  last_tested_at?: string | null
  last_test_error?: string | null
  collecte_status?: string | null
  score?: number | null
  created_at?: string | null
  updated_at?: string | null
}

export interface TargetListResponse {
  data: TargetSummary[]
}

export interface TargetCreateRequest {
  name: string
  host: string
  port: number
  service_name: string
  username: string
  password: string
  environment?: string | null
  as_sysdba?: boolean
  description?: string | null
  keep_in_inventory?: boolean
}

export interface TargetUpdateRequest {
  name?: string
  host?: string
  port?: number
  service_name?: string
  username?: string
  environment?: string | null
  as_sysdba?: boolean
  description?: string | null
  password?: string
}

export interface TargetConnectionTestRequest {
  target_id?: string | null
  host?: string | null
  port?: number | null
  service_name?: string | null
  username?: string | null
  password?: string | null
  as_sysdba?: boolean
}

export interface TargetConnectionTestResponse {
  success: boolean
  status: string
  message?: string | null
  details_code?: string | null
  latency_ms?: number | null
  tested_at?: string | null
  target?: TargetSummary | null
}

export interface MonitoringCollectionError {
  target_id?: string | null
  domain?: string | null
  code?: string | null
  message?: string | null
}

export interface MonitoringDomainResult {
  domain?: string | null
  status?: string | null
  collected_at?: string | null
  duration_ms?: number | null
  summary?: string | null
  snapshot_id?: string | null
  payload?: Record<string, unknown>
  error?: MonitoringCollectionError | Record<string, unknown> | null
}

export interface MonitoringCollectRequest {
  target_ids?: string[]
  domains?: string[]
  timeout_seconds?: number
}

export interface MonitoringCollectResponse {
  target_id: string
  target_name?: string | null
  status: string
  collected_at?: string | null
  domains?: string[]
  results?: MonitoringDomainResult[]
  errors?: MonitoringCollectionError[]
}

export interface MonitoringSnapshotItem {
  snapshot_id?: string | null
  target_id?: string | null
  domain?: string | null
  status?: string | null
  collected_at?: string | null
  source?: string | null
  summary?: string | null
  payload?: Record<string, unknown>
  error?: MonitoringCollectionError | Record<string, unknown> | null
  created_at?: string | null
}

export interface LatestTargetState {
  target_id: string
  target?: Record<string, unknown> | null
  supervision_status?: string | null
  collecte_status?: string | null
  last_collected_at?: string | null
  last_checked_at?: string | null
  score?: number | null
  score_label?: string | null
  latest_snapshot?: MonitoringSnapshotItem | Record<string, unknown> | null
  reachable?: boolean | null
  status_source?: string | null
  freshness_note?: string | null
}

export interface LatestTargetStatesResponse {
  data: LatestTargetState[]
}

export interface MonitoringSnapshotsResponse {
  data: MonitoringSnapshotItem[]
  meta?: Record<string, unknown>
}

export interface SupervisionTargetView {
  id: string
  name: string
  host: string
  port: number
  service_name: string
  username: string
  environment?: string | null
  as_sysdba?: boolean
  supervision_status: string
  collecte_status: string
  last_checked_at?: string | null
  last_collected_at?: string | null
  last_test_status?: string | null
  last_tested_at?: string | null
  last_test_error?: string | null
  score?: number | null
  score_label?: string | null
  reachable?: boolean | null
  status_source?: string | null
  freshness_note?: string | null
}
