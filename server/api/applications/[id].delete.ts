import { pool } from "../../utils/db";
import type { ResultSetHeader } from "mysql2";

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, "id"));

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid application ID",
    });
  }

  const [response] = await pool.execute<ResultSetHeader>(
    `DELETE FROM applications
     WHERE id = ?`,
    [id],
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
