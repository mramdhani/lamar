<script setup lang="ts">
const route = useRoute();

const navItems = [
  { label: "Applications", to: "/dashboard", icon: "i-lucide-briefcase" },
  { label: "Security", to: "/security", icon: "i-lucide-shield-check" },
];
</script>

<template>
  <div class="min-h-dvh flex flex-col bg-default">
    <header
      class="sticky top-0 z-30 border-b border-default bg-default/85 backdrop-blur-md"
    >
      <div
        class="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6"
      >
        <div class="flex items-center gap-6">
          <AppLogo />

          <nav class="flex items-center gap-1" aria-label="Main navigation">
            <NuxtLink
              v-for="item in navItems"
              :key="item.to"
              :to="item.to"
              class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
              :class="
                route.path === item.to
                  ? 'bg-elevated text-highlighted'
                  : 'text-muted hover:text-highlighted'
              "
            >
              <UIcon :name="item.icon" class="size-4" />
              <span>{{ item.label }}</span>
            </NuxtLink>
          </nav>
        </div>

        <div class="flex items-center gap-1.5">
          <UColorModeButton color="neutral" variant="ghost" size="sm" />
          <UserMenu />
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 sm:py-9">
      <slot />
    </main>

    <footer
      class="border-t border-default py-4 text-center font-mono text-[11px] text-dimmed"
    >
      <div
        class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6"
      >
        <span>Lamar · job application tracker</span>
        <span>Protected with Argon2id · Turnstile · Redis · TOTP</span>
      </div>
    </footer>
  </div>
</template>
