import { randomBytes, createHash } from "node:crypto";

export const generateToken = () => {
  return randomBytes(32).toString("hex");
};

export const hashToken = (token: string) => {
  return createHash("sha256").update(token).digest("hex");
};
