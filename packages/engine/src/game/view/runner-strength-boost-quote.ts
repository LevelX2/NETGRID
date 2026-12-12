import type { GameState, LegalAction } from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  applyRunnerStrengthBoostOutcome,
  runnerStrengthBoostForSource,
  canUseRunnerStrengthBoost,
  eligibleStrengthBoostTarget,
} from "../run/runner-strength-boost";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";

export function visibleRunnerStrengthBoostQuote(
  state: GameState,
  action: LegalAction,
): LegalAction["runnerStrengthBoostQuote"] {
  if (action.payload?.runnerAbility !== "boost_icebreaker_for_run") return;
  const sourceId = action.source;
  const targetId = String(action.payload.targetCardId);
  const mode = action.payload.strengthBoostMode;
  const rule = runnerStrengthBoostForSource(state, sourceId);
  if (
    !rule ||
    !canUseRunnerStrengthBoost(state, sourceId, rule) ||
    !eligibleStrengthBoostTarget(state, targetId) ||
    (mode !== "safe" && mode !== "die")
  )
    throw Error("runner_strength_boost_quote_binding_invalid");
  const binding = {
    schemaVersion: "runner-strength-boost-quote-v1" as const,
    condition: "declared_outcome_after_source_cost" as const,
    visibility: "runner_private" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: state.run!.runId,
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: state.cardInstances[sourceId]!.definitionId,
    targetCardInstanceId: targetId,
    mode: mode as "safe" | "die",
    duration: rule.duration,
  };
  if (rule.cost.trashSelf || rule.cost.tap)
    return {
      ...binding,
      complete: false,
      reason: "source_cost_response_projection_required",
    };
  const declared =
    mode === "safe"
      ? [{ dieResults: [], amount: rule.amount }]
      : [false, true].flatMap((success) => {
          if (!rule.dieAlternative)
            throw Error("runner_strength_boost_die_missing");
          const dieResults = [1, 2, 3, 4, 5, 6].filter(
            (n) => n >= rule.dieAlternative!.successAtLeast === success,
          );
          return dieResults.length
            ? [{ dieResults, amount: success ? rule.dieAlternative.amount : 0 }]
            : [];
        });
  return {
    ...binding,
    complete: true,
    outcomes: declared.map((outcome) => {
      const after = cloneGameStateForAction(state);
      applyRunnerStrengthBoostOutcome(
        after,
        sourceId,
        targetId,
        outcome.amount,
        rule.duration,
      );
      return { ...outcome, after: visibleRunnerRunContinuationBoard(after) };
    }),
  };
}
