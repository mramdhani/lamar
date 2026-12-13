import { requireAuth } from "../../../utils/auth";
import { revokeOtherSessions } from "../../../utils/session";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  const user = await requireAuth(event);

  try {
    const revoked = await revokeOtherSessions(user.id, user.sessionId);

    return {
      success: true,
      revoked,
    };
  } catch {
    console.error("Failed to revoke other sessions");

    throw createError({
      statusCode: 500,
      statusMessage: "Unable to sign out other sessions",
    });
  }
});
