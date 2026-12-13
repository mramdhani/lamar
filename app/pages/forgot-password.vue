<script setup lang="ts">
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from "#shared/schemas/auth";
import type { FormSubmitEvent } from "@nuxt/ui";
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  middleware: "guest",
  authFlow: "signin",
  authStep: 0,
});

const toast = useToast();
const turnstileToken = ref("");
const turnstileRef = useTemplateRef("turnstile");

const isSubmitting = ref(false);
const submitted = ref(false);

const form = reactive<ForgotPasswordInput>({
  email: "",
});

const { isRateLimited, formattedTime, startCountdown } = useRateLimitCountdown(
  "lamar:rate-limit:forgot-password",
);

const onSubmit = async (event: FormSubmitEvent<ForgotPasswordInput>) => {
  if (isSubmitting.value || !turnstileToken.value || isRateLimited.value) {
    return;
  }

  isSubmitting.value = true;

  try {
    const response = await $fetch<{ success: boolean; message: string }>(
      "/api/auth/forgot-password",
      {
        method: "POST",
        body: {
          ...event.data,
          turnstileToken: turnstileToken.value,
        },
      },
    );

    submitted.value = true;

    toast.add({
      title: "Request received",
      description: response.message,
      color: "success",
      icon: "i-lucide-mail-check",
    });
  } catch (error) {
    let title = "Something went wrong";
    let description = "Please try again later.";

    if (error instanceof FetchError) {
      switch (error.statusCode) {
        case 400:
          if (error.data?.statusMessage === "Security verification failed") {
            title = "Security verification failed";
            description =
              "Please complete the security verification and try again.";
          } else {
            title = "Invalid email";
            description = "Please check your email address.";
          }
          break;

        case 429: {
          const retryAfter = Number(error.data?.data?.retryAfter);

          if (Number.isFinite(retryAfter) && retryAfter > 0) {
            startCountdown(retryAfter);
          }

          title = "Too many requests";
          description = "Please wait before requesting another reset link.";
          break;
        }

        case 503:
          title = "Service unavailable";
          description = "Password reset is temporarily unavailable.";
          break;

        case undefined:
          title = "Connection failed";
          description = "Please check your internet connection.";
          break;
      }
    }

    toast.add({
      title,
      description,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    turnstileToken.value = "";

    try {
      turnstileRef.value?.reset();
    } finally {
      isSubmitting.value = false;
    }
  }
};
</script>

<template>
  <div>
    <template v-if="submitted">
      <div
        class="rise mb-6 inline-flex size-11 items-center justify-center rounded-xl border border-default bg-muted/60 text-primary"
        style="--i: 0"
      >
        <UIcon name="i-lucide-mail-check" class="size-5" />
      </div>

      <AuthHeading
        eyebrow="Password recovery"
        title="Check your email"
        description="If an account exists for that email address, we've sent a single-use reset link valid for 15 minutes."
      />

      <div class="rise panel space-y-2.5 p-4 text-sm text-muted" style="--i: 3">
        <p>
          For security, resetting your password automatically signs out all
          active sessions. Your TOTP authenticator remains active.
        </p>
      </div>

      <div class="rise mt-6 space-y-2.5" style="--i: 4">
        <UButton block size="lg" to="/">Back to sign in</UButton>
        <UButton
          block
          size="lg"
          variant="ghost"
          color="neutral"
          @click="submitted = false"
        >
          Try another email
        </UButton>
      </div>
    </template>

    <template v-else>
      <AuthHeading
        eyebrow="Password recovery"
        title="Forgot your password?"
        description="Enter your account email. We'll send a single-use reset link valid for 15 minutes."
      />

      <div class="space-y-4">
        <UAlert
          v-if="isRateLimited"
          color="warning"
          variant="soft"
          icon="i-lucide-shield-alert"
          title="Too many requests"
          :description="`Rate limit active. Try again in ${formattedTime}.`"
        />

        <UForm
          :schema="forgotPasswordSchema"
          :state="form"
          class="rise space-y-5"
          style="--i: 3"
          @submit="onSubmit"
        >
          <UFormField label="Email" name="email" required>
            <UInput
              v-model="form.email"
              type="email"
              placeholder="you@example.com"
              autocomplete="email"
              size="lg"
              class="w-full"
              :disabled="isSubmitting || isRateLimited"
            />
          </UFormField>

          <NuxtTurnstile
            ref="turnstile"
            v-model="turnstileToken"
            :options="{
              size: 'flexible',
              theme: 'auto',
              action: 'forgot_password',
            }"
            class="w-full"
          />

          <UButton
            type="submit"
            size="lg"
            block
            :loading="isSubmitting"
            :disabled="!turnstileToken || isSubmitting || isRateLimited"
          >
            {{
              isRateLimited
                ? `Try again in ${formattedTime}`
                : "Send reset link"
            }}
          </UButton>
        </UForm>
      </div>

      <p class="rise mt-8 text-center text-sm text-muted" style="--i: 4">
        Remembered your password?
        <NuxtLink
          to="/"
          class="font-medium text-highlighted underline decoration-(--ui-border-accented) underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
        >
          Back to sign in
        </NuxtLink>
      </p>
    </template>
  </div>
</template>
