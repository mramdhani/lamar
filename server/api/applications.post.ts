import { pool } from "../utils/db";
import { requireAuth } from "../utils/auth";
import { applicationSchema } from "#shared/schemas/application";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  const user = await requireAuth(event);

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

  try {
    await pool.execute(
      `INSERT INTO applications
        (user_id, company, position, applied_date, status)
       VALUES (?, ?, ?, ?, ?)`,
      [user.id, company, position, appliedDate, status],
    );

    setResponseStatus(event, 201);

    return {
      success: true,
      message: "Application successfully created",
    };
  } catch (error) {
    console.error("Failed to create application", error);

    throw createError({
      statusCode: 500,
      statusMessage: "Failed to create application",
    });
  }
});
