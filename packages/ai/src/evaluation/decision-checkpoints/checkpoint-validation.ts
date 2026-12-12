import { hashGameState } from "@netgrid/engine";

import { FORBIDDEN_AI_INPUT_FIELDS } from "../../runtime/ai-decision-input";
import { AI_RUNTIME_CHECKPOINT_SCHEMA_VERSION } from "./runtime-checkpoint";
import {
  AI_DECISION_CHECKPOINT_SCHEMA_VERSION,
  type AiDecisionCheckpointActionMatcher,
  type AiDecisionCheckpointRunTargetExpectation,
  type AiDecisionCheckpointExpectationV1,
  type AiDecisionCheckpointV1,
} from "./checkpoint-types";

type Fields<K extends keyof AiDecisionCheckpointExpectationV1> = Record<
  keyof NonNullable<AiDecisionCheckpointExpectationV1[K]>,
  Check
>;
type Check = (value: unknown, path: string) => boolean;
const text = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const bool = (v: unknown) => typeof v === "boolean";
const amount = (v: unknown) =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const id = (v: unknown) => amount(v) && v !== 0;
function list(check: Check): Check {
  return (v, path) =>
    Array.isArray(v) &&
    v.length > 0 &&
    v.every((item, i) => {
      const itemPath = path + "[" + i + "]";
      if (!check(item, itemPath))
        throw new AiDecisionCheckpointValidationError(
          "fixture_invalid",
          "Invalid checkpoint matcher: " + itemPath,
        );
      return true;
    });
}
const strings = list(text),
  ids = list(id),
  values = list((v) => text(v) || num(v) || bool(v));
function matcher(fields: Record<string, Check>): Check {
  return (value, path) => {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !Object.keys(value).length
    )
      return false;
    for (const [key, item] of Object.entries(value)) {
      const child = path + "." + key;
      if (!Object.hasOwn(fields, key) || !fields[key]!(item, child))
        throw new AiDecisionCheckpointValidationError(
          "fixture_invalid",
          "Invalid checkpoint matcher: " + child,
        );
    }
    return true;
  };
}
const actionFields = {
  actionId: text,
  type: text,
  sourceDefinitionId: id,
  runnerAbility: text,
  abilityId: text,
  bonusRunSource: id,
  selectedSubtype: text,
  hostedCreditTakeAmount: amount,
  hostedCreditAddAmount: amount,
  targetCardInstanceId: text,
  targetDefinitionId: id,
  targetServerId: text,
  encounterWillEndRun: bool,
} satisfies Record<keyof AiDecisionCheckpointActionMatcher, Check>;

const action = matcher(actionFields);
const runTargetFields = {
  action,
  actionId: text,
  targetServerId: text,
  pathPassability: text,
  pathCost: num,
  creditsAfterRun: num,
  recommendation: text,
  requiredEvidence: strings,
  forbiddenEvidence: strings,
} satisfies Record<keyof AiDecisionCheckpointRunTargetExpectation, Check>;

const EXPECTATION_FIELDS = {
  contractKind: (v) => v === "correctness" || v === "equivalence_only",
  acceptableActions: list(action),
  forbiddenActions: list(action),
  runTargets: list(matcher(runTargetFields)),
  choice: matcher({
    mustSelectOptionIds: strings,
    mustNotSelectOptionIds: strings,
    selectedDefinitionIdsPrefix: ids,
    mustSelectValues: values,
    mustNotSelectValues: values,
  } satisfies Fields<"choice">),
  discardChoice: matcher({
    mustRetainDefinitionIds: ids,
    mustDiscardDefinitionIds: ids,
  } satisfies Fields<"discardChoice">),
  planExecution: matcher({
    acceptablePlanIds: strings,
    forbiddenPlanIds: strings,
    acceptablePlanKinds: strings,
    forbiddenPlanKinds: strings,
    acceptableCapabilities: strings,
    forbiddenCapabilities: strings,
    requiredAssessmentEvidence: strings,
    acceptableAssessmentEvidence: strings,
    forbiddenAssessmentEvidence: strings,
  } satisfies Fields<"planExecution">),
  strategicIntent: matcher({
    acceptablePrimaryStrategyIds: strings,
    forbiddenPrimaryStrategyIds: strings,
    acceptableFamilies: strings,
    forbiddenTargetKinds: strings,
  } satisfies Fields<"strategicIntent">),
  selectedScoreBreakdown: matcher({
    requiredComponentKeys: strings,
    forbiddenComponentKeys: strings,
  } satisfies Fields<"selectedScoreBreakdown">),
  decisionChain: matcher({
    selectionRoute: text,
    rawScoreWinner: action,
    planMappedAction: action,
    arbitrationOutcome: text,
    requiredAdjustmentKinds: strings,
  } satisfies Fields<"decisionChain">),
} satisfies Record<keyof AiDecisionCheckpointExpectationV1, Check>;

