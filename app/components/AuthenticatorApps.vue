<script setup lang="ts">
const apps = [
  {
    id: "google",
    name: "Google Authenticator",
    links: [
      {
        label: "iOS",
        href: "https://apps.apple.com/app/google-authenticator/id388497605",
      },
      {
        label: "Android",
        href: "https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2",
      },
    ],
  },
  {
    id: "1password",
    name: "1Password",
    links: [{ label: "Get app", href: "https://1password.com/downloads" }],
  },
  {
    id: "authy",
    name: "Authy",
    links: [{ label: "Get app", href: "https://authy.com/download/" }],
  },
] as const;
</script>

<template>
  <div class="rise -mt-4 mb-6 space-y-2" style="--i: 2">
    <p class="font-mono text-[11px] text-dimmed">
      Compatible apps (click to download):
    </p>

    <div class="flex flex-wrap gap-2">
      <div
        v-for="app in apps"
        :key="app.id"
        class="inline-flex items-center gap-2 rounded-lg border border-default bg-muted/40 px-2.5 py-1.5 text-xs"
      >
        <!-- Google Authenticator icon -->
        <svg
          v-if="app.id === 'google'"
          viewBox="0 0 24 24"
          class="size-4 shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 2.5v7.2"
            stroke="#EA4335"
            stroke-width="3.2"
            stroke-linecap="round"
          />
          <path
            d="M12 14.3v7.2"
            stroke="#34A853"
            stroke-width="3.2"
            stroke-linecap="round"
          />
          <path
            d="M4.2 7.5l6.2 3.6"
            stroke="#FBBC04"
            stroke-width="3.2"
            stroke-linecap="round"
          />
          <path
            d="M13.6 12.9l6.2 3.6"
            stroke="#4285F4"
            stroke-width="3.2"
            stroke-linecap="round"
          />
          <path
            d="M19.8 7.5l-6.2 3.6"
            stroke="#4285F4"
            stroke-width="3.2"
            stroke-linecap="round"
          />
          <path
            d="M10.4 12.9l-6.2 3.6"
            stroke="#34A853"
            stroke-width="3.2"
            stroke-linecap="round"
          />
        </svg>

        <!-- 1Password icon -->
        <svg
          v-else-if="app.id === '1password'"
          viewBox="0 0 24 24"
          class="size-4 shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" fill="#1A8CFF" />
          <circle cx="12" cy="12" r="6.2" fill="#ffffff" />
          <rect x="10.6" y="7.8" width="2.8" height="8.4" rx="1.4" fill="#1A8CFF" />
        </svg>

        <!-- Authy icon -->
        <svg
          v-else
          viewBox="0 0 24 24"
          class="size-4 shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" fill="#EC1C24" />
          <path
            d="M9.5 14.5a3.5 3.5 0 1 1 5-5l1.5 1.5"
            stroke="#ffffff"
            stroke-width="2"
            stroke-linecap="round"
          />
          <path
            d="M14.5 9.5a3.5 3.5 0 1 1-5 5L8 13"
            stroke="#ffffff"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>

        <span class="font-medium text-highlighted">{{ app.name }}</span>

        <span class="text-(--ui-border-accented)" aria-hidden="true">·</span>

        <div class="inline-flex items-center gap-1.5">
          <a
            v-for="(link, index) in app.links"
            :key="link.href"
            :href="link.href"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-0.5 text-muted underline decoration-(--ui-border-accented) underline-offset-2 transition-colors hover:text-primary hover:decoration-primary"
          >
            <span>{{ link.label }}</span>
            <UIcon name="i-lucide-arrow-up-right" class="size-3 opacity-70" />
            <span
              v-if="index < app.links.length - 1"
              class="ml-1 text-dimmed no-underline"
              aria-hidden="true"
            >/</span>
          </a>
        </div>
      </div>
    </div>
  </div>
</template>
