import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Authenticated encryption for secrets at rest (AES-256-GCM).
 *
 * Output format: v1.<iv>.<authTag>.<ciphertext>  (all base64url)
 *
 * The `context` string is bound to the ciphertext as Additional Authenticated
 * Data (AAD). A ciphertext encrypted for `user:1:totp` cannot be copied into
 * another user's row and decrypted there — the auth tag check would fail.
 */

const VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

let cachedKey: Buffer | null = null;

const getKey = () => {
  if (cachedKey) return cachedKey;

  const config = useRuntimeConfig();
  const key = Buffer.from(String(config.totp.encryptionKey || ""), "base64");

  if (key.length !== 32) {
    throw new Error(
      "NUXT_TOTP_ENCRYPTION_KEY must be 32 bytes encoded as base64 (openssl rand -base64 32)",
    );
  }

  cachedKey = key;

  return key;
};

export const encryptSecret = (plaintext: string, context: string) => {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv, {
    authTagLength: TAG_LENGTH,
  });

  cipher.setAAD(Buffer.from(context, "utf8"));

  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
};

export const decryptSecret = (payload: string, context: string) => {
  const [version, ivPart, tagPart, dataPart] = payload.split(".");

  if (version !== VERSION || !ivPart || !tagPart || !dataPart) {
    throw new Error("Unsupported ciphertext format");
  }

  const iv = Buffer.from(ivPart, "base64url");
  const tag = Buffer.from(tagPart, "base64url");

  if (iv.length !== IV_LENGTH || tag.length !== TAG_LENGTH) {
    throw new Error("Malformed ciphertext");
  }

  const decipher = createDecipheriv(ALGORITHM, getKey(), iv, {
    authTagLength: TAG_LENGTH,
  });

  decipher.setAAD(Buffer.from(context, "utf8"));
  decipher.setAuthTag(tag);

  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
};

export const totpSecretContext = (userId: number) => `user:${userId}:totp`;

export const totpSetupContext = (userId: number) => `user:${userId}:totp-setup`;
