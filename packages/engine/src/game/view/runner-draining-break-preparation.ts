import { actionCreditCost } from "../../mechanics/action-cost";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { STRENGTH_BOUND_STEALTH_TRASH } from "../run/strength-bound-stealth-trash";
import type { GameState, LegalAction } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { icebreakerAbilitiesForDefinition } from "../../ability-engine/icebreaker-abilities";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionTransitionForQuote,
} from "../action-quote-projection";
import { runnerBreakerSourceCostQuote } from "./runner-breaker-source-cost-quote";

/** A conditional current-window payment path, not executable future offers.
 * Re-enumerate and execute the real costs in a private projection; publish
 * only public target binding and the aggregate price, never projected IDs. */
export function runnerDrainingBreakPreparation(
  state: GameState,
  action: LegalAction,
  legalRunnerActions: (state: GameState) => readonly LegalAction[],
) {
  const run = state.run;
  if (
    action.side !== "runner" ||
    action.type !== "pump_breaker" ||
    run?.phase !== "encounter_ice" ||
    !run.encounteredIceId
  )
    return undefined;
  const definition = definitionFor(state, action.source);
  const stealthTrash =
    cardImplementationForDefinitionId(definition.id)?.runnerUtilityLongtail
      ?.kind === "strength_bound_stealth_trash";
  if (
    !stealthTrash &&
    !icebreakerAbilitiesForDefinition(definition).some(
      (ability) =>
        ability.drainAllStealthOnUse &&
        ability.additionalCost?.kind === "trash_source",
    )
  )
    return undefined;

  let current = state,
    pump = action,
    total = 0;
  // Player still gets ordinary legal offers with no quote beyond this bound.
  for (let count = 1; count <= 12; count++) {
    total += actionCreditCost(pump);
    const after = projectLegalActionTransitionForQuote(current, pump).state;
    if (
      after.activeSide !== "runner" ||
      after.pendingChoice ||
      after.eventModificationWindow ||
      after.runnerCostPenaltySupportWindow ||
      after.winner ||
      after.run?.runId !== run.runId ||
      after.run.phase !== "encounter_ice" ||
      after.run.encounteredIceId !== run.encounteredIceId ||
      installationQuotePrivateBoundaryCrossed(current, after, action.source)
    )
      return undefined;
    const offers = legalRunnerActions(after);
    if (stealthTrash) {
      const trash = offers.find(
        (offer) =>
          offer.side === "runner" &&
          offer.source === action.source &&
          offer.payload?.runnerAbility === STRENGTH_BOUND_STEALTH_TRASH &&
          offer.payload.iceId === run.encounteredIceId,
      );
      if (trash) {
        const outcome = projectLegalActionTransitionForQuote(
          after,
          trash,
        ).state;
        if (
          outcome.activeSide !== "runner" ||
          outcome.pendingChoice ||
          outcome.eventModificationWindow ||
          outcome.winner ||
          outcome.run?.runId !== run.runId ||
          outcome.run.phase !== "movement" ||
          !outcome.corp.archives.includes(run.encounteredIceId) ||
          installationQuotePrivateBoundaryCrossed(after, outcome, action.source)
        )
          return undefined;
        return {
          stealthTrashPrepSourceId: action.source,
          stealthTrashPrepIceId: run.encounteredIceId,
          stealthTrashPrepPumps: count,
          stealthTrashPrepTotalCredits: total,
        };
      }
    }
    const finish = stealthTrash
      ? undefined
      : offers.find(
          (offer) =>
            offer.type === "break_subroutine" &&
            offer.source === action.source &&
            offer.payload?.breakerDrainsAllStealthOnUse === true &&
            offer.payload.iceId === run.encounteredIceId,
        );
    if (finish) {
      const outcome = runnerBreakerSourceCostQuote(after, finish);
      if (
        !outcome?.complete ||
        !outcome.encounterAfter ||
        outcome.encounterAfter.remainingSubroutineIds.length !== 0
      )
        return undefined;
      return {
        drainBreakPrepSourceId: action.source,
        drainBreakPrepIceId: run.encounteredIceId,
        drainBreakPrepPumps: count,
        drainBreakPrepTotalCredits: total + outcome.price,
      };
    }
    const nextPump = offers.find(
      (offer) =>
        offer.type === "pump_breaker" &&
        offer.source === action.source &&
        offer.abilityRef?.sourceAbilityId ===
          action.abilityRef?.sourceAbilityId &&
        offer.costs.length === 1 &&
        after.cardInstances[action.source]!.strengthModifier >
          current.cardInstances[action.source]!.strengthModifier,
    );
    if (!nextPump) return undefined;
    current = after;
    pump = nextPump;
  }
  return undefined;
}
