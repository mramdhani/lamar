import type { CurrentUserResponse } from "#shared/types/auth";
import { requireAuth } from "../../utils/auth";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  const user = await requireAuth(event);

  const response: CurrentUserResponse = {
    user,
  };

  return response;
});