export class AiDecisionCheckpointValidationError extends Error {
  constructor(
    readonly code:
      | "fixture_invalid"
      | "fixture_migration_required"
      | "fixture_redaction_violation",
    message: string,
  ) {
    super(message);
    this.name = "AiDecisionCheckpointValidationError";
  }
}

export function validateAiDecisionCheckpoint(
  fixture: AiDecisionCheckpointV1,
): AiDecisionCheckpointV1 {
  if (fixture.schemaVersion !== AI_DECISION_CHECKPOINT_SCHEMA_VERSION) {
    throw new AiDecisionCheckpointValidationError(
      "fixture_migration_required",
      "Unsupported decision checkpoint schema",
    );
  }
  if (
    fixture.runtime.schemaVersion !== AI_RUNTIME_CHECKPOINT_SCHEMA_VERSION ||
    fixture.compatibility.aiRuntimeCheckpointVersion !==
      AI_RUNTIME_CHECKPOINT_SCHEMA_VERSION
  ) {
    throw new AiDecisionCheckpointValidationError(
      "fixture_migration_required",
      "Unsupported runtime checkpoint schema",
    );
  }
  const state = fixture.engine.testOnlyGameState;
  if (
    state.matchId !== fixture.source.matchId ||
    state.stateVersion !== fixture.engine.stateVersion ||
    fixture.source.stateVersion !== fixture.engine.stateVersion ||
    hashGameState(state) !== fixture.engine.stateHash
  ) {
    throw new AiDecisionCheckpointValidationError(
      "fixture_invalid",
      "Checkpoint state identity or hash mismatch",
    );
  }
  const serialized = JSON.stringify({
    deckSnapshot: fixture.deckSnapshot,
    eventPrefix: fixture.engine.eventPrefix,
    expectation: fixture.expectation,
  });
  const forbidden = FORBIDDEN_AI_INPUT_FIELDS.find((field) =>
    serialized.includes(`\"${field}\"`),
  );
  if (forbidden) {
    throw new AiDecisionCheckpointValidationError(
      "fixture_redaction_violation",
      `Forbidden transport field in checkpoint surface: ${forbidden}`,
    );
  }
  const expectation = fixture.expectation;
  if (
    !expectation ||
    typeof expectation !== "object" ||
    Array.isArray(expectation) ||
    !Object.keys(expectation).some((k) => k !== "contractKind")
  )
    throw new AiDecisionCheckpointValidationError(
      "fixture_invalid",
      "Checkpoint has no behavioral expectation",
    );
  for (const [key, value] of Object.entries(expectation)) {
    if (!Object.hasOwn(EXPECTATION_FIELDS, key))
      throw new AiDecisionCheckpointValidationError(
        "fixture_invalid",
        "Unsupported checkpoint expectation fields: " + key,
      );
    if (
      !EXPECTATION_FIELDS[key as keyof AiDecisionCheckpointExpectationV1](
        value,
        key,
      )
    )
      throw new AiDecisionCheckpointValidationError(
        "fixture_invalid",
        "Invalid checkpoint expectation: " + key,
      );
  }
  return fixture;
}
