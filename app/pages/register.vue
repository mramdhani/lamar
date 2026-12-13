<script setup lang="ts">
import { registerSchema, type RegisterInput } from "#shared/schemas/auth";
import type { FormSubmitEvent } from "@nuxt/ui";
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  middleware: "guest",
  authFlow: "signup",
  authStep: 2,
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
const showPassword = ref(false);

const form = reactive<RegisterInput>({
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
});

const { isRateLimited, formattedTime, startCountdown } = useRateLimitCountdown(
  "lamar:rate-limit:register",
);

const onSubmit = async (event: FormSubmitEvent<RegisterInput>) => {
  if (isSubmitting.value || !turnstileToken.value || isRateLimited.value) {
    return;
  }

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
        description: "Check your inbox for a verification link.",
        color: "success",
        icon: "i-lucide-circle-check",
      });
    } else {
      toast.add({
        title: "Account created",
        description:
          "We couldn't send the verification email. Request a new link from the next screen.",
        color: "warning",
        icon: "i-lucide-triangle-alert",
      });
    }

    await navigateTo("/check-email");
  } catch (error) {
    let title = "Something went wrong";
    let description = "We couldn't create your account. Please try again later.";

    if (error instanceof FetchError) {
      switch (error.statusCode) {
        case 429: {
          const retryAfter = Number(error.data?.data?.retryAfter);

          if (Number.isFinite(retryAfter) && retryAfter > 0) {
            startCountdown(retryAfter);
          }

          title = "Too many attempts";
          description = "Please wait before registering again.";
          break;
        }

        case 503:
          title = "Service unavailable";
          description = "Registration is temporarily unavailable.";
          break;

        case 409:
          title = "Email already registered";
          description = "Sign in or use a different email address.";
          break;

        case 400:
          if (error.data?.statusMessage === "Security verification failed") {
            title = "Security verification failed";
            description =
              "Please complete the security verification and try again.";
          } else {
            title = "Invalid information";
            description = "Please check your registration details.";
          }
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
      eyebrow="Create account"
      title="Start tracking applications"
      description="You'll verify your email and pair Google Authenticator before accessing your workspace."
    />

    <div class="space-y-4">
      <UAlert
        v-if="isRateLimited"
        color="warning"
        variant="soft"
        icon="i-lucide-shield-alert"
        title="Too many registration attempts"
        :description="`Rate limit active. Try again in ${formattedTime}.`"
      />

      <UForm
        :schema="registerSchema"
        :state="form"
        class="rise space-y-4"
        style="--i: 3"
        @submit="onSubmit"
      >
        <UFormField label="Full name" name="name" required>
          <UInput
            v-model="form.name"
            type="text"
            placeholder="Alex Rivera"
            autocomplete="name"
            size="lg"
            class="w-full"
            :disabled="isSubmitting || isRateLimited"
          />
        </UFormField>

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
          <UInput
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Minimum 8 characters"
            autocomplete="new-password"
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
          <PasswordStrength :password="form.password" />
        </UFormField>

        <UFormField label="Confirm password" name="confirmPassword" required>
          <UInput
            v-model="form.confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Re-enter your password"
            autocomplete="new-password"
            size="lg"
            class="w-full"
            :disabled="isSubmitting || isRateLimited"
          />
        </UFormField>

        <div class="pt-1">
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
        </div>

        <UButton
          type="submit"
          size="lg"
          block
          :loading="isSubmitting"
          :disabled="!turnstileToken || isSubmitting || isRateLimited"
        >
          {{
            isRateLimited ? `Try again in ${formattedTime}` : "Create account"
          }}
        </UButton>
      </UForm>
    </div>

    <p class="rise mt-8 text-center text-sm text-muted" style="--i: 4">
      Already have an account?
      <NuxtLink
        to="/"
        class="font-medium text-highlighted underline decoration-(--ui-border-accented) underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
      >
        Sign in
      </NuxtLink>
    </p>
  </div>
</template>
