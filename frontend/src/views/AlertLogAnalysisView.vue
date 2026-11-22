<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const guideOpen = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

function openPicker() {
  fileInput.value?.click()
}
</script>

<template>
  <section class="alertlog-page">
    <div class="page-container">
      <div class="hero">
        <h1><span class="gradient-text">{{ t('alertLogAnalysis.heroTitle') }}</span></h1>
        <p class="hero-sub">{{ t('alertLogAnalysis.heroSubtitle') }}</p>
        <p class="hero-desc">{{ t('alertLogAnalysis.heroDescription') }}</p>
      </div>

      <div class="upload-card">
        <div class="upload-icon" aria-hidden="true">
          <i class="pi pi-upload"></i>
        </div>
        <h2>{{ t('alertLogAnalysis.dropTitle') }}</h2>
        <p class="upload-formats">{{ t('alertLogAnalysis.formats') }}</p>
        <input ref="fileInput" type="file" accept=".log,.txt,.out" class="sr-only" aria-hidden="true" tabindex="-1">
        <button type="button" class="btn-primary" @click="openPicker">
          <i class="pi pi-folder-open"></i>
          <span>{{ t('alertLogAnalysis.browse') }}</span>
        </button>
        <div class="privacy-note">
          <i class="pi pi-shield"></i>
          <span>{{ t('alertLogAnalysis.privacyNote') }}</span>
        </div>
      </div>

      <div class="why-section">
        <h2 class="why-title">{{ t('alertLogAnalysis.whyTitle') }}</h2>
        <div class="features-grid">
          <article class="feature-card">
            <div class="feature-icon icon-blue"><i class="pi pi-sparkles"></i></div>
            <h3>{{ t('alertLogAnalysis.features.multiVersion.title') }}</h3>
            <p>{{ t('alertLogAnalysis.features.multiVersion.description') }}</p>
          </article>
          <article class="feature-card">
            <div class="feature-icon icon-green"><i class="pi pi-database"></i></div>
            <h3>{{ t('alertLogAnalysis.features.knowledge.title') }}</h3>
            <p>{{ t('alertLogAnalysis.features.knowledge.description') }}</p>
          </article>
          <article class="feature-card">
            <div class="feature-icon icon-orange"><i class="pi pi-bolt"></i></div>
            <h3>{{ t('alertLogAnalysis.features.grouping.title') }}</h3>
            <p>{{ t('alertLogAnalysis.features.grouping.description') }}</p>
          </article>
          <article class="feature-card">
            <div class="feature-icon icon-red"><i class="pi pi-shield"></i></div>
            <h3>{{ t('alertLogAnalysis.features.onPremise.title') }}</h3>
            <p>{{ t('alertLogAnalysis.features.onPremise.description') }}</p>
          </article>
        </div>
      </div>

      <div class="guide-card">
        <button type="button" class="guide-toggle" :aria-expanded="guideOpen" @click="guideOpen = !guideOpen">
          <div class="guide-left">
            <div class="guide-icon"><i class="pi pi-file-search"></i></div>
            <div class="guide-text">
              <h2>{{ t('alertLogAnalysis.guide.title') }}</h2>
              <p>{{ t('alertLogAnalysis.guide.subtitle') }}</p>
            </div>
          </div>
          <i class="pi" :class="guideOpen ? 'pi-chevron-up' : 'pi-chevron-down'"></i>
        </button>
        <div v-if="guideOpen" class="guide-body">
          <p>{{ t('alertLogAnalysis.guide.body') }}</p>
          <code class="guide-path">SELECT value FROM v$diag_info WHERE name = 'Diag Trace';</code>
        </div>
      </div>

      <div class="cta-card">
        <h2>{{ t('alertLogAnalysis.cta.title') }}</h2>
        <p>{{ t('alertLogAnalysis.cta.description') }}</p>
        <button type="button" class="btn-primary btn-lg" @click="openPicker">
          <i class="pi pi-upload"></i>
          <span>{{ t('alertLogAnalysis.cta.button') }}</span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.alertlog-page { min-height:100%; background: linear-gradient(180deg,#fff7ed 0%,#ffffff 35%,#f9fafb 100%); }
.page-container { max-width: 72rem; margin:0 auto; padding: 2rem 1.5rem 3rem; }
.hero { text-align:center; margin-bottom:2rem; }
.hero h1 { margin:0 0 1rem; font-size: clamp(2rem, 1.5rem + 2vw, 3rem); font-weight:800; line-height:1.1; }
.gradient-text { background: linear-gradient(90deg,#dc2626,#ea580c); -webkit-background-clip:text; background-clip:text; color:transparent; }
.hero-sub { margin:0 0 1rem; font-size: clamp(1.1rem,1rem + .5vw,1.5rem); color:#374151; font-weight:500; }
.hero-desc { margin:0 auto; max-width:48rem; color:#4b5563; font-size:1rem; line-height:1.6; }
.upload-card { background:#fff; border:2px dashed #fdba74; border-radius:1rem; padding:2.5rem 1.5rem; text-align:center; box-shadow:0 4px 20px rgba(234,88,12,.06); margin-bottom:2rem; }
.upload-icon { width:72px; height:72px; margin:0 auto 1rem; border-radius:1rem; background:linear-gradient(135deg,#fff7ed,#ffedd5); color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:2rem; }
.upload-card h2 { margin:0 0 .5rem; font-size:1.75rem; font-weight:700; color:#111827; }
.upload-formats { margin:0 0 1.25rem; color:#4b5563; }
.btn-primary { display:inline-flex; align-items:center; gap:.5rem; padding:.75rem 1.25rem; border:0; border-radius:.5rem; background:linear-gradient(90deg,#dc2626,#ea580c); color:#fff; font-weight:600; font-size:.95rem; cursor:pointer; box-shadow:0 8px 20px rgba(234,88,12,.25); transition:all .2s; }
.btn-primary:hover { filter:brightness(.97); transform:translateY(-1px); box-shadow:0 12px 24px rgba(234,88,12,.3); }
.btn-lg { padding:.85rem 2rem; font-size:1.05rem; }
.privacy-note { margin-top:1.25rem; display:inline-flex; align-items:center; gap:.5rem; color:#15803d; font-size:.875rem; background:#f0fdf4; border:1px solid #bbf7d0; padding:.5rem .75rem; border-radius:.5rem; }
.why-section { margin-bottom:1.5rem; }
.why-title { margin:0 0 2rem; text-align:center; font-size:clamp(1.75rem,1.4rem + 1vw,2rem); font-weight:700; color:#111827; }
.features-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:1.25rem; }
.feature-card { background:#fff; border:1px solid #e5e7eb; border-radius:.75rem; padding:1.5rem; text-align:center; box-shadow:0 1px 2px rgba(0,0,0,.04); transition:all .25s; }
.feature-card:hover { box-shadow:0 10px 25px rgba(0,0,0,.08); transform:translateY(-2px); }
.feature-icon { width:64px; height:64px; margin:0 auto 1rem; border-radius:.75rem; color:#fff; display:flex; align-items:center; justify-content:center; font-size:1.7rem; box-shadow:0 4px 10px rgba(0,0,0,.08); }
.icon-blue { background:linear-gradient(135deg,#3b82f6,#2563eb); }
.icon-green { background:linear-gradient(135deg,#22c55e,#16a34a); }
.icon-orange { background:linear-gradient(135deg,#f97316,#ea580c); }
.icon-red { background:linear-gradient(135deg,#ef4444,#dc2626); }
.feature-card h3 { margin:0 0 .75rem; font-size:1.05rem; font-weight:700; color:#111827; }
.feature-card p { margin:0; font-size:.875rem; color:#4b5563; line-height:1.6; }
.guide-card { background:#fff; border:1px solid #e5e7eb; border-radius:.75rem; margin-bottom:1.5rem; overflow:hidden; }
.guide-toggle { width:100%; display:flex; align-items:center; justify-content:space-between; gap:1rem; padding:1rem 1.25rem; background:transparent; border:0; cursor:pointer; text-align:left; color:#6b7280; }
.guide-toggle:hover { background:#fffaf5; }
.guide-left { display:flex; align-items:center; gap:.75rem; }
.guide-icon { width:40px; height:40px; border-radius:.5rem; background:#fff7ed; color:#ea580c; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0; }
.guide-text h2 { margin:0; font-size:1.15rem; font-weight:700; color:#111827; }
.guide-text p { margin:.15rem 0 0; font-size:.875rem; color:#4b5563; }
.guide-body { padding:0 1.25rem 1.25rem; color:#4b5563; font-size:.875rem; }
.guide-body p { margin:0 0 .75rem; }
.guide-path { display:block; padding:.75rem; background:#f9fafb; border:1px solid #e5e7eb; border-radius:.375rem; font-size:.78rem; color:#374151; overflow:auto; }
.cta-card { background:linear-gradient(135deg,#fff7ed,#fff1f2); border:1px solid #fecaca; border-radius:.75rem; padding:2rem 1.5rem; text-align:center; max-width:48rem; margin:0 auto; }
.cta-card h2 { margin:0 0 .75rem; font-size:1.75rem; font-weight:700; color:#111827; }
.cta-card p { margin:0 0 1.25rem; color:#4b5563; }
.sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
@media (max-width: 1100px) { .features-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width: 640px) { .features-grid { grid-template-columns:1fr; } .page-container { padding:1.25rem 1rem 2rem; } .upload-card { padding:1.75rem 1rem; } .upload-card h2 { font-size:1.4rem; } }

</style>
