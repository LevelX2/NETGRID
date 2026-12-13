import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  validRunnerRunContinuationBoard,
  inputWithRunContinuationBoard,
} from "./runner-run-continuation-board";
import { actionMatchesCurrentDecision } from "./current-legal-action";

export function validateRunnerStrengthBoostQuote(action: LegalAction) {
  const q = action.runnerStrengthBoostQuote;
  if (!q) return;
  const fail = (): never => {
    throw Error("runner_strength_boost_quote_invalid");
  };
  const rule = planningCardByDefinitionId(q.sourceDefinitionId)?.engine
    .runnerRunStrengthBoost;
  if (
    !rule ||
    q.schemaVersion !== "runner-strength-boost-quote-v1" ||
    q.condition !== "declared_outcome_after_source_cost" ||
    q.visibility !== "runner_private" ||
    action.side !== "runner" ||
    action.type !== "trigger_ability" ||
    action.payload?.runnerAbility !== "boost_icebreaker_for_run" ||
    action.payload.strengthBoostMode !== q.mode ||
    action.payload.strengthBoostDuration !== q.duration ||
    action.payload.strengthBoostAmount !== rule.amount ||
    action.payload.strengthBoostDieThreshold !==
      rule.dieAlternative?.successAtLeast ||
    action.payload.strengthBoostDieAmount !== rule.dieAlternative?.amount ||
    q.duration !== rule.duration ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceDefinitionId !== action.payload.sourceCardDefinitionId ||
    q.targetCardInstanceId !== action.payload.targetCardId ||
    !Number.isSafeInteger(q.runId) ||
    q.runId <= 0 ||
    !["safe", "die"].includes(q.mode) ||
    Object.keys(q).some(
      (k) =>
        ![
          "schemaVersion",
          "condition",
          "visibility",
          "actionId",
          "stateVersion",
          "runId",
          "sourceCardInstanceId",
          "sourceDefinitionId",
          "targetCardInstanceId",
          "mode",
          "duration",
          "complete",
          "reason",
          "outcomes",
        ].includes(k),
    )
  )
    return fail();
  if (!q.complete) {
    if (
      q.complete !== false ||
      q.reason !== "source_cost_response_projection_required" ||
      "outcomes" in q
    )
      return fail();
    return structuredClone(q);
  }
  if (
    rule.cost.tap ||
    rule.cost.trashSelf ||
    "reason" in q ||
    !Array.isArray(q.outcomes)
  )
    return fail();
  const expected =
    q.mode === "safe"
      ? [{ dieResults: [], amount: rule.amount }]
      : [false, true].flatMap((success) => {
          if (!rule.dieAlternative) return fail();
          const dieResults = [1, 2, 3, 4, 5, 6].filter(
            (n) => n >= rule.dieAlternative!.successAtLeast === success,
          );
          return dieResults.length
            ? [{ dieResults, amount: success ? rule.dieAlternative.amount : 0 }]
            : [];
        });
  if (
    q.outcomes.length !== expected.length ||
    q.outcomes.some(
      (o, i) =>
        Object.keys(o).length !== 3 ||
        o.amount !== expected[i]!.amount ||
        JSON.stringify(o.dieResults) !==
          JSON.stringify(expected[i]!.dieResults) ||
        !validRunnerRunContinuationBoard(o.after, q.stateVersion) ||
        o.after.own.rig!.some(
          (c) =>
            c.runnerEncounterStrength &&
            (c.instanceId === q.sourceCardInstanceId ||
              c.runnerEncounterStrength.runId !== q.runId),
        ),
    )
  )
    return fail();
  return structuredClone(q);
}

export function currentRunnerStrengthBoostOutcomes(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const q = validateRunnerStrengthBoostQuote(action);
  if (
    !q?.complete ||
    !actionMatchesCurrentDecision(input, action) ||
    !input.legalActions.includes(action) ||
    input.playerView.run?.runId !== q.runId ||
    input.playerView.own.rig?.find(
      (c) => c.instanceId === q.sourceCardInstanceId,
    )?.definitionId !== q.sourceDefinitionId
  )
    return;
  return {
    quote: q,
    outcomes: q.outcomes.map((o) => ({
      ...o,
      probability: q.mode === "safe" ? 1 : o.dieResults.length / 6,
      input: inputWithRunContinuationBoard(input, o.after),
    })),
  };
}
