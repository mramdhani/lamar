import { loginRequestSchema } from "#shared/schemas/auth";
import type { LoginResponse } from "#shared/types/auth";
import type { RowDataPacket } from "mysql2";
import { verifyTurnstile } from "../../utils/turnstile";
import {
  loginIpLimiter,
  loginEmailLimiter,
  consumeRateLimit,
  resetRateLimit,
  getClientIp,
} from "../../utils/rate-limit";
import { pool } from "../../utils/db";
import { hashToken } from "../../utils/token";
import { verifyPassword, DUMMY_PASSWORD_HASH } from "../../utils/password";
import { createSession } from "../../utils/session";
import { setSessionCookie } from "../../utils/session-cookie";
import { createMfaChallenge } from "../../utils/mfa-challenge";

export default defineEventHandler(async (event): Promise<LoginResponse> => {
  setResponseHeader(event, "Cache-Control", "no-store");

  // 1. Identify client & IP rate limiting
  const ip = getClientIp(event);

  await consumeRateLimit(event, loginIpLimiter, ip, "Too many login attempts");

  // 2. Validate request
  const body = await readBody(event);
  const result = loginRequestSchema.safeParse(body);

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Validation failed",
      data: result.error.flatten(),
    });
  }

  const { email, password, turnstileToken } = result.data;

  // 3. Verify Turnstile
  const verification = await verifyTurnstile(turnstileToken, "login").catch(
    () => {
      throw createError({
        statusCode: 503,
        statusMessage: "Security verification temporarily unavailable",
      });
    },
  );

  if (verification.success !== true) {
    throw createError({
      statusCode: 400,
      statusMessage: "Security verification failed",
    });
  }

  // 4. Per-account rate limiting (keyed by email hash, never plaintext)
  const emailHash = hashToken(email);

  await consumeRateLimit(
    event,
    loginEmailLimiter,
    emailHash,
    "Too many login attempts",
  );

  // 5. Find user by email
  const [users] = await pool
    .execute<RowDataPacket[]>(
      `SELECT id, name, email, password_hash, email_verified_at, totp_enabled_at
       FROM users
       WHERE email = ?`,
      [email],
    )
    .catch(() => {
      console.error("Failed to retrieve user");

      throw createError({
        statusCode: 500,
        statusMessage: "Unable to process login request",
      });
    });

  const user = users[0];

  // 6. Verify password (dummy hash keeps timing constant for unknown emails)
  const passwordHash = user?.password_hash ?? DUMMY_PASSWORD_HASH;

  const isPasswordValid = await verifyPassword(password, passwordHash).catch(
    () => {
      console.error("Password verification failed");

      throw createError({
        statusCode: 500,
        statusMessage: "Unable to process login request",
      });
    },
  );

  if (!user || !isPasswordValid) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid email or password",
    });
  }

  // 7. Check email verification status
  if (!user.email_verified_at) {
    throw createError({
      statusCode: 403,
      statusMessage: "Email verification required",
      data: {
        code: "EMAIL_NOT_VERIFIED",
      },
    });
  }

  await resetRateLimit(loginEmailLimiter, emailHash);

  // 8. Second factor: no session until the TOTP challenge is passed
  if (user.totp_enabled_at) {
    try {
      await createMfaChallenge(event, user.id);
    } catch {
      console.error("Failed to create two-factor challenge");

      throw createError({
        statusCode: 503,
        statusMessage: "Service temporarily unavailable",
      });
    }

    return {
      success: true,
      mfaRequired: true,
      message: "Two-factor verification required",
    };
  }

  // 9. Account without 2FA yet → session that can only be used to enroll
  try {
    const session = await createSession(user.id);

    setSessionCookie(event, session.token, session.maxAge);
  } catch {
    console.error("Failed to create authentication session");

    throw createError({
      statusCode: 500,
      statusMessage: "Unable to create authentication session",
    });
  }

  return {
    success: true,
    mfaRequired: false,
    message: "Login successful",
  };
});
