import { randomInt } from "node:crypto";
import type { PoolConnection } from "mysql2/promise";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "./db";
import { hashToken } from "./token";

/**
 * Single-use backup codes for when the authenticator device is unavailable.
 *
 * Format: xxxxx-xxxxx using a 32-character alphabet without look-alike
 * characters (no 0/o, 1/l/i) → 10 × 5 = 50 bits of entropy per code.
 * Only SHA-256 digests are stored; plaintext codes are shown exactly once.
 */

const RECOVERY_CODE_COUNT = 10;
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

const randomChunk = (length: number) =>
  Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export const normalizeRecoveryCode = (code: string) =>
  code.toLowerCase().replace(/[^a-z0-9]/g, "");

export const hashRecoveryCode = (code: string) =>
  hashToken(`recovery:${normalizeRecoveryCode(code)}`);

export const generateRecoveryCodes = () =>
  Array.from(
    { length: RECOVERY_CODE_COUNT },
    () => `${randomChunk(5)}-${randomChunk(5)}`,
  );

/** Replaces all recovery codes for a user. Must run inside a transaction. */
export const replaceRecoveryCodes = async (
  connection: PoolConnection,
  userId: number,
) => {
  const codes = generateRecoveryCodes();

  await connection.execute(
    "DELETE FROM user_recovery_codes WHERE user_id = ?",
    [userId],
  );

  const placeholders = codes.map(() => "(?, ?)").join(", ");
  const values = codes.flatMap((code) => [userId, hashRecoveryCode(code)]);

  await connection.execute(
    `INSERT INTO user_recovery_codes (user_id, code_hash) VALUES ${placeholders}`,
    values,
  );

  return codes;
};

/**
 * Atomically marks a recovery code as used. The conditional UPDATE means two
 * concurrent requests with the same code cannot both succeed.
 */
export const consumeRecoveryCode = async (userId: number, code: string) => {
  const normalized = normalizeRecoveryCode(code);

  if (!/^[a-z0-9]{10}$/.test(normalized)) return false;

  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE user_recovery_codes
     SET used_at = NOW()
     WHERE user_id = ?
       AND code_hash = ?
       AND used_at IS NULL`,
    [userId, hashRecoveryCode(normalized)],
  );

  return result.affectedRows === 1;
};

export const countRemainingRecoveryCodes = async (userId: number) => {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS remaining
     FROM user_recovery_codes
     WHERE user_id = ? AND used_at IS NULL`,
    [userId],
  );

  return Number(rows[0]?.remaining ?? 0);
};
