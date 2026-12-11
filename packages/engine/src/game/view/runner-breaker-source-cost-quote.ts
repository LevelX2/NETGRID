import type {
  GameState,
  LegalAction,
  RunnerRunActionQuote,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { icebreakerAbilityForLegalAction } from "../../ability-engine/icebreaker-abilities";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionTransitionForQuote,
} from "../action-quote-projection";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** The offered break uses the real payment, leave-play, effect and checkpoint owners.
 * No future action is constructed and no open response is treated as completed. */
export function runnerBreakerSourceCostQuote(
  state: GameState,
  action: LegalAction,
): RunnerRunActionQuote | undefined {
  if (
    action.side !== "runner" ||
    action.type !== "break_subroutine" ||
    !action.costs.some((c) => c.trashInstalledCardId !== undefined)
  )
    return;
  const source = state.cardInstances[action.source];
  const run = state.run;
  if (!source || !run || run.phase !== "encounter_ice" || !run.encounteredIceId)
    throw Error("breaker_source_quote_binding_invalid");
  const ability = icebreakerAbilityForLegalAction(
    CARD_DEFINITIONS_BY_ID[source.definitionId]!,
    source.instanceId,
    action,
    "break_subroutine",
  );
  if (
    ability?.additionalCost?.kind !== "trash_source" ||
    action.costs.filter((c) => c.trashInstalledCardId === source.instanceId)
      .length !== 1
  )
    throw Error("breaker_source_quote_cost_invalid");
  const binding = {
    schemaVersion: "runner-run-action-quote-v1" as const,
    visibility: "runner_private" as const,
    actionId: action.actionId,
    actionType: action.type,
    stateVersion: state.stateVersion,
    timingPoint: action.timingPoint,
    runId: run.runId,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    capabilityKey: String(action.payload!.cardImplementationAbilityKey),
    capabilityId: action.abilityRef!.sourceAbilityId,
    price: action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
    condition: "after_current_action_costs_and_effects" as const,
  };
  if (run.runCreditSpendCap)
    return { ...binding, complete: false, reason: "run_spend_limit" };
  const result = projectLegalActionTransitionForQuote(state, action);
  const after = result.state,
    paid = result.action.payload!;
  if (after.runnerCostPenaltySupportWindow)
    return { ...binding, complete: false, reason: "payment_support_choice" };
  if (
    after.pendingChoice ||
    after.winner ||
    after.run?.runId !== run.runId ||
    after.run.phase !== "encounter_ice" ||
    after.run.encounteredIceId !== run.encounteredIceId ||
    installationQuotePrivateBoundaryCrossed(state, after, source.instanceId)
  )
    return { ...binding, complete: false, reason: "unresolved_transition" };
  if (
    paid.breakerTrashedAsCost !== true ||
    !after.runner.heap.includes(source.instanceId) ||
    paid.breakerCreditsPaid !== binding.price
  )
    throw Error("breaker_source_quote_payment_incomplete");
  const payment = {
    normalCreditsSpent: Number(paid.breakerPoolCreditsPaid),
    hostedCreditsSpent:
      binding.price -
      Number(paid.breakerPoolCreditsPaid) -
      Number(paid.breakerBadPublicityCreditsPaid) -
      Number(paid.breakerTemporaryCreditsPaid),
    badPublicityCreditsSpent: Number(paid.breakerBadPublicityCreditsPaid),
    temporaryRunCreditsSpent: Number(paid.breakerTemporaryCreditsPaid),
  };
  if (Object.values(payment).some((n) => !Number.isSafeInteger(n) || n < 0))
    throw Error("breaker_source_quote_payment_invalid");
  const board = visibleRunnerRunContinuationBoard({
    ...after,
    stateVersion: state.stateVersion,
  });
  const ice = board.servers
    .flatMap((s) => s.ice)
    .find((c) => c.instanceId === run.encounteredIceId);
  if (!ice?.effectiveRunQuote)
    return { ...binding, complete: false, reason: "unresolved_transition" };
  const resolved = new Set([
    ...after.run.brokenSubroutineIndexes,
    ...after.run.resolvedSubroutineIndexes,
    ...(after.run.ignoredSubroutineIndexes ?? []),
  ]);
  return {
    ...binding,
    complete: true,
    payment,
    after: board,
    encounterAfter: {
      iceInstanceId: ice.instanceId,
      remainingSubroutineIds: ice.effectiveRunQuote.subroutines
        .filter((_, i) => !resolved.has(i))
        .map((s) => s.id),
    },
    runAfter: {
      badPublicityCredits: after.run.badPublicityCredits ?? 0,
      ...(after.run.runnerRunTemporaryCredits
        ? {
            runnerRunTemporaryCredits: {
              ...after.run.runnerRunTemporaryCredits,
            },
          }
        : {}),
    },
  };
}
