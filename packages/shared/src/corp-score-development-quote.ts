export const CORP_SCORE_DEVELOPMENT_VERSION =
  "corp-score-development-v1" as const;

export const MAX_CORP_SCORE_DEVELOPMENT_STEPS = 8;

export type CorpScoreDevelopmentCheckpoint = {
  clicks: number;
  credits: number;
  liquidCredits: number;
  agendaPoints: number;
  advancement: number;
};

export type CorpScoreDevelopmentQuote = {
  schemaVersion: typeof CORP_SCORE_DEVELOPMENT_VERSION;
  actionId: string;
  stateVersion: number;
  agendaCardId: string;
  targetServerId: string;
} & (
  | {
      complete: false;
      reason: "unsupported_installation" | "observation" | "native_rejection";
    }
  | {
      complete: true;
      serverId: string;
      serverRemains: boolean;
      before: CorpScoreDevelopmentCheckpoint;
      after: CorpScoreDevelopmentCheckpoint;
      steps: readonly ("advance_agenda" | "score_agenda")[];
      outcome:
        | { kind: "scored"; wins: boolean }
        | {
            kind: "conditional_next_corp_turn";
            advancementRemaining: number;
            flexibleClicks: number;
            creditClicks: number;
            minimumOpeningCredits: number;
            mandatoryDrawCount: number;
            rdCount: number;
          }
        | {
            kind: "revalidate";
            reason: "observation" | "unproved_next_turn" | "search_limit";
          };
    }
);

export function isCorpScoreDevelopmentQuote(
  value: unknown,
): value is CorpScoreDevelopmentQuote {
  if (
    !record(value) ||
    value.schemaVersion !== CORP_SCORE_DEVELOPMENT_VERSION ||
    ![value.actionId, value.agendaCardId, value.targetServerId].every(
      nonEmpty,
    ) ||
    !nonNegative(value.stateVersion)
  )
    return false;
  const binding = [
    "schemaVersion",
    "actionId",
    "stateVersion",
    "agendaCardId",
    "targetServerId",
    "complete",
  ];
  if (value.complete === false)
    return (
      onlyKeys(value, [...binding, "reason"]) &&
      (value.reason === "unsupported_installation" ||
        value.reason === "observation" ||
        value.reason === "native_rejection")
    );

  if (
    value.complete !== true ||
    !onlyKeys(value, [
      ...binding,
      "serverId",
      "serverRemains",
      "before",
      "after",
      "steps",
      "outcome",
    ]) ||
    !nonEmpty(value.serverId) ||
    (value.targetServerId !== "new_remote" &&
      value.targetServerId !== value.serverId) ||
    typeof value.serverRemains !== "boolean" ||
    !isCheckpoint(value.before) ||
    !isCheckpoint(value.after) ||
    value.after.clicks > value.before.clicks ||
    !Array.isArray(value.steps) ||
    value.steps.length > MAX_CORP_SCORE_DEVELOPMENT_STEPS ||
    !value.steps.every(
      (step) => step === "advance_agenda" || step === "score_agenda",
    ) ||
    !record(value.outcome)
  )
    return false;
  const outcome = value.outcome;
  const scoreSteps = value.steps.filter(
    (step) => step === "score_agenda",
  ).length;
  if (outcome.kind === "scored")
    return (
      onlyKeys(outcome, ["kind", "wins"]) &&
      typeof outcome.wins === "boolean" &&
      scoreSteps === 1 &&
      value.steps.at(-1) === "score_agenda"
    );

  if (
    scoreSteps !== 0 ||
    !value.serverRemains ||
    value.after.advancement < value.before.advancement ||
    value.after.agendaPoints !== value.before.agendaPoints
  )
    return false;
  if (outcome.kind === "revalidate")
    return (
      onlyKeys(outcome, ["kind", "reason"]) &&
      (outcome.reason === "observation" ||
        outcome.reason === "unproved_next_turn" ||
        outcome.reason === "search_limit")
    );

  return (
    outcome.kind === "conditional_next_corp_turn" &&
    onlyKeys(outcome, [
      "kind",
      "advancementRemaining",
      "flexibleClicks",
      "creditClicks",
      "minimumOpeningCredits",
      "mandatoryDrawCount",
      "rdCount",
    ]) &&
    nonNegative(outcome.advancementRemaining) &&
    nonNegative(outcome.flexibleClicks) &&
    nonNegative(outcome.creditClicks) &&
    nonNegative(outcome.minimumOpeningCredits) &&
    nonNegative(outcome.mandatoryDrawCount) &&
    outcome.mandatoryDrawCount > 0 &&
    nonNegative(outcome.rdCount) &&
    outcome.mandatoryDrawCount <= outcome.rdCount &&
    outcome.advancementRemaining + outcome.creditClicks <=
      outcome.flexibleClicks &&
    outcome.minimumOpeningCredits <= value.after.liquidCredits
  );
}

function isCheckpoint(value: unknown): value is CorpScoreDevelopmentCheckpoint {
  return (
    record(value) &&
    onlyKeys(value, [
      "clicks",
      "credits",
      "liquidCredits",
      "agendaPoints",
      "advancement",
    ]) &&
    nonNegative(value.clicks) &&
    nonNegative(value.credits) &&
    nonNegative(value.liquidCredits) &&
    value.liquidCredits <= value.credits &&
    nonNegative(value.agendaPoints) &&
    nonNegative(value.advancement)
  );
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function onlyKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function nonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}
