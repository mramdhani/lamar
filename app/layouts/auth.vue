<script setup lang="ts">
const route = useRoute();

const flow = computed(() => route.meta.authFlow ?? "signin");
const step = computed(() => route.meta.authStep ?? 0);
</script>

<template>
  <div class="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <!-- Left: what is protecting this request -->
    <aside
      class="relative hidden overflow-hidden border-r border-default bg-muted/50 lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14"
    >
      <div class="dot-grid pointer-events-none absolute inset-0" aria-hidden="true" />

      <div class="relative">
        <AppLogo />
      </div>

      <div class="relative max-w-md">
        <p class="eyebrow rise" style="--i: 0">
          {{ flow === "signin" ? "Sign-in pipeline" : "Sign-up pipeline" }}
        </p>
        <h2
          class="rise mt-3 text-[28px] leading-[1.15] font-semibold tracking-tight text-highlighted xl:text-[32px]"
          style="--i: 1"
        >
          Every request passes
          <span class="text-primary">five checks</span>
          before it reaches your data.
        </h2>

        <div class="mt-10">
          <AuthPipeline :flow="flow" :active="step" />
        </div>
      </div>

      <p class="relative font-mono text-[11px] text-dimmed">
        Argon2id · AES-256-GCM · RFC 6238 · SameSite cookies · Origin checks
      </p>
    </aside>

    <!-- Right: the form -->
    <main class="flex min-h-dvh flex-col">
      <header class="flex items-center justify-between px-5 py-4 sm:px-8 lg:py-6">
        <AppLogo class="lg:invisible" />
        <UColorModeButton color="neutral" variant="ghost" size="sm" />
      </header>

      <div class="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
        <div class="w-full max-w-[420px]">
          <slot />
        </div>
      </div>

      <footer
        class="flex flex-wrap items-center justify-between gap-2 border-t border-default px-5 py-4 font-mono text-[11px] text-dimmed sm:px-8"
      >
        <span>Lamar · security portfolio</span>
        <span class="inline-flex items-center gap-1.5">
          <span class="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          All traffic origin-checked
        </span>
      </footer>
    </main>
  </div>
</template>
