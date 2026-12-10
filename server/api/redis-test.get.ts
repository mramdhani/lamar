import { redis } from "../utils/redis";

export default defineEventHandler(async () => {
  const ping = await redis.ping();

  await redis.set("lamar:test:1", "Hello Redis", "EX", 60);
  await redis.set("lamar:test:2", "Hello Redis2", "EX", 60);

  const value = await redis.get("lamar:test");
  const ttl = await redis.ttl("lamar:test");

  return {
    ping,
    value,
    ttl,
  };
});
