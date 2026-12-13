import {
  getSessionCookie,
  deleteSessionCookie,
} from "../../utils/session-cookie";
import { revokeSession } from "../../utils/session";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  const token = getSessionCookie(event);

  if (token) {
    try {
      await revokeSession(token);
    } catch {
      console.error("Failed to revoke session");

      throw createError({
        statusCode: 500,
        statusMessage: "Unable to logout",
      });
    }
  }

  deleteSessionCookie(event);

  return {
    success: true,
    message: "Logout successful",
  };
});
