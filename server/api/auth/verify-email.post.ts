import { verifyEmailSchema } from "#shared/schemas/auth";
import { pool } from "../../utils/db";
import { hashToken } from "../../utils/token";
import type { RowDataPacket } from "mysql2";
import {
  consumeRateLimit,
  getClientIp,
  verifyEmailIpLimiter,
} from "../../utils/rate-limit";

export default defineEventHandler(async (event) => {
  await consumeRateLimit(
    event,
    verifyEmailIpLimiter,
    getClientIp(event),
    "Too many verification attempts",
  );

  // 1. Validate request
  const body = await readBody(event);
  const result = verifyEmailSchema.safeParse(body);

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Invalid verification token",
    });
  }

  // 2. Hash incoming token
  const { token } = result.data;
  const tokenHash = hashToken(token);

  // 3. Get database connection
  const connection = await pool.getConnection();
  let connectionUsable = true;

  try {
    await connection.beginTransaction();

    // 4. Find token owner without locking
    const [tokenOwners] = await connection.execute<RowDataPacket[]>(
      `SELECT user_id
   FROM email_verification_tokens
   WHERE token_hash = ?`,
      [tokenHash],
    );

    const tokenOwner = tokenOwners[0];

    if (!tokenOwner) {
      throw createError({
        statusCode: 400,
        statusMessage: "Invalid or expired verification token",
      });
    }

    // 5. Lock user first
    const [users] = await connection.execute<RowDataPacket[]>(
      `SELECT id, email_verified_at
   FROM users
   WHERE id = ?
   FOR UPDATE`,
      [tokenOwner.user_id],
    );

    const user = users[0];

    if (!user || user.email_verified_at) {
      throw createError({
        statusCode: 400,
        statusMessage: "Invalid or expired verification token",
      });
    }

    // 6. Find and lock valid token
    const [tokens] = await connection.execute<RowDataPacket[]>(
      `SELECT id, user_id
   FROM email_verification_tokens
   WHERE token_hash = ?
     AND user_id = ?
     AND expires_at > NOW()
     AND used_at IS NULL
     AND revoked_at IS NULL
   FOR UPDATE`,
      [tokenHash, user.id],
    );

    const verificationToken = tokens[0];

    if (!verificationToken) {
      throw createError({
        statusCode: 400,
        statusMessage: "Invalid or expired verification token",
      });
    }

    // 7. Verify user email
    await connection.execute(
      `UPDATE users
   SET email_verified_at = NOW()
   WHERE id = ?
     AND email_verified_at IS NULL`,
      [user.id],
    );

    // 8. Mark token as used
    await connection.execute(
      `UPDATE email_verification_tokens
   SET used_at = NOW()
   WHERE id = ?`,
      [verificationToken.id],
    );

    // 9. Commit transaction
    await connection.commit();

    return {
      success: true,
      message: "Email successfully verified",
    };
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      connectionUsable = false;
      connection.destroy();

      console.error("Failed to rollback verification transaction");
    }

    if (
      error instanceof Error &&
      "statusCode" in error &&
      error.statusCode === 400
    ) {
      throw error;
    }

    console.error("Failed to verify email");

    throw createError({
      statusCode: 500,
      statusMessage: "Failed to verify email",
    });
  } finally {
    if (connectionUsable) {
      connection.release();
    }
  }
});
