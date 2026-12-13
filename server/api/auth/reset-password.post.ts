import { resetPasswordRequestSchema } from "#shared/schemas/auth";
import type { RowDataPacket } from "mysql2";
import { withTransaction } from "../../utils/db";
import { hashToken } from "../../utils/token";
import { hashPassword } from "../../utils/password";
import { deleteSessionCookie } from "../../utils/session-cookie";
import {
  consumeRateLimit,
  getClientIp,
  loginEmailLimiter,
  resetPasswordIpLimiter,
  resetRateLimit,
} from "../../utils/rate-limit";

export default defineEventHandler(async (event) => {
  setResponseHeader(event, "Cache-Control", "no-store");

  // 1. IP rate limiting
  await consumeRateLimit(
    event,
    resetPasswordIpLimiter,
    getClientIp(event),
    "Too many password reset attempts",
  );

  // 2. Validate payload
  const body = await readBody(event);
  const result = resetPasswordRequestSchema.safeParse(body);

  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: "Validation failed",
      data: result.error.flatten(),
    });
  }

  const { token, password } = result.data;
  const tokenHash = hashToken(token);
  const passwordHash = await hashPassword(password);

  let userEmail: string;

  try {
    userEmail = await withTransaction(async (connection) => {
      // Find token owner
      const [owners] = await connection.execute<RowDataPacket[]>(
        `SELECT user_id
         FROM password_reset_tokens
         WHERE token_hash = ?
         LIMIT 1`,
        [tokenHash],
      );

      const owner = owners[0];

      if (!owner) {
        throw createError({
          statusCode: 400,
          statusMessage: "Invalid or expired reset link",
        });
      }

      // Lock user row first to maintain consistent lock order
      const [users] = await connection.execute<RowDataPacket[]>(
        `SELECT id, email, email_verified_at
         FROM users
         WHERE id = ?
         FOR UPDATE`,
        [owner.user_id],
      );

      const user = users[0];

      if (!user || !user.email_verified_at) {
        throw createError({
          statusCode: 400,
          statusMessage: "Invalid or expired reset link",
        });
      }

      // Lock and validate reset token
      const [tokens] = await connection.execute<RowDataPacket[]>(
        `SELECT id
         FROM password_reset_tokens
         WHERE token_hash = ?
           AND user_id = ?
           AND expires_at > NOW()
           AND used_at IS NULL
           AND revoked_at IS NULL
         FOR UPDATE`,
        [tokenHash, user.id],
      );

      const resetToken = tokens[0];

      if (!resetToken) {
        throw createError({
          statusCode: 400,
          statusMessage: "Invalid or expired reset link",
        });
      }

      // Update password
      await connection.execute(
        `UPDATE users
         SET password_hash = ?
         WHERE id = ?`,
        [passwordHash, user.id],
      );

      // Mark current token as used & revoke any other unused reset tokens
      await connection.execute(
        `UPDATE password_reset_tokens
         SET used_at = NOW()
         WHERE id = ?`,
        [resetToken.id],
      );

      await connection.execute(
        `UPDATE password_reset_tokens
         SET revoked_at = NOW()
         WHERE user_id = ?
           AND id <> ?
           AND used_at IS NULL
           AND revoked_at IS NULL`,
        [user.id, resetToken.id],
      );

      // Revoke ALL active sessions for this user
      await connection.execute(
        `UPDATE sessions
         SET revoked_at = NOW()
         WHERE user_id = ?
           AND revoked_at IS NULL`,
        [user.id],
      );

      return String(user.email);
    });
  } catch (error) {
    if (error instanceof Error && "statusCode" in error) {
      throw error;
    }

    console.error("Failed to reset password");

    throw createError({
      statusCode: 500,
      statusMessage: "Unable to reset password",
    });
  }

  deleteSessionCookie(event);
  await resetRateLimit(loginEmailLimiter, hashToken(userEmail));

  return {
    success: true,
    message: "Password updated. All previous sessions have been signed out.",
  };
});
