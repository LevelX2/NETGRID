import type { ApiMatchInterruptionPolicy } from "@netgrid/shared";

const minute = 60_000;
const day = 24 * 60 * minute;
export const MAX_CONSCIOUS_STORAGE_DAYS = 3650;
export const DEFAULT_MATCH_INTERRUPTION_POLICY: Readonly<ApiMatchInterruptionPolicy> = Object.freeze({
  matchInterruptVisibilityMs: 30_000,
  humanAiPreparationTimeoutMs: 5 * minute,
  humanAiRegularTimeoutMs: day,
  humanHumanAbortAfterMs: 5 * minute,
  fullStorageReconnectGraceMs: 5 * minute,
  humanHumanPauseTimeoutMs: 2 * day,
  consciousStorageDays: 100,
  matchInactivityWarningMs: 25 * minute,
  matchInactivityTimeoutMs: 30 * minute,
  maxActiveMatchesPerAccount: 1,
  maxStoredHumanMatchesPerHost: 5,
  maxStoredAiMatchesPerAccount: 1,
});

export function validateMatchInterruptionPolicy(policy: ApiMatchInterruptionPolicy): void {
  const keys = Object.keys(DEFAULT_MATCH_INTERRUPTION_POLICY) as (keyof ApiMatchInterruptionPolicy)[];
  for (const key of keys) {
    const value = policy[key];
    const max = key === "consciousStorageDays"
      ? MAX_CONSCIOUS_STORAGE_DAYS
      : key.startsWith("max") ? 100 : 7 * day;
    if (!Number.isSafeInteger(value) || value <= 0 || value > max)
      throw new RangeError("Invalid match interruption policy: " + key);
  }
  if (
    policy.matchInterruptVisibilityMs >= policy.humanAiPreparationTimeoutMs ||
    policy.humanAiPreparationTimeoutMs > policy.humanAiRegularTimeoutMs ||
    policy.matchInterruptVisibilityMs >= policy.humanHumanAbortAfterMs ||
    policy.matchInterruptVisibilityMs >= policy.fullStorageReconnectGraceMs ||
    policy.fullStorageReconnectGraceMs >= policy.humanHumanPauseTimeoutMs ||
    policy.humanHumanAbortAfterMs >= policy.humanHumanPauseTimeoutMs ||
    policy.matchInactivityWarningMs >= policy.matchInactivityTimeoutMs
  ) throw new RangeError("Invalid match interruption deadline order");
}

export function matchInterruptionPolicy(policy?: Partial<ApiMatchInterruptionPolicy>): ApiMatchInterruptionPolicy {
  const result = { ...DEFAULT_MATCH_INTERRUPTION_POLICY };
  for (const key of Object.keys(result) as (keyof ApiMatchInterruptionPolicy)[]) {
    if (policy?.[key] !== undefined) result[key] = policy[key]!;
  }
  validateMatchInterruptionPolicy(result);
  return result;
}
