<script setup lang="ts">
import {
  resendVerificationSchema,
  type ResendVerificationInput,
} from "#shared/schemas/auth";

import type { AuthFormField, FormSubmitEvent } from "@nuxt/ui";
import { FetchError } from "ofetch";
definePageMeta({
  layout: "auth",
});

const toast = useToast();

const isSubmitting = ref(false);
const turnstileToken = ref("");
const turnstileRef = useTemplateRef("turnstile");

const fields: AuthFormField[] = [
  {
    name: "email",
    type: "email",
    label: "Email",
    placeholder: "Enter your email",
    required: true,
  },
];

const onSubmit = async (event: FormSubmitEvent<ResendVerificationInput>) => {
  if (isSubmitting.value || !turnstileToken.value) return;

  isSubmitting.value = true;

  try {
    const response = await $fetch<{
      success: boolean;
      message: string;
    }>("/api/auth/resend-verification", {
      method: "POST",
      body: {
        ...event.data,
        turnstileToken: turnstileToken.value,
      },
    });

    toast.add({
      title: "Verification request received",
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

          const minutes = Math.ceil(retryAfter / 60);

          title = "Too many attempts";
          description =
            Number.isFinite(minutes) && minutes > 0
              ? `Please try again in ${minutes} minute(s).`
              : "Please wait before trying again.";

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
  <UCard>
    <UAuthForm
      :schema="resendVerificationSchema"
      :fields="fields"
      :loading="isSubmitting"
      title="Resend verification email"
      description="Enter your email address to request a new verification link."
      icon="i-lucide-mail"
      :submit="{
        label: 'Resend Verification Email',
        disabled: !turnstileToken || isSubmitting,
      }"
      @submit="onSubmit"
    >
      <template #validation>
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
      </template>

      <template #footer>
        <NuxtLink to="/" class="text-primary font-medium">
          Back to Sign In
        </NuxtLink>
      </template>
    </UAuthForm>
  </UCard>
</template>
