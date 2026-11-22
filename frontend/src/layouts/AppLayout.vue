<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'

import AppShell from '@/components/layout/AppShell.vue'

const route = useRoute()
const showHeader = computed(() => route.meta.hideAppHeader !== true)
const showSidebar = computed(() => route.meta.hideAppSidebar !== true)
</script>

<template>
  <AppShell :show-header="showHeader" :show-sidebar="showSidebar">
    <RouterView />
  </AppShell>
</template>
