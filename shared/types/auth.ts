export interface AuthUser {
  id: number;
  name: string;
  email: string;
  twoFactorEnabled: boolean;
}

export interface CurrentUserResponse {
  user: AuthUser;
}

export interface LoginResponse {
  success: boolean;
  mfaRequired: boolean;
  message: string;
}

export interface TwoFactorSetupResponse {
  qrSvg: string;
  secret: string;
  issuer: string;
  account: string;
  expiresIn: number;
}

export interface RecoveryCodesResponse {
  success: boolean;
  recoveryCodes: string[];
}

export interface TwoFactorChallengeResponse {
  active: boolean;
  expiresIn: number;
  attemptsRemaining: number;
}

export interface TwoFactorVerifyResponse {
  success: boolean;
  usedRecoveryCode: boolean;
  recoveryCodesRemaining: number;
}

export interface SecurityOverviewResponse {
  emailVerifiedAt: string;
  twoFactor: {
    enabled: boolean;
    enabledAt: string | null;
    recoveryCodesRemaining: number;
  };
  sessions: {
    active: number;
    currentExpiresAt: string;
  };
}
