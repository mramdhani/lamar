import type { PoolConnection } from "mysql2/promise";
import { generateToken, hashToken } from "./token";
import { sendEmail } from "./mail";

export const createPasswordResetToken = async (
  connection: PoolConnection,
  userId: number,
) => {
  const token = generateToken();
  const tokenHash = hashToken(token);

  await connection.execute(
    `INSERT INTO password_reset_tokens
      (user_id, token_hash, expires_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
    [userId, tokenHash],
  );

  return token;
};

export const revokePasswordResetTokens = async (
  connection: PoolConnection,
  userId: number,
) => {
  await connection.execute(
    `UPDATE password_reset_tokens
     SET revoked_at = NOW()
     WHERE user_id = ?
       AND used_at IS NULL
       AND revoked_at IS NULL`,
    [userId],
  );
};

export const createPasswordResetUrl = (token: string) => {
  const config = useRuntimeConfig();
  const url = new URL("/reset-password", config.appUrl);

  url.searchParams.set("token", token);

  return url.toString();
};

export const sendPasswordResetEmail = async (email: string, token: string) => {
  const resetUrl = createPasswordResetUrl(token);

  return await sendEmail({
    to: email,
    subject: "Lamar - Reset your password",
    text: `Reset your Lamar password using this link:

${resetUrl}

This link expires in 15 minutes and can only be used once.

If you did not request a password reset, you can safely ignore this email.`,

    html: `
      <h2>Reset your password</h2>

      <p>We received a request to reset the password for your Lamar account.</p>

      <a href="${resetUrl}"
        style="
          display: inline-block;
          padding: 12px 24px;
          background-color: #65a30d;
          color: #ffffff;
          text-decoration: none;
          border-radius: 6px;
          font-weight: 600;
        ">
        Reset Password
      </a>

      <p>This link expires in 15 minutes and can only be used once.</p>

      <p>If you did not request a password reset, you can safely ignore this email.</p>
    `,
  });
};
