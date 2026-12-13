<script setup lang="ts">
import { FetchError } from "ofetch";

definePageMeta({
  layout: "auth",
});

const route = useRoute();
const router = useRouter();

const token = computed(() => {
  return typeof route.query.token === "string" ? route.query.token : "";
});

const isSubmitting = ref(false);
const isVerified = ref(false);
const errorMessage = ref("");

const onVerify = async () => {
  if (isSubmitting.value || !token.value || isVerified.value) {
    return;
  }

  isSubmitting.value = true;
  errorMessage.value = "";

  try {
    await $fetch("/api/auth/verify-email", {
      method: "POST",
      body: {
        token: token.value,
      },
    });

    isVerified.value = true;
    tokenStatus.value = "verified";

    await router.replace({
      query: {},
    });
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
          break;
      }
    } else {
      errorMessage.value = "An unexpected error occurred. Please try again.";
    }
  } finally {
    isSubmitting.value = false;
  }
};

type TokenStatus = "valid" | "verified" | "expired" | "invalid";

const isChecking = ref(true);
const tokenStatus = ref<TokenStatus | null>(null);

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
        body: {
          token: token.value,
        },
      },
    );

    tokenStatus.value = response.status;
    if (response.status === "verified") {
      await router.replace({
        query: {},
      });
    }
  } catch (error) {
    errorMessage.value =
      "Unable to check verification status. Please try again.";
  } finally {
    isChecking.value = false;
  }
};
onMounted(() => {
  checkToken();
});
</script>

<template>
  <UCard>
    <div class="space-y-4 text-center">
      <!-- Checking token -->
      <template v-if="isChecking">
        <UIcon
          name="i-lucide-loader-circle"
          class="size-12 animate-spin text-primary"
        />

        <h1 class="text-2xl font-semibold">Checking verification status</h1>

        <p class="text-muted">Please wait a moment.</p>
      </template>

      <!-- Valid token -->
      <template v-else-if="tokenStatus === 'valid'">
        <UIcon name="i-lucide-mail-check" class="size-12 text-primary" />

        <h1 class="text-2xl font-semibold">Verify your email</h1>

        <p class="text-muted">
          Confirm your email address to activate your account.
        </p>

        <UButton
          block
          :loading="isSubmitting"
          :disabled="isSubmitting"
          @click="onVerify"
        >
          Verify Email Address
        </UButton>
      </template>

      <!-- Verified token -->
      <template v-else-if="tokenStatus === 'verified'">
        <UIcon name="i-lucide-circle-check" class="size-12 text-success" />

        <h1 class="text-2xl font-semibold">
          {{
            isVerified
              ? "Email successfully verified"
              : "Email already verified"
          }}
        </h1>

        <p class="text-muted">
          Your email address has been verified. You can now sign in to your
          account.
        </p>

        <UButton block to="/"> Sign In </UButton>
      </template>

      <!-- Expired token -->
      <template v-else-if="tokenStatus === 'expired'">
        <UIcon name="i-lucide-clock-alert" class="size-12 text-warning" />

        <h1 class="text-2xl font-semibold">Verification link expired</h1>

        <p class="text-muted">
          Your verification link has expired. Please request a new verification
          email.
        </p>

        <UButton block to="/resend-verification">
          Resend Verification Email
        </UButton>
      </template>

      <!-- Invalid token -->
      <template v-else-if="tokenStatus === 'invalid'">
        <UIcon name="i-lucide-circle-x" class="size-12 text-error" />

        <h1 class="text-2xl font-semibold">Invalid verification link</h1>

        <p class="text-muted">
          This verification link is invalid or no longer available.
        </p>

        <UButton block to="/" variant="outline"> Back to Sign In </UButton>
      </template>

      <!-- Request error -->
      <UAlert
        v-if="errorMessage"
        color="error"
        icon="i-lucide-circle-alert"
        title="Verification failed"
        :description="errorMessage"
      />

      <UButton
        v-if="!isChecking && tokenStatus === null"
        block
        variant="outline"
        @click="checkToken"
      >
        Try Again
      </UButton>
    </div>
  </UCard>
</template>
