import mysql from "mysql2/promise";
import type { PoolConnection } from "mysql2/promise";

const config = useRuntimeConfig();

export const pool = mysql.createPool({
  host: config.dbHost,
  port: Number(config.dbPort),
  user: config.dbUser,
  password: config.dbPassword,
  database: config.dbName,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/**
 * Runs `work` inside a transaction. Rolls back on any error and destroys the
 * connection if the rollback itself fails, so a broken connection is never
 * returned to the pool.
 */
export const withTransaction = async <T>(
  work: (connection: PoolConnection) => Promise<T>,
) => {
  const connection = await pool.getConnection();
  let connectionUsable = true;

  try {
    await connection.beginTransaction();

    const result = await work(connection);

    await connection.commit();

    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      connectionUsable = false;
      connection.destroy();

      console.error("Failed to rollback transaction");
    }

    throw error;
  } finally {
    if (connectionUsable) {
      connection.release();
    }
  }
};
