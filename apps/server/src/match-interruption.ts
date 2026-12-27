import type { ApiMatchInterruption, ApiMatchInterruptionPolicy, Side } from "@netgrid/shared";

export type StoredMatchInterruption = {
  reason: ApiMatchInterruption["reason"];
  startedAt: string;
  hiddenAt: string;
  resumeDeadline: string;
  abortAfterMs?: number;
  regularResumeDeadline?: string;
  fullStorageDeadline?: string;
  storageRetryAt?: string;
  missingSince?: Partial<Record<Side, string>>;
  storage: "active_hold" | "saved";
  clockFrozen: boolean;
  hiddenPublished?: true;
  abortPublished?: Side[];
};

export type StoredMatchDecisionActivity = {
  side: Side;
  stateVersion: number;
  warningAt: string;
  deadline: string;
  warned?: true;
};

export const dateAfter = (now: string, duration: number) =>
  new Date(Date.parse(now) + duration).toISOString();

export function beginMatchInterruption(
  now: string,
  reason: StoredMatchInterruption["reason"],
  policy: ApiMatchInterruptionPolicy,
  humanAi: boolean,
  regularAction = true,
  missingSide?: Side,
  agreedPauseDurationMs = policy.consciousStorageDays * 86_400_000,
): StoredMatchInterruption {
  const technical = reason === "offline";
  return {
    reason,
    startedAt: now,
    hiddenAt: dateAfter(now, technical ? policy.matchInterruptVisibilityMs : 0),
    resumeDeadline: dateAfter(now, reason === "agreed_pause" ? agreedPauseDurationMs : humanAi
      ? regularAction ? policy.humanAiRegularTimeoutMs : policy.humanAiPreparationTimeoutMs
      : policy.humanHumanPauseTimeoutMs),
    ...(!humanAi && technical ? { abortAfterMs: policy.humanHumanAbortAfterMs, missingSince: missingSide ? { [missingSide]: now } : {} } : {}),
    ...(!humanAi && technical ? { regularResumeDeadline: dateAfter(now, policy.humanHumanPauseTimeoutMs), fullStorageDeadline: dateAfter(now, policy.fullStorageReconnectGraceMs) } : {}),
    storage: "active_hold",
    clockFrozen: reason === "agreed_pause",
  };
}

export function matchInterruptionHidden(interruption: StoredMatchInterruption | undefined, now: string): boolean {
  return interruption !== undefined && Date.parse(now) >= Date.parse(interruption.hiddenAt);
}

export function matchInterruptionFor(
  interruption: StoredMatchInterruption | undefined,
  now: string,
  actorSide?: Side,
): ApiMatchInterruption | undefined {
  if (!interruption) return;
  const { missingSince, abortAfterMs } = interruption;
  const opponent = actorSide === "corp" ? "runner" : actorSide === "runner" ? "corp" : undefined;
  const missingAt = opponent && missingSince?.[opponent];
  return {
    status: matchInterruptionHidden(interruption, now) ? "interrupted" : "disconnect_grace",
    reason: interruption.reason,
    startedAt: interruption.startedAt,
    resumeDeadline: interruption.resumeDeadline,
    ...(missingAt && abortAfterMs !== undefined && Date.parse(dateAfter(missingAt, abortAfterMs)) < Date.parse(interruption.resumeDeadline) ? { abortAvailableAt: dateAfter(missingAt, abortAfterMs) } : {}),
    ...(missingSince ? { missingSides: Object.keys(missingSince) as Side[] } : {}),
    storage: interruption.storage,
    ...(interruption.storage === "active_hold" && interruption.fullStorageDeadline === interruption.resumeDeadline ? {fullStorage:true as const} : {}),
    clockFrozen: interruption.clockFrozen,
    serverTime: now,
  };
}

export function canAbortAbsentOpponent(interruption: StoredMatchInterruption | undefined, side: Side, now: string): boolean {
  const view = matchInterruptionFor(interruption, now, side);
  const ownMissing = interruption?.missingSince?.[side];
  return view?.reason === "offline" && !ownMissing && !!view.abortAvailableAt &&
    Date.parse(now) >= Date.parse(view.abortAvailableAt) && Date.parse(now) < Date.parse(view.resumeDeadline);
}
