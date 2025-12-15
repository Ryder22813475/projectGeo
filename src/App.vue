<script setup>
import PipeLayerList from './components/PipeLayerList.vue'
</script>

<template>
  <div class="main-layout">
    <header class="app-header">
      <h1>管線圖徵資料查詢</h1>
    </header>
    <main class="app-content">
      <PipeLayerList />
    </main>
  </div>
</template>

<style>
.main-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  font-family: 'Inter', sans-serif;
  background-color: #f4f7f9;
}

.app-header {
  padding: 1rem 2rem;
  background-color: #007bff;
  color: white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.app-content {
  flex-grow: 1;
  padding: 1.5rem;
  overflow: auto;
}
</style>