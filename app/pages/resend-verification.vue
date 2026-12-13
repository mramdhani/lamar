<script setup lang="ts">
import {
  resendVerificationSchema,
  type ResendVerificationInput,
} from "#shared/schemas/auth";
import type { FormSubmitEvent } from "@nuxt/ui";
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  authFlow: "signup",
  authStep: 3,
});

const toast = useToast();
const isSubmitting = ref(false);
const turnstileToken = ref("");
const turnstileRef = useTemplateRef("turnstile");

const form = reactive<ResendVerificationInput>({
  email: "",
});

const { isRateLimited, formattedTime, startCountdown } = useRateLimitCountdown(
  "lamar:rate-limit:resend-verification",
);

const onSubmit = async (event: FormSubmitEvent<ResendVerificationInput>) => {
  if (isSubmitting.value || !turnstileToken.value || isRateLimited.value) {
    return;
  }

  isSubmitting.value = true;

  try {
    const response = await $fetch<{ success: boolean; message: string }>(
      "/api/auth/resend-verification",
      {
        method: "POST",
        body: {
          ...event.data,
          turnstileToken: turnstileToken.value,
        },
      },
    );

    toast.add({
      title: "Request received",
      description: response.message,
      color: "success",
      icon: "i-lucide-circle-check",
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
            title = "Invalid information";
            description = "Please check your email address.";
          }
          break;

        case 429: {
          const retryAfter = Number(error.data?.data?.retryAfter);

          if (Number.isFinite(retryAfter) && retryAfter > 0) {
            startCountdown(retryAfter);
          }

          title = "Too many requests";
          description = "Please wait before requesting another link.";
          break;
        }

        case 503:
          title = "Service unavailable";
          description = "Verification service is temporarily unavailable.";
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
    <AuthHeading
      eyebrow="Email verification"
      title="Resend verification link"
      description="Enter your email address. Any previous unused link will be revoked automatically."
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
        :schema="resendVerificationSchema"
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
            action: 'resend_verification',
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
              : "Send verification link"
          }}
        </UButton>
      </UForm>
    </div>

    <p class="rise mt-8 text-center text-sm text-muted" style="--i: 4">
      Remembered or already verified?
      <NuxtLink
        to="/"
        class="font-medium text-highlighted underline decoration-(--ui-border-accented) underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
      >
        Back to sign in
      </NuxtLink>
    </p>
  </div>
</template>
