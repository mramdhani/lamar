import Redis from "ioredis";

const config = useRuntimeConfig();

export const redis = new Redis({
  host: config.redisHost,
  port: Number(config.redisPort),
  password: config.redisPassword || undefined,
  maxRetriesPerRequest: 1,
  connectTimeout: 5000,
  enableOfflineQueue: false,
});

redis.on("connect", () => {
  console.log("Redis connected");
});

redis.on("error", (error) => {
  console.error("Redis connection error:", error.message);
});
