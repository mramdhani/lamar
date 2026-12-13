import type { H3Event } from "h3";
import { redis } from "./redis";
import { generateToken, hashToken } from "./token";

/**
 * Pending second-factor challenge, issued after a correct password.
 *
 * The browser only receives an opaque random token in an HttpOnly cookie that
 * is scoped to /api/auth/2fa. Redis stores the SHA-256 of that token, the user
 * id, and a failed-attempt counter. No session exists until TOTP succeeds.
 */

const CHALLENGE_TTL_SECONDS = 5 * 60;
export const MAX_CHALLENGE_ATTEMPTS = 5;
const COOKIE_NAME = "lamar_mfa";
const COOKIE_PATH = "/api/auth/2fa";

const challengeKey = (token: string) =>
  `lamar:mfa:challenge:${hashToken(token)}`;

const isValidTokenFormat = (token: string | undefined): token is string =>
  typeof token === "string" && /^[a-f0-9]{64}$/.test(token);

export const createMfaChallenge = async (event: H3Event, userId: number) => {
  const token = generateToken();
  const key = challengeKey(token);

  await redis
    .multi()
    .hset(key, { userId: String(userId), attempts: "0" })
    .expire(key, CHALLENGE_TTL_SECONDS)
    .exec();

  setCookie(event, COOKIE_NAME, token, {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: "strict",
    path: COOKIE_PATH,
    maxAge: CHALLENGE_TTL_SECONDS,
  });

  return { expiresIn: CHALLENGE_TTL_SECONDS };
};

export const getMfaChallenge = async (event: H3Event) => {
  const token = getCookie(event, COOKIE_NAME);

  if (!isValidTokenFormat(token)) return null;

  const key = challengeKey(token);
  const [data, ttl] = await Promise.all([redis.hgetall(key), redis.ttl(key)]);

  const userId = Number(data.userId);

  if (!Number.isSafeInteger(userId) || userId <= 0 || ttl <= 0) {
    return null;
  }

  return {
    key,
    userId,
    attempts: Number(data.attempts ?? 0),
    expiresIn: ttl,
  };
};

/** Increments the failure counter; burns the challenge once the limit is hit */
export const recordMfaFailure = async (key: string) => {
  const attempts = await redis.hincrby(key, "attempts", 1);
  const remaining = Math.max(0, MAX_CHALLENGE_ATTEMPTS - attempts);

  if (remaining === 0) {
    await redis.del(key);
  }

  return remaining;
};

/**
 * Deletes the challenge. Returns true only for the request that actually
 * removed it, so a challenge can never be redeemed twice in parallel.
 */
export const consumeMfaChallenge = async (key: string) =>
  (await redis.del(key)) === 1;

export const clearMfaChallengeCookie = (event: H3Event) => {
  deleteCookie(event, COOKIE_NAME, {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: "strict",
    path: COOKIE_PATH,
  });
};
