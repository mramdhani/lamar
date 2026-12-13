import type { H3Event } from "h3";
import type { AuthUser } from "#shared/types/auth";
import { getSessionCookie } from "./session-cookie";
import { validateSession } from "./session";

type RequireAuthOptions = {
  /**
   * Two-factor enrollment is mandatory. Only the endpoints a user needs to
   * finish enrollment (me, setup, enable, logout) set this to true; every
   * other protected endpoint rejects sessions without 2FA.
   */
  allowPendingTwoFactor?: boolean;
};

export type AuthContext = AuthUser & {
  sessionId: number;
  sessionExpiresAt: Date;
  emailVerifiedAt: Date;
  twoFactorEnabledAt: Date | null;
};

export const requireAuth = async (
  event: H3Event,
  { allowPendingTwoFactor = false }: RequireAuthOptions = {},
): Promise<AuthContext> => {
  const token = getSessionCookie(event);

  if (!token) {
    throw createError({
      statusCode: 401,
      statusMessage: "Unauthorized",
    });
  }

  const user = await validateSession(token).catch(() => {
    console.error("Failed to validate session");

    throw createError({
      statusCode: 500,
      statusMessage: "Unable to validate session",
    });
  });

  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid or expired session",
    });
  }

  const twoFactorEnabled = user.totpEnabledAt !== null;

  if (!allowPendingTwoFactor && !twoFactorEnabled) {
    throw createError({
      statusCode: 403,
      statusMessage: "Two-factor authentication setup required",
      data: { code: "TWO_FACTOR_SETUP_REQUIRED" },
    });
  }

  return {
    id: user.userId,
    name: user.name,
    email: user.email,
    twoFactorEnabled,
    sessionId: user.sessionId,
    sessionExpiresAt: user.expiresAt,
    emailVerifiedAt: user.emailVerifiedAt,
    twoFactorEnabledAt: user.totpEnabledAt,
  };
};
