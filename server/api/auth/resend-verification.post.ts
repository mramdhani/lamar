import { resendVerificationRequestSchema } from "#shared/schemas/auth";
import { RateLimiterRes } from "rate-limiter-flexible";
import {
  resendVerificationIpLimiter,
  resendVerificationEmailLimiter,
} from "../../utils/rate-limit";
import { verifyTurnstile } from "../../utils/turnstile";
import { hashToken } from "../../utils/token";
import { pool } from "../../utils/db";
import type { RowDataPacket } from "mysql2";
import {
  revokeEmailVerificationTokens,
  createEmailVerificationToken,
  sendVerificationEmail,
} from "../../utils/email-verification";

export default defineEventHandler(async (event) => {
  // 1. Get client IP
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
    await resendVerificationIpLimiter.consume(ip);
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      const retryAfter = Math.ceil(error.msBeforeNext / 1000);

      setResponseHeader(event, "Retry-After", retryAfter);

      throw createError({
        statusCode: 429,
        statusMessage: "Too many verification requests",
        data: { retryAfter },
      });
    }

    throw createError({
      statusCode: 503,
      statusMessage: "Service temporarily unavailable",
    });
  }

  // 3. Request validation
  const body = await readBody(event);
  const result = resendVerificationRequestSchema.safeParse(body);

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Validation failed",
      data: result.error.flatten(),
    });
  }

  const { email, turnstileToken } = result.data;

  // 4. Turnstile verification
  const verification = await verifyTurnstile(
    turnstileToken,
    "resend_verification",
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

  // 5. Email rate limiting
  const emailHash = hashToken(email);

  try {
    await resendVerificationEmailLimiter.consume(emailHash);
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      const retryAfter = Math.ceil(error.msBeforeNext / 1000);

      setResponseHeader(event, "Retry-After", retryAfter);

      throw createError({
        statusCode: 429,
        statusMessage: "Too many verification requests",
        data: { retryAfter },
      });
    }

    throw createError({
      statusCode: 503,
      statusMessage: "Service temporarily unavailable",
    });
  }

  // Temporary response for development testing
  // 6. Generic response
  const response = {
    success: true,
    message:
      "If your account exists and is not verified, a verification email will be sent.",
  };

  let token: string | null = null;

  try {
    const connection = await pool.getConnection();
    let connectionUsable = true;

    try {
      await connection.beginTransaction();

      // 7. Find and lock user
      const [users] = await connection.execute<RowDataPacket[]>(
        `SELECT id, email_verified_at
       FROM users
       WHERE email = ?
       FOR UPDATE`,
        [email],
      );

      const user = users[0];

      // 8. Skip unknown or verified account
      if (!user || user.email_verified_at) {
        await connection.commit();
        return response;
      }

      // 9. Revoke previous tokens
      await revokeEmailVerificationTokens(connection, user.id);

      // 10. Generate new token
      token = await createEmailVerificationToken(connection, user.id);

      await connection.commit();
    } catch (error) {
      try {
        await connection.rollback();
      } catch {
        connectionUsable = false;
        connection.destroy();

        console.error("Failed to rollback resend transaction");
      }

      throw error;
    } finally {
      if (connectionUsable) {
        connection.release();
      }
    }
  } catch (error) {
    console.error("Failed to create verification token");

    throw createError({
      statusCode: 500,
      statusMessage: "Unable to process verification request",
    });
  }

  // 11. Send email after transaction
  if (token) {
    try {
      await sendVerificationEmail(email, token);
    } catch (error) {
      console.error("Failed to resend verification email");
    }
  }

  // 12. Return generic response
  return response;
});
