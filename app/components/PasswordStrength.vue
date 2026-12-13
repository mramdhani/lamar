<script setup lang="ts">
const props = defineProps<{ password: string }>();

/**
 * Lightweight client-side hint only. The server enforces the real policy
 * (length limits) and stores an Argon2id hash regardless.
 */
const score = computed(() => {
  const value = props.password;

  if (!value) return 0;

  let points = 0;

  if (value.length >= 8) points++;
  if (value.length >= 12) points++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) points++;
  if (/\d/.test(value)) points++;
  if (/[^A-Za-z0-9]/.test(value)) points++;

  return Math.min(4, Math.max(1, points - (value.length < 8 ? 1 : 0)));
});

const labels = ["", "Weak", "Fair", "Good", "Strong"];
const colors = ["", "bg-error", "bg-warning", "bg-info", "bg-success"];
</script>

<template>
  <div class="mt-2" aria-live="polite">
    <div class="grid grid-cols-4 gap-1" aria-hidden="true">
      <span
        v-for="n in 4"
        :key="n"
        class="h-1 rounded-full transition-colors duration-300"
        :class="n <= score ? colors[score] : 'bg-accented'"
      />
    </div>
    <p class="mt-1.5 flex justify-between font-mono text-[11px] text-dimmed">
      <span>{{ score ? `Strength: ${labels[score]}` : "8+ characters" }}</span>
      <span>Hashed with Argon2id</span>
    </p>
  </div>
</template>
