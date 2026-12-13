import { pool } from "./db";
import { generateToken, hashToken } from "./token";
import type { RowDataPacket } from "mysql2";

interface SessionUser extends RowDataPacket {
  userId: number;
  name: string;
  email: string;
}

export const createSession = async (userId: number) => {
  const config = useRuntimeConfig();
  const maxAge = Number(config.session.maxAge);

  if (!Number.isSafeInteger(maxAge) || maxAge <= 0) {
    throw new Error("Invalid session configuration");
  }

  const token = generateToken();
  const tokenHash = hashToken(token);

  await pool.execute(
    `INSERT INTO sessions (
      user_id,
      token_hash,
      expires_at
    ) VALUES (
      ?,
      ?,
      DATE_ADD(NOW(), INTERVAL ? SECOND)
    )`,
    [userId, tokenHash, maxAge],
  );

  return {
    token,
    maxAge,
  };
};

export const validateSession = async (token: string) => {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return null;
  }

  const tokenHash = hashToken(token);

  const [users] = await pool.execute<SessionUser[]>(
    `SELECT
      u.id AS userId,
      u.name,
      u.email
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
      AND s.expires_at > NOW()
      AND s.revoked_at IS NULL
      AND u.email_verified_at IS NOT NULL
    LIMIT 1`,
    [tokenHash],
  );

  return users[0] ?? null;
};
export const revokeSession = async (token: string) => {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return;
  }

  const tokenHash = hashToken(token);

  await pool.execute(
    `UPDATE sessions
     SET revoked_at = NOW()
     WHERE token_hash = ?
       AND revoked_at IS NULL`,
    [tokenHash],
  );
};
