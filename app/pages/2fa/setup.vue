<script setup lang="ts">
import type {
  RecoveryCodesResponse,
  TwoFactorSetupResponse,
} from "#shared/types/auth";
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  middleware: "totp-setup",
  authFlow: "signup",
  authStep: 4,
});

const toast = useToast();
const { fetchUser, logout, isLoggingOut } = useAuth();

const setup = ref<TwoFactorSetupResponse | null>(null);
const isLoadingSetup = ref(true);
const setupError = ref("");

const pin = ref<string[]>([]);
const isEnabling = ref(false);
const showManualKey = ref(false);
const copiedSecret = ref(false);

const recoveryCodes = ref<string[] | null>(null);
const savedConfirmed = ref(false);

const { isRateLimited, formattedTime, startCountdown } = useRateLimitCountdown(
  "lamar:rate-limit:2fa-setup",
);

const code = computed(() =>
  pin.value
    .map((c) => String(c ?? "").replace(/\D/g, ""))
    .join("")
    .slice(0, 6),
);

const loadSetup = async () => {
  isLoadingSetup.value = true;
  setupError.value = "";
  pin.value = [];

  try {
    setup.value = await $fetch<TwoFactorSetupResponse>("/api/auth/2fa/setup", {
      method: "POST",
    });
  } catch (error) {
    if (error instanceof FetchError && error.statusCode === 409) {
      await fetchUser();
      await navigateTo("/dashboard", { replace: true });
      return;
    }

    setupError.value =
      "Unable to initialize authenticator setup. Please try again.";
  } finally {
    isLoadingSetup.value = false;
  }
};

const copySecret = async () => {
  if (!setup.value) return;

  try {
    await navigator.clipboard.writeText(setup.value.secret.replace(/\s+/g, ""));
    copiedSecret.value = true;
    setTimeout(() => (copiedSecret.value = false), 2000);
  } catch {
    toast.add({
      title: "Copy failed",
      description: "Select the key and copy it manually.",
      color: "error",
    });
  }
};

