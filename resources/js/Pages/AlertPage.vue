<script setup lang="ts">
  import Sidebar from '../Components/Navigation/Sidebar.vue';
  import HeaderMenu from '../Components/Navigation/HeaderMenu.vue';
</script>

<template>
    <div class="page-content">
      <HeaderMenu :items="[]" />
      <Sidebar :items="[]" />
      <div class="main-content">
        <h1>Alertes Page</h1>
      </div>
    </div>
  </template>
  
  <style scoped>
  </style>