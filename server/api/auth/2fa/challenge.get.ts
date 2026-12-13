import type { TwoFactorChallengeResponse } from "#shared/types/auth";
import {
  getMfaChallenge,
  MAX_CHALLENGE_ATTEMPTS,
} from "../../../utils/mfa-challenge";

/** Lets the challenge page know whether a pending login challenge exists */
export default defineEventHandler(
  async (event): Promise<TwoFactorChallengeResponse> => {
    setResponseHeader(event, "Cache-Control", "no-store");

    const challenge = await getMfaChallenge(event).catch(() => null);

    if (!challenge) {
      return { active: false, expiresIn: 0, attemptsRemaining: 0 };
    }

    return {
      active: true,
      expiresIn: challenge.expiresIn,
      attemptsRemaining: Math.max(
        0,
        MAX_CHALLENGE_ATTEMPTS - challenge.attempts,
      ),
    };
  },
);
