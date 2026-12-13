import type { SecurityOverviewResponse } from "#shared/types/auth";
import { requireAuth } from "../../utils/auth";
import { countRemainingRecoveryCodes } from "../../utils/recovery-codes";
import { countActiveSessions } from "../../utils/session";

const toIso = (value: Date | string | null) =>
  value === null ? null : new Date(value).toISOString();

export default defineEventHandler(
  async (event): Promise<SecurityOverviewResponse> => {
    setResponseHeader(event, "Cache-Control", "no-store");

    const user = await requireAuth(event);

    try {
      const [recoveryCodesRemaining, activeSessions] = await Promise.all([
        countRemainingRecoveryCodes(user.id),
        countActiveSessions(user.id),
      ]);

      return {
        emailVerifiedAt: toIso(user.emailVerifiedAt)!,
        twoFactor: {
          enabled: user.twoFactorEnabled,
          enabledAt: toIso(user.twoFactorEnabledAt),
          recoveryCodesRemaining,
        },
        sessions: {
          active: activeSessions,
          currentExpiresAt: toIso(user.sessionExpiresAt)!,
        },
      };
    } catch {
      console.error("Failed to load security overview");

      throw createError({
        statusCode: 500,
        statusMessage: "Unable to load security overview",
      });
    }
  },
);
