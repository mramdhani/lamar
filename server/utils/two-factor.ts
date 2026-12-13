import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "./db";
import { decryptSecret, totpSecretContext } from "./crypto";
import { verifyTotp } from "./totp";
import { consumeRecoveryCode } from "./recovery-codes";

/** Pending (not yet confirmed) enrollment secret lifetime */
export const SETUP_TTL_SECONDS = 10 * 60;

export const setupKey = (userId: number) => `lamar:mfa:setup:${userId}`;

interface UserTotpRow extends RowDataPacket {
  id: number;
  password_hash: string;
  totp_secret_encrypted: string | null;
  totp_enabled_at: Date | null;
  totp_last_used_step: number | string | null;
}

export const getUserTotpState = async (userId: number) => {
  const [rows] = await pool.execute<UserTotpRow[]>(
    `SELECT id, password_hash, totp_secret_encrypted, totp_enabled_at, totp_last_used_step
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId],
  );

  return rows[0] ?? null;
};

/**
 * Verifies a TOTP code for an enrolled user and records the accepted time
 * step. The conditional UPDATE is the replay guard: a code that was already
 * accepted (or an older one) can never be accepted again, even by two
 * parallel requests.
 */
export const verifyAndConsumeTotp = async (userId: number, code: string) => {
  const state = await getUserTotpState(userId);

  if (!state?.totp_enabled_at || !state.totp_secret_encrypted) return false;

  const secret = decryptSecret(
    state.totp_secret_encrypted,
    totpSecretContext(userId),
  );

  const lastUsedStep =
    state.totp_last_used_step === null
      ? null
      : Number(state.totp_last_used_step);

  const step = verifyTotp(secret, code, { lastUsedStep });

  if (step === null) return false;

  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE users
     SET totp_last_used_step = ?
     WHERE id = ?
       AND (totp_last_used_step IS NULL OR totp_last_used_step < ?)`,
    [step, userId, step],
  );

  return result.affectedRows === 1;
};

/** Accepts either a 6-digit TOTP code or a single-use recovery code */
export const verifySecondFactor = async (userId: number, code: string) => {
  const trimmed = code.trim();

  if (/^\d{6}$/.test(trimmed)) {
    return (await verifyAndConsumeTotp(userId, trimmed)) ? "totp" : null;
  }

  return (await consumeRecoveryCode(userId, trimmed)) ? "recovery" : null;
};
