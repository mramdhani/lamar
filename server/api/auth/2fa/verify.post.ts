import { twoFactorChallengeSchema } from "#shared/schemas/auth";
import type { TwoFactorVerifyResponse } from "#shared/types/auth";
import {
  clearMfaChallengeCookie,
  consumeMfaChallenge,
  getMfaChallenge,
  recordMfaFailure,
} from "../../../utils/mfa-challenge";
import {
  consumeRateLimit,
  getClientIp,
  resetRateLimit,
  twoFactorIpLimiter,
  twoFactorUserLimiter,
} from "../../../utils/rate-limit";
import { verifyAndConsumeTotp } from "../../../utils/two-factor";
import {
  consumeRecoveryCode,
  countRemainingRecoveryCodes,
} from "../../../utils/recovery-codes";
import { createSession } from "../../../utils/session";
import { setSessionCookie } from "../../../utils/session-cookie";

/**
 * Second step of login. Requires the short-lived challenge cookie issued by
 * /api/auth/login, plus a valid TOTP or recovery code. Only after both
 * factors succeed is a real session created.
 */
export default defineEventHandler(
  async (event): Promise<TwoFactorVerifyResponse> => {
    setResponseHeader(event, "Cache-Control", "no-store");

    // 1. IP rate limiting
    const ip = getClientIp(event);

    await consumeRateLimit(
      event,
      twoFactorIpLimiter,
      ip,
      "Too many verification attempts",
    );

    // 2. Load pending challenge
    const challenge = await getMfaChallenge(event).catch(() => {
      throw createError({
        statusCode: 503,
        statusMessage: "Service temporarily unavailable",
      });
    });

    if (!challenge) {
      clearMfaChallengeCookie(event);

      throw createError({
        statusCode: 401,
        statusMessage: "Verification session expired",
        data: { code: "MFA_CHALLENGE_EXPIRED" },
      });
    }

    // 3. Validate input
    const body = await readBody(event);
    const result = twoFactorChallengeSchema.safeParse(body);

    if (!result.success) {
      throw createError({
        statusCode: 400,
        statusMessage: "Validation failed",
        data: result.error.flatten(),
      });
    }

    // 4. Per-account rate limiting
    const limiterKey = String(challenge.userId);

    await consumeRateLimit(
      event,
      twoFactorUserLimiter,
      limiterKey,
      "Too many verification attempts",
    );

    // 5. Verify second factor
    const usedRecoveryCode = "recoveryCode" in result.data;

    let isValid: boolean;

    try {
      isValid =
        "recoveryCode" in result.data
          ? await consumeRecoveryCode(
              challenge.userId,
              result.data.recoveryCode,
            )
          : await verifyAndConsumeTotp(challenge.userId, result.data.code);
    } catch {
      console.error("Failed to verify second factor");

      throw createError({
        statusCode: 500,
        statusMessage: "Unable to verify code",
      });
    }

    if (!isValid) {
      const attemptsRemaining = await recordMfaFailure(challenge.key).catch(
        () => 0,
      );

      if (attemptsRemaining === 0) {
        clearMfaChallengeCookie(event);
      }

      throw createError({
        statusCode: 401,
        statusMessage: "Invalid verification code",
        data: {
          code:
            attemptsRemaining === 0 ? "MFA_CHALLENGE_EXPIRED" : "INVALID_CODE",
          attemptsRemaining,
        },
      });
    }

    // 6. Redeem challenge exactly once
    const consumed = await consumeMfaChallenge(challenge.key).catch(
      () => false,
    );

    clearMfaChallengeCookie(event);

    if (!consumed) {
      throw createError({
        statusCode: 401,
        statusMessage: "Verification session expired",
        data: { code: "MFA_CHALLENGE_EXPIRED" },
      });
    }

    // 7. Issue the real session
    try {
      const session = await createSession(challenge.userId);

      setSessionCookie(event, session.token, session.maxAge);
    } catch {
      console.error("Failed to create authentication session");

      throw createError({
        statusCode: 500,
        statusMessage: "Unable to create authentication session",
      });
    }

    await resetRateLimit(twoFactorUserLimiter, limiterKey);

    const recoveryCodesRemaining = await countRemainingRecoveryCodes(
      challenge.userId,
    ).catch(() => 0);

    return {
      success: true,
      usedRecoveryCode,
      recoveryCodesRemaining,
    };
  },
);
