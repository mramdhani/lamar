import { totpVerifySchema } from "#shared/schemas/auth";
import type { RecoveryCodesResponse } from "#shared/types/auth";
import { requireAuth } from "../../../utils/auth";
import { withTransaction } from "../../../utils/db";
import { replaceRecoveryCodes } from "../../../utils/recovery-codes";
import { verifyAndConsumeTotp } from "../../../utils/two-factor";
import {
  consumeRateLimit,
  resetRateLimit,
  twoFactorUserLimiter,
} from "../../../utils/rate-limit";

/** Invalidates all existing recovery codes and issues a fresh set */
export default defineEventHandler(
  async (event): Promise<RecoveryCodesResponse> => {
    setResponseHeader(event, "Cache-Control", "no-store");

    const user = await requireAuth(event);
    const limiterKey = String(user.id);

    await consumeRateLimit(
      event,
      twoFactorUserLimiter,
      limiterKey,
      "Too many verification attempts",
    );

    const body = await readBody(event);
    const result = totpVerifySchema.safeParse(body);

    if (!result.success) {
      throw createError({
        statusCode: 400,
        statusMessage: "Validation failed",
        data: result.error.flatten(),
      });
    }

    // Re-authentication: a stolen session alone can't mint new codes
    const isValid = await verifyAndConsumeTotp(
      user.id,
      result.data.code,
    ).catch(() => {
      throw createError({
        statusCode: 500,
        statusMessage: "Unable to verify code",
      });
    });

    if (!isValid) {
      throw createError({
        statusCode: 400,
        statusMessage: "Invalid verification code",
        data: { code: "INVALID_CODE" },
      });
    }

    const recoveryCodes = await withTransaction((connection) =>
      replaceRecoveryCodes(connection, user.id),
    ).catch(() => {
      console.error("Failed to regenerate recovery codes");

      throw createError({
        statusCode: 500,
        statusMessage: "Unable to regenerate recovery codes",
      });
    });

    await resetRateLimit(twoFactorUserLimiter, limiterKey);

    return {
      success: true,
      recoveryCodes,
    };
  },
);
