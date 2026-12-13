import { resetPasswordTokenSchema } from "#shared/schemas/auth";
import type { RowDataPacket } from "mysql2";
import { pool } from "../../../utils/db";
import { hashToken } from "../../../utils/token";
import {
  consumeRateLimit,
  getClientIp,
  resetPasswordIpLimiter,
} from "../../../utils/rate-limit";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  await consumeRateLimit(
    event,
    resetPasswordIpLimiter,
    getClientIp(event),
    "Too many reset attempts",
  );

  const body = await readBody(event);
  const result = resetPasswordTokenSchema.safeParse(body);

  if (!result.success) {
    return { status: "invalid" };
  }

  const tokenHash = hashToken(result.data.token);

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT
       t.used_at,
       t.revoked_at,
       t.expires_at <= NOW() AS is_expired,
       u.email_verified_at
     FROM password_reset_tokens t
     INNER JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = ?
     LIMIT 1`,
    [tokenHash],
  );

  const record = rows[0];

  if (!record || record.revoked_at || record.used_at || !record.email_verified_at) {
    return { status: "invalid" };
  }

  if (record.is_expired) {
    return { status: "expired" };
  }

  return { status: "valid" };
});
