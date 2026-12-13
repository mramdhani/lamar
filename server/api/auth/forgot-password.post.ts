import { forgotPasswordRequestSchema } from "#shared/schemas/auth";
import type { RowDataPacket } from "mysql2";
import { withTransaction } from "../../utils/db";
import { verifyTurnstile } from "../../utils/turnstile";
import { hashToken } from "../../utils/token";
import {
  consumeRateLimit,
  forgotPasswordEmailLimiter,
  forgotPasswordIpLimiter,
  getClientIp,
} from "../../utils/rate-limit";
import {
  createPasswordResetToken,
  revokePasswordResetTokens,
  sendPasswordResetEmail,
} from "../../utils/password-reset";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  // 1. IP rate limiting
  const ip = getClientIp(event);

  await consumeRateLimit(
    event,
    forgotPasswordIpLimiter,
    ip,
    "Too many password reset requests",
  );

  // 2. Validate request
  const body = await readBody(event);
  const result = forgotPasswordRequestSchema.safeParse(body);

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Validation failed",
      data: result.error.flatten(),
    });
  }

  const { email, turnstileToken } = result.data;

  // 3. Verify Turnstile
  const verification = await verifyTurnstile(
    turnstileToken,
    "forgot_password",
  ).catch(() => {
    throw createError({
      statusCode: 503,
      statusMessage: "Security verification temporarily unavailable",
    });
  });

  if (verification.success !== true) {
    throw createError({
      statusCode: 400,
      statusMessage: "Security verification failed",
    });
  }

  // 4. Per-email rate limiting (keyed by SHA-256 hash)
  await consumeRateLimit(
    event,
    forgotPasswordEmailLimiter,
    hashToken(email),
    "Too many password reset requests",
  );

  // Generic anti-enumeration response
  const response = {
    success: true,
    message:
      "If an account exists for that email, a password reset link has been sent.",
  };

  let token: string | null = null;

  try {
    token = await withTransaction(async (connection) => {
      const [users] = await connection.execute<RowDataPacket[]>(
        `SELECT id, email_verified_at
         FROM users
         WHERE email = ?
         FOR UPDATE`,
        [email],
      );

      const user = users[0];

      // Only issue reset links for verified accounts
      if (!user || !user.email_verified_at) {
        return null;
      }

      await revokePasswordResetTokens(connection, user.id);

      return await createPasswordResetToken(connection, user.id);
    });
  } catch {
    console.error("Failed to create password reset token");

    throw createError({
      statusCode: 500,
      statusMessage: "Unable to process password reset request",
    });
  }

  if (token) {
    try {
      await sendPasswordResetEmail(email, token);
    } catch {
      console.error("Failed to send password reset email");
    }
  }

  return response;
});
