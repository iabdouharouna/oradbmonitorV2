<script setup lang="ts">
import { computed, ref } from 'vue'
import { HELP_GUIDE_HTML, HELP_META, HELP_SECTION_HTML, type HelpGuideDomain } from './helpGuideContent'

// Static 12-module guides ported from the UI_maquette/* series (see
// tools/port_aide_guides.py). Section colors / levels / icons mirror Deynao's
// help metadata (bundle `at`).
interface GuideSection {
  id: string
  num: number
  title: string
  level: 'Débutant' | 'Intermédiaire' | 'Expert'
  color: string
  icon: string
}

const props = defineProps<{
  /** Guide domain — the Capacité tab passes `capacity`. */
  domain?: HelpGuideDomain
  /** Banner title; defaults to the performance guide title. */
  title?: string
}>()

const DEFAULT_TITLE = 'Guide de Performance Oracle'

// Per-section color/icon grid (Deynao help metadata, shared by every guide).
const SID_STYLE: Record<string, { color: string; icon: string }> = {
  glossary: { color: 'indigo', icon: 'pi-book' },
  what: { color: 'blue', icon: 'pi-info-circle' },
  why: { color: 'red', icon: 'pi-shield' },
  architecture: { color: 'blue', icon: 'pi-server' },
  best_practices: { color: 'green', icon: 'pi-star' },
  commands: { color: 'purple', icon: 'pi-bolt' },
  strategies: { color: 'teal', icon: 'pi-chart-bar' },
  emergency: { color: 'red', icon: 'pi-exclamation-triangle' },
  urgencies: { color: 'red', icon: 'pi-exclamation-triangle' },
  incident: { color: 'red', icon: 'pi-exclamation-triangle' },
  decision_tree: { color: 'green', icon: 'pi-sitemap' },
  sql_verification: { color: 'blue', icon: 'pi-search' },
  verify: { color: 'blue', icon: 'pi-search' },
  investigate: { color: 'purple', icon: 'pi-search' },
  coverage: { color: 'blue', icon: 'pi-check-circle' },
  checklist: { color: 'emerald', icon: 'pi-clipboard' },
  faq: { color: 'amber', icon: 'pi-question-circle' },
  types: { color: 'blue', icon: 'pi-layer' },
  health: { color: 'green', icon: 'pi-heart' },
  verification: { color: 'blue', icon: 'pi-search' }
}

// Metadata for the two guides ported before HELP_META existed.
const LEGACY_META: Partial<Record<HelpGuideDomain, Array<{ id: string; title: string; level: string }>>> = {
  performance: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: "Qu'est-ce que la Performance Oracle ?", level: 'Débutant' },
    { id: 'why', title: 'Pourquoi la Performance est Critique', level: 'Débutant' },
    { id: 'architecture', title: 'Architecture Mémoire Oracle', level: 'Intermédiaire' },
    { id: 'best_practices', title: 'Meilleures Pratiques', level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies de Dimensionnement', level: 'Intermédiaire' },
    { id: 'emergency', title: "Scénarios d'Urgence", level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données oradbmon', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes', level: 'Débutant' }
  ],
  capacity: [
    { id: 'glossary', title: 'Glossaire Rapide', level: 'Débutant' },
    { id: 'what', title: "Qu'est-ce que la Gestion de l'Espace Oracle ?", level: 'Débutant' },
    { id: 'why', title: "Pourquoi la Gestion de l'Espace est Critique", level: 'Débutant' },
    { id: 'architecture', title: 'Architecture Détaillée du Stockage Oracle', level: 'Intermédiaire' },
    { id: 'best_practices', title: "Meilleures Pratiques de Gestion de l'Espace", level: 'Intermédiaire' },
    { id: 'commands', title: 'Commandes SQL Essentielles', level: 'Expert' },
    { id: 'strategies', title: 'Stratégies de Dimensionnement', level: 'Intermédiaire' },
    { id: 'emergency', title: "Scénarios d'Urgence", level: 'Expert' },
    { id: 'decision_tree', title: 'Arbre de Décision : Faut-il Activer AUTOEXTEND ?', level: 'Intermédiaire' },
    { id: 'sql_verification', title: 'Vérifier les Données Affichées', level: 'Expert' },
    { id: 'checklist', title: 'Checklist de Maintenance', level: 'Débutant' },
    { id: 'faq', title: 'Questions Fréquentes (FAQ)', level: 'Débutant' }
  ]
}

