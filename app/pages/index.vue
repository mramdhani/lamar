<script setup lang="ts">
import { loginSchema, type LoginInput } from "#shared/schemas/auth";
import type { AuthFormField, FormSubmitEvent } from "@nuxt/ui";
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  middleware: "guest",
});

const isSubmitting = ref(false);
const turnstileToken = ref("");
const turnstileRef = useTemplateRef("turnstile");

const toast = useToast();
const isEmailNotVerified = ref(false);

const { isRateLimited, formattedTime, startCountdown } = useRateLimitCountdown(
  "lamar:rate-limit:login",
);

const fields: AuthFormField[] = [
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
];

const onSubmit = async (event: FormSubmitEvent<LoginInput>) => {
  if (isSubmitting.value || !turnstileToken.value || isRateLimited.value) {
    return;
  }
  if (isSubmitting.value || !turnstileToken.value) return;

  isSubmitting.value = true;
  isEmailNotVerified.value = false;

  try {
    const response = await $fetch<{
      success: boolean;
      message: string;
    }>("/api/auth/login", {
      method: "POST",
      body: {
        ...event.data,
        turnstileToken: turnstileToken.value,
      },
    });

    toast.add({
      title: "Login successful",
      description: response.message,
      color: "success",
    });

    await navigateTo("/dashboard", {
      replace: true,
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
            description = "Please check your login details.";
          }
          break;

        case 401:
          title = "Invalid credentials";
          description = "Invalid email or password.";
          break;

        case 403:
          if (error.data?.data?.code === "EMAIL_NOT_VERIFIED") {
            isEmailNotVerified.value = true;

            title = "Email verification required";
            description = "Please verify your email before signing in.";
          }
          break;

        case 429: {
          const retryAfter = Number(error.data?.data?.retryAfter);

          if (Number.isFinite(retryAfter) && retryAfter > 0) {
            startCountdown(retryAfter);
          }

          title = "Too many login attempts";
          description = "Please wait before trying again.";

          break;
        }

        case 503:
          title = "Service unavailable";
          description = "Login is temporarily unavailable.";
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
      color: isEmailNotVerified.value ? "warning" : "error",
      icon: isEmailNotVerified.value
        ? "i-lucide-triangle-alert"
        : "i-lucide-circle-alert",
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
      :schema="loginSchema"
      :fields="fields"
      :loading="isSubmitting"
      title="Welcome back"
      description="Sign in to manage your job applications."
      icon="i-lucide-log-in"
      :submit="{
        label: isRateLimited ? `Try again in ${formattedTime}` : 'Sign In',
        disabled: !turnstileToken || isSubmitting || isRateLimited,
      }"
      @submit="onSubmit"
    >
      <template #password-hint>
        <span class="text-muted text-sm"> Forgot password? </span>
      </template>

      <template #validation>
        <UAlert
          v-if="isRateLimited"
          color="warning"
          variant="soft"
          icon="i-lucide-shield-alert"
          title="Too many login attempts"
          :description="`For security reasons, please try again in ${formattedTime}.`"
        />
        <UAlert
          v-if="isEmailNotVerified"
          color="warning"
          variant="soft"
          icon="i-lucide-mail-warning"
          title="Email not verified"
          description="Please verify your email address before signing in."
          :actions="[
            {
              label: 'Resend Verification Email',
              color: 'warning',
              variant: 'outline',
              to: '/resend-verification',
            },
          ]"
        />

        <NuxtTurnstile
          ref="turnstile"
          v-model="turnstileToken"
          :options="{
            size: 'flexible',
            theme: 'auto',
            action: 'login',
          }"
          class="w-full"
        />
      </template>

      <template #footer>
        Don't have an account?
        <NuxtLink to="/register" class="text-primary font-medium">
          Sign up
        </NuxtLink>
      </template>
    </UAuthForm>
  </UCard>
</template>
