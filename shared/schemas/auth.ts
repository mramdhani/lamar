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
    .string({ error: "Security verification is required" })
    .min(1, "Security verification is required")
    .max(2048, "Invalid security token"),
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export type RegisterInput = z.infer<typeof registerSchema>;

export const verifyEmailSchema = z.object({
  token: z
    .string({ error: "Verification token is required" })
    .length(64, "Invalid verification token")
    .regex(/^[a-f0-9]+$/, "Invalid verification token"),
});

export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resendVerificationSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Invalid email address")
    .max(254, "Email is too long"),
});

export const resendVerificationRequestSchema = resendVerificationSchema.extend({
  turnstileToken: z
    .string({ error: "Security verification is required" })
    .min(1, "Security verification is required")
    .max(2048, "Invalid security token"),
});

export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;

export type ResendVerificationRequest = z.infer<
  typeof resendVerificationRequestSchema
>;

export const loginSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Invalid email address")
    .max(254, "Email is too long"),

  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required")
    .max(128, "Password is too long"),
});

export type LoginInput = z.infer<typeof loginSchema>;
export const loginRequestSchema = loginSchema.extend({
  turnstileToken: z
    .string({ error: "Security verification is required" })
    .min(1, "Security verification is required")
    .max(2048, "Invalid security token"),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

// ── Two-factor authentication ────────────────────────────────────────────

export const totpCodeSchema = z
  .string({ error: "Verification code is required" })
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code from your authenticator app");

export const recoveryCodeSchema = z
  .string({ error: "Recovery code is required" })
  .trim()
  .min(10, "Invalid recovery code")
  .max(32, "Invalid recovery code");

export const totpVerifySchema = z.object({
  code: totpCodeSchema,
});

export type TotpVerifyInput = z.infer<typeof totpVerifySchema>;

export const twoFactorChallengeSchema = z.union([
  z.object({ code: totpCodeSchema }),
  z.object({ recoveryCode: recoveryCodeSchema }),
]);

export type TwoFactorChallengeInput = z.infer<typeof twoFactorChallengeSchema>;

export const resetTwoFactorSchema = z.object({
  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required")
    .max(128, "Password is too long"),
  code: z
    .string({ error: "Verification code is required" })
    .trim()
    .min(6, "Enter a 6-digit code or a recovery code")
    .max(32, "Invalid code"),
});

export type ResetTwoFactorInput = z.infer<typeof resetTwoFactorSchema>;

// ── Forgot & reset password ──────────────────────────────────────────────

export const forgotPasswordSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Invalid email address")
    .max(254, "Email is too long"),
});

export const forgotPasswordRequestSchema = forgotPasswordSchema.extend({
  turnstileToken: z
    .string({ error: "Security verification is required" })
    .min(1, "Security verification is required")
    .max(2048, "Invalid security token"),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;

export const resetPasswordTokenSchema = z.object({
  token: z
    .string({ error: "Reset token is required" })
    .length(64, "Invalid reset token")
    .regex(/^[a-f0-9]+$/, "Invalid reset token"),
});

export const resetPasswordSchema = z
  .object({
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

export const resetPasswordRequestSchema = resetPasswordSchema.safeExtend({
  token: resetPasswordTokenSchema.shape.token,
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;
