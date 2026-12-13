<script setup lang="ts">
/**
 * Ring that drains over the 30-second TOTP period, so the user can see when
 * the code in their authenticator is about to roll over.
 */
const PERIOD = 30;
const RADIUS = 9;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const remaining = ref(PERIOD);
let frame: number | null = null;

const tick = () => {
  const seconds = Date.now() / 1000;
  remaining.value = PERIOD - (seconds % PERIOD);
  frame = requestAnimationFrame(tick);
};

onMounted(() => {
  tick();
});

onBeforeUnmount(() => {
  if (frame !== null) cancelAnimationFrame(frame);
});

const offset = computed(
  () => CIRCUMFERENCE * (1 - remaining.value / PERIOD),
);
const seconds = computed(() => Math.ceil(remaining.value));
const isEnding = computed(() => remaining.value <= 5);
</script>

<template>
  <div
    class="inline-flex items-center gap-2 font-mono text-xs text-muted"
    role="timer"
    :aria-label="`Current code refreshes in ${seconds} seconds`"
  >
    <svg viewBox="0 0 22 22" class="size-[18px] -rotate-90" aria-hidden="true">
      <circle
        cx="11"
        cy="11"
        :r="RADIUS"
        fill="none"
        stroke-width="2"
        class="stroke-(--ui-border-accented)"
      />
      <circle
        cx="11"
        cy="11"
        :r="RADIUS"
        fill="none"
        stroke-width="2"
        stroke-linecap="round"
        :stroke-dasharray="CIRCUMFERENCE"
        :stroke-dashoffset="offset"
        class="transition-colors duration-300"
        :class="isEnding ? 'stroke-warning' : 'stroke-primary'"
      />
    </svg>
    <span class="tabular" :class="isEnding ? 'text-warning' : ''">
      {{ String(seconds).padStart(2, "0") }}s
    </span>
  </div>
</template>
