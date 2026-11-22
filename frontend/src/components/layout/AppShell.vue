<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import AppHeader from '@/components/layout/AppHeader.vue'
import AppSidebar from '@/components/layout/AppSidebar.vue'

const props = withDefaults(
  defineProps<{
    showHeader?: boolean
    showSidebar?: boolean
  }>(),
  {
    showHeader: true,
    showSidebar: true
  }
)

const sidebarOpen = ref(false)
const route = useRoute()

const shellClasses = computed(() => ({
  'sidebar-open': sidebarOpen.value,
  'full-bleed': route.meta.fullBleed === true
}))

function toggleSidebar(): void {
  sidebarOpen.value = !sidebarOpen.value
}

function closeSidebar(): void {
  sidebarOpen.value = false
}

watch(
  () => route.fullPath,
  () => {
    sidebarOpen.value = false
  }
)
</script>

<template>
  <div class="app-shell" :class="shellClasses">
    <AppSidebar v-if="props.showSidebar" :mobile-open="sidebarOpen" @close="closeSidebar" />
    <div v-if="props.showSidebar && sidebarOpen" class="sidebar-backdrop" aria-hidden="true" @click="closeSidebar"></div>

    <div class="app-main-wrap">
      <AppHeader v-if="props.showHeader" :sidebar-open="sidebarOpen" @toggle-sidebar="toggleSidebar" />
      <main class="app-content" :class="{ 'app-content-full': $route.meta.fullBleed }" role="main">
        <div class="app-content-inner" :class="{ 'app-content-inner-full': $route.meta.fullBleed }">
          <slot />
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  background: var(--oradbmon-bg);
  color: var(--oradbmon-text);
}
.app-shell.full-bleed {
  height: 100vh;
  overflow: hidden;
}
.app-main-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.app-shell.full-bleed .app-main-wrap {
  min-height: 0;
  overflow: hidden;
}
.app-content {
  flex: 1;
  padding: 1rem 1.25rem 1.5rem;
}
.app-content-inner {
  max-width: var(--oradbmon-content-max-width);
  margin: 0 auto;
  width: 100%;
}
.app-content.app-content-full {
  padding: 0;
  overflow: hidden;
}
.app-content-inner.app-content-inner-full {
  max-width: none;
  margin: 0;
  height: 100%;
  min-height: 0;
}
.sidebar-backdrop {
  display: none;
}

@media (max-width: 1023px) {
  .sidebar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(17, 24, 39, 0.45);
    z-index: 30;
  }
}
@media (max-width: 768px) {
  .app-content { padding: 0.875rem; }
}
@media (min-width: 1440px) {
  .app-content { padding: 1.25rem 2rem 2rem; }
}
</style>
