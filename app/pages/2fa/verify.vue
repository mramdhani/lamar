<script setup lang="ts">
import type {
  TwoFactorChallengeResponse,
  TwoFactorVerifyResponse,
} from "#shared/types/auth";
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  middleware: "guest",
  authFlow: "signin",
  authStep: 3,
});

const toast = useToast();

const isChecking = ref(true);
const isExpired = ref(false);
const attemptsRemaining = ref(5);

const mode = ref<"totp" | "recovery">("totp");
const pin = ref<string[]>([]);
const recoveryCode = ref("");
const isSubmitting = ref(false);

const { isRateLimited, formattedTime, startCountdown } = useRateLimitCountdown(
  "lamar:rate-limit:2fa-verify",
);

const totpCode = computed(() =>
  pin.value
    .map((c) => String(c ?? "").replace(/\D/g, ""))
    .join("")
    .slice(0, 6),
);

const canSubmit = computed(() => {
  if (isSubmitting.value || isRateLimited.value) return false;
  if (mode.value === "totp") return totpCode.value.length === 6;
  return recoveryCode.value.trim().length >= 10;
});

const checkChallenge = async () => {
  isChecking.value = true;

  try {
    const res = await $fetch<TwoFactorChallengeResponse>(
      "/api/auth/2fa/challenge",
    );

    if (!res.active) {
      isExpired.value = true;
      return;
    }

    attemptsRemaining.value = res.attemptsRemaining;
  } catch {
    isExpired.value = true;
  } finally {
    isChecking.value = false;
  }
};

const onSubmit = async () => {
  if (!canSubmit.value) return;

  isSubmitting.value = true;

  try {
    const body =
      mode.value === "totp"
        ? { code: totpCode.value }
        : { recoveryCode: recoveryCode.value.trim() };

    const response = await $fetch<TwoFactorVerifyResponse>(
      "/api/auth/2fa/verify",
      {
        method: "POST",
        body,
      },
    );

    if (response.usedRecoveryCode) {
      toast.add({
        title: "Signed in with recovery code",
        description: `${response.recoveryCodesRemaining} recovery code(s) remaining. You can regenerate them in Security settings.`,
        color: "warning",
        icon: "i-lucide-key-round",
      });
    } else {
      toast.add({
        title: "Signed in",
        description: "Two-factor verification succeeded.",
        color: "success",
        icon: "i-lucide-shield-check",
      });
    }

    await navigateTo("/dashboard", { replace: true });
  } catch (error) {
    let title = "Verification failed";
    let description = "Please check your code and try again.";

    if (error instanceof FetchError) {
      const code = error.data?.data?.code;

      if (code === "MFA_CHALLENGE_EXPIRED") {
        isExpired.value = true;
        title = "Verification session expired";
        description = "Please sign in again to start a new challenge.";
      } else if (error.statusCode === 401) {
        const remaining = Number(error.data?.data?.attemptsRemaining);

        if (Number.isFinite(remaining)) {
          attemptsRemaining.value = remaining;
        }

        title = "Invalid code";
        description =
          mode.value === "totp"
            ? `Code didn't match. ${attemptsRemaining.value} attempt(s) remaining.`
            : `Recovery code is invalid or already used. ${attemptsRemaining.value} attempt(s) remaining.`;
      } else if (error.statusCode === 429) {
        const retryAfter = Number(error.data?.data?.retryAfter);

        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          startCountdown(retryAfter);
        }

        title = "Too many attempts";
        description = "Please wait before trying again.";
      } else if (error.statusCode === 503) {
        title = "Service unavailable";
        description = "Verification is temporarily unavailable.";
      }
    }

    pin.value = [];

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

const switchMode = () => {
  mode.value = mode.value === "totp" ? "recovery" : "totp";
  pin.value = [];
  recoveryCode.value = "";
};

onMounted(checkChallenge);
</script>

<template>
  <div>
    <!-- Checking challenge -->
    <template v-if="isChecking">
      <div
        class="inline-flex size-11 items-center justify-center rounded-xl border border-default bg-muted/60 text-primary"
      >
        <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin" />
      </div>
      <AuthHeading
        eyebrow="Sign in · Step 2 of 2"
        title="Checking challenge"
        description="Verifying your active two-factor session..."
      />
    </template>

    <!-- Expired / no active challenge -->
    <template v-else-if="isExpired">
      <div
        class="rise mb-6 inline-flex size-11 items-center justify-center rounded-xl border border-warning/30 bg-warning/10 text-warning"
        style="--i: 0"
      >
        <UIcon name="i-lucide-clock-alert" class="size-5" />
      </div>
      <AuthHeading
        eyebrow="Challenge expired"
        title="Start sign-in again"
        description="Your two-factor verification window expired or reached its attempt limit. No session was created."
      />
      <UButton block size="lg" to="/">Back to sign in</UButton>
    </template>

    <!-- Active challenge -->
    <template v-else>
      <AuthHeading
        eyebrow="Sign in · Step 2 of 2"
        :title="
          mode === 'totp' ? 'Enter authenticator code' : 'Use a recovery code'
        "
        :description="
          mode === 'totp'
            ? 'Open Google Authenticator or your TOTP app and enter the current 6-digit code.'
            : 'Enter one of the 10-character backup codes you saved during setup. Each code works once.'
        "
      />

      <UAlert
        v-if="isRateLimited"
        color="warning"
        variant="soft"
        icon="i-lucide-shield-alert"
        title="Too many attempts"
        :description="`Rate limit active. Try again in ${formattedTime}.`"
        class="mb-4"
      />

      <form class="rise space-y-5" style="--i: 3" @submit.prevent="onSubmit">
        <template v-if="mode === 'totp'">
          <div class="flex items-center justify-between">
            <span class="font-mono text-xs text-muted">
              {{ attemptsRemaining }} attempt{{
                attemptsRemaining === 1 ? "" : "s"
              }}
              left
            </span>
            <TotpTimer />
          </div>

          <div class="flex justify-center py-1">
            <UPinInput
              v-model="pin"
              :length="6"
              otp
              autofocus
              type="text"
              size="xl"
              placeholder="·"
              :disabled="isSubmitting || isRateLimited"
              @complete="onSubmit"
            />
          </div>
        </template>

        <template v-else>
          <UFormField
            label="Recovery code"
            :hint="`${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} left`"
          >
            <UInput
              v-model="recoveryCode"
              placeholder="xxxxx-xxxxx"
              size="lg"
              autocomplete="off"
              class="w-full font-mono"
              :disabled="isSubmitting || isRateLimited"
            />
          </UFormField>
        </template>

        <UButton
          type="submit"
          size="lg"
          block
          :loading="isSubmitting"
          :disabled="!canSubmit"
        >
          {{
            isRateLimited ? `Try again in ${formattedTime}` : "Verify & sign in"
          }}
        </UButton>
      </form>

      <div
        class="rise mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-default pt-5 text-sm"
        style="--i: 4"
      >
        <button
          type="button"
          class="font-medium text-muted transition-colors hover:text-highlighted"
          @click="switchMode"
        >
          {{
            mode === "totp"
              ? "Use a recovery code instead"
              : "Use authenticator code"
          }}
        </button>

        <NuxtLink
          to="/"
          class="text-muted transition-colors hover:text-highlighted"
        >
          Cancel
        </NuxtLink>
      </div>
    </template>
  </div>
</template>
