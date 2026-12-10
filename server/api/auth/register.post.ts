import { registerRequestSchema } from "#shared/schemas/auth";
import { verifyTurnstile } from "../../utils/turnstile";

import { pool } from "../../utils/db";
import { hashPassword } from "../../utils/password";
import type { RowDataPacket } from "mysql2";
import { registerLimiter } from "../../utils/rate-limit";
import { RateLimiterRes } from "rate-limiter-flexible";

export default defineEventHandler(async (event) => {
  const ip = getRequestIP(event, {
    xForwardedFor: import.meta.dev,
  });

  console.log("Request IP:", ip);
  console.log("Socket IP:", event.node.req.socket.remoteAddress);
  console.log("Forwarded IP:", getHeader(event, "x-forwarded-for"));
  console.log("Real IP:", getHeader(event, "x-real-ip"));

  if (!ip) {
    throw createError({
      statusCode: 400,
      statusMessage: "Unable to identify client",
    });
  }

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

  const [users] = await pool.execute<RowDataPacket[]>(
    "SELECT id FROM users WHERE email = ?",
    [email],
  );

  if (users.length > 0) {
    throw createError({
      statusCode: 409,
      statusMessage: "Email already registered",
    });
  }

  try {
    await pool.execute(
      `INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)`,
      [name, email, await hashPassword(password)],
    );

    setResponseStatus(event, 201);

    return {
      success: true,
      message: "User successfully registered",
    };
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

    console.error("Failed to register user", error);

    throw createError({
      statusCode: 500,
      statusMessage: "Failed to register user",
    });
  }
});
