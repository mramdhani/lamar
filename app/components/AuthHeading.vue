<script setup lang="ts">
defineProps<{
  eyebrow: string;
  title: string;
  description?: string;
}>();
</script>

<template>
  <div class="mb-8">
    <p class="eyebrow rise" style="--i: 0">{{ eyebrow }}</p>
    <h1
      class="rise mt-2 text-2xl font-semibold tracking-tight text-highlighted sm:text-[28px]"
      style="--i: 1"
    >
      {{ title }}
    </h1>
    <p
      v-if="description || $slots.default"
      class="rise mt-2 text-sm leading-relaxed text-muted"
      style="--i: 2"
    >
      <slot>{{ description }}</slot>
    </p>
  </div>
</template>
