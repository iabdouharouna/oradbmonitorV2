<script setup lang="ts">
import { computed, ref } from 'vue'
import helpData from '@/data/supervisionHelp.json'
const props = defineProps<{ domain: string; title: string; subtitle?: string }>()
const modules = computed(() => (helpData as any)[props.domain] || [])
const open = ref<number[]>([0])
function toggle(i:number){ const idx=open.value.indexOf(i); if(idx>=0) open.value.splice(idx,1); else open.value.push(i) }
function expandAll(){ open.value = modules.value.map((_:any,i:number)=>i) }
function collapseAll(){ open.value = [] }
</script>
<template>
  <article class="content-card">
    <div class="card-head row">
      <div><h3>{{ title }}</h3><p>{{ subtitle || `Guide complet • ${modules.length} modules • Du débutant à l'expert` }}</p></div>
      <div class="head-actions"><button class="ghost-btn sm" @click="expandAll">Tout ouvrir</button><button class="ghost-btn sm" @click="collapseAll">Tout fermer</button></div>
    </div>
    <div class="guide-toc"><div class="toc-title">Sommaire - Cliquez pour naviguer</div><div class="toc-grid"><a v-for="(m,i) in modules" :key="i" class="toc-item" href="#" @click.prevent="open.includes(i)?null:open.push(i); $el?.ownerDocument?.getElementById(`mod-${domain}-${i}`)?.scrollIntoView({behavior:'smooth',block:'start'})"><span>{{i+1}}</span>{{m.title.replace(/^\d+\.\s*/,'')}}</a></div></div>
    <div class="modules">
      <section v-for="(m,i) in modules" :key="i" class="gsec" :id="`mod-${domain}-${i}`">
        <button class="gsec-head" type="button" @click="toggle(i)">
          <span class="gnum">{{i+1}}</span><h4>{{m.title.replace(/^\d+\.\s*/,'')}}</h4><span class="glevel" :class="i<3?'beg':i<8?'int':'exp'">{{i<3?'Débutant':i<8?'Intermédiaire':'Expert'}}</span><i class="pi" :class="open.includes(i)?'pi-chevron-up':'pi-chevron-down'"></i>
        </button>
        <div v-if="open.includes(i)" class="gbody"><pre v-if="m.body.includes('```')" class="gpre">{{ m.body.replace(/```sql\n?/g,'').replace(/```/g,'') }}</pre><div v-else class="gtext">{{ m.body }}</div></div>
      </section>
    </div>
  </article>
</template>
<style scoped>
.content-card{background:#fff;border:1px solid #e5e7eb;border-radius:.625rem;box-shadow:0 1px 2px rgba(15,23,42,.03);padding:1.5rem}
.card-head{margin-bottom:1rem}.card-head.row{display:flex;justify-content:space-between;gap:1rem;align-items:flex-start}.card-head h3{margin:0;font-size:1.2rem;color:#111827}.card-head p{margin:.35rem 0 0;color:#6b7280;font-size:.84rem}
.head-actions{display:flex;gap:.5rem}.ghost-btn{display:inline-flex;align-items:center;gap:.5rem;height:34px;padding:0 .75rem;border:1px solid #d1d5db;background:#fff;color:#374151;border-radius:.5rem;font-size:.82rem;font-weight:600;cursor:pointer}
.guide-toc{background:#f8fafc;border:1px solid #e5e7eb;border-radius:.65rem;padding:1rem;margin-bottom:1.25rem}.toc-title{font-size:.84rem;font-weight:700;color:#475569;margin-bottom:.75rem}.toc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}.toc-item{display:flex;align-items:center;gap:.5rem;padding:.55rem .65rem;border-radius:.45rem;color:#334155;text-decoration:none;font-size:.82rem;background:#fff;border:1px solid #e5e7eb}.toc-item span{width:22px;height:22px;border-radius:999px;background:#fff7ed;color:#ea580c;font-size:.72rem;font-weight:800;display:grid;place-items:center;flex-shrink:0}
.modules{display:flex;flex-direction:column;gap:.75rem}.gsec{border:1px solid #e5e7eb;border-radius:.65rem;overflow:hidden}.gsec-head{width:100%;display:flex;align-items:center;gap:.65rem;padding:.9rem 1rem;background:#f9fafb;border:0;border-bottom:1px solid #e5e7eb;cursor:pointer;text-align:left}.gnum{width:28px;height:28px;border-radius:999px;background:#ea580c;color:#fff;font-size:.8rem;font-weight:800;display:grid;place-items:center;flex-shrink:0}.gsec-head h4{margin:0;font-size:1rem;color:#1f2937;flex:1}.glevel{font-size:.68rem;font-weight:700;padding:.2rem .55rem;border-radius:999px}.glevel.beg{background:#ecfdf5;color:#15803d}.glevel.int{background:#eff6ff;color:#2563eb}.glevel.exp{background:#f5f3ff;color:#7c3aed}.gsec-head .pi{color:#6b7280}
.gbody{padding:1rem}.gtext{white-space:pre-wrap;font-size:.86rem;color:#4b5563;line-height:1.7}.gpre{margin:0;white-space:pre-wrap;font-size:.78rem;color:#334155;line-height:1.65;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:#f8fafc;padding:1rem;border-radius:.5rem;overflow:auto}
@media (max-width:900px){.toc-grid{grid-template-columns:1fr}.card-head.row{flex-direction:column}}
</style>
