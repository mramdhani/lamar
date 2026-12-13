import { pool } from "./db";
import { generateToken, hashToken } from "./token";
import { sendEmail } from "./mail";
import type { PoolConnection } from "mysql2/promise";

export const createEmailVerificationToken = async (
  connection: PoolConnection,
  userId: number,
) => {
  const token = generateToken();
  const tokenHash = hashToken(token);

  await connection.execute(
    `INSERT INTO email_verification_tokens
      (user_id, token_hash, expires_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))`,
    [userId, tokenHash],
  );

  return token;
};

export const createEmailVerificationUrl = (token: string) => {
  const config = useRuntimeConfig();

  const url = new URL("/verify-email", config.appUrl);

  url.searchParams.set("token", token);

  return url.toString();
};

export const sendVerificationEmail = async (email: string, token: string) => {
  const verificationUrl = createEmailVerificationUrl(token);

  return await sendEmail({
    to: email,
    subject: "Lamar - Verify your email address",
    text: `Verify your email address using this link:

${verificationUrl}

This link expires in 30 minutes.

If you did not create an account, please ignore this email.`,

    html: `
      <h2>Verify your email address</h2>

      <p>Thank you for creating an account on Lamar.</p>

      <p>Please verify your email address to activate your account.</p>

      <a href="${verificationUrl}"
        style="
          display: inline-block;
          padding: 12px 24px;
          background-color: #16a34a;
          color: #ffffff;
          text-decoration: none;
          border-radius: 6px;
        ">
        Verify Email Address
      </a>

      <p>This link expires in 30 minutes.</p>

      <p>If you did not create an account, please ignore this email.</p>
    `,
  });
};

export const revokeEmailVerificationTokens = async (
  connection: PoolConnection,
  userId: number,
) => {
  await connection.execute(
    `UPDATE email_verification_tokens
     SET revoked_at = NOW()
     WHERE user_id = ?
       AND used_at IS NULL
       AND revoked_at IS NULL`,
    [userId],
  );
};
