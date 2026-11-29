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

export interface SupervisionOverviewData {
  global_health?: Record<string, any> | null
  instance?: Record<string, any> | null
  sessions?: Record<string, any> | null
  top_sessions?: Array<Record<string, any>>
  tablespaces?: Array<Record<string, any>>
  alerts?: Record<string, any> | null
  recommendations?: Record<string, any> | null
  domains?: Record<string, Record<string, any>>
  domain_cards?: Array<Record<string, any>>
  score_domains?: Array<Record<string, any>>
  score_info_domains?: Array<Record<string, any>>
  executive?: Record<string, any> | null
  [key: string]: any
}

/**
 * Deynao-shaped Performance read model exposed as `latest.performance`.
 *
 * Every field mirrors `build_performance_state` in the backend parity module.
 * Values the collectors never produce stay `null`/`[]` alongside an explicit
 * `data_available` flag; genuinely open maps use `unknown` so consumers must
 * narrow them before use.
 */
export interface SupervisionPerformanceFormattedSize {
  value: number | null
  unit: string
  formatted: string | null
  raw_mb: number | null
}

export interface SupervisionPerformanceSga {
  current_mb: number | null
  used_mb: number | null
  free_mb: number | null
  used_pct: number | null
  free_pct: number | null
  total_formatted: SupervisionPerformanceFormattedSize
  used_formatted: SupervisionPerformanceFormattedSize
  free_formatted: SupervisionPerformanceFormattedSize
  summary_text: string
  occupation_label: string
  usage_label: string
  target_mb: number | null
  memory_target_mb: number | null
  effective_target_mb: number | null
  target_formatted: SupervisionPerformanceFormattedSize
  memory_target_formatted: SupervisionPerformanceFormattedSize
  effective_target_formatted: SupervisionPerformanceFormattedSize
  max_mb: number | null
  max_formatted: SupervisionPerformanceFormattedSize
  alert_level: string
  alert_message: string
  data_available: boolean
  total_source: string
  free_source: string
  components_source: string
  calculation_note: string
  warning: boolean
  source: string
}

export interface SupervisionPerformanceWorkarea {
  optimal_count: number | null
  onepass_count: number | null
  multipass_count: number | null
  optimal_pct: number | null
}

export interface SupervisionPerformancePgaAdvisory {
  current: {
    target_mb: number | null
    hit_pct: number | null
    overalloc_count: number | null
  }
}

export interface SupervisionPerformancePga {
  allocated_mb: number | null
  in_use_mb: number | null
  target_mb: number | null
  used_pct: number | null
  data_available: boolean
  calculation_method: string
  limit_mb: number | null
  limit_formatted: SupervisionPerformanceFormattedSize
  has_limit: boolean
  max_allocated_mb: number | null
  freeable_mb: number | null
  over_allocation_count: number | null
  cache_hit_pct: number | null
  allocated_formatted: SupervisionPerformanceFormattedSize
  target_formatted: SupervisionPerformanceFormattedSize
  in_use_formatted: SupervisionPerformanceFormattedSize
  freeable_formatted: SupervisionPerformanceFormattedSize
  max_allocated_formatted: SupervisionPerformanceFormattedSize
  summary_text: string
  occupation_label: string
  usage_label: string
  alert_level: string
  alert_message: string
  workarea: SupervisionPerformanceWorkarea
  advisory: SupervisionPerformancePgaAdvisory
  /** Raw collector warnings mentioning PGA; shape is not normalized. */
  recommendations: unknown[]
}

export interface SupervisionPerformanceSgaComponent {
  name: string
  size_mb: number
  size_formatted: string
  resizeable: boolean
  is_dynamic: boolean
}

export interface SupervisionPerformanceMemory {
  sga: SupervisionPerformanceSga
  pga: SupervisionPerformancePga
  /** Dynamically managed SGA pools (v$sga_dynamic_components). */
  components: SupervisionPerformanceSgaComponent[]
  data_available: boolean
}

export interface SupervisionPerformanceSessionCounts {
  total: number | null
  active: number | null
  inactive: number | null
  truly_active: number | null
  waiting: number | null
  max_sessions: number | null
  usage_pct: number | null
  monitoring_excluded: number | null
  filter_fallback: boolean | null
  data_available: boolean
}

export interface SupervisionPerformanceSessionRow {
  sid: number | string | null
  username: string | null
  program: string | null
  event: string | null
  wait_class: string | null
  seconds_in_wait: number | null
  sql_id: string | null
}

export interface SupervisionPerformanceSessions {
  current: SupervisionPerformanceSessionCounts
  /** Not collected by v2; open map of session-type counts. */
  by_type: Record<string, unknown>
  top_consumers: SupervisionPerformanceSessionRow[]
  data_available: boolean
}

export interface SupervisionPerformanceCpuUsage {
  host_cpu_pct: number | null
  cpu_usage_per_sec: number | null
  /** SQL Service Response Time in milliseconds (Deynao's own field stays 0). */
  response_time_ms: number | null
  db_cpu_ratio: number | null
  db_wait_ratio: number | null
  no_db_time: boolean
  data_available: boolean
  source: string
  client_mode: boolean
  detection_method: string | null
  oracle_hostname: string | null
  local_hostname: string | null
}

export interface SupervisionPerformanceAdvancedMetrics {
  aas: number | null
  cpu_count: number | null
  aas_ratio: number | null
  db_time_per_sec: number | null
  uptime_seconds: number | null
  data_available: boolean
}

export interface SupervisionPerformanceTopSql {
  sql_id: string | null
  sql_text: string | null
  schema: string | null
  executions: number | null
  cpu_seconds: number | null
  elapsed_seconds: number | null
}

