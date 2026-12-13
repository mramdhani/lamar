<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";

const { user, logout, isLoggingOut } = useAuth();
const toast = useToast();

const onLogout = async () => {
  try {
    await logout();

    toast.add({
      title: "Signed out",
      description: "Your session has been revoked.",
      color: "success",
      icon: "i-lucide-log-out",
    });
  } catch {
    toast.add({
      title: "Sign out failed",
      description: "Please try again.",
      color: "error",
    });
  }
};

const items = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: user.value?.name ?? "User",
      type: "label",
    },
    {
      label: user.value?.email ?? "",
      type: "label",
    },
  ],
  [
    {
      label: "Security & 2FA",
      icon: "i-lucide-shield-check",
      to: "/security",
    },
  ],
  [
    {
      label: "Sign out",
      icon: "i-lucide-log-out",
      color: "error",
      disabled: isLoggingOut.value,
      onSelect: onLogout,
    },
  ],
]);
</script>

<template>
  <UDropdownMenu v-if="user" :items="items" :content="{ align: 'end' }">
    <UButton
      color="neutral"
      variant="ghost"
      size="sm"
      trailing-icon="i-lucide-chevron-down"
      :loading="isLoggingOut"
      :disabled="isLoggingOut"
      class="gap-2"
    >
      <UAvatar :alt="user.name" size="2xs" />
      <span class="hidden max-w-36 truncate sm:inline">{{ user.name }}</span>
    </UButton>
  </UDropdownMenu>
</template>
