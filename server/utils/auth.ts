import type { H3Event } from "h3";
import type { AuthUser } from "#shared/types/auth";
import { getSessionCookie } from "./session-cookie";
import { validateSession } from "./session";

export const requireAuth = async (event: H3Event): Promise<AuthUser> => {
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

  return {
    id: user.userId,
    name: user.name,
    email: user.email,
  };
};