export interface SupervisionPerformanceWaitClassRow {
  class: string | null
  time_seconds: number | null
  waits: number | null
  pct: number | null
}

export interface SupervisionPerformanceWaitClasses {
  breakdown: SupervisionPerformanceWaitClassRow[]
  total_wait_time_sec: number | null
  data_available: boolean
}

export interface SupervisionPerformanceCpuSessionRow {
  sid: number | string | null
  serial: number | string | null
  username: string | null
  program: string | null
  status: string | null
  cpu_seconds: number | null
  wait_class: string | null
  event: string | null
}

export interface SupervisionPerformanceTopSessions {
  sessions: SupervisionPerformanceCpuSessionRow[]
  data_available: boolean
}

export interface SupervisionPerformanceCpu {
  usage: SupervisionPerformanceCpuUsage
  top_sql: SupervisionPerformanceTopSql[]
  advanced_metrics: SupervisionPerformanceAdvancedMetrics
  wait_classes: SupervisionPerformanceWaitClasses
  top_sessions: SupervisionPerformanceTopSessions
  data_available: boolean
}

export interface SupervisionPerformanceIoStats {
  physical_reads: number | null
  physical_writes: number | null
  logical_reads: number | null
  cache_hit_ratio: number | null
  data_available: boolean
}

export interface SupervisionPerformanceTopSegment {
  owner: string | null
  object_name: string | null
  object_type: string | null
  tablespace: string | null
  reads: number | null
  writes: number | null
  total_io: number | null
}

export interface SupervisionPerformanceIo {
  stats: SupervisionPerformanceIoStats
  /** Top disk segments by physical reads + writes (v$segment_statistics). */
  top_segments: SupervisionPerformanceTopSegment[]
  data_available: boolean
}

export interface SupervisionPerformanceCacheEntry {
  hit_ratio: number | null
  status: string
}

export interface SupervisionPerformanceBufferCache extends SupervisionPerformanceCacheEntry {
  logical_reads: number | null
  physical_reads: number | null
}

export interface SupervisionPerformanceLibraryCache extends SupervisionPerformanceCacheEntry {
  pins: number | null
  hits: number | null
  reloads: number | null
}

export interface SupervisionPerformanceCache {
  buffer_cache: SupervisionPerformanceBufferCache
  library_cache: SupervisionPerformanceLibraryCache
  data_available: boolean
}

export interface SupervisionPerformanceMetrics {
  transactions_per_sec: number | null
  executions_per_sec: number | null
  commits_per_sec: number | null
  rollbacks_per_sec: number | null
  avg_active_sessions: number | null
  db_time_per_sec: number | null
  data_available: boolean
}

export interface SupervisionPerformanceRecommendation {
  priority: string
  severity: string
  category: string
  title: string | null
  description: string | null
  action: string | null
  /** Ready-to-run SQL script, FR comments (Deynao rule-engine parity). */
  sql_script: string | null
  /** Open metadata map: prerequisites, duration, min Oracle version… */
  sql_script_metadata: Record<string, unknown>
  /** Deynao payload key for the same metadata map. */
  script_metadata?: Record<string, unknown>
  impact_score: number | null
  impact_global: number | null
  /** planned | monitoring | info — derived from the priority band. */
  action_type?: string
  /** EN variant of the SQL script (Deynao ships both). */
  sql_script_en?: string | null
}

export interface SupervisionPerformanceBaremeDetail {
  label: string
  value: unknown
  points: number | null
  max_points: number
  band: string
}

export interface SupervisionPerformanceBreakdownCategory {
  score: number | null
  /** Barème maximum actually available for the category (missing metrics excluded). */
  max_score?: number | null
  available: boolean
  status: string
  /** Raw metrics for the category; shape varies per category. */
  metrics: Record<string, unknown>
  /** Per-sub-criterion points and applied barème band. */
  details?: SupervisionPerformanceBaremeDetail[]
}

export interface SupervisionPerformanceBreakdown {
  reactivity: SupervisionPerformanceBreakdownCategory
  memory: SupervisionPerformanceBreakdownCategory
  io: SupervisionPerformanceBreakdownCategory
  sql: SupervisionPerformanceBreakdownCategory
  contention: SupervisionPerformanceBreakdownCategory
}

export interface SupervisionPerformancePedagogy {
  title: string
  title_en: string
  description: string
  description_en: string
  score_note: string
  score_note_en: string
  breakdown_note: string
  breakdown_note_en: string
}

export interface SupervisionPerformanceHealthIndicators {
  performance_score: number | null
  data_quality: string
  /** Deynao epoch seconds (float), not an ISO string. */
  score_computed_at: number
  performance_breakdown: SupervisionPerformanceBreakdown
  performance_pedagogy: SupervisionPerformancePedagogy
}

export interface SupervisionPerformanceCoverage {
  sources_total: number
  sources_available: number
  sources_unavailable: string[]
  unavailable_reasons: Record<string, string>
  coverage_state: string
}

export interface SupervisionPerformanceData {
  memory: SupervisionPerformanceMemory
  sessions: SupervisionPerformanceSessions
  cpu: SupervisionPerformanceCpu
  io: SupervisionPerformanceIo
  cache: SupervisionPerformanceCache
  performance_metrics: SupervisionPerformanceMetrics
  recommendations: SupervisionPerformanceRecommendation[]
  health_indicators: SupervisionPerformanceHealthIndicators
  verdict_capped_attention: boolean
  verdict_cap_reason: string | null
  verdict_cap_components: string[]
  coverage: SupervisionPerformanceCoverage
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
  latest_by_domain?: Record<string, MonitoringSnapshotItem | Record<string, unknown>> | null
  overview?: SupervisionOverviewData | null
  performance?: SupervisionPerformanceData | null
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
