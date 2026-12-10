import { z } from "zod";

export const registerSchema = z
  .object({
    name: z
      .string({ error: "Name is required" })
      .trim()
      .min(2, "Name must contain at least 2 characters")
      .max(100, "Name is too long"),

    email: z
      .string({ error: "Email is required" })
      .trim()
      .toLowerCase()
      .email("Invalid email address")
      .max(254, "Email is too long"),

    password: z
      .string({ error: "Password is required" })
      .min(8, "Password must contain at least 8 characters")
      .max(128, "Password is too long"),

    confirmPassword: z
      .string({ error: "Confirm Password is required" })
      .min(1, "Confirm Password is required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
    when(payload) {
      return z
        .object({
          password: z.string(),
          confirmPassword: z.string().min(1),
        })
        .safeParse(payload.value).success;
    },
  });

export const registerRequestSchema = registerSchema.safeExtend({
  turnstileToken: z
    .string()
    .min(1, "Security verification is required")
    .max(2048, "Invalid security token"),
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export type RegisterInput = z.infer<typeof registerSchema>;
