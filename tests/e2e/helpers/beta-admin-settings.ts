import type { BetaSettings } from "../../../apps/web/features/account/beta-administration-client";

export function betaAdminSettings(): BetaSettings {
  return {
    limit: 20,
    registrationOpen: true,
    selfRegistrationOpen: false,
    registrationWithoutEmailOpen: true,
    admissionOpen: true,
    newMatchesOpen: true,
    aiVsAiOpen: true,
    aiMatchLimit: null,
    maintenance: "off",
    announcement: null,
    disconnectGraceMs: 300_000,
    offerMs: 90_000,
    menuWarningMs: 780_000,
    menuIdleMs: 900_000,
    aiWarningMs: 1_200_000,
    aiIdleMs: 1_500_000,
    matchInterruptVisibilityMs: 30_000,
    humanAiPreparationTimeoutMs: 300_000,
    humanAiRegularTimeoutMs: 86_400_000,
    humanHumanAbortAfterMs: 300_000,
    humanHumanPauseTimeoutMs: 172_800_000,
    fullStorageReconnectGraceMs: 300_000,
    matchInactivityWarningMs: 1_500_000,
    matchInactivityTimeoutMs: 1_800_000,
    maxActiveMatchesPerAccount: 1,
    maxStoredHumanMatchesPerHost: 5,
    maxStoredAiMatchesPerAccount: 1,
    consciousStorageDays: 100,
  };
}
