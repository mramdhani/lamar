import { RateLimiterRedis } from "rate-limiter-flexible";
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
