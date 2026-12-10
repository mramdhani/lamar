import { hash, verify, Algorithm } from "@node-rs/argon2";

export const hashPassword = async (password: string) => {
  return await hash(password, {
    algorithm: Algorithm.Argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
};

export const verifyPassword = async (
  password: string,
  passwordHash: string,
) => {
  return await verify(passwordHash, password);
};
