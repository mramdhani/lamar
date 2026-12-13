import { resetTwoFactorSchema } from "#shared/schemas/auth";
import { requireAuth } from "../../../utils/auth";
import { withTransaction } from "../../../utils/db";
import { verifyPassword } from "../../../utils/password";
import { getUserTotpState, verifySecondFactor } from "../../../utils/two-factor";
import { revokeOtherSessions } from "../../../utils/session";
import {
  consumeRateLimit,
  resetRateLimit,
  twoFactorUserLimiter,
} from "../../../utils/rate-limit";

/**
 * Removes the current authenticator so the user can enroll a new device.
 * Because 2FA is mandatory, the user is immediately routed back into the
 * enrollment flow. Requires the password AND a TOTP or recovery code.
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

  if (!state) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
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

  try {
    await withTransaction(async (connection) => {
      await connection.execute(
        `UPDATE users
         SET totp_secret_encrypted = NULL,
             totp_enabled_at = NULL,
             totp_last_used_step = NULL
         WHERE id = ?`,
        [user.id],
      );

      await connection.execute(
        "DELETE FROM user_recovery_codes WHERE user_id = ?",
        [user.id],
      );
    });
  } catch {
    console.error("Failed to reset two-factor authentication");

    throw createError({
      statusCode: 500,
      statusMessage: "Unable to reset two-factor authentication",
    });
  }

  await resetRateLimit(twoFactorUserLimiter, limiterKey);
  await revokeOtherSessions(user.id, user.sessionId).catch(() => {
    console.error("Failed to revoke other sessions");
  });

  return {
    success: true,
    message: "Authenticator removed. Please set up a new one.",
  };
});
