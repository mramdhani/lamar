import { loginRequestSchema } from "#shared/schemas/auth";
import { RateLimiterRes } from "rate-limiter-flexible";
import { verifyTurnstile } from "../../utils/turnstile";
import { loginIpLimiter, loginEmailLimiter } from "../../utils/rate-limit";
import { pool } from "../../utils/db";
import { hashToken } from "../../utils/token";
import type { RowDataPacket } from "mysql2";
import { verifyPassword, DUMMY_PASSWORD_HASH } from "../../utils/password";
import { createSession } from "../../utils/session";
import { setSessionCookie } from "../../utils/session-cookie";

export default defineEventHandler(async (event) => {
  // 1. Identify client IP
  const ip = getRequestIP(event, {
    xForwardedFor: import.meta.dev,
  });

  if (!ip) {
    throw createError({
      statusCode: 400,
      statusMessage: "Unable to identify client",
    });
  }

  // 2. IP rate limiting
  try {
    await loginIpLimiter.consume(ip);
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      const retryAfter = Math.ceil(error.msBeforeNext / 1000);

      setResponseHeader(event, "Retry-After", retryAfter);

      throw createError({
        statusCode: 429,
        statusMessage: "Too many login attempts",
        data: { retryAfter },
      });
    }

    console.error("Login rate limiter unavailable");

    throw createError({
      statusCode: 503,
      statusMessage: "Service temporarily unavailable",
    });
  }

  // 3. Validate request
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

  // 4. Verify Turnstile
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

  // 5. Email rate limiting
  const emailHash = hashToken(email);

  try {
    await loginEmailLimiter.consume(emailHash);
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      const retryAfter = Math.ceil(error.msBeforeNext / 1000);

      setResponseHeader(event, "Retry-After", retryAfter);

      throw createError({
        statusCode: 429,
        statusMessage: "Too many login attempts",
        data: { retryAfter },
      });
    }

    console.error("Email rate limiter unavailable");

    throw createError({
      statusCode: 503,
      statusMessage: "Service temporarily unavailable",
    });
  }

  // 6. Find user by email
  const [users] = await pool
    .execute<RowDataPacket[]>(
      `SELECT id, name, email, password_hash, email_verified_at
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

  // 7. Verify password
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

  // 8. Check email verification status
  if (!user.email_verified_at) {
    throw createError({
      statusCode: 403,
      statusMessage: "Email verification required",
      data: {
        code: "EMAIL_NOT_VERIFIED",
      },
    });
  }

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

  try {
    await loginEmailLimiter.delete(emailHash);
  } catch {
    console.error("Failed to reset login email rate limiter");
  }

  setResponseHeader(event, "Cache-Control", "no-store");

  return {
    success: true,
    message: "Login successful",
  };
});
