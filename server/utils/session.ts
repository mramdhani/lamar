import { pool } from "./db";
import { generateToken, hashToken } from "./token";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

interface SessionUser extends RowDataPacket {
  sessionId: number;
  userId: number;
  name: string;
  email: string;
  emailVerifiedAt: Date;
  totpEnabledAt: Date | null;
  expiresAt: Date;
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
      s.id AS sessionId,
      s.expires_at AS expiresAt,
      u.id AS userId,
      u.name,
      u.email,
      u.email_verified_at AS emailVerifiedAt,
      u.totp_enabled_at AS totpEnabledAt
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

/** Revokes every active session of a user except the one in use */
export const revokeOtherSessions = async (
  userId: number,
  currentSessionId: number,
) => {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE sessions
     SET revoked_at = NOW()
     WHERE user_id = ?
       AND id <> ?
       AND revoked_at IS NULL
       AND expires_at > NOW()`,
    [userId, currentSessionId],
  );

  return result.affectedRows;
};

export const countActiveSessions = async (userId: number) => {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS active
     FROM sessions
     WHERE user_id = ?
       AND revoked_at IS NULL
       AND expires_at > NOW()`,
    [userId],
  );

  return Number(rows[0]?.active ?? 0);
};
