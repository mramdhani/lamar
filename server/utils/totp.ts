import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * RFC 6238 TOTP / RFC 4226 HOTP implemented with node:crypto only.
 *
 * Parameters match Google Authenticator, Authy, 1Password, etc:
 * HMAC-SHA1, 6 digits, 30 second period.
 */

export const TOTP_PERIOD = 30;
export const TOTP_DIGITS = 6;
const SECRET_BYTES = 20; // 160-bit secret, as recommended by RFC 4226
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const base32Encode = (buffer: Buffer) => {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
};

export const base32Decode = (input: string) => {
  const clean = input.replace(/[\s=-]/g, "").toUpperCase();
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;

  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);

    if (index === -1) {
      throw new Error("Invalid base32 character");
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
};

export const generateTotpSecret = () => base32Encode(randomBytes(SECRET_BYTES));

export const currentTimeStep = (now = Date.now()) =>
  Math.floor(now / 1000 / TOTP_PERIOD);

export const generateHotp = (secret: Buffer, counter: number) => {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));

  const hmac = createHmac("sha1", secret).update(counterBuffer).digest();

  // Dynamic truncation (RFC 4226 §5.3)
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    (hmac[offset + 1]! << 16) |
    (hmac[offset + 2]! << 8) |
    hmac[offset + 3]!;

  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
};

type VerifyTotpOptions = {
  /** Number of periods accepted before/after now to tolerate clock drift */
  window?: number;
  /** Last accepted time step; codes at or before it are rejected (replay) */
  lastUsedStep?: number | null;
  now?: number;
};

/**
 * Returns the matched time step, or null when the code is invalid.
 * Every candidate in the window is checked with a constant-time compare and
 * the loop never exits early, so timing does not reveal which step matched.
 */
export const verifyTotp = (
  base32Secret: string,
  code: string,
  { window = 1, lastUsedStep = null, now = Date.now() }: VerifyTotpOptions = {},
) => {
  if (!/^\d{6}$/.test(code)) return null;

  const secret = base32Decode(base32Secret);
  const step = currentTimeStep(now);
  const input = Buffer.from(code);
  let matchedStep: number | null = null;

  for (let offset = -window; offset <= window; offset++) {
    const candidateStep = step + offset;
    const candidate = Buffer.from(generateHotp(secret, candidateStep));

    if (timingSafeEqual(candidate, input) && matchedStep === null) {
      matchedStep = candidateStep;
    }
  }

  if (matchedStep === null) return null;

  if (lastUsedStep !== null && matchedStep <= lastUsedStep) {
    return null;
  }

  return matchedStep;
};

export const buildOtpauthUri = (
  base32Secret: string,
  accountName: string,
  issuer: string,
) => {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const params = new URLSearchParams({
    secret: base32Secret,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD),
  });

  return `otpauth://totp/${label}?${params.toString()}`;
};

/** Groups a secret into blocks of 4 for easier manual entry */
export const formatSecretForDisplay = (base32Secret: string) =>
  base32Secret.match(/.{1,4}/g)?.join(" ") ?? base32Secret;
