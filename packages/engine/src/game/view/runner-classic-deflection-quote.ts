import { canRunOnFort } from "../run/run-destination-lock";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import type {
  GameState,
  LegalAction,
  RunnerClassicDeflectionQuote,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { loseRunnerCredits, spendCredits } from "../state/economy-mutation";
import {
  classicDeflectorCanTarget,
  classicDeflectorCreditCost,
} from "../run/classic-deflector-facts";
import {
  gainCorpCreditsForPrintedSubroutine,
  prepareClassicDeflectorRedirect,
} from "../run/encounter-printed-nontrace-effects";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";

/** Quote the first deflection reachable in this Continue offer. This
 * projection only crosses a deterministic credit prefix. Native responses
 * and information changes get a fresh quote at their next Runner window. */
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
  const ids = action?.encounterSubroutineIds;
  if (
    !action ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.costs.length ||
    action.choiceRequirements?.length ||
    Number(action.payload?.encounterFullBreakDamage ?? 0) > 0 ||
    !ids?.length ||
    run.encounteredIceId !== source.iceInstanceId
  )
    return undefined;
  if (
    !ids.some((id) =>
      source.subroutines.some(
        (entry) => entry.id === id && entry.type === "deflect_run",
      ),
    )
  )
    return undefined;
  let before = state;
  for (const [index, id] of ids.entries()) {
    const subroutine = source.subroutines.find((entry) => entry.id === id);
    if (!subroutine || subroutine.unbrokenRunEffect) return undefined;
    if (subroutine.type === "deflect_run") {
      const target = subroutine.deflectorTarget;
      if (!target) throw new Error("runner_classic_deflection_target_missing");
      const costCredits = classicDeflectorCreditCost(subroutine);
      if (corpGeneralCreditAvailability(before) < costCredits) continue;
      const targets = before.corp.servers.filter(({ id }) =>
        classicDeflectorCanTarget(target, id) && canRunOnFort(before, id),
      );
      if (!targets.length) continue;
      return {
        stateVersion: state.stateVersion,
        actionId: action.actionId,
        sourceIceInstanceId: source.iceInstanceId,
        subroutineId: subroutine.id,
        ...(index > 0
          ? {
              prefix: {
                subroutineIds: ids.slice(0, index),
                runnerCredits: before.runner.credits,
                corpCredits: before.corp.credits,
              },
            }
          : {}),
        costCredits,
        destinations: targets.map(({ id }) =>
          quoteClassicDeflectionDestination(before, id, costCredits),
        ),
      };
    }
    if (
      subroutine.type !== "corp_gain_credit" &&
      subroutine.type !== "runner_lose_credits"
    )
      return undefined;
    if (before === state) before = cloneGameStateForAction(state);
    if (subroutine.type === "corp_gain_credit") {
      gainCorpCreditsForPrintedSubroutine(
        before,
        subroutine.amount ?? 1,
        source.iceDefinitionId,
        run.encounteredIceId,
      );
      if (before.pendingChoice) return undefined;
    } else {
      loseRunnerCredits(before, subroutine.amount ?? 1);
    }
  }
  return undefined;
}

function quoteClassicDeflectionDestination(
  before: GameState,
  id: RunnerClassicDeflectionQuote["destinations"][number]["serverId"],
  costCredits: number,
): RunnerClassicDeflectionQuote["destinations"][number] {
  const projected = cloneGameStateForAction(before);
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
}
