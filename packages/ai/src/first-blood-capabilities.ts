import type { AiDifficulty, CorpAiVariant } from "@netgrid/shared";

export const capabilities = ["setup", "transition", "finish", "pivot"] as const;
export type Capability = (typeof capabilities)[number];
export type Support = "supported" | "partial" | "unsupported" | "unverified";

export type FirstBloodController = {
  variant: "runner" | CorpAiVariant;
  profileId: string;
  difficulty: AiDifficulty;
  softwareRevision: string;
};

export type EvidenceBinding = FirstBloodController & {
  factsKey: string;
  analysisRevision: string;
  evidenceRevision: string;
  // Null means the selected list has no effective curated behaviour.
  preferenceKey: string | null;
};

type Observation = {
  source: string;
  outcome: "effect_reached" | "decisive_miss" | "not_offered" | "effect_only";
  choice: string;
  effect: string;
  offers: number;
  acrossTurns: boolean;
  // A missing trigger or unaffordable card is not a discriminating control.
  countercase: "distinguished" | "not_legal" | "not_tested";
};

export type Step = {
  cardId: number;
  use:
    | "play"
    | "activate"
    | "install"
    | "trigger"
    | "reserve"
    | "consume"
    | "score";
  purpose: string;
  observations: readonly Observation[];
};

// One bounded situation. The steps are all mandatory for this particular
// execution. Another way to reach the goal needs its own assessment.
export type Execution = {
  // Reuse an ID across stages only for the same verified line of play.
  id: string;
  conditions: string;
  steps: readonly Step[];
};
export type EvidenceScope = {
  binding: EvidenceBinding;
  path: string;
  capability: Capability;
  // Only an explicitly exhaustive scope can judge the whole capability.
  exhaustive: boolean;
  executions: readonly Execution[];
};
type Result = { status: Support; reason: string };
function verdict(status: Support, reason: string): Result {
  return { status, reason };
}
export function unverified(reason: string) {
  return verdict("unverified", reason);
}

function judgeStep(step: Step, capability: Capability) {
  const valid = step.observations.filter(
    (o) => o.offers > 1 && (capability !== "setup" || o.acrossTurns),
  );
  const achieved = valid.some((o) => o.outcome === "effect_reached");
  const failed = valid.some((o) => o.outcome === "decisive_miss");
  if (failed && achieved) return unverified("conflicting_observations");
  if (failed) return verdict("unsupported", "required_choice_missed");
  if (!valid.length && capability === "setup")
    return unverified("no_cross_turn_choice");
  if (!achieved) return unverified("no_free_execution");
  return valid.some(
    (o) => o.outcome === "effect_reached" && o.countercase === "distinguished",
  )
    ? verdict("supported", "free_choice_effect_and_control")
    : unverified("execution_seen_control_missing");
}

export function judgeExecution(execution: Execution, capability: Capability) {
  const steps = execution.steps.map((s) => ({
    ...s,
    ...judgeStep(s, capability),
  }));
  const has = (reason: string) => steps.some((s) => s.reason === reason);
  const completed =
    steps.length > 0 &&
    steps.every(
      (s) =>
        s.status === "supported" ||
        s.reason === "execution_seen_control_missing",
    );
  let result: Result;
  if (has("conflicting_observations"))
    result = unverified("conflicting_observations");
  else if (steps.some((s) => s.status === "unsupported"))
    result = verdict("unsupported", "required_choice_missed");
  else if (!completed) result = unverified("required_step_unverified");
  else if (has("execution_seen_control_missing"))
    result = unverified("execution_seen_control_missing");
  else result = verdict("supported", "all_steps_and_controls");
  return { ...execution, steps, completed, ...result };
}

// Consistency is decided within a situation before comparing alternatives.
// In particular an open alternative prevents an all-routes negative.
export function judgeAlternatives(
  executions: readonly ReturnType<typeof judgeExecution>[],
  exhaustive: boolean,
): Result {
  if (!executions.length) return unverified("no_evidence");
  if (executions.some((e) => e.reason === "conflicting_observations"))
    return unverified("conflicting_observations");
  if (!exhaustive) return unverified("limited_scope");
  const failed = executions.filter((e) => e.status === "unsupported");
  if (failed.length === executions.length)
    return verdict("unsupported", "all_alternatives_blocked");
  if (failed.length && executions.some((e) => e.completed))
    return verdict("partial", "execution_and_distinct_limit");
  if (executions.every((e) => e.status === "supported"))
    return verdict("supported", "all_executions_and_controls");
  return unverified("incomplete_evidence");
}

export function judgePath(
  stages: readonly (Result & {
    capability: Capability;
    executions: readonly ReturnType<typeof judgeExecution>[];
  })[],
): Result {
  // A pivot is a response to disruption. Failure to pivot alone does not
  // rule out an undisrupted victory. A full promise does cover disruption.
  const required = stages.filter((s) => s.capability !== "pivot");
  if (required.some((s) => s.status === "unsupported"))
    return verdict("unsupported", "indispensable_stage_blocked");
  if (stages.some((s) => s.status === "unverified"))
    return unverified("route_not_fully_verified");
  const ids = new Set(required.flatMap((s) => s.executions.map((e) => e.id)));
  const lines = Array.from(ids, (id) =>
    required.map((s) => s.executions.find((e) => e.id === id)),
  );
  const blocked = lines.filter((line) =>
    line.some((e) => e?.status === "unsupported"),
  );
  if (lines.length && blocked.length === lines.length)
    return verdict("unsupported", "all_alternatives_blocked");
  if (!lines.some((line) => line.every((e) => e?.completed)))
    return unverified("no_connected_execution");
  if (
    blocked.length ||
    stages.some((s) => s.status === "partial" || s.status === "unsupported")
  )
    return verdict("partial", "execution_and_distinct_limit");
  if (lines.some((line) => line.some((e) => !e)))
    return unverified("incomplete_evidence");
  return verdict("supported", "all_capabilities_verified");
}

export function bindingMismatch(
  actual: EvidenceBinding,
  expected: EvidenceBinding,
) {
  const fields = [
    "variant",
    "difficulty",
    "profileId",
    "softwareRevision",
    "analysisRevision",
    "evidenceRevision",
    "preferenceKey",
    "factsKey",
  ] as const;
  return fields.find((k) => actual[k] !== expected[k]);
}
