<template>
  <q-layout view="hHh lpR fFf" class="starmap-layout">
    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
// Full-bleed viewport layout for 3D Star Map Navigation
</script>

<style scoped lang="scss">
.starmap-layout {
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background: #050914;
}
</style>
