import type { GameState, LegalAction, PlayerView } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { applyCreditGain } from "../economy/credit-gain";

function installedRunCreditAdvances(state: GameState, runNumber: number) {
  if (!Number.isSafeInteger(runNumber) || runNumber < 1)
    throw Error("runner_credit_advance_run_ordinal_invalid");
  return state.runner.rig.hardware
    .slice()
    .sort()
    .flatMap((id) => {
      const source = state.cardInstances[id];
      if (
        source?.owner !== "runner" ||
        source.controller !== "runner" ||
        source.zone.side !== "runner" ||
        source.zone.zone !== "rig" ||
        !source.faceup ||
        source.maintenance
      )
        return [];
      const mechanic = cardImplementationForDefinitionId(
        source.definitionId,
      )?.runnerRunCreditAdvance;
      if (!mechanic) return [];
      return [
        {
          sourceCardInstanceId: id,
          sourceDefinitionId: source.definitionId,
          credits: mechanic.credits,
          unpreventableMeatDamage:
            runNumber > 1 ? mechanic.meatDamageAfterFirstRun : 0,
        },
      ];
    });
}

export function quoteInstalledRunnerCreditAdvances(
  state: GameState,
): PlayerView["own"]["runnerRunAdvanceQuote"] {
  if (state.run || state.activeSide !== "runner" || state.winner) return;
  const runNumber = (state.runnerTurnFlags?.runAttemptsThisTurn ?? 0) + 1;
  const entries = installedRunCreditAdvances(state, runNumber);
  if (!entries.length) return;
  const due = entries.reduce((sum, entry) => sum + entry.credits, 0);
  return {
    stateVersion: state.stateVersion,
    runNumber,
    sourceDefinitionIds: entries.map((entry) => entry.sourceDefinitionId),
    advance: due,
    due,
    meatDamage: entries.reduce(
      (sum, entry) => sum + entry.unpreventableMeatDamage,
      0,
    ),
  };
}

export function applyInstalledRunnerCreditAdvances(
  state: GameState,
  runNumber: number,
  action?: LegalAction,
): void {
  const run = state.run;
  if (!run) throw Error("runner_credit_advance_run_missing");
  const entries = installedRunCreditAdvances(state, runNumber);
  if (!entries.length) return;
  let actual = 0;
  for (const entry of entries) {
    const gain = applyCreditGain(state, {
      side: "runner",
      baseAmount: entry.credits,
      source: {
        kind: "card_effect",
        sourceCardId: entry.sourceCardInstanceId,
        sourceDefinitionId: entry.sourceDefinitionId,
        gainOrdinal: 1,
        reason: "installed_runner_run_start_advance",
      },
    });
    actual += gain.creditedAmount;
  }
  (run.runnerCreditRepaymentsAtRunEnd ??= []).push(...entries);
  if (action)
    action.payload = {
      ...action.payload,
      runStartAdvanceSourceDefinitionIds: entries
        .map((entry) => entry.sourceDefinitionId)
        .join(","),
      runStartAdvanceGrantedCredits: actual,
      runStartAdvanceRepaymentDue: entries.reduce(
        (sum, entry) => sum + entry.credits,
        0,
      ),
      runStartAdvanceRunNumber: runNumber,
      runStartAdvanceMeatDamageAtEnd: entries.reduce(
        (sum, entry) => sum + entry.unpreventableMeatDamage,
        0,
      ),
    };
}
