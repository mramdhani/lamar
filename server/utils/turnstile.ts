type TurnstileResponse = {
  success: boolean;
  hostname?: string;
  action?: string;
  "error-codes"?: string[];
};
type TurnstileAction =
  | "register"
  | "login"
  | "forgot_password"
  | "resend_verification";

export const verifyTurnstile = async (
  token: string,
  expectedAction: TurnstileAction,
) => {
  const config = useRuntimeConfig();

  const verification = await $fetch<TurnstileResponse>(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      timeout: 5000,
      retry: 0,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        secret: config.turnstile.secretKey,
        response: token,
      }),
    },
  );
  const serviceErrors = [
    "missing-input-secret",
    "invalid-input-secret",
    "bad-request",
    "internal-error",
  ];

  const hasServiceError = verification["error-codes"]?.some((code) =>
    serviceErrors.includes(code),
  );

  if (hasServiceError) {
    throw new Error("Turnstile service verification failed");
  }

  if (
    verification.success !== true ||
    verification.hostname !== config.turnstile.expectedHostname ||
    verification.action !== expectedAction
  ) {
    return {
      ...verification,
      success: false,
    };
  }

  return verification;
};
