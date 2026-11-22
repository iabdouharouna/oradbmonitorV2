<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <section class="not-found">
    <div class="placeholder-card">
      <h1>404</h1>
      <p>Page introuvable / Not found.</p>
      <RouterLink class="back-link" :to="{ name: 'supervision' }">Retour à Supervision</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.not-found {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 1rem;
}
h1 {
  margin: 0 0 0.25rem;
}
p {
  margin: 0 0 0.75rem;
  color: var(--oradbmon-text-muted);
}
.back-link {
  color: #c2410c;
  font-weight: 600;
}
</style>