const domain = computed<HelpGuideDomain>(() => props.domain ?? 'performance')

const sections = computed<GuideSection[]>(() => {
  const raw = (HELP_META as Record<string, Array<{ id: string; title: string; level: string }>>)[domain.value]
    ?? LEGACY_META[domain.value]
    ?? null
  if (!raw) {
    // Ultimate fallback: performance metadata (content falls back too).
    const fb = LEGACY_META.performance ?? []
    return fb.map((s, i) => ({
      id: s.id, num: i + 1, title: s.title,
      level: s.level as GuideSection['level'],
      color: SID_STYLE[s.id]?.color ?? 'blue',
      icon: SID_STYLE[s.id]?.icon ?? 'pi-info-circle'
    }))
  }
  return raw.map((s, i) => ({
    id: s.id,
    num: i + 1,
    title: s.title,
    level: s.level as GuideSection['level'],
    color: SID_STYLE[s.id]?.color ?? 'blue',
    icon: SID_STYLE[s.id]?.icon ?? 'pi-info-circle'
  }))
})
// Contract: the banner shows the `title` prop when provided, else the current default.
const bannerTitle = computed(() => props.title ?? DEFAULT_TITLE)

const openSections = ref<Set<string>>(new Set(sections.value.map((s) => s.id)))
const openCount = computed(() => openSections.value.size)
const allOpen = computed(() => openCount.value === sections.value.length)

