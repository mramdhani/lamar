import { registerRequestSchema } from "#shared/schemas/auth";
import { RateLimiterRes } from "rate-limiter-flexible";
import type { RowDataPacket, ResultSetHeader } from "mysql2";

import { pool } from "../../utils/db";
import { hashPassword } from "../../utils/password";
import { registerLimiter } from "../../utils/rate-limit";
import { verifyTurnstile } from "../../utils/turnstile";

import {
  createEmailVerificationToken,
  sendVerificationEmail,
} from "../../utils/email-verification";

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

  // 2. Rate limiting
  try {
    await registerLimiter.consume(ip);
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      const retryAfter = Math.ceil(error.msBeforeNext / 1000);

      setResponseHeader(event, "Retry-After", retryAfter);

      throw createError({
        statusCode: 429,
        statusMessage: "Too many registration attempts",
        data: {
          retryAfter,
        },
      });
    }

    console.error("Rate limiter unavailable");

    throw createError({
      statusCode: 503,
      statusMessage: "Service temporarily unavailable",
    });
  }

  // 3. Request validation
  const body = await readBody(event);
  const result = registerRequestSchema.safeParse(body);

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Validation failed",
      data: result.error.flatten(),
    });
  }

  const { name, email, password, turnstileToken } = result.data;

  // 4. Turnstile verification
  const verification = await verifyTurnstile(turnstileToken, "register").catch(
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

  // 5. Check existing email
  const [users] = await pool
    .execute<RowDataPacket[]>("SELECT id FROM users WHERE email = ?", [email])
    .catch(() => {
      console.error("Failed to check existing email");

      throw createError({
        statusCode: 500,
        statusMessage: "Failed to register user",
      });
    });

  if (users.length > 0) {
    throw createError({
      statusCode: 409,
      statusMessage: "Email already registered",
    });
  }

  // 6. Create user and verification token
  let token: string;

  try {
    const passwordHash = await hashPassword(password);
    const connection = await pool.getConnection();

    let connectionUsable = true;

    try {
      await connection.beginTransaction();

      const [response] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (name, email, password_hash)
         VALUES (?, ?, ?)`,
        [name, email, passwordHash],
      );

      const userId = response.insertId;

      token = await createEmailVerificationToken(connection, userId);

      await connection.commit();
    } catch (error) {
      try {
        await connection.rollback();
      } catch {
        connectionUsable = false;
        connection.destroy();

        console.error("Failed to rollback registration transaction");
      }

      throw error;
    } finally {
      if (connectionUsable) {
        connection.release();
      }
    }
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "ER_DUP_ENTRY"
    ) {
      throw createError({
        statusCode: 409,
        statusMessage: "Email already registered",
      });
    }

    console.error("Failed to register user");

    throw createError({
      statusCode: 500,
      statusMessage: "Failed to register user",
    });
  }

  // 7. Send verification email
  let emailSent = false;

  try {
    await sendVerificationEmail(email, token);

    emailSent = true;
  } catch {
    console.error("Failed to send verification email");
  }

  // 8. Return registration response
  setResponseStatus(event, 201);

  return {
    success: true,
    emailSent,
    message: emailSent
      ? "Account created. Please verify your email."
      : "Account created, but verification email could not be sent.",
  };
});
