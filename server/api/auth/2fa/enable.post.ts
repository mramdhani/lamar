import { totpVerifySchema } from "#shared/schemas/auth";
import type { RecoveryCodesResponse } from "#shared/types/auth";
import type { ResultSetHeader } from "mysql2";
import { requireAuth } from "../../../utils/auth";
import { redis } from "../../../utils/redis";
import { withTransaction } from "../../../utils/db";
import {
  decryptSecret,
  encryptSecret,
  totpSecretContext,
  totpSetupContext,
} from "../../../utils/crypto";
import { verifyTotp } from "../../../utils/totp";
import { replaceRecoveryCodes } from "../../../utils/recovery-codes";
import { setupKey } from "../../../utils/two-factor";
import { revokeOtherSessions } from "../../../utils/session";
import {
  consumeRateLimit,
  resetRateLimit,
  twoFactorUserLimiter,
} from "../../../utils/rate-limit";

/**
 * Step 2 of enrollment: the user proves possession of the secret by sending
 * a valid code. Only then is the secret stored (re-encrypted under the
 * permanent AAD context) and recovery codes are issued.
 */
export default defineEventHandler(
  async (event): Promise<RecoveryCodesResponse> => {
    setResponseHeader(event, "Cache-Control", "no-store");

    const user = await requireAuth(event, { allowPendingTwoFactor: true });

    if (user.twoFactorEnabled) {
      throw createError({
        statusCode: 409,
        statusMessage: "Two-factor authentication is already enabled",
      });
    }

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

    const pending = await redis.get(setupKey(user.id)).catch(() => {
      throw createError({
        statusCode: 503,
        statusMessage: "Service temporarily unavailable",
      });
    });

    if (!pending) {
      throw createError({
        statusCode: 410,
        statusMessage: "Setup session expired",
        data: { code: "SETUP_EXPIRED" },
      });
    }

    const secret = decryptSecret(pending, totpSetupContext(user.id));
    const step = verifyTotp(secret, result.data.code);

    if (step === null) {
      throw createError({
        statusCode: 400,
        statusMessage: "Invalid verification code",
        data: { code: "INVALID_CODE" },
      });
    }

    let recoveryCodes: string[];

    try {
      recoveryCodes = await withTransaction(async (connection) => {
        const [update] = await connection.execute<ResultSetHeader>(
          `UPDATE users
           SET totp_secret_encrypted = ?,
               totp_enabled_at = NOW(),
               totp_last_used_step = ?
           WHERE id = ?
             AND totp_enabled_at IS NULL`,
          [encryptSecret(secret, totpSecretContext(user.id)), step, user.id],
        );

        if (update.affectedRows !== 1) {
          throw createError({
            statusCode: 409,
            statusMessage: "Two-factor authentication is already enabled",
          });
        }

        return await replaceRecoveryCodes(connection, user.id);
      });
    } catch (error) {
      if (error instanceof Error && "statusCode" in error) throw error;

      console.error("Failed to enable two-factor authentication");

      throw createError({
        statusCode: 500,
        statusMessage: "Unable to enable two-factor authentication",
      });
    }

    await redis.del(setupKey(user.id)).catch(() => undefined);
    await resetRateLimit(twoFactorUserLimiter, limiterKey);

    // Security setting changed → sign out every other device
    await revokeOtherSessions(user.id, user.sessionId).catch(() => {
      console.error("Failed to revoke other sessions");
    });

    return {
      success: true,
      recoveryCodes,
    };
  },
);
