import { pool } from "../../utils/db";
import { applicationSchema } from "#shared/schemas/application";
import type { ResultSetHeader } from "mysql2";

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, "id"));

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid application ID",
    });
  }

  const body = await readBody(event);
  const result = applicationSchema.safeParse(body);

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Validation failed",
      data: result.error.flatten(),
    });
  }

  const { company, position, appliedDate, status } = result.data;

  const [response] = await pool.execute<ResultSetHeader>(
    `UPDATE applications
     SET company = ?,
         position = ?,
         applied_date = ?,
         status = ?
     WHERE id = ?`,
    [company, position, appliedDate, status, id],
  );

  if (response.affectedRows === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: "Application not found",
    });
  }

  return {
    success: true,
    message: "Application successfully updated",
  };
});
