<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";

const { user, logout, isLoggingOut } = useAuth();

const toast = useToast();

const onLogout = async () => {
  try {
    await logout();

    toast.add({
      title: "Logout successful",
      color: "success",
    });
  } catch {
    toast.add({
      title: "Logout failed",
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
      label: "Logout",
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
      trailing-icon="i-lucide-chevron-down"
      :loading="isLoggingOut"
      :disabled="isLoggingOut"
    >
      <UAvatar :alt="user.name" size="sm" />

      {{ user.name }}
    </UButton>
  </UDropdownMenu>
</template>
