import { verifyEmailSchema } from "#shared/schemas/auth";
import { pool } from "../../../utils/db";
import { hashToken } from "../../../utils/token";
import type { RowDataPacket } from "mysql2";
import {
  consumeRateLimit,
  getClientIp,
  verifyEmailIpLimiter,
} from "../../../utils/rate-limit";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  await consumeRateLimit(
    event,
    verifyEmailIpLimiter,
    getClientIp(event),
    "Too many verification attempts",
  );

  const body = await readBody(event);
  const result = verifyEmailSchema.safeParse(body);

  if (!result.success) {
    return {
      status: "invalid",
    };
  }

  const tokenHash = hashToken(result.data.token);

  const [tokens] = await pool.execute<RowDataPacket[]>(
    `SELECT
       t.used_at,
       t.revoked_at,
       t.expires_at <= NOW() AS is_expired,
       u.email_verified_at
     FROM email_verification_tokens t
     INNER JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = ?`,
    [tokenHash],
  );

  const token = tokens[0];

  if (!token || token.revoked_at) {
    return {
      status: "invalid",
    };
  }

  if (token.email_verified_at) {
    return {
      status: "verified",
    };
  }

  if (token.used_at) {
    return {
      status: "invalid",
    };
  }

  if (token.is_expired) {
    return {
      status: "expired",
    };
  }

  return {
    status: "valid",
  };
});
