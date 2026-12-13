<script setup lang="ts">
import { loginSchema, type LoginInput } from "#shared/schemas/auth";
import type { LoginResponse } from "#shared/types/auth";
import type { FormSubmitEvent } from "@nuxt/ui";
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  middleware: "guest",
  authFlow: "signin",
  authStep: 2,
});

const toast = useToast();
const turnstileToken = ref("");
const turnstileRef = useTemplateRef("turnstile");

const isSubmitting = ref(false);
const showPassword = ref(false);
const isEmailNotVerified = ref(false);

const form = reactive<LoginInput>({
  email: "",
  password: "",
});

const { isRateLimited, formattedTime, startCountdown } = useRateLimitCountdown(
  "lamar:rate-limit:login",
);

const onSubmit = async (event: FormSubmitEvent<LoginInput>) => {
  if (isSubmitting.value || !turnstileToken.value || isRateLimited.value) {
    return;
  }

  isSubmitting.value = true;
  isEmailNotVerified.value = false;

  try {
    const response = await $fetch<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: {
        ...event.data,
        turnstileToken: turnstileToken.value,
      },
    });

    if (response.mfaRequired) {
      await navigateTo("/2fa/verify");
      return;
    }

    toast.add({
      title: "Password verified",
      description: "Complete two-factor setup to finish signing in.",
      color: "success",
      icon: "i-lucide-shield-check",
    });

    await navigateTo("/2fa/setup", { replace: true });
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
  <div>
    <AuthHeading
      eyebrow="Sign in · Step 1 of 2"
      title="Welcome back"
      description="Enter your credentials. If two-factor auth is active, you'll confirm with your authenticator next."
    />

    <div class="space-y-4">
      <UAlert
        v-if="isRateLimited"
        color="warning"
        variant="soft"
        icon="i-lucide-shield-alert"
        title="Too many login attempts"
        :description="`Rate limit active. Try again in ${formattedTime}.`"
      />

      <UAlert
        v-if="isEmailNotVerified"
        color="warning"
        variant="soft"
        icon="i-lucide-mail-warning"
        title="Email not verified"
        description="Verify your email address before signing in."
        :actions="[
          {
            label: 'Resend link',
            color: 'warning',
            variant: 'outline',
            to: '/resend-verification',
          },
        ]"
      />

      <UForm
        :schema="loginSchema"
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

        <UFormField label="Password" name="password" required>
          <template #hint>
            <NuxtLink
              to="/forgot-password"
              class="text-xs text-muted transition-colors hover:text-primary"
            >
              Forgot password?
            </NuxtLink>
          </template>
          <UInput
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Enter your password"
            autocomplete="current-password"
            size="lg"
            class="w-full"
            :disabled="isSubmitting || isRateLimited"
          >
            <template #trailing>
              <UButton
                color="neutral"
                variant="link"
                size="xs"
                :icon="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                @click="showPassword = !showPassword"
              />
            </template>
          </UInput>
        </UFormField>

        <div class="pt-1">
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
        </div>

        <UButton
          type="submit"
          size="lg"
          block
          :loading="isSubmitting"
          :disabled="!turnstileToken || isSubmitting || isRateLimited"
        >
          {{ isRateLimited ? `Try again in ${formattedTime}` : "Continue" }}
        </UButton>
      </UForm>
    </div>

    <p class="rise mt-8 text-center text-sm text-muted" style="--i: 4">
      New here?
      <NuxtLink
        to="/register"
        class="font-medium text-highlighted underline decoration-(--ui-border-accented) underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
      >
        Create an account
      </NuxtLink>
    </p>
  </div>
</template>
