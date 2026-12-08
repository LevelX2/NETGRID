import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  sameStructure,
  validateCurrentEncounterStrengthQuote,
} from "./current-encounter-strength-quote";

/** Defense compares the actual decline/use exchange before spending permanent
 * strength. A public target alone does not justify opening a previously shut path. */
export function assessEncounterSubroutineAugmentation(
  input: AiDecisionInput,
  action: LegalAction,
) {
  const run = input.playerView.run,
    ice = run?.encounteredIce;
  const effect =
    ice?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(ice.definitionId)?.engine.iceEncounter;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Supply the current choice/source/run/version-bound decline/use Engine quote including the immediate counter cost.",
    });
  };
  const quotes =
    ice?.currentEncounterDefenseQuotes?.filter(
      (q) => q.actionId === action.actionId,
    ) ?? [];
  if (
    !run ||
    !ice ||
    effect?.kind !== "optional_counter_for_subroutine" ||
    quotes.length !== 1
  )
    return fail();
  const q = validateCurrentEncounterStrengthQuote(quotes[0]);
  if (
    q.kind !== "ice_subroutine_augmentation" ||
    q.capabilityKey !== effect.capabilityKey ||
    q.sourceCardInstanceId !== ice.instanceId ||
    q.sourceDefinitionId !== ice.definitionId ||
    q.targetIceInstanceId !== ice.instanceId ||
    q.targetDefinitionId !== ice.definitionId ||
    q.sourceServerId !== run.attackedServerId ||
    q.targetServerId !== run.attackedServerId ||
    q.runId !== run.runId ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.creditCost !== 0 ||
    q.sourceTrashed ||
    action.costs.length !== 0
  )
    return fail();
  if (!q.complete) return { productive: false, reason: "projection_unknown" };
  if (
    q.encounterEndCounter !== null ||
    q.corpCreditsAfter !== input.playerView.own.credits ||
    !q.beforeChoice ||
    !sameStructure(q.beforeChoice, ice.effectiveRunQuote)
  )
    return fail();
  const publicTarget = (input.playerView.opponent.rig ?? []).some(
    (c) =>
      c.known &&
      c.faceup === true &&
      c.controller === "runner" &&
      (c.type === "program" || c.installedAsRunnerProgram !== undefined),
  );
  if (!publicTarget)
    return { productive: false, reason: "no_public_program_target" };
  if (q.remainingEndTheRunCount > 0) {
    const before = q.beforeExchange!,
      after = q.afterExchange;
    if (!before.complete || (after !== null && !after.complete))
      return { productive: false, reason: "break_exchange_unknown" };
    const beforeBlocked =
      before.runnerBreakUnavailable !== undefined ||
      !before.runnerBreak.canPayFromCurrentCredits;
    const afterBlocked =
      after !== null &&
      (after.runnerBreakUnavailable !== undefined ||
        !after.runnerBreak.canPayFromCurrentCredits);
    if (beforeBlocked && !afterBlocked)
      return { productive: false, reason: "preserve_current_denial" };
  }
  return {
    productive: true,
    reason: "public_program_threat_without_lost_denial",
  };
}
