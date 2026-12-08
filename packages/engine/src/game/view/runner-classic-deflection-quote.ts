import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import type {
  GameState,
  LegalAction,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import type { RunnerClassicDeflectionQuote } from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { spendCredits } from "../state/economy-mutation";
import {
  classicDeflectorCanTarget,
  classicDeflectorCreditCost,
} from "../run/classic-deflector-facts";
import { prepareClassicDeflectorRedirect } from "../run/encounter-printed-nontrace-effects";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Quote only the singular, current resolution. Earlier unresolved
 * subroutines may change the payment or the board and need a new quote. */
export function runnerClassicDeflectionQuote(
  state: GameState,
  actions: readonly LegalAction[],
  source: VisibleEffectiveIceRunQuote | undefined,
): RunnerClassicDeflectionQuote | undefined {
  const run = state.run;
  if (
    run?.phase !== "encounter_ice" ||
    !source ||
    source.conditionalEncounterEffects?.length
  )
    return undefined;
  const action = actions.find(
    (offer) =>
      offer.side === "runner" &&
      offer.type === "continue_run" &&
      offer.payload?.encounterContinue === true,
  );
  const ids =
    action?.encounterRemainingSubroutineIds ?? action?.encounterSubroutineIds;
  if (
    !action ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.costs.length ||
    action.choiceRequirements?.length ||
    Number(action.payload?.encounterFullBreakDamage ?? 0) > 0 ||
    ids?.length !== 1 ||
    action.encounterSubroutineIds?.length !== 1 ||
    ids[0] !== action.encounterSubroutineIds[0] ||
    run.encounteredIceId !== source.iceInstanceId
  )
    return undefined;
  const subroutine = source.subroutines.find(({ id }) => id === ids[0]);
  const target = subroutine?.deflectorTarget;
  if (subroutine?.type !== "deflect_run" || !target) return undefined;
  const costCredits = classicDeflectorCreditCost(subroutine);
  if (corpGeneralCreditAvailability(state) < costCredits) return undefined;
  const destinations = state.corp.servers
    .filter(({ id }) => classicDeflectorCanTarget(target, id))
    .map(({ id }) => {
      const projected = cloneGameStateForAction(state);
      spendCredits(projected, "corp", costCredits);
      const prepared = prepareClassicDeflectorRedirect(projected, id);
      const entryIndex = prepared.rezzedIceIndex;
      // Do not call beginEncounter: future entry payments, choices and random
      // effects belong to the subsequent native window.
      delete prepared.run.encounteredIceId;
      delete prepared.run.approachedIceId;
      prepared.run.phase = "movement";
      prepared.run.position =
        entryIndex === undefined
          ? { kind: "server", serverId: id }
          : { kind: "ice", serverId: id, iceIndex: entryIndex };
      return {
        serverId: id,
        ...(entryIndex !== undefined ? { entryIndex } : {}),
        board: visibleRunnerRunContinuationBoard(projected, id),
      };
    });
  return destinations.length
    ? {
        stateVersion: state.stateVersion,
        actionId: action.actionId,
        sourceIceInstanceId: source.iceInstanceId,
        subroutineId: subroutine.id,
        costCredits,
        destinations,
      }
    : undefined;
}
