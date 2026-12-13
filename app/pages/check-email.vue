<script setup lang="ts">
definePageMeta({
  layout: "auth",
  authFlow: "signup",
  authStep: 3,
});
</script>

<template>
  <div>
    <div
      class="rise mb-6 inline-flex size-11 items-center justify-center rounded-xl border border-default bg-muted/60 text-primary"
      style="--i: 0"
    >
      <UIcon name="i-lucide-mail-check" class="size-5" />
    </div>

    <AuthHeading
      eyebrow="Email verification"
      title="Check your inbox"
      description="We sent a single-use verification link to your email address. It expires in 30 minutes."
    />

    <div
      class="rise panel space-y-3 p-4 text-sm text-muted"
      style="--i: 3"
    >
      <div class="flex items-start gap-3">
        <UIcon
          name="i-lucide-shield"
          class="mt-0.5 size-4 shrink-0 text-primary"
        />
        <p>
          After verifying your email, sign in to pair your authenticator app
          (Google Authenticator, 1Password, or Authy).
        </p>
      </div>
      <div class="flex items-start gap-3">
        <UIcon
          name="i-lucide-inbox"
          class="mt-0.5 size-4 shrink-0 text-dimmed"
        />
        <p>
          Didn't receive it? Check your spam folder or request a fresh link —
          issuing a new one automatically revokes the previous token.
        </p>
      </div>
    </div>

    <div class="rise mt-6 space-y-2.5" style="--i: 4">
      <UButton block size="lg" to="/resend-verification">
        Resend verification email
      </UButton>
      <UButton block size="lg" variant="ghost" color="neutral" to="/">
        Back to sign in
      </UButton>
    </div>
  </div>
</template>
