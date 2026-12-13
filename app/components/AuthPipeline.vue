<script setup lang="ts">
import type { AuthFlow } from "~/types/page-meta";

const props = defineProps<{
  flow: AuthFlow;
  active: number;
}>();

type Step = { title: string; detail: string; tag: string };

const pipelines: Record<AuthFlow, Step[]> = {
  signin: [
    {
      title: "Human check",
      detail: "Cloudflare Turnstile token, verified server-side with action + hostname binding.",
      tag: "turnstile",
    },
    {
      title: "Throttle",
      detail: "Redis-backed limits per IP and per hashed email. Fails closed.",
      tag: "redis",
    },
    {
      title: "Password",
      detail: "Argon2id verify with a dummy hash for unknown accounts — constant timing.",
      tag: "argon2id",
    },
    {
      title: "Second factor",
      detail: "6-digit TOTP from your authenticator. Replay-protected, 5 attempts max.",
      tag: "rfc 6238",
    },
    {
      title: "Session",
      detail: "256-bit random token, only its SHA-256 is stored. HttpOnly cookie.",
      tag: "session",
    },
  ],
  signup: [
    {
      title: "Human check",
      detail: "Turnstile challenge before anything touches the database.",
      tag: "turnstile",
    },
    {
      title: "Throttle",
      detail: "Registration attempts limited per IP in Redis.",
      tag: "redis",
    },
    {
      title: "Hash password",
      detail: "Argon2id · 19 MiB memory · 2 iterations. Plaintext never stored.",
      tag: "argon2id",
    },
    {
      title: "Verify email",
      detail: "Single-use link, 30-minute expiry, token stored as SHA-256.",
      tag: "email",
    },
    {
      title: "Enroll authenticator",
      detail: "Mandatory TOTP. Secret encrypted at rest with AES-256-GCM.",
      tag: "aes-gcm",
    },
  ],
};

const steps = computed(() => pipelines[props.flow]);

const ratio = computed(() => {
  const total = steps.value.length - 1;

  return Math.min(props.active, total) / total;
});

const stateOf = (index: number) => {
  if (index < props.active) return "done";
  if (index === props.active) return "active";
  return "upcoming";
};
</script>

<template>
  <ol class="relative" aria-label="Security pipeline">
    <!-- Rail -->
    <span
      class="absolute left-[11px] top-3 bottom-3 w-px bg-(--ui-border)"
      aria-hidden="true"
    />
    <span
      class="absolute left-[11px] top-3 bottom-3 w-px origin-top bg-primary transition-[scale] duration-700 ease-(--ease-out-soft)"
      :style="{ scale: `1 ${ratio}` }"
      aria-hidden="true"
    />

    <li
      v-for="(step, index) in steps"
      :key="step.title"
      class="rise relative flex gap-4 pb-6 last:pb-0"
      :style="{ '--i': index + 2 }"
      :aria-current="stateOf(index) === 'active' ? 'step' : undefined"
    >
      <span
        class="relative z-10 mt-0.5 grid size-[23px] shrink-0 place-items-center rounded-full border text-[10px] font-mono transition-colors duration-500"
        :class="{
          'border-primary bg-primary text-inverted': stateOf(index) === 'done',
          'border-primary bg-default text-primary': stateOf(index) === 'active',
          'border-default bg-default text-dimmed': stateOf(index) === 'upcoming',
        }"
      >
        <span
          v-if="stateOf(index) === 'active'"
          class="pulse-ring absolute inset-0 rounded-full border border-primary"
          aria-hidden="true"
        />
        <UIcon
          v-if="stateOf(index) === 'done'"
          name="i-lucide-check"
          class="size-3"
        />
        <template v-else>{{ String(index + 1).padStart(2, "0") }}</template>
      </span>

      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <p
            class="text-sm font-medium transition-colors duration-500"
            :class="
              stateOf(index) === 'upcoming' ? 'text-muted' : 'text-highlighted'
            "
          >
            {{ step.title }}
          </p>
          <span
            class="rounded border border-default px-1.5 py-px font-mono text-[10px] uppercase tracking-wider text-dimmed"
          >
            {{ step.tag }}
          </span>
        </div>
        <p
          class="mt-1 text-[13px] leading-relaxed transition-colors duration-500"
          :class="stateOf(index) === 'active' ? 'text-toned' : 'text-dimmed'"
        >
          {{ step.detail }}
        </p>
      </div>
    </li>
  </ol>
</template>
