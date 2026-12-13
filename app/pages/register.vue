<script setup lang="ts">
import { registerSchema, type RegisterInput } from "#shared/schemas/auth";
import { FetchError } from "ofetch";
import type { AuthFormField, FormSubmitEvent } from "@nuxt/ui";

definePageMeta({
  layout: "auth",
  middleware: "guest",
});

type RegisterResponse = {
  success: boolean;
  emailSent: boolean;
  message: string;
};

const toast = useToast();
const turnstileToken = ref("");
const turnstileRef = useTemplateRef("turnstile");

const isSubmitting = ref(false);

const fields: AuthFormField[] = [
  {
    name: "name",
    type: "text",
    label: "Name",
    placeholder: "Enter your name",
    required: true,
  },
  {
    name: "email",
    type: "email",
    label: "Email",
    placeholder: "Enter your email",
    required: true,
  },
  {
    name: "password",
    type: "password",
    label: "Password",
    placeholder: "Enter your password",
    required: true,
  },
  {
    name: "confirmPassword",
    type: "password",
    label: "Confirm Password",
    placeholder: "Confirm your password",
    required: true,
  },
];

const onSubmit = async (event: FormSubmitEvent<RegisterInput>) => {
  if (isSubmitting.value) return;

  isSubmitting.value = true;

  try {
    const response = await $fetch<RegisterResponse>("/api/auth/register", {
      method: "POST",
      body: {
        ...event.data,
        turnstileToken: turnstileToken.value,
      },
    });

    if (response.emailSent) {
      toast.add({
        title: "Account created",
        description: "Please check your email to verify your account.",
        color: "success",
        icon: "i-lucide-circle-check",
      });
    } else {
      toast.add({
        title: "Account created",
        description:
          "We couldn't send your verification email. Please request a new verification link.",
        color: "warning",
        icon: "i-lucide-triangle-alert",
      });
    }

    await navigateTo("/check-email");
  } catch (error) {
    let title = "Something went wrong";
    let description =
      "We couldn't create your account. Please try again later.";

    if (error instanceof FetchError) {
      switch (error.statusCode) {
        case 429: {
          const retryAfter = Number(error.data?.data?.retryAfter);
          const minutes = Math.ceil(retryAfter / 60);

          title = "Too many attempts";
          description =
            Number.isFinite(minutes) && minutes > 0
              ? `Please try again in ${minutes} minute(s).`
              : "Please wait a moment before trying again.";
          break;
        }

        case 503:
          title = "Service unavailable";
          description =
            "Registration is temporarily unavailable. Please try again later.";
          break;

        case 409:
          title = "Email already registered";
          description = "Please sign in or use a different email address.";
          break;

        case 400:
          if (error.data?.statusMessage === "Security verification failed") {
            title = "Security verification failed";
            description =
              "Please complete the security verification and try again.";
          } else {
            title = "Invalid information";
            description =
              "Please check your registration details and try again.";
          }
          break;

        case undefined:
          title = "Connection failed";
          description = "Please check your internet connection and try again.";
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
    turnstileRef.value?.reset();
    isSubmitting.value = false;
  }
};
</script>
<template>
  <UCard>
    <UAuthForm
      :schema="registerSchema"
      :fields="fields"
      :loading="isSubmitting"
      title="Create an account"
      description="Start tracking your job applications"
      icon="i-lucide-user-plus"
      :submit="{
        label: 'Create account',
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
            action: 'register',
          }"
          class="w-full"
        />
      </template>
      <template #footer>
        Already have an account?

        <NuxtLink to="/" class="text-primary font-medium"> Sign in </NuxtLink>
      </template>
    </UAuthForm>
  </UCard>
</template>
