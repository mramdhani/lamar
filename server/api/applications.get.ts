import { pool } from "../utils/db";

export default defineEventHandler(async () => {
  try {
    const [rows] = await pool.execute(`
      SELECT
        id,
        company,
        position,
        DATE_FORMAT(applied_date, '%Y-%m-%d') AS appliedDate,
        status
      FROM applications
      ORDER BY id DESC
    `);

    return rows;
  } catch (error) {
    console.error("Failed to fetch applications", error);

    throw createError({
      statusCode: 500,
      statusMessage: "Failed to fetch applications",
    });
  }
});