function isOpen(id: string): boolean {
  return openSections.value.has(id)
}
function toggle(id: string): void {
  const next = new Set(openSections.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  openSections.value = next
}
function toggleAll(): void {
  openSections.value = allOpen.value ? new Set() : new Set(sections.value.map((s) => s.id))
}
// Deynao behavior: TOC click toggles the section, then smooth-scrolls to it.
function tocGo(id: string): void {
  toggle(id)
  setTimeout(() => {
    document.getElementById(`help-section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, 100)
}
function levelTone(level: string): string {
  return level.includes('Expert') ? 'exp' : level.includes('Intermédiaire') ? 'int' : 'beg'
}
function htmlFor(id: string): string {
  // Domain-specific HTML first, then the performance port (fallback for domains
  // whose content has not been ported yet — see HELP_GUIDE_HTML).
  return HELP_GUIDE_HTML[domain.value]?.[id] ?? HELP_SECTION_HTML[id] ?? ''
}

// Content is rendered with v-html (static repository text only); copy buttons
// are wired through delegation because they carry no Vue handlers.
async function onBodyClick(event: MouseEvent): Promise<void> {
  const btn = (event.target as HTMLElement).closest('.sql-copy') as HTMLElement | null
  if (!btn) return
  const pre = btn.parentElement?.nextElementSibling
  const text = pre?.textContent?.trim() ?? ''
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    btn.classList.add('copied')
    setTimeout(() => btn.classList.remove('copied'), 1200)
  } catch {
    /* clipboard unavailable — script stays visible in the block */
  }
}
</script>

<template>
  <div class="help-guide">
    <div class="guide-banner">
      <div class="guide-banner-icon"><i class="pi pi-book" aria-hidden="true"></i></div>
      <div class="guide-banner-text">
        <h2>{{ bannerTitle }}</h2>
        <p>Guide complet • 12 modules • Du débutant à l'expert</p>
      </div>
      <div class="guide-banner-actions">
        <span class="guide-count">{{ openCount }}/{{ sections.length }} sections ouvertes</span>
        <button type="button" class="guide-toggle-all" @click="toggleAll">
          <i class="pi" :class="allOpen ? 'pi-chevron-up' : 'pi-chevron-down'" aria-hidden="true"></i>
          {{ allOpen ? 'Tout fermer' : 'Tout ouvrir' }}
        </button>
      </div>
    </div>

    <div class="guide-toc-card">
      <div class="guide-toc-head"><i class="pi pi-list" aria-hidden="true"></i><span>Sommaire - Cliquez pour naviguer</span></div>
      <div class="toc-grid">
        <button
          v-for="s in sections"
          :key="s.id"
          type="button"
          class="toc-btn"
          :class="{ open: isOpen(s.id) }"
          @click="tocGo(s.id)"
        >
          <span class="toc-num" :class="{ open: isOpen(s.id) }">{{ s.num }}</span>
          <i class="pi toc-ico" :class="s.icon" aria-hidden="true"></i>
          <span class="toc-label">{{ s.title }}</span>
        </button>
      </div>
    </div>

    <div class="guide-sections">
      <section
        v-for="s in sections"
        :id="`help-section-${s.id}`"
        :key="s.id"
        class="gsec"
        :class="[s.color, { open: isOpen(s.id) }]"
      >
        <button type="button" class="gsec-head" @click="toggle(s.id)">
          <span class="gnum" :class="levelTone(s.level)">{{ s.num }}</span>
          <i class="pi sec-ico" :class="s.icon" aria-hidden="true"></i>
          <span class="gsec-title">{{ s.title }}</span>
          <span class="glevel" :class="levelTone(s.level)">{{ s.level }}</span>
          <i class="pi pi-chevron-down gsec-chev" :class="{ open: isOpen(s.id) }" aria-hidden="true"></i>
        </button>
        <div v-show="isOpen(s.id)" class="gbody" @click="onBodyClick" v-html="htmlFor(s.id)"></div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.help-guide{display:flex;flex-direction:column;gap:1.5rem}

/* Header banner (blue border card) */
.guide-banner{display:flex;align-items:center;gap:1rem;padding:1rem;background:#fff;border:2px solid #93c5fd;border-radius:.75rem;box-shadow:0 1px 3px rgba(0,0,0,.06);flex-wrap:wrap}
.guide-banner-icon{display:flex;align-items:center;justify-content:center;padding:.5rem;background:#2563eb;border-radius:.5rem;color:#fff;font-size:1.25rem}
.guide-banner-text h2{margin:0;font-size:1.25rem;font-weight:700;color:#111827}
.guide-banner-text p{margin:.25rem 0 0;font-size:.875rem;color:#1d4ed8}
.guide-banner-actions{margin-left:auto;display:flex;align-items:center;gap:.75rem;flex-wrap:wrap}
.guide-count{display:inline-flex;align-items:center;padding:.125rem .5rem;border:1px solid #86efac;border-radius:.375rem;background:#f0fdf4;font-size:.75rem;font-weight:600;color:#15803d}
.guide-toggle-all{display:inline-flex;align-items:center;gap:.35rem;padding:.375rem .75rem;border:1px solid #fdba74;border-radius:.375rem;background:#fff7ed;font-size:.8125rem;font-weight:500;color:#c2410c;cursor:pointer;transition:background-color .15s}
.guide-toggle-all:hover{background:#ffedd5}

/* Table of contents */
.guide-toc-card{background:#fff;border:2px solid #e5e7eb;border-radius:.75rem;box-shadow:0 1px 3px rgba(0,0,0,.06);overflow:hidden}
.guide-toc-head{display:flex;align-items:center;gap:.5rem;padding:1rem 1rem .75rem;font-size:.875rem;font-weight:600;color:#374151;border-bottom:1px solid #f3f4f6}
.guide-toc-head i{color:#6b7280}
.toc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.75rem;padding:1rem}
.toc-btn{display:flex;align-items:center;gap:.5rem;padding:.625rem;border-radius:.5rem;text-align:left;font-size:.875rem;cursor:pointer;transition:all .15s;background:#f9fafb;border:1px solid #e5e7eb;color:#374151}
.toc-btn:hover{background:#fff7ed;border-color:#fdba74}
.toc-btn.open{background:#fff7ed;border:2px solid #fdba74;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.toc-num{display:flex;align-items:center;justify-content:center;width:1.5rem;height:1.5rem;border-radius:999px;background:#6b7280;color:#fff;font-size:.75rem;font-weight:700;flex-shrink:0}
.toc-num.open{background:#f97316}
.toc-ico{color:#ea580c;flex-shrink:0}
.toc-btn.open .toc-label{color:#9a3412;font-weight:600}
.toc-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Sections */
.guide-sections{display:flex;flex-direction:column;gap:.75rem}
.gsec{border:2px solid #e5e7eb;border-radius:.75rem;background:#fff;overflow:hidden;transition:border-color .15s,box-shadow .15s}
.gsec.open{box-shadow:0 1px 3px rgba(0,0,0,.08)}
.gsec-head{display:flex;align-items:center;gap:.75rem;width:100%;padding:1rem;border:0;background:#f9fafb;cursor:pointer;text-align:left;transition:background .15s}
.gsec-head:hover{background:#f3f4f6}
.gnum{display:flex;align-items:center;justify-content:center;width:1.75rem;height:1.75rem;border-radius:999px;color:#fff;font-size:.875rem;font-weight:700;flex-shrink:0}
.gnum.beg{background:#16a34a}
.gnum.int{background:#f97316}
.gnum.exp{background:#dc2626}
.sec-ico{font-size:1.125rem;flex-shrink:0}
.gsec-title{flex:1;min-width:0;font-size:1.0625rem;font-weight:600;color:#374151;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.glevel{display:inline-flex;align-items:center;padding:.125rem .5rem;border:1px solid;border-radius:.375rem;font-size:.75rem;font-weight:600;white-space:nowrap;flex-shrink:0}
.glevel.beg{background:#f0fdf4;border-color:#86efac;color:#15803d}
.glevel.int{background:#fff7ed;border-color:#fdba74;color:#c2410c}
.glevel.exp{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
.gsec-chev{color:#9ca3af;transition:transform .15s;flex-shrink:0}
.gsec-chev.open{transform:rotate(180deg)}
.gbody{padding:1rem;border-top:1px solid #f3f4f6}

/* Open state: per-section color theme (Deynao Ue map) */
.gsec.open.indigo{border-color:#a5b4fc}
.gsec.open.indigo .gsec-head{background:linear-gradient(to bottom right,#eef2ff,#faf5ff)}
.gsec.open.indigo .sec-ico{color:#4f46e5}
.gsec.open.indigo .gsec-title{color:#312e81}
.gsec.open.blue{border-color:#93c5fd}
.gsec.open.blue .gsec-head{background:linear-gradient(to bottom right,#eff6ff,#ecfeff)}
.gsec.open.blue .sec-ico{color:#2563eb}
.gsec.open.blue .gsec-title{color:#1e3a8a}
.gsec.open.red{border-color:#fca5a5}
.gsec.open.red .gsec-head{background:linear-gradient(to bottom right,#fef2f2,#ffedd5)}
.gsec.open.red .sec-ico{color:#dc2626}
.gsec.open.red .gsec-title{color:#7f1d1d}
.gsec.open.green{border-color:#86efac}
.gsec.open.green .gsec-head{background:linear-gradient(to bottom right,#f0fdf4,#ecfdf5)}
.gsec.open.green .sec-ico{color:#16a34a}
.gsec.open.green .gsec-title{color:#14532d}
.gsec.open.purple{border-color:#d8b4fe}
.gsec.open.purple .gsec-head{background:linear-gradient(to bottom right,#faf5ff,#fdf2f8)}
.gsec.open.purple .sec-ico{color:#9333ea}
.gsec.open.purple .gsec-title{color:#581c87}
.gsec.open.teal{border-color:#5eead4}
.gsec.open.teal .gsec-head{background:linear-gradient(to bottom right,#f0fdfa,#ecfeff)}
.gsec.open.teal .sec-ico{color:#0d9488}
.gsec.open.teal .gsec-title{color:#134e4a}
.gsec.open.emerald{border-color:#6ee7b7}
.gsec.open.emerald .gsec-head{background:linear-gradient(to bottom right,#ecfdf5,#f0fdf4)}
.gsec.open.emerald .sec-ico{color:#059669}
.gsec.open.emerald .gsec-title{color:#064e3b}
.gsec.open.amber{border-color:#fcd34d}
.gsec.open.amber .gsec-head{background:linear-gradient(to bottom right,#fffbeb,#fef9c3)}
.gsec.open.amber .sec-ico{color:#d97706}
.gsec.open.amber .gsec-title{color:#78350f}

@media (max-width:768px){
  .toc-grid{grid-template-columns:1fr}
  .guide-banner-actions{margin-left:0}
}
</style>

<style>
/* Content primitives — UNSCOPED on purpose: the guide body is injected with
   v-html, whose nodes never receive the component scope attribute, so scoped
   CSS cannot match them. Class names are unique to this guide (verified). */
/* Ported content primitives */
.gh4{margin:1.25rem 0 .75rem;font-size:1rem;font-weight:700;color:#1f2937}
.gh4:first-child{margin-top:0}
.gh4 .pi{margin-right:.4rem;font-size:.9375rem}
.gh4.c-purple{color:#6b21a8}
.gh4.c-blue{color:#1e40af}
.gh4.c-green{color:#166534}
.gh4.c-orange{color:#9a3412}
.gh4.c-emerald{color:#065f46}
.gh5{margin:.875rem 0 .5rem;font-size:.875rem;font-weight:600;color:#111827}
.gp{margin:.35rem 0;font-size:.875rem;color:#4b5563;line-height:1.6}
.gp.note{font-size:.75rem;color:#9ca3af;font-style:italic}
.gp.strong{font-weight:600;color:#111827}
.gp.c-blue{color:#1e40af}
.gp.c-orange{color:#9a3412}
.gp.c-green{color:#166534}
.gp.c-teal{color:#115e59}
.gstrong{font-weight:600;color:#111827}
.glist{margin:.5rem 0;padding-left:1.15rem;font-size:.875rem;color:#4b5563;line-height:1.7}
.glist li{margin:.25rem 0}

/* Vertical rhythm — ported from the maquette's space-y-* wrappers */
.sy1 > * + *{margin-top:.25rem}
.sy2 > * + *{margin-top:.5rem}
.sy3 > * + *{margin-top:.75rem}
.sy4 > * + *{margin-top:1rem}
.sy6 > * + *{margin-top:1.5rem}
.mb1{margin-bottom:.25rem}.mb2{margin-bottom:.5rem}.mb3{margin-bottom:.75rem}.mb4{margin-bottom:1rem}
.mt1{margin-top:.25rem}.mt2{margin-top:.5rem}.mt3{margin-top:.75rem}.mt4{margin-top:1rem}
.gbody > * + *{margin-top:1rem}

/* SQL blocks: light title + dark pre + floating copy (maquette pattern) */
.sql-block{margin:.625rem 0}
.sql-h5{margin:.875rem 0 .5rem;font-size:.875rem;font-weight:600;color:#111827}
.sql-block:first-child > .sql-h5,.sql-h5:first-child{margin-top:0}
.sql-pre-wrap{position:relative;border-radius:.5rem;overflow:hidden}
.sql-pre-wrap pre{margin:0;padding:.75rem 3.25rem .75rem .75rem;background:#1e293b;color:#e2e8f0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.6875rem;line-height:1.625;white-space:pre-wrap;word-break:break-word;overflow-x:auto}
.sql-copy{position:absolute;top:.5rem;right:.5rem;display:flex;align-items:center;justify-content:center;width:1.5rem;height:1.5rem;appearance:none;border:1px solid #475569;border-radius:.375rem;background:#334155;color:#cbd5e1;font-size:.6875rem;cursor:pointer;transition:all .15s}
.sql-copy:hover{background:#475569;color:#f1f5f5}
.sql-copy.copied{background:#14532d;border-color:#166534;color:#4ade80}
.gpre-wrap .sql-block{margin:.75rem 0}
.gpre-wrap .sql-pre-wrap pre{padding:1rem;background:#f9fafb;color:#374151;border:1px solid #e5e7eb;font-size:.75rem;line-height:1.6}

/* Glossary */
.glossary-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
.gterm-card{padding:.75rem;background:#fff;border:1px solid #c7d2fe;border-radius:.5rem;transition:box-shadow .15s}
.gterm-card:hover{box-shadow:0 2px 6px rgba(0,0,0,.08)}
.gterm-t{margin:0 0 .5rem;font-size:.875rem;font-weight:700;color:#3730a3}
.gterm-d{margin:0;font-size:.75rem;color:#374151;line-height:1.6}

/* Info cards (what / why) */
.ginfo{padding:1rem;border-radius:.5rem;border:1px solid}
.ginfo .gh5{margin-top:0}
.ginfo.blue{background:#eff6ff;border-color:#bfdbfe}.ginfo.blue .gh5{color:#1e3a8a}.ginfo.blue .gp{color:#1e40af}
.ginfo.green{background:#f0fdf4;border-color:#bbf7d0}.ginfo.green .gh5{color:#14532d}.ginfo.green .gp{color:#166534}
.ginfo.amber{background:#fffbeb;border-color:#fde68a}.ginfo.amber .gh5{color:#78350f}.ginfo.amber .gp{color:#92400e}
.ginfo.red{background:#fef2f2;border-color:#fecaca}.ginfo.red .gh5{color:#7f1d1d}.ginfo.red .gp{color:#991b1b}
.ginfo.orange{background:#fff7ed;border-color:#fed7aa}.ginfo.orange .gh5{color:#7c2d12}.ginfo.orange .gp{color:#9a3412}
.ginfo.yellow{background:#fefce8;border-color:#fde047}.ginfo.yellow .gh5{color:#713f12}.ginfo.yellow .gp{color:#854d0e}

/* Best practices list */
.gbp-list{margin:0;padding-left:0;list-style:none}
.gbp-item{display:flex;align-items:flex-start;gap:.75rem;padding:1rem;background:#fff;border:2px solid #86efac;border-radius:.5rem;list-style:none;margin:.75rem 0}
.gbp-item:first-child{margin-top:0}
.gbp-num{display:flex;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:999px;background:#16a34a;color:#fff;font-size:.875rem;font-weight:700;flex-shrink:0}
.gbp-t{display:block;margin-bottom:.25rem;font-size:.875rem;color:#166534}
.gbp-item .gp{color:#374151}

/* FAQ */
.faq-item{display:flex;align-items:flex-start;gap:.75rem;padding:1rem;background:#fff;border:1px solid #fde68a;border-radius:.5rem;margin:.75rem 0;transition:box-shadow .15s}
.faq-item:hover{box-shadow:0 2px 6px rgba(0,0,0,.08)}
.faq-num{display:flex;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:999px;background:#f59e0b;color:#fff;font-size:.875rem;font-weight:700;flex-shrink:0}
.faq-body{min-width:0}
.faq-q{margin:0 0 .5rem;font-size:.875rem;font-weight:600;color:#78350f}
.faq-item .gp{color:#374151}

/* Checklist */
.gcheck-grp{margin:1rem 0}
.gcheck-rows{display:flex;flex-direction:column;gap:.5rem;margin-top:.5rem}
.gcheck-row{display:flex;align-items:flex-start;gap:.75rem;padding:.5rem;border-radius:.5rem}
.gcheck-row.blue{background:#eff6ff}
.gcheck-row.orange{background:#fff7ed}
.gcheck-row.purple{background:#faf5ff}
.gcheck-row.emerald{background:#ecfdf5}
.gcheck-num{display:flex;align-items:center;justify-content:center;width:1.5rem;height:1.5rem;border-radius:999px;color:#fff;font-size:.75rem;font-weight:700;flex-shrink:0}
.gcheck-row.blue .gcheck-num{background:#3b82f6}
.gcheck-row.orange .gcheck-num{background:#f97316}
.gcheck-row.purple .gcheck-num{background:#9333ea}
.gcheck-row.emerald .gcheck-num{background:#059669}
.gcheck-row .gp{margin:0;font-size:.875rem;color:#374151}
.gcheck-tips{margin-top:.5rem}
.gcheck-tips .glist li{position:relative;padding-left:1.25rem}
.gcheck-tips .glist li::before{content:"✓";position:absolute;left:0;color:#059669;font-weight:700}

/* Strategy / emergency cards */
.gcard{padding:1rem;border-radius:.5rem;border:2px solid;margin:.75rem 0}
.gcard .gh4,.gcard .gh5{margin-top:0}
.gcard.teal{background:#f0fdfa;border-color:#99f6e4}
.gcard.teal .gh4,.gcard.teal .gh5{color:#134e4a}
.gcard.teal .gp,.gcard.teal .glist{color:#0f766e}
.gcard.red{background:#fef2f2;border-color:#fca5a5}
.gcard.red .gh4,.gcard.red .gh5{color:#7f1d1d}
.gcard.red .gp{color:#991b1b}

@media (max-width:768px){
  .glossary-grid{grid-template-columns:1fr}
}

/* ---------------------------------------------------------------------------
   Tailwind-lite pass-through — ported guide HTML (objects bundle port) keeps
   some utility classes from the Deynao markup. Scoped CSS cannot reach v-html
   nodes, and the project does not ship Tailwind: these minimal rules render
   the utilities the guide actually uses (no layout/shadow beyond the guide).
--------------------------------------------------------------------------- */
.flex{display:flex}.flex-1{flex:1;min-width:0}.shrink-0{flex-shrink:0}
.items-center{align-items:center}.items-start{align-items:flex-start}
.justify-center{justify-content:center}.justify-between{justify-content:space-between}
.flex-col{flex-direction:column}.text-left{text-align:left}.text-center{text-align:center}
.gap-1{gap:.25rem}.gap-2{gap:.5rem}.gap-3{gap:.75rem}.gap-4{gap:1rem}
.p-2{padding:.5rem}.p-3{padding:.75rem}.p-4{padding:1rem}.pt-4{padding-top:1rem}
.ml-10{margin-left:2.5rem}.mb-1{margin-bottom:.25rem}.mb-2{margin-bottom:.5rem}.mb-3{margin-bottom:.75rem}
.mt-1{margin-top:.25rem}.mt-2{margin-top:.5rem}
.space-y-1 > * + *{margin-top:.25rem}.space-y-2 > * + *{margin-top:.5rem}
.space-y-3 > * + *{margin-top:.75rem}.space-y-4 > * + *{margin-top:1rem}
.space-y-6 > * + *{margin-top:1.5rem}
.w-5{width:1.25rem}.w-6{width:1.5rem}.w-7{width:1.75rem}.w-8{width:2rem}
.h-5{height:1.25rem}.h-6{height:1.5rem}.h-7{height:1.75rem}.h-8{height:2rem}
.rounded{border-radius:.25rem}.rounded-lg{border-radius:.5rem}.rounded-full{border-radius:999px}
.border{border-width:1px}.border-2{border-width:2px}.border-t{border-top-width:1px}
.border-b{border-bottom-width:1px}
.font-medium{font-weight:500}.font-semibold{font-weight:600}.font-bold{font-weight:700}
.italic{font-style:italic}.leading-relaxed{line-height:1.625}
.text-xs{font-size:.75rem;line-height:1.5}.text-sm{font-size:.875rem;line-height:1.45}
.text-md{font-size:1rem}
.text-white{color:#fff}
.text-gray-500{color:#6b7280}.text-gray-600{color:#4b5563}.text-gray-700{color:#374151}.text-gray-900{color:#111827}
.text-green-700{color:#15803d}.text-green-800{color:#166534}.text-green-900{color:#14532d}
.text-blue-800{color:#1e40af}.text-blue-900{color:#1e3a8a}
.text-indigo-800{color:#3730a3}.text-indigo-900{color:#312e81}
.text-amber-800{color:#92400e}.text-amber-900{color:#78350f}
.text-orange-700{color:#c2410c}.text-orange-800{color:#9a3412}
.text-red-700{color:#b91c1c}.text-red-800{color:#991b1b}.text-red-900{color:#7f1d1d}
.text-yellow-800{color:#854d0e}
.bg-white{background-color:#fff}.bg-gray-50{background-color:#f9fafb}
.bg-green-50{background-color:#f0fdf4}.bg-green-600{background-color:#22c55e}
.bg-blue-50{background-color:#eff6ff}.bg-blue-500{background-color:#3b82f6}
.bg-indigo-50{background-color:#eef2ff}
.bg-amber-50{background-color:#fffbeb}.bg-amber-500{background-color:#f59e0b}
.bg-orange-50{background-color:#fff7ed}.bg-orange-500{background-color:#f97316}
.bg-purple-50{background-color:#faf5ff}.bg-purple-500{background-color:#a855f7}
.bg-red-50{background-color:#fef2f2}.bg-emerald-50{background-color:#ecfdf5}.bg-emerald-500{background-color:#10b981}
.border-indigo-200{border-color:#c7d2fe}.border-indigo-300{border-color:#a5b4fc}
.border-amber-200{border-color:#fde68a}.border-amber-300{border-color:#fcd34d}
.border-green-200{border-color:#bbf7d0}.border-green-300{border-color:#86efac}
.border-blue-200{border-color:#bfdbfe}.border-blue-300{border-color:#93c5fd}
.border-red-200{border-color:#fecaca}.border-red-300{border-color:#fca5a5}
.border-emerald-300{border-color:#6ee7b7}.border-purple-200{border-color:#e9d5ff}
.cursor-pointer{cursor:pointer}
.hover\:shadow-md:hover{box-shadow:0 4px 6px -1px rgba(0,0,0,.1),0 2px 4px -2px rgba(0,0,0,.1)}
.transition-all{transition:all .15s}.transition-shadow{transition:box-shadow .15s}.transition-colors{transition:color .15s,background-color .15s}
.relative{position:relative}.absolute{position:absolute}.hidden{display:none}
.overflow-hidden{overflow:hidden}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>