const onEnable = async () => {
  if (isEnabling.value || isRateLimited.value || code.value.length !== 6) {
    return;
  }

  isEnabling.value = true;

  try {
    const response = await $fetch<RecoveryCodesResponse>(
      "/api/auth/2fa/enable",
      {
        method: "POST",
        body: { code: code.value },
      },
    );

    recoveryCodes.value = response.recoveryCodes;

    toast.add({
      title: "Authenticator linked",
      description: "Save your recovery codes before entering the dashboard.",
      color: "success",
      icon: "i-lucide-shield-check",
    });
  } catch (error) {
    let title = "Verification failed";
    let description = "Please check the 6-digit code and try again.";

    if (error instanceof FetchError) {
      if (error.statusCode === 410) {
        title = "Setup session expired";
        description = "Generating a fresh QR code for you.";
        await loadSetup();
      } else if (error.statusCode === 429) {
        const retryAfter = Number(error.data?.data?.retryAfter);

        if (Number.isFinite(retryAfter) && retryAfter > 0) {
          startCountdown(retryAfter);
        }

        title = "Too many attempts";
        description = "Please wait before trying again.";
      } else if (error.statusCode === 400) {
        title = "Invalid code";
        description =
          "Code didn't match. Make sure your device clock is synced.";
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
    isEnabling.value = false;
  }
};

const finishSetup = async () => {
  await fetchUser();
  await navigateTo("/dashboard", { replace: true });
};

onMounted(loadSetup);
</script>

<template>
  <div>
    <!-- Step 2: Show recovery codes once -->
    <template v-if="recoveryCodes">
      <div
        class="rise mb-5 inline-flex size-11 items-center justify-center rounded-xl border border-success/30 bg-success/10 text-success"
        style="--i: 0"
      >
        <UIcon name="i-lucide-shield-check" class="size-5" />
      </div>

      <AuthHeading
        eyebrow="Two-factor enabled"
        title="Save your recovery codes"
        description="These 10 single-use codes are shown once. Keep them offline in case you lose access to your authenticator."
      />

      <div class="rise space-y-5" style="--i: 3">
        <RecoveryCodesPanel :codes="recoveryCodes" />

        <UCheckbox
          v-model="savedConfirmed"
          label="I have saved these recovery codes in a safe place"
        />

        <UButton
          block
          size="lg"
          :disabled="!savedConfirmed"
          icon="i-lucide-arrow-right"
          trailing
          @click="finishSetup"
        >
          Continue to dashboard
        </UButton>
      </div>
    </template>

    <!-- Step 1: Scan QR & verify 6-digit TOTP -->
    <template v-else>
      <AuthHeading
        eyebrow="Mandatory security · TOTP"
        title="Pair your authenticator"
        description="Scan this QR code with your authenticator app, then enter the 6-digit code below."
      />

      <AuthenticatorApps />

      <UAlert
        v-if="isRateLimited"
        color="warning"
        variant="soft"
        icon="i-lucide-shield-alert"
        title="Too many verification attempts"
        :description="`Rate limit active. Try again in ${formattedTime}.`"
        class="mb-4"
      />

      <UAlert
        v-if="setupError"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        title="Setup unavailable"
        :description="setupError"
        class="mb-4"
      />

      <div v-if="isLoadingSetup" class="panel flex flex-col items-center gap-4 p-8">
        <USkeleton class="size-48 rounded-lg" />
        <USkeleton class="h-4 w-44" />
      </div>

      <div v-else-if="setup" class="rise space-y-6" style="--i: 3">
        <!-- QR Card -->
        <div class="panel p-5">
          <div class="flex flex-col items-center gap-4">
            <div
              class="rounded-xl bg-white p-3 shadow-xs ring-1 ring-black/5"
              aria-label="Authenticator QR code"
            >
              <!-- Server-generated SVG from uqr -->
              <div class="size-44 [&>svg]:size-full" v-html="setup.qrSvg" />
            </div>

            <div class="w-full space-y-2 text-center">
              <p class="font-mono text-[11px] text-dimmed">
                {{ setup.issuer }} · {{ setup.account }}
              </p>

              <button
                type="button"
                class="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-highlighted"
                @click="showManualKey = !showManualKey"
              >
                <UIcon
                  :name="
                    showManualKey ? 'i-lucide-chevron-up' : 'i-lucide-key-round'
                  "
                  class="size-3.5"
                />
                {{
                  showManualKey
                    ? "Hide manual setup key"
                    : "Can't scan? Enter key manually"
                }}
              </button>

              <div
                v-if="showManualKey"
                class="flex items-center justify-between gap-2 rounded-lg border border-default bg-muted/50 px-3 py-2 text-left"
              >
                <code
                  class="break-all font-mono text-xs tracking-wider text-highlighted select-all"
                >
                  {{ setup.secret }}
                </code>
                <UButton
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  :icon="copiedSecret ? 'i-lucide-check' : 'i-lucide-copy'"
                  :aria-label="copiedSecret ? 'Copied' : 'Copy secret key'"
                  @click="copySecret"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- 6-digit OTP confirmation -->
        <form class="space-y-4" @submit.prevent="onEnable">
          <div class="flex items-center justify-between">
            <label class="text-sm font-medium text-highlighted">
              6-digit verification code
            </label>
            <TotpTimer />
          </div>

          <div class="flex justify-center">
            <UPinInput
              v-model="pin"
              :length="6"
              otp
              type="text"
              size="xl"
              placeholder="·"
              :disabled="isEnabling || isRateLimited"
              @complete="onEnable"
            />
          </div>

          <UButton
            type="submit"
            size="lg"
            block
            :loading="isEnabling"
            :disabled="code.length !== 6 || isEnabling || isRateLimited"
          >
            {{
              isRateLimited
                ? `Try again in ${formattedTime}`
                : "Verify and enable 2FA"
            }}
          </UButton>
        </form>
      </div>

      <UButton
        v-else
        block
        size="lg"
        variant="outline"
        color="neutral"
        @click="loadSetup"
      >
        Retry setup
      </UButton>

      <div
        class="rise mt-6 flex items-center justify-between border-t border-default pt-5 text-xs text-muted"
        style="--i: 4"
      >
        <span class="font-mono">Secret encrypted with AES-256-GCM</span>
        <UButton
          color="neutral"
          variant="link"
          size="xs"
          :loading="isLoggingOut"
          @click="logout()"
        >
          Sign out
        </UButton>
      </div>
    </template>
  </div>
</template>
