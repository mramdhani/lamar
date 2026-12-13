<script setup lang="ts">
withDefaults(defineProps<{ showWordmark?: boolean }>(), {
  showWordmark: true,
});
</script>

<template>
  <NuxtLink
    to="/"
    class="group inline-flex items-center gap-2.5 text-highlighted"
    aria-label="Lamar home"
  >
    <svg
      viewBox="0 0 32 32"
      class="size-7 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="8"
        class="stroke-current opacity-25"
        stroke-width="1.5"
      />
      <path
        d="M11 8.5v15h10"
        class="stroke-current"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle
        cx="21"
        cy="11"
        r="2.5"
        class="fill-primary transition-transform duration-300 group-hover:scale-110"
        style="transform-origin: 21px 11px"
      />
    </svg>
    <span
      v-if="showWordmark"
      class="text-[15px] font-semibold tracking-tight"
    >
      Lamar
    </span>
  </NuxtLink>
</template>
