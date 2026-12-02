<script setup>
import { ref } from 'vue';

const apiStatus = ref('Checking API…');

fetch('/api/health')
  .then(async (response) => {
    if (!response.ok) throw new Error('API unavailable');
    const result = await response.json();
    apiStatus.value = result.database === 'connected'
      ? 'API and database connected'
      : 'API online · database not connected';
  })
  .catch(() => {
    apiStatus.value = 'Waiting for backend connection';
  });
</script>

<template>
  <main class="app-shell">
    <header class="topbar">
      <a class="brand" href="/" aria-label="Aurora Notes home">
        <span class="brand-mark" aria-hidden="true">✦</span>
        <span class="brand-copy">
          <strong>Aurora Notes</strong>
          <small>A LITTLE SPACE FOR BIG IDEAS</small>
        </span>
      </a>
      <span class="connection-status">
        <span class="status-dot"></span>
        {{ apiStatus }}
      </span>
    </header>

    <section class="setup-card">
      <span class="eyebrow">PROJECT INITIALIZED</span>
      <h1>Aurora Notes</h1>
      <p>
        The Vue application shell is ready. The approved notes workspace,
        tag management, REST API and persistent MySQL storage will be
        connected in the next implementation blocks.
      </p>
    </section>
  </main>
</template>
