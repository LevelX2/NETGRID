import { quotePreventedPaidBreakRetry } from "../../ability-engine/break-subroutine-cost-modifiers";
import {
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "./run-duration-payment";
import { breakRestrictedByRunnerResources } from "./runner-trace-subroutine-restriction";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { addRunnerFutureActionDebt } from "../damage/damage-runtime-context";
import { runnerActionDebtPending } from "../turn/turn-basic-execution";
import { subroutineIsUnavailable } from "./trode-set";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { definitionFor } from "../state/card-server-lookup";

const usageKey = (state: GameState) =>
  `worldsat_full_break:${state.turnSerial ?? 0}`;

export function licenseEncounterBreakFacts(
  state: GameState,
  id: CardInstanceId,
) {
  const instance = state.cardInstances[id];
  const run = state.run;
  if (
    !instance?.faceup ||
    instance.maintenance ||
    instance.controller !== "runner" ||
    !state.runner.rig.resources.includes(id) ||
    state.activeSide !== "runner" ||
    !run?.encounteredIceId ||
    run.phase !== "encounter_ice" ||
    run.noBreakSubroutinesActive ||
    state.timingPoint !== "run.encounter_ice" ||
    state.runnerTurnFlags?.abilityUsedSourceIdsByLimitKey?.[
      usageKey(state)
    ]?.includes(id)
  )
    return;
  const rule = engineCardByDefinitionId(instance.definitionId)?.engine
    .runnerLicenseEncounterBreak;
  if (!rule) return;
  const ice = definitionFor(state, run.encounteredIceId);
  const subroutines = effectiveIceRunSubroutines(
    state,
    run.encounteredIceId,
    ice,
  );
  const indexes = subroutines.flatMap((sub, index) =>
    sub && !subroutineIsUnavailable(run, index) ? [index] : [],
  );
  if (!indexes.length || indexes.some((index) => breakRestrictedByRunnerResources(state, subroutines[index]!))) return;
  return {
    sourceDefinitionId: instance.definitionId,
    targetIceId: run.encounteredIceId,
    targetIceDefinitionId: ice.id,
    indexes,
    debt: rule.debt,
    retryCredits:
      quotePreventedPaidBreakRetry(state, run.encounteredIceId, indexes)
        ?.amount ?? 0,
  };
}

export function recordLicensedActionDebt(
  state: GameState,
  action: LegalAction,
  sourceCardInstanceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
  amount: 1 | 2,
  stage: "encounter_break" | "corp_trash",
): void {
  const preceding = runnerActionDebtPending(state);
  addRunnerFutureActionDebt(state, amount);
  (state.runnerTurnFlags!.futureActionDebtSources ??= []).push({
    sourceCardInstanceId,
    sourceDefinitionId,
    amount,
    precedingActions: preceding,
  });
  action.payload = {
    ...action.payload,
    licenseActionDebtSourceDefinitionId: sourceDefinitionId,
    licenseActionDebtStage: stage,
    licenseActionDebtAdded: amount,
    licenseActionDebtPending: runnerActionDebtPending(state),
  };
}

export function resolveLicenseEncounterBreak(
  state: GameState,
  action: LegalAction,
): void {
  const facts = licenseEncounterBreakFacts(state, action.source);
  if (
    action.side !== "runner" ||
    !facts ||
    !state.run ||
    action.payload?.targetIceId !== facts.targetIceId ||
    action.payload.licenseBreakIndexes !== facts.indexes.join(",") ||
    action.payload.licenseActionDebtCost !== facts.debt ||
    (action.costs[0]?.credits ?? 0) !== facts.retryCredits ||
    (action.payload.paidBreakRetryCredits ?? 0) !== facts.retryCredits
  )
    throw Error("licensed_encounter_break_unbound");
  if (
    facts.retryCredits > 0 &&
    !spendRunnerRunCredits(
      runDurationPaymentHost(state),
      facts.retryCredits,
      undefined,
      action,
    ).paid
  )
    return;
  recordLicensedActionDebt(
    state,
    action,
    action.source,
    facts.sourceDefinitionId,
    facts.debt,
    "encounter_break",
  );
  const uses = (state.runnerTurnFlags!.abilityUsedSourceIdsByLimitKey ??= {});
  (uses[usageKey(state)] ??= []).push(action.source);
  for (const index of facts.indexes)
    state.run.brokenSubroutineIndexes.push(index);
  state.run.brokenSubroutineIndexes.sort((a, b) => a - b);
  action.payload = {
    ...action.payload,
    licenseEncounterBreakSourceDefinitionId: facts.sourceDefinitionId,
    licenseEncounterBrokenCount: facts.indexes.length,
    licenseEncounterBrokenIceDefinitionId: facts.targetIceDefinitionId,
  };
}
