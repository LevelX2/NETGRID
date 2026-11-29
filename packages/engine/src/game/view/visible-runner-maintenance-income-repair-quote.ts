import type {
  GameState,
  LegalAction,
  RunnerMaintenanceIncomeRepairQuote,
} from "@netgrid/shared";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { executeMaintenanceAction } from "../access/maintenance-access-protection";
import { cloneGameStateForAction } from "../apply-action-state";
import { applyCreditGain } from "../economy/credit-gain";
import { runnerInstalledCardIds } from "../state/card-server-lookup";

function incomeFunctions(state: GameState, sourceId: string) {
  const source = state.cardInstances[sourceId];
  if (
    !source ||
    source.controller !== "runner" ||
    source.rezzed !== true ||
    source.maintenance
  )
    return [];
  return activatedAbilityBindingsForDefinition(
    CARD_DEFINITIONS_BY_ID[source.definitionId]!,
  ).flatMap((binding) => {
    const a = binding.ability,
      effect = a.effects[0];
    if (
      a.timing !== "runner_main" ||
      a.condition ||
      a.limit ||
      a.costs.length !== 1 ||
      a.costs[0]?.kind !== "action" ||
      a.costs[0].amount !== 1 ||
      a.effects.length !== 1 ||
      effect?.kind !== "gain_credits" ||
      !["controller", "runner"].includes(effect.recipient) ||
      effect.visibility !== "public"
    )
      return [];
    const projected = cloneGameStateForAction(state);
    const gain = applyCreditGain(projected, {
      side: "runner",
      baseAmount: effect.amount,
      source: {
        kind: "card_effect",
        sourceCardId: sourceId,
        sourceDefinitionId: source.definitionId,
        gainOrdinal: 1,
        reason: "card_resolver",
      },
    });
    return [
      {
        sourceAbilityId: binding.sourceAbilityId,
        actionCost: 1 as const,
        baseCreditGain: effect.amount,
        creditedGain: gain.creditedAmount,
      },
    ];
  });
}

export function visibleRunnerMaintenanceIncomeRepairQuote(
  state: GameState,
  action: LegalAction,
): RunnerMaintenanceIncomeRepairQuote | undefined {
  if (action.type !== "repair_card" || action.side !== "runner") return;
  const source = state.cardInstances[action.source];
  if (
    !source?.maintenance ||
    source.controller !== "runner" ||
    !runnerInstalledCardIds(state).includes(source.instanceId) ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingChoice ||
    action.expiresAtStateVersion !== state.stateVersion
  )
    throw Error("runner_income_repair_binding_invalid");
  const prepared = cloneGameStateForAction(state);
  executeMaintenanceAction(prepared, action);
  const restoredIncome = incomeFunctions(prepared, source.instanceId).sort(
    (a, b) =>
      b.creditedGain - a.creditedGain || a.sourceAbilityId - b.sourceAbilityId,
  )[0];
  if (!restoredIncome) return;
  const basic = applyCreditGain(cloneGameStateForAction(state), {
    side: "runner",
    baseAmount: 1,
    source: { kind: "basic_action", reason: "gain_credit" },
  }).creditedAmount;
  const currentIncomePerAction = Math.max(
    basic,
    ...runnerInstalledCardIds(state).flatMap((id) =>
      incomeFunctions(state, id).map((a) => a.creditedGain),
    ),
  );
  return {
    schemaVersion: "runner-maintenance-income-repair-v1",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    currentCost: {
      clicks: state.runner.clicks - prepared.runner.clicks,
      credits: state.runner.credits - prepared.runner.credits,
    },
    creditsBeforeRepair: state.runner.credits,
    creditsAfterRepair: prepared.runner.credits,
    actionsAfterRepair: prepared.runner.clicks,
    currentIncomePerAction,
    restoredIncome,
    futureActivations: "require_fresh_engine_offer",
  };
}
