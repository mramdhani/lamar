import { renderSVG } from "uqr";
import type { TwoFactorSetupResponse } from "#shared/types/auth";
import { requireAuth } from "../../../utils/auth";
import { redis } from "../../../utils/redis";
import { encryptSecret, totpSetupContext } from "../../../utils/crypto";
import { SETUP_TTL_SECONDS, setupKey } from "../../../utils/two-factor";
import {
  buildOtpauthUri,
  formatSecretForDisplay,
  generateTotpSecret,
} from "../../../utils/totp";

/**
 * Step 1 of enrollment: generate a fresh secret and keep it (encrypted) in
 * Redis for 10 minutes. It only becomes active after the user proves they
 * can produce a valid code from it (see enable.post.ts).
 */
export default defineEventHandler(
  async (event): Promise<TwoFactorSetupResponse> => {
    setResponseHeader(event, "Cache-Control", "no-store");

    const user = await requireAuth(event, { allowPendingTwoFactor: true });

    if (user.twoFactorEnabled) {
      throw createError({
        statusCode: 409,
        statusMessage: "Two-factor authentication is already enabled",
      });
    }

    const config = useRuntimeConfig(event);
    const issuer = String(config.totp.issuer || "Lamar");
    const secret = generateTotpSecret();

    try {
      await redis.set(
        setupKey(user.id),
        encryptSecret(secret, totpSetupContext(user.id)),
        "EX",
        SETUP_TTL_SECONDS,
      );
    } catch (error) {
      console.error(
        "Failed to store pending two-factor secret",
        error instanceof Error ? error.message : "",
      );

      throw createError({
        statusCode: 503,
        statusMessage: "Service temporarily unavailable",
      });
    }

    const otpauthUri = buildOtpauthUri(secret, user.email, issuer);

    return {
      qrSvg: renderSVG(otpauthUri, {
        ecc: "M",
        border: 2,
        whiteColor: "#ffffff",
        blackColor: "#09090b",
      }),
      secret: formatSecretForDisplay(secret),
      issuer,
      account: user.email,
      expiresIn: SETUP_TTL_SECONDS,
    };
  },
);
