import { hashPassword, verifyPassword } from "../utils/password";

export default defineEventHandler(async () => {
  const password = "LamarSecure2026!";

  const hash1 = await hashPassword(password);
  const hash2 = await hashPassword(password);

  const validPassword = await verifyPassword(password, hash1);

  const invalidPassword = await verifyPassword("WrongPassword", hash1);

  return {
    hash1,
    hash2,
    isSameHash: hash1 === hash2,
    validPassword,
    invalidPassword,
  };
});
