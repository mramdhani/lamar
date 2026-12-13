import type { CurrentUserResponse } from "#shared/types/auth";
import { requireAuth } from "../../utils/auth";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  const { id, name, email, twoFactorEnabled } = await requireAuth(event, {
    allowPendingTwoFactor: true,
  });

  const response: CurrentUserResponse = {
    user: { id, name, email, twoFactorEnabled },
  };

  return response;
});
