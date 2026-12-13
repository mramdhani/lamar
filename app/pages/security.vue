<script setup lang="ts">
import type {
  RecoveryCodesResponse,
  SecurityOverviewResponse,
} from "#shared/types/auth";
import { FetchError } from "ofetch";

definePageMeta({
  middleware: "auth",
});

const toast = useToast();
const { user, fetchUser } = useAuth();

const {
  data: security,
  pending,
  refresh,
} = useFetch<SecurityOverviewResponse>("/api/auth/security", {
  lazy: true,
});

const formatDateTime = (iso: string | null | undefined) => {
  if (!iso) return "—";

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
};

// ── Regenerate recovery codes ────────────────────────────────────────────

const isRegenOpen = ref(false);
const regenPin = ref<string[]>([]);
const isRegenerating = ref(false);
const freshCodes = ref<string[] | null>(null);

const regenCode = computed(() =>
  regenPin.value
    .map((c) => String(c ?? "").replace(/\D/g, ""))
    .join("")
    .slice(0, 6),
);

const openRegenModal = () => {
  regenPin.value = [];
  freshCodes.value = null;
  isRegenOpen.value = true;
};

const onRegenerate = async () => {
  if (isRegenerating.value || regenCode.value.length !== 6) return;

  isRegenerating.value = true;

  try {
    const res = await $fetch<RecoveryCodesResponse>(
      "/api/auth/2fa/recovery-codes",
      {
        method: "POST",
        body: { code: regenCode.value },
      },
    );

    freshCodes.value = res.recoveryCodes;
    await refresh();

    toast.add({
      title: "Recovery codes regenerated",
      description: "Previous unused codes have been invalidated.",
      color: "success",
      icon: "i-lucide-key-round",
    });
  } catch (error) {
    let description = "Unable to verify code. Please try again.";

    if (error instanceof FetchError && error.statusCode === 429) {
      description = "Too many verification attempts. Please wait a moment.";
    } else if (error instanceof FetchError && error.statusCode === 400) {
      description = "Invalid 6-digit authenticator code.";
    }

    regenPin.value = [];

    toast.add({
      title: "Verification failed",
      description,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    isRegenerating.value = false;
  }
};

// ── Reveal QR to pair another device (step-up auth) ──────────────────────

type RevealQrResponse = {
  qrSvg: string;
  secret: string;
  issuer: string;
  account: string;
};

const isRevealOpen = ref(false);
const revealPassword = ref("");
const revealCode = ref("");
const isRevealing = ref(false);
const revealedQr = ref<RevealQrResponse | null>(null);
const copiedRevealedSecret = ref(false);

const openRevealModal = () => {
  revealPassword.value = "";
  revealCode.value = "";
  revealedQr.value = null;
  copiedRevealedSecret.value = false;
  isRevealOpen.value = true;
};

watch(isRevealOpen, (open) => {
  if (!open) {
    revealPassword.value = "";
    revealCode.value = "";
    revealedQr.value = null;
  }
});

const onRevealQr = async () => {
  if (isRevealing.value || !revealPassword.value || !revealCode.value.trim()) {
    return;
  }

  isRevealing.value = true;

  try {
    revealedQr.value = await $fetch<RevealQrResponse>("/api/auth/2fa/reveal", {
      method: "POST",
      body: {
        password: revealPassword.value,
        code: revealCode.value.trim(),
      },
    });
  } catch (error) {
    let description = "Check your password and verification code.";

    if (error instanceof FetchError && error.statusCode === 429) {
      description = "Too many attempts. Please wait before trying again.";
    }

    toast.add({
      title: "Verification failed",
      description,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    isRevealing.value = false;
  }
};

const copyRevealedSecret = async () => {
  if (!revealedQr.value) return;

  try {
    await navigator.clipboard.writeText(
      revealedQr.value.secret.replace(/\s+/g, ""),
    );
    copiedRevealedSecret.value = true;
    setTimeout(() => (copiedRevealedSecret.value = false), 2000);
  } catch {
    toast.add({
      title: "Copy failed",
      description: "Select the key and copy it manually.",
      color: "error",
    });
  }
};

// ── Switch / reset authenticator ─────────────────────────────────────────

const isResetOpen = ref(false);
const resetPassword = ref("");
const resetCode = ref("");
const isResetting = ref(false);

const openResetModal = () => {
  resetPassword.value = "";
  resetCode.value = "";
  isResetOpen.value = true;
};

const onResetAuthenticator = async () => {
  if (isResetting.value || !resetPassword.value || !resetCode.value.trim()) {
    return;
  }

  isResetting.value = true;

  try {
    await $fetch("/api/auth/2fa/reset", {
      method: "POST",
      body: {
        password: resetPassword.value,
        code: resetCode.value.trim(),
      },
    });

    toast.add({
      title: "Authenticator removed",
      description: "Pair your new authenticator device now.",
      color: "warning",
      icon: "i-lucide-shield-alert",
    });

    isResetOpen.value = false;
    await fetchUser();
    await navigateTo("/2fa/setup", { replace: true });
  } catch (error) {
    let description = "Check your password and verification code.";

    if (error instanceof FetchError && error.statusCode === 429) {
      description = "Too many attempts. Please wait before trying again.";
    }

    toast.add({
      title: "Reset failed",
      description,
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    isResetting.value = false;
  }
};

// ── Revoke other sessions ────────────────────────────────────────────────

const isRevokingOthers = ref(false);

const onRevokeOthers = async () => {
  if (isRevokingOthers.value) return;

  isRevokingOthers.value = true;

  try {
    const res = await $fetch<{ success: boolean; revoked: number }>(
      "/api/auth/sessions/revoke-others",
      { method: "POST" },
    );

    await refresh();

    toast.add({
      title: "Other sessions signed out",
      description:
        res.revoked > 0
          ? `Revoked ${res.revoked} other active session(s).`
          : "No other active sessions were found.",
      color: "success",
      icon: "i-lucide-shield-check",
    });
  } catch {
    toast.add({
      title: "Action failed",
      description: "Unable to revoke other sessions.",
      color: "error",
    });
  } finally {
    isRevokingOthers.value = false;
  }
};
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="rise" style="--i: 0">
      <p class="eyebrow">Account security · {{ user?.email }}</p>
      <h1
        class="mt-1.5 text-2xl font-semibold tracking-tight text-highlighted sm:text-[28px]"
      >
        Security & Two-Factor Auth
      </h1>
      <p class="mt-1 text-sm text-muted">
        Manage your TOTP authenticator, single-use recovery codes, and active
        sessions.
      </p>
    </div>

    <div v-if="pending && !security" class="grid gap-4 md:grid-cols-2">
      <USkeleton class="h-48 rounded-xl" />
      <USkeleton class="h-48 rounded-xl" />
    </div>

    <div v-else-if="security" class="grid gap-4 lg:grid-cols-2">
      <!-- TOTP Authenticator card -->
      <section class="rise panel flex flex-col justify-between p-5" style="--i: 1">
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3">
              <div
                class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-success/30 bg-success/10 text-success"
              >
                <UIcon name="i-lucide-shield-check" class="size-5" />
              </div>
              <div>
                <h2 class="text-base font-semibold text-highlighted">
                  Authenticator App (TOTP)
                </h2>
                <p class="text-xs text-muted">
                  Enabled {{ formatDateTime(security.twoFactor.enabledAt) }}
                </p>
              </div>
            </div>

            <UBadge color="success" variant="subtle" size="sm">Active</UBadge>
          </div>

          <p class="text-sm leading-relaxed text-muted">
            Your account requires a 6-digit RFC 6238 code on every sign-in. Your
            shared secret is encrypted at rest using AES-256-GCM bound to your
            account ID, and previously accepted time steps are blocked against
            replay.
          </p>

          <div
            class="flex flex-wrap gap-2 font-mono text-[11px] text-dimmed"
          >
            <span class="rounded border border-default px-2 py-0.5">
              RFC 6238 · SHA-1 · 30s
            </span>
            <span class="rounded border border-default px-2 py-0.5">
              AES-256-GCM + AAD
            </span>
            <span class="rounded border border-default px-2 py-0.5">
              Replay guard
            </span>
          </div>
        </div>

        <div class="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-default pt-4">
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-qr-code"
            @click="openRevealModal"
          >
            Add another device
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-smartphone"
            @click="openResetModal"
          >
            Switch authenticator
          </UButton>
        </div>
      </section>

      <!-- Recovery Codes card -->
      <section class="rise panel flex flex-col justify-between p-5" style="--i: 2">
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3">
              <div
                class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-default bg-muted/60 text-highlighted"
              >
                <UIcon name="i-lucide-key-round" class="size-5" />
              </div>
              <div>
                <h2 class="text-base font-semibold text-highlighted">
                  Recovery Codes
                </h2>
                <p class="text-xs text-muted">
                  Single-use SHA-256 hashed backup codes
                </p>
              </div>
            </div>

            <UBadge
              :color="
                security.twoFactor.recoveryCodesRemaining <= 3
                  ? 'warning'
                  : 'neutral'
              "
              variant="subtle"
              size="sm"
              class="tabular"
            >
              {{ security.twoFactor.recoveryCodesRemaining }} / 10 left
            </UBadge>
          </div>

          <p class="text-sm leading-relaxed text-muted">
            Use a recovery code if you lose your authenticator device. Plaintext
            codes are never stored on the server — regenerating creates 10 fresh
            codes and immediately invalidates all previous ones.
          </p>
        </div>

        <div class="mt-6 flex items-center justify-end border-t border-default pt-4">
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-refresh-cw"
            @click="openRegenModal"
          >
            Regenerate codes
          </UButton>
        </div>
      </section>

      <!-- Sessions & Verification card (full width) -->
      <section class="rise panel p-5 lg:col-span-2" style="--i: 3">
        <div
          class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="space-y-1">
            <h2 class="text-base font-semibold text-highlighted">
              Sessions & Account Verification
            </h2>
            <p class="text-xs text-muted">
              256-bit random tokens hashed with SHA-256 · HttpOnly & SameSite=Lax
              cookies
            </p>
          </div>

          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-log-out"
            :loading="isRevokingOthers"
            :disabled="security.sessions.active <= 1 || isRevokingOthers"
            @click="onRevokeOthers"
          >
            Sign out other devices
          </UButton>
        </div>

        <dl
          class="mt-5 grid gap-4 border-t border-default pt-4 sm:grid-cols-3"
        >
          <div>
            <dt class="eyebrow">Active sessions</dt>
            <dd class="tabular mt-1 text-lg font-semibold text-highlighted">
              {{ security.sessions.active }}
            </dd>
          </div>
          <div>
            <dt class="eyebrow">Current session expires</dt>
            <dd class="tabular mt-1 text-sm font-medium text-highlighted">
              {{ formatDateTime(security.sessions.currentExpiresAt) }}
            </dd>
          </div>
          <div>
            <dt class="eyebrow">Email verified</dt>
            <dd class="tabular mt-1 text-sm font-medium text-highlighted">
              {{ formatDateTime(security.emailVerifiedAt) }}
            </dd>
          </div>
        </dl>
      </section>
    </div>

    <!-- Regenerate recovery codes modal -->
    <UModal
      v-model:open="isRegenOpen"
      :title="freshCodes ? 'Your new recovery codes' : 'Regenerate recovery codes'"
      :description="
        freshCodes
          ? 'Store these somewhere safe. They will not be shown again.'
          : 'Confirm with a current 6-digit code from your authenticator.'
      "
      :dismissible="!isRegenerating"
    >
      <template #body>
        <div v-if="freshCodes" class="space-y-4">
          <RecoveryCodesPanel :codes="freshCodes" />
          <UButton block @click="isRegenOpen = false">Done</UButton>
        </div>

        <form v-else class="space-y-4" @submit.prevent="onRegenerate">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-highlighted">
              Authenticator code
            </span>
            <TotpTimer />
          </div>

          <div class="flex justify-center">
            <UPinInput
              v-model="regenPin"
              :length="6"
              otp
              autofocus
              type="text"
              size="lg"
              placeholder="·"
              :disabled="isRegenerating"
              @complete="onRegenerate"
            />
          </div>

          <div class="flex justify-end gap-2 pt-2">
            <UButton
              type="button"
              color="neutral"
              variant="outline"
              :disabled="isRegenerating"
              @click="isRegenOpen = false"
            >
              Cancel
            </UButton>
            <UButton
              type="submit"
              :loading="isRegenerating"
              :disabled="regenCode.length !== 6 || isRegenerating"
            >
              Regenerate
            </UButton>
          </div>
        </form>
      </template>
    </UModal>

    <!-- Pair another device (reveal QR with step-up auth) -->
    <UModal
      v-model:open="isRevealOpen"
      :title="revealedQr ? 'Scan with your second device' : 'Add another authenticator device'"
      :description="
        revealedQr
          ? 'Scan this QR code on another phone to generate the same 6-digit codes. Close this dialog when done.'
          : 'Re-authenticate with your password and current code to reveal your QR code.'
      "
      :dismissible="!isRevealing"
    >
      <template #body>
        <div v-if="revealedQr" class="space-y-4">
          <div class="flex flex-col items-center gap-3">
            <div
              class="rounded-xl bg-white p-3 shadow-xs ring-1 ring-black/5"
              aria-label="Authenticator QR code"
            >
              <div class="size-44 [&>svg]:size-full" v-html="revealedQr.qrSvg" />
            </div>

            <p class="font-mono text-[11px] text-dimmed">
              {{ revealedQr.issuer }} · {{ revealedQr.account }}
            </p>

            <div
              class="flex w-full items-center justify-between gap-2 rounded-lg border border-default bg-muted/50 px-3 py-2"
            >
              <code
                class="break-all font-mono text-xs tracking-wider text-highlighted select-all"
              >
                {{ revealedQr.secret }}
              </code>
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                :icon="copiedRevealedSecret ? 'i-lucide-check' : 'i-lucide-copy'"
                :aria-label="copiedRevealedSecret ? 'Copied' : 'Copy secret key'"
                @click="copyRevealedSecret"
              />
            </div>
          </div>

          <UButton block @click="isRevealOpen = false">Done</UButton>
        </div>

        <form v-else class="space-y-4" @submit.prevent="onRevealQr">
          <UFormField label="Current password" required>
            <UInput
              v-model="revealPassword"
              type="password"
              autocomplete="current-password"
              placeholder="Enter your password"
              class="w-full"
              :disabled="isRevealing"
            />
          </UFormField>

          <UFormField
            label="Authenticator or recovery code"
            hint="6-digit TOTP or xxxxx-xxxxx"
            required
          >
            <UInput
              v-model="revealCode"
              placeholder="123456 or xxxxx-xxxxx"
              autocomplete="off"
              class="w-full font-mono"
              :disabled="isRevealing"
            />
          </UFormField>

          <div class="flex justify-end gap-2 pt-2">
            <UButton
              type="button"
              color="neutral"
              variant="outline"
              :disabled="isRevealing"
              @click="isRevealOpen = false"
            >
              Cancel
            </UButton>
            <UButton
              type="submit"
              :loading="isRevealing"
              :disabled="!revealPassword || !revealCode.trim() || isRevealing"
            >
              Show QR code
            </UButton>
          </div>
        </form>
      </template>
    </UModal>

    <!-- Switch / reset authenticator modal -->
    <UModal
      v-model:open="isResetOpen"
      title="Switch authenticator app"
      description="Removes your current TOTP secret and sends you immediately to pair a new device. Other sessions will be signed out."
      :dismissible="!isResetting"
    >
      <template #body>
        <form class="space-y-4" @submit.prevent="onResetAuthenticator">
          <UFormField label="Current password" required>
            <UInput
              v-model="resetPassword"
              type="password"
              autocomplete="current-password"
              placeholder="Enter your password"
              class="w-full"
              :disabled="isResetting"
            />
          </UFormField>

          <UFormField
            label="Authenticator or recovery code"
            hint="6-digit TOTP or xxxxx-xxxxx"
            required
          >
            <UInput
              v-model="resetCode"
              placeholder="123456 or xxxxx-xxxxx"
              autocomplete="off"
              class="w-full font-mono"
              :disabled="isResetting"
            />
          </UFormField>

          <div class="flex justify-end gap-2 pt-2">
            <UButton
              type="button"
              color="neutral"
              variant="outline"
              :disabled="isResetting"
              @click="isResetOpen = false"
            >
              Cancel
            </UButton>
            <UButton
              type="submit"
              color="warning"
              :loading="isResetting"
              :disabled="!resetPassword || !resetCode.trim() || isResetting"
            >
              Continue to re-pair
            </UButton>
          </div>
        </form>
      </template>
    </UModal>
  </div>
</template>
