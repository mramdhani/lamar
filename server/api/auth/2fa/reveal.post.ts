import { renderSVG } from "uqr";
import { resetTwoFactorSchema } from "#shared/schemas/auth";
import { requireAuth } from "../../../utils/auth";
import { verifyPassword } from "../../../utils/password";
import { decryptSecret, totpSecretContext } from "../../../utils/crypto";
import {
  buildOtpauthUri,
  formatSecretForDisplay,
} from "../../../utils/totp";
import { getUserTotpState, verifySecondFactor } from "../../../utils/two-factor";
import {
  consumeRateLimit,
  resetRateLimit,
  twoFactorUserLimiter,
} from "../../../utils/rate-limit";

/**
 * Step-up re-authenticated reveal of the current TOTP QR code so the user can
 * pair a second device without rotating their existing secret.
 * Requires both the account password AND a valid TOTP/recovery code.
 */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  const user = await requireAuth(event);
  const limiterKey = String(user.id);

  await consumeRateLimit(
    event,
    twoFactorUserLimiter,
    limiterKey,
    "Too many verification attempts",
  );

  const body = await readBody(event);
  const result = resetTwoFactorSchema.safeParse(body);

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Validation failed",
      data: result.error.flatten(),
    });
  }

  const state = await getUserTotpState(user.id);

  if (!state?.totp_enabled_at || !state.totp_secret_encrypted) {
    throw createError({
      statusCode: 400,
      statusMessage: "Two-factor authentication is not enabled",
    });
  }

  const isPasswordValid = await verifyPassword(
    result.data.password,
    state.password_hash,
  ).catch(() => false);

  if (!isPasswordValid) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid password or code",
      data: { code: "INVALID_CREDENTIALS" },
    });
  }

  const factor = await verifySecondFactor(user.id, result.data.code).catch(
    () => null,
  );

  if (!factor) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid password or code",
      data: { code: "INVALID_CREDENTIALS" },
    });
  }

  const secret = decryptSecret(
    state.totp_secret_encrypted,
    totpSecretContext(user.id),
  );

  const config = useRuntimeConfig(event);
  const issuer = String(config.totp.issuer || "Lamar");
  const otpauthUri = buildOtpauthUri(secret, user.email, issuer);

  await resetRateLimit(twoFactorUserLimiter, limiterKey);

  return {
    qrSvg: renderSVG(otpauthUri, {
      ecc: "M",
      border: 2,
      whiteColor: "#ffffff",
      blackColor: "#09090b",
    }),
    secret: formatSecretForDisplay(secret),
    issuer,
    account: user.email,
  };
});
