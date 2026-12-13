<script setup lang="ts">
definePageMeta({
  layout: "auth",
});
</script>

<template>
  <UCard>
    <div class="space-y-4 text-center">
      <UIcon name="i-lucide-mail-check" class="size-12 text-primary" />

      <h1 class="text-xl font-semibold">Check your email</h1>

      <p class="text-sm text-muted">
        Your account has been created. Please check your inbox for a
        verification link to activate your account.
      </p>

      <p class="text-sm text-muted">
        Didn't receive an email? Check your spam folder or request a new
        verification link.
      </p>

      <UButton block to="/resend-verification">
        Resend Verification Email
      </UButton>

      <UButton block variant="ghost" color="neutral" to="/">
        Back to Sign In
      </UButton>
    </div>
  </UCard>
</template>
