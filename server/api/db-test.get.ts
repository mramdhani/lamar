import { pool } from "../utils/db";

export default defineEventHandler(async () => {
  try {
    const [rows] = await pool.execute("SELECT 1 AS connected");

    return {
      success: true,
      data: rows,
    };
  } catch (error) {
    console.error("Database connection failed", error);

    throw createError({
      statusCode: 500,
      statusMessage: "Database connection failed",
    });
  }
});
