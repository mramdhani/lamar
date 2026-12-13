<script setup lang="ts">
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
  authFlow: "signup",
  authStep: 3,
});

type TokenStatus = "valid" | "verified" | "expired" | "invalid";

const route = useRoute();
const router = useRouter();

const token = computed(() =>
  typeof route.query.token === "string" ? route.query.token : "",
);

const isChecking = ref(true);
const isSubmitting = ref(false);
const isVerified = ref(false);
const tokenStatus = ref<TokenStatus | null>(null);
const errorMessage = ref("");

const checkToken = async () => {
  isChecking.value = true;
  errorMessage.value = "";
  tokenStatus.value = null;

  try {
    if (!token.value) {
      tokenStatus.value = "invalid";
      return;
    }

    const response = await $fetch<{ status: TokenStatus }>(
      "/api/auth/verify-email/check",
      {
        method: "POST",
        body: { token: token.value },
      },
    );

    tokenStatus.value = response.status;

    if (response.status === "verified") {
      await router.replace({ query: {} });
    }
  } catch (error) {
    if (error instanceof FetchError && error.statusCode === 429) {
      errorMessage.value = "Too many attempts. Please wait before trying again.";
    } else {
      errorMessage.value =
        "Unable to check verification status. Please try again.";
    }
  } finally {
    isChecking.value = false;
  }
};

const onVerify = async () => {
  if (isSubmitting.value || !token.value || isVerified.value) return;

  isSubmitting.value = true;
  errorMessage.value = "";

  try {
    await $fetch("/api/auth/verify-email", {
      method: "POST",
      body: { token: token.value },
    });

    isVerified.value = true;
    tokenStatus.value = "verified";

    await router.replace({ query: {} });
  } catch (error) {
    if (error instanceof FetchError) {
      switch (error.statusCode) {
        case 400:
          errorMessage.value =
            "This verification link is invalid, expired, or has already been used.";
          break;
        case 429:
          errorMessage.value = "Too many attempts. Please try again later.";
          break;
        case 503:
          errorMessage.value =
            "Verification service is temporarily unavailable.";
          break;
        case undefined:
          errorMessage.value =
            "Connection failed. Please check your internet connection.";
          break;
        default:
          errorMessage.value = "Something went wrong. Please try again later.";
      }
    } else {
      errorMessage.value = "An unexpected error occurred. Please try again.";
    }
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
        eyebrow="Email verification"
        title="Validating link"
        description="Checking token integrity and expiration..."
      />
    </template>

    <!-- Valid -->
    <template v-else-if="tokenStatus === 'valid'">
      <div
        class="rise inline-flex size-11 items-center justify-center rounded-xl border border-default bg-muted/60 text-primary"
        style="--i: 0"
      >
        <UIcon name="i-lucide-mail-check" class="size-5" />
      </div>
      <AuthHeading
        eyebrow="Email verification"
        title="Confirm your email"
        description="Activate your account to proceed to two-factor authenticator setup."
      />
      <UButton
        block
        size="lg"
        :loading="isSubmitting"
        :disabled="isSubmitting"
        @click="onVerify"
      >
        Verify email address
      </UButton>
    </template>

    <!-- Verified -->
    <template v-else-if="tokenStatus === 'verified'">
      <div
        class="rise inline-flex size-11 items-center justify-center rounded-xl border border-success/30 bg-success/10 text-success"
        style="--i: 0"
      >
        <UIcon name="i-lucide-circle-check" class="size-5" />
      </div>
      <AuthHeading
        eyebrow="Email verified"
        :title="isVerified ? 'Email confirmed' : 'Already verified'"
        description="Your email address is verified. Sign in to set up your authenticator app."
      />
      <UButton block size="lg" to="/">Continue to sign in</UButton>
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
        title="Verification link expired"
        description="Verification links expire after 30 minutes for security. Request a new one below."
      />
      <UButton block size="lg" to="/resend-verification">
        Resend verification email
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
        eyebrow="Invalid token"
        title="Link not recognized"
        description="This verification link is invalid, revoked, or has already been used."
      />
      <div class="space-y-2.5">
        <UButton block size="lg" to="/resend-verification">
          Request new link
        </UButton>
        <UButton block size="lg" variant="ghost" color="neutral" to="/">
          Back to sign in
        </UButton>
      </div>
    </template>

    <UAlert
      v-if="errorMessage"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Verification failed"
      :description="errorMessage"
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
