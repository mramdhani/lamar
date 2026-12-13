import type { H3Event } from "h3";
import { RateLimiterRedis, RateLimiterRes } from "rate-limiter-flexible";
import { redis } from "./redis";

export const registerLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:register",
  points: 5,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

export const resendVerificationIpLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:resend-verification:ip",
  points: 3,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

export const resendVerificationEmailLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:resend-verification:email",
  points: 3,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

export const verifyEmailIpLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:verify-email:ip",
  points: 20,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

export const loginIpLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:login:ip",
  points: 10,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

export const loginEmailLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:login:email",
  points: 5,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

/** Second-factor attempts per IP (login challenge) */
export const twoFactorIpLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:2fa:ip",
  points: 10,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

/**
 * Second-factor attempts per account, shared by login, enrollment and
 * settings actions. Stops an attacker who knows the password from opening
 * fresh challenges to get unlimited guesses at a 6-digit code.
 */
export const twoFactorUserLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:2fa:user",
  points: 10,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

export const forgotPasswordIpLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:forgot-password:ip",
  points: 3,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

export const forgotPasswordEmailLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:forgot-password:email",
  points: 3,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

export const resetPasswordIpLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:reset-password:ip",
  points: 10,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});

/**
 * Consumes one point or throws 429 (limited) / 503 (Redis unavailable).
 * Failing closed means brute-force protection can't be bypassed by taking
 * Redis down.
 */
export const consumeRateLimit = async (
  event: H3Event,
  limiter: RateLimiterRedis,
  key: string,
  message: string,
) => {
  try {
    await limiter.consume(key);
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      const retryAfter = Math.ceil(error.msBeforeNext / 1000);

      setResponseHeader(event, "Retry-After", retryAfter);

      throw createError({
        statusCode: 429,
        statusMessage: message,
        data: { retryAfter },
      });
    }

    console.error("Rate limiter unavailable");

    throw createError({
      statusCode: 503,
      statusMessage: "Service temporarily unavailable",
    });
  }
};

export const resetRateLimit = async (limiter: RateLimiterRedis, key: string) => {
  try {
    await limiter.delete(key);
  } catch {
    console.error("Failed to reset rate limiter");
  }
};

export const getClientIp = (event: H3Event) => {
  const config = useRuntimeConfig(event);
  const ip = getRequestIP(event, {
    xForwardedFor: import.meta.dev || Boolean(config.trustProxy),
  });

  if (!ip) {
    throw createError({
      statusCode: 400,
      statusMessage: "Unable to identify client",
    });
  }

  return ip;
};
