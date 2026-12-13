import { pool } from "../../utils/db";
import type { ResultSetHeader } from "mysql2";
import { requireAuth } from "../../utils/auth";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  const user = await requireAuth(event);
  const id = Number(getRouterParam(event, "id"));

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid application ID",
    });
  }

  const [response] = await pool.execute<ResultSetHeader>(
    `DELETE FROM applications
      WHERE id = ? AND user_id = ?`,
    [id, user.id],
  );

  if (response.affectedRows === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: "Application not found",
    });
  }

  return {
    success: true,
    message: "Application successfully deleted",
  };
});
