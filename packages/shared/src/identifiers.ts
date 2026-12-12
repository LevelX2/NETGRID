function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export type CardDefinitionId = number;

export function isCardDefinitionId(value: unknown): value is CardDefinitionId {
  return isPositiveSafeInteger(value);
}

export type CardInstanceId = string;

export type RunId = number;

export type TraceId = number;

export function isRunId(value: unknown): value is RunId {
  return isPositiveSafeInteger(value);
}

export function parseRunIdToken(value: string | undefined): RunId | undefined {
  const id = Number(value);
  return isRunId(id) && String(id) === value ? id : undefined;
}

export function isTraceId(value: unknown): value is TraceId {
  return isPositiveSafeInteger(value);
}

export function parseTraceIdToken(
  value: string | undefined,
): TraceId | undefined {
  const id = Number(value);
  return isTraceId(id) && String(id) === value ? id : undefined;
}

export type StateHash = string;

export type SubroutineProvenance =
  | readonly ["p" | "v" | "t", CardDefinitionId, number]
  | readonly ["a", CardDefinitionId, CardInstanceId, number, number?]
  | readonly ["e" | "c" | "r", CardDefinitionId, CardInstanceId, number]
  | readonly ["m", SubroutineProvenance, number];

export type RunnerPaymentWindowId = number;

export function isRunnerPaymentWindowId(
  value: unknown,
): value is RunnerPaymentWindowId {
  return isPositiveSafeInteger(value);
}

export type CanonicalCapabilityId = number;

export function isCanonicalCapabilityId(
  value: unknown,
): value is CanonicalCapabilityId {
  return isPositiveSafeInteger(value);
}

export type EventWindowId = number;

export function isEventWindowId(value: unknown): value is EventWindowId {
  return isPositiveSafeInteger(value);
}

export type MatchEventId = number;

export function isMatchEventId(value: unknown): value is MatchEventId {
  return isPositiveSafeInteger(value);
}
