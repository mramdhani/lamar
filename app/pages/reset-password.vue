<script setup lang="ts">
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from "#shared/schemas/auth";
import type { FormSubmitEvent } from "@nuxt/ui";
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  middleware: "guest",
  authFlow: "signin",
  authStep: 2,
});

type TokenStatus = "valid" | "expired" | "invalid";

const route = useRoute();
const router = useRouter();
const toast = useToast();

const token = computed(() =>
  typeof route.query.token === "string" ? route.query.token : "",
);

const isChecking = ref(true);
const tokenStatus = ref<TokenStatus | null>(null);
const checkError = ref("");

const isSubmitting = ref(false);
const isResetComplete = ref(false);
const showPassword = ref(false);

const form = reactive<ResetPasswordInput>({
  password: "",
  confirmPassword: "",
});

const checkToken = async () => {
  isChecking.value = true;
  checkError.value = "";
  tokenStatus.value = null;

  try {
    if (!token.value) {
      tokenStatus.value = "invalid";
      return;
    }

    const res = await $fetch<{ status: TokenStatus }>(
      "/api/auth/reset-password/check",
      {
        method: "POST",
        body: { token: token.value },
      },
    );

    tokenStatus.value = res.status;
  } catch (error) {
    if (error instanceof FetchError && error.statusCode === 429) {
      checkError.value = "Too many attempts. Please wait before trying again.";
    } else {
      checkError.value = "Unable to validate reset link. Please try again.";
    }
  } finally {
    isChecking.value = false;
  }
};

const onSubmit = async (event: FormSubmitEvent<ResetPasswordInput>) => {
  if (isSubmitting.value || !token.value) return;

  isSubmitting.value = true;

  try {
    await $fetch("/api/auth/reset-password", {
      method: "POST",
      body: {
        token: token.value,
        password: event.data.password,
        confirmPassword: event.data.confirmPassword,
      },
    });

    isResetComplete.value = true;

    await router.replace({ query: {} });

    toast.add({
      title: "Password updated",
      description: "Sign in with your new password and authenticator.",
      color: "success",
      icon: "i-lucide-shield-check",
    });
  } catch (error) {
    let title = "Reset failed";
    let description = "Please try again or request a new reset link.";

    if (error instanceof FetchError) {
      if (error.statusCode === 400) {
        tokenStatus.value = "invalid";
        title = "Link expired or invalid";
        description =
          "This reset link has expired or already been used. Request a new one.";
      } else if (error.statusCode === 429) {
        title = "Too many attempts";
        description = "Please wait before trying again.";
      } else if (error.statusCode === 503) {
        title = "Service unavailable";
        description = "Password reset is temporarily unavailable.";
      }
    }

    toast.add({
      title,
      description,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    isSubmitting.value = false;
  }
};

onMounted(checkToken);
</script>

<template>
  <div class="space-y-6">
    <!-- Checking -->
    <template v-if="isChecking">
      <div
        class="inline-flex size-11 items-center justify-center rounded-xl border border-default bg-muted/60 text-primary"
      >
        <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
      </div>
      <AuthHeading
        eyebrow="Password recovery"
        title="Validating reset link"
        description="Checking token integrity and expiration..."
      />
    </template>

    <!-- Completed -->
    <template v-else-if="isResetComplete">
      <div
        class="rise inline-flex size-11 items-center justify-center rounded-xl border border-success/30 bg-success/10 text-success"
        style="--i: 0"
      >
        <UIcon name="i-lucide-shield-check" class="size-5" />
      </div>
      <AuthHeading
        eyebrow="Password updated"
        title="Your password has been reset"
        description="All previous sessions were revoked for security. Sign in with your new password."
      />
      <UButton block size="lg" to="/">Continue to sign in</UButton>
    </template>

    <!-- Valid token → new password form -->
    <template v-else-if="tokenStatus === 'valid'">
      <AuthHeading
        eyebrow="Password recovery"
        title="Choose a new password"
        description="Your new password will be hashed with Argon2id and all existing sessions will be signed out."
      />

      <UForm
        :schema="resetPasswordSchema"
        :state="form"
        class="rise space-y-5"
        style="--i: 3"
        @submit="onSubmit"
      >
        <UFormField label="New password" name="password" required>
          <UInput
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Minimum 8 characters"
            autocomplete="new-password"
            size="lg"
            class="w-full"
            :disabled="isSubmitting"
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

        <UFormField label="Confirm new password" name="confirmPassword" required>
          <UInput
            v-model="form.confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Re-enter your new password"
            autocomplete="new-password"
            size="lg"
            class="w-full"
            :disabled="isSubmitting"
          />
        </UFormField>

        <UButton
          type="submit"
          size="lg"
          block
          :loading="isSubmitting"
          :disabled="isSubmitting"
        >
          Update password
        </UButton>
      </UForm>
    </template>

    <!-- Expired -->
    <template v-else-if="tokenStatus === 'expired'">
      <div
        class="rise inline-flex size-11 items-center justify-center rounded-xl border border-warning/30 bg-warning/10 text-warning"
        style="--i: 0"
      >
        <UIcon name="i-lucide-clock-alert" class="size-5" />
      </div>
      <AuthHeading
        eyebrow="Link expired"
        title="Reset link expired"
        description="Password reset links expire after 15 minutes. Request a fresh link below."
      />
      <UButton block size="lg" to="/forgot-password">
        Request new reset link
      </UButton>
    </template>

    <!-- Invalid -->
    <template v-else-if="tokenStatus === 'invalid'">
      <div
        class="rise inline-flex size-11 items-center justify-center rounded-xl border border-error/30 bg-error/10 text-error"
        style="--i: 0"
      >
        <UIcon name="i-lucide-circle-x" class="size-5" />
      </div>
      <AuthHeading
        eyebrow="Invalid link"
        title="Reset link not recognized"
        description="This password reset link is invalid, revoked, or has already been used."
      />
      <div class="space-y-2.5">
        <UButton block size="lg" to="/forgot-password">
          Request new reset link
        </UButton>
        <UButton block size="lg" variant="ghost" color="neutral" to="/">
          Back to sign in
        </UButton>
      </div>
    </template>

    <UAlert
      v-if="checkError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Unable to verify link"
      :description="checkError"
    />

    <UButton
      v-if="!isChecking && tokenStatus === null"
      block
      size="lg"
      variant="outline"
      color="neutral"
      @click="checkToken"
    >
      Try again
    </UButton>
  </div>
</template>
