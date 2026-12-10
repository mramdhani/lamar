import { RateLimiterRedis } from "rate-limiter-flexible";
import { redis } from "./redis";

export const registerLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "lamar:rate-limit:register",
  points: 5,
  duration: 15 * 60,
  blockDuration: 15 * 60,
});
