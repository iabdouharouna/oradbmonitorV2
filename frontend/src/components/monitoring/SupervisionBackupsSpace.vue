<script setup lang="ts">
// Onglet « Espace » (maquette11_view3) — FRA : jauge, utilisé/limite, dernière archive.
// Métriques absentes du payload → « — » (anti-fabrication).
defineProps<{
  hasReal: boolean
  payload: Record<string, any>
}>()

function fmtMb(mb: unknown): string {
  const v = Number(mb)
  if (!Number.isFinite(v)) return '—'
  if (v >= 1024) return `${Math.round((v / 1024) * 10) / 10} GB`
  return `${Math.round(v * 10) / 10} MB`
}
</script>

<template>
  <div class="tab-pane">
    <article class="content-card">
      <div class="card-head">
        <h3><i class="pi pi-folder-open" aria-hidden="true"></i>Espace de récupération (FRA)</h3>
      </div>

      <div v-if="!hasReal" class="muted">Aucune donnée collectée.</div>

      <template v-else>
        <!-- État FRA -->
        <div v-if="payload.fra && payload.fra.name" class="fra-card">
          <div class="fra-head">
            <span class="fra-name mono">{{ payload.fra.name }}</span>
            <span
              class="badge"
              :class="Number(payload.fra.used_pct) > 90 ? 'bad' : Number(payload.fra.used_pct) > 80 ? 'warn' : 'good'"
            >
              {{ payload.fra.used_pct != null ? `${payload.fra.used_pct}% utilisé` : '—' }}
            </span>
          </div>
          <div class="fra-bar" role="progressbar" :aria-valuenow="Number(payload.fra.used_pct) || 0" aria-valuemin="0" aria-valuemax="100">
            <div
              class="fra-bar-fill"
              :class="Number(payload.fra.used_pct) > 90 ? 't-bad' : Number(payload.fra.used_pct) > 80 ? 't-warn' : 't-good'"
              :style="{ width: `${Math.min(100, Number(payload.fra.used_pct) || 0)}%` }"
            ></div>
          </div>
          <div class="fra-grid">
            <div class="kv"><span>Utilisé</span><strong>{{ fmtMb(payload.fra.used_mb) }}</strong></div>
            <div class="kv"><span>Limite</span><strong>{{ fmtMb(payload.fra.limit_mb) }}</strong></div>
            <div class="kv"><span>Libre</span><strong>{{ payload.fra.limit_mb != null && payload.fra.used_mb != null ? fmtMb(payload.fra.limit_mb - payload.fra.used_mb) : '—' }}</strong></div>
          </div>
        </div>
        <div v-else class="empty-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <span>FRA non configurée.</span>
        </div>

        <!-- Dernière archive + mode -->
        <div class="fra-grid mt16">
          <div class="kv">
            <span>Dernière archive</span>
            <strong>{{ payload.last_archive || '—' }}</strong>
          </div>
          <div class="kv">
            <span>Mode journalisation</span>
            <strong>{{ payload.log_mode || '—' }}</strong>
          </div>
        </div>
      </template>
    </article>
  </div>
</template>

<style scoped>
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}
.card-head h3{margin:0;display:flex;align-items:center;gap:.5rem;font-size:1.2rem;color:#111827}
.card-head h3 i{color:#d97706}
.muted{color:#6b7280;font-size:.84rem}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.badge{display:inline-flex;padding:.15rem .5rem;border-radius:999px;font-size:.72rem;font-weight:700}
.badge.good{background:#ecfdf5;color:#15803d}
.badge.warn{background:#fffbeb;color:#b45309}
.badge.bad{background:#fef2f2;color:#b91c1c}
.fra-card{padding:1rem;border:1px solid #e5e7eb;border-radius:.6rem;background:#f9fafb}
.fra-head{display:flex;align-items:center;justify-content:space-between;gap:.75rem;margin-bottom:.65rem}
.fra-name{font-size:.85rem;font-weight:700;color:#111827}
.fra-bar{height:10px;background:#e5e7eb;border-radius:999px;overflow:hidden;margin-bottom:.85rem}
.fra-bar-fill{height:100%;border-radius:999px;transition:width .3s}
.fra-bar-fill.t-good{background:#22c55e}
.fra-bar-fill.t-warn{background:#eab308}
.fra-bar-fill.t-bad{background:#ef4444}
.fra-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.75rem}
.kv{padding:.7rem .75rem;background:#fff;border:1px solid #f3f4f6;border-radius:.5rem}
.kv span{display:block;font-size:.73rem;color:#6b7280;margin-bottom:.2rem}
.kv strong{font-size:.88rem;color:#111827}
.empty-note{display:flex;align-items:center;gap:.5rem;padding:.85rem;background:#f9fafb;border:1px dashed #e5e7eb;border-radius:.5rem;font-size:.84rem;color:#6b7280}
.mt16{margin-top:1rem}
@media (max-width:640px){.fra-grid{grid-template-columns:1fr}}
</style>
