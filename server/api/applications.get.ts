import { pool } from "../utils/db";
import { requireAuth } from "../utils/auth";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  const user = await requireAuth(event);

  try {
    const [rows] = await pool.execute(
      `
      SELECT
        id,
        company,
        position,
        DATE_FORMAT(applied_date, '%Y-%m-%d') AS appliedDate,
        status
      FROM applications
      WHERE user_id = ?
      ORDER BY id DESC
      `,
      [user.id],
    );

    return rows;
  } catch (error) {
    console.error("Failed to fetch applications", error);

    throw createError({
      statusCode: 500,
      statusMessage: "Failed to fetch applications",
    });
  }
});
