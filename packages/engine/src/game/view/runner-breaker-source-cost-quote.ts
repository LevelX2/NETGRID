import { actionCreditCost } from "../../mechanics/action-cost";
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
import { visibleEncounterForSide } from "./visible-runner-rig";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";

/** The offered break uses the real payment, leave-play, effect and checkpoint owners.
 * No future action is constructed and no open response is treated as completed. */
export function runnerBreakerSourceCostQuote(
  state: GameState,
  action: LegalAction,
): RunnerRunActionQuote | undefined {
  if (
    action.side !== "runner" ||
    action.type !== "break_subroutine" ||
    (!action.costs.some((c) => c.trashInstalledCardId !== undefined) &&
      action.payload?.breakerReturnsToGripOnBreak !== true)
  )
    return;
  const returns = action.payload?.breakerReturnsToGripOnBreak === true;
  // Only counter-sensitive clauses need a fresh packet for a returning source.
  if (
    returns &&
    !visibleEncounterForSide(state, "runner").quote?.subroutines.some(
      (s) => s.runnerIcebreakerCounterConditionMet !== undefined,
    )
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
    (returns
      ? !ability?.returnsSourceToGripOnBreak
      : ability?.additionalCost?.kind !== "trash_source") ||
    action.costs.filter((c) => c.trashInstalledCardId === source.instanceId)
      .length !== (returns ? 0 : 1)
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
    price: actionCreditCost(action),
    condition: "after_current_action_costs_and_effects" as const,
  };
  if (run.runCreditSpendCap)
    return { ...binding, complete: false, reason: "run_spend_limit" };
  const result = projectLegalActionTransitionForQuote(state, action);
  const after = result.state,
    paid = result.action.payload!;
  if (after.runnerCostPenaltySupportWindow)
    return { ...binding, complete: false, reason: "payment_support_choice" };
  // A known return changes only the source's zone. Any other hand change
  // or draw still invalidates this private projection.
  const returned =
    returns &&
    paid.breakerReturnedToGrip === true &&
    after.runner.grip.includes(source.instanceId);
  const boundaryState = returned
    ? {
        ...after,
        runner: {
          ...after.runner,
          grip: after.runner.grip.filter((id) => id !== source.instanceId),
        },
      }
    : after;
  if (
    after.eventModificationWindow ||
    after.pendingChoice ||
    after.winner ||
    after.run?.runId !== run.runId ||
    after.run.phase !== "encounter_ice" ||
    after.run.encounteredIceId !== run.encounteredIceId ||
    installationQuotePrivateBoundaryCrossed(
      state,
      boundaryState,
      source.instanceId,
    )
  )
    return { ...binding, complete: false, reason: "unresolved_transition" };
  if (
    (returns
      ? !returned &&
        !(
          paid.breakerRemovedOnLeavingPlay === true &&
          after.specialZones?.removedFromGame.includes(source.instanceId)
        )
      : paid.breakerTrashedAsCost !== true ||
        !after.runner.heap.includes(source.instanceId)) ||
    after.runner.rig.programs.includes(source.instanceId) ||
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
  const projected = {
    ...after,
    stateVersion: state.stateVersion,
  };
  const board = visibleRunnerRunContinuationBoard(projected);
  const temporary = isCurrentTemporaryIceEncounter(
    projected,
    run.encounteredIceId,
  );
  const iceQuote = temporary
    ? visibleEncounterForSide(projected, "runner").quote
    : board.servers
        .flatMap((s) => s.ice)
        .find((c) => c.instanceId === run.encounteredIceId)?.effectiveRunQuote;
  if (!iceQuote)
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
      iceInstanceId: run.encounteredIceId,
      ...(temporary ? { temporaryIceRunQuote: iceQuote } : {}),
      gripSizeAfterBreak: after.runner.grip.length,
      remainingSubroutineIds: iceQuote.subroutines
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
