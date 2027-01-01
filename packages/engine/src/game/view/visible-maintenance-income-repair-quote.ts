import { actionClickCost } from "../../mechanics/action-cost";
import { corpOperationOrigin } from "../../mechanics/corp-operation-origin";
import type {
  GameState,
  LegalAction,
  MaintenanceIncomeRepairQuote,
} from "@netgrid/shared";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { executeMaintenanceAction } from "../access/maintenance-access-protection";
import { cloneGameStateForAction } from "../apply-action-state";
import { applyCreditGain } from "../economy/credit-gain";
import { runnerInstalledCardIds } from "../state/card-server-lookup";
import {
  currentCorpRepairOperationBinding,
  expectedCorpRepairProjectionChoice,
  projectCurrentCorpRepairOperationForQuote,
} from "../corp-repair-operation-quote-projection";

function installedIds(state: GameState, side: "corp" | "runner") {
  return side === "runner"
    ? runnerInstalledCardIds(state)
    : state.corp.servers.flatMap((s) => s.root);
}

export function incomeAbilities(state: GameState, sourceId: string) {
  const source = state.cardInstances[sourceId];
  if (!source || !CARD_DEFINITIONS_BY_ID[source.definitionId]) return [];
  return activatedAbilityBindingsForDefinition(
    CARD_DEFINITIONS_BY_ID[source.definitionId]!,
  ).flatMap((binding) => {
    const a = binding.ability,
      effect = a.effects[0];
    if (
      a.timing !==
        (source.controller === "runner" ? "runner_main" : "corp_main") ||
      a.condition ||
      a.limit ||
      a.costs.length !== 1 ||
      a.costs[0]?.kind !== "action" ||
      a.costs[0].amount !== 1 ||
      a.effects.length !== 1 ||
      effect?.kind !== "gain_credits" || effect.per !== undefined ||
      !["controller", source.controller].includes(effect.recipient) ||
      effect.visibility !== "public"
    )
      return [];
    return [{ binding, effect }];
  });
}

function incomeFunctions(state: GameState, sourceId: string) {
  const source = state.cardInstances[sourceId];
  if (!source || source.rezzed !== true || source.maintenance) return [];
  return incomeAbilities(state, sourceId).map(({ binding, effect }) => {
    const projected = cloneGameStateForAction(state);
    const gain = applyCreditGain(projected, {
      side: source.controller,
      baseAmount: effect.amount,
      source: {
        kind: "card_effect",
        sourceCardId: sourceId,
        sourceDefinitionId: source.definitionId,
        gainOrdinal: 1,
        reason: "card_resolver",
      },
    });
    return {
      sourceAbilityId: binding.sourceAbilityId,
      actionCost: 1 as const,
      baseCreditGain: effect.amount,
      creditedGain: gain.creditedAmount,
    };
  });
}

export function visibleMaintenanceIncomeRepairQuote(
  state: GameState,
  action: LegalAction,
): MaintenanceIncomeRepairQuote | undefined {
  const operation =
    action.side === "corp" &&
    action.type === "play_operation" &&
    action.payload?.cardImplementationEffectKind === "repair_maintained_cards";
  if (action.type !== "repair_card" && !operation) return;
  const side = action.side;
  const source = state.cardInstances[action.source];
  const targetId = operation ? action.payload?.targetCardId : action.source;
  const target =
    typeof targetId === "string" ? state.cardInstances[targetId] : undefined;
  // Other repair families do not advertise an unconditional income function.
  // Their own Engine repair owner validates their installation and payment.
  if (!target || incomeAbilities(state, target.instanceId).length === 0) return;
  if (
    !source ||
    !target.maintenance ||
    target.controller !== side ||
    target.owner !== side ||
    !installedIds(state, side).includes(target.instanceId) ||
    state.activeSide !== side ||
    state.timingPoint !== `${side}_action.main` ||
    state.run ||
    state.pendingChoice ||
    action.expiresAtStateVersion !== state.stateVersion
  )
    throw Error("runner_income_repair_binding_invalid");
  const operationBinding = operation
    ? currentCorpRepairOperationBinding(state, action)
    : undefined;
  const prepared = operation
    ? projectCurrentCorpRepairOperationForQuote(state, action)
    : cloneGameStateForAction(state);
  if (!operation && !executeMaintenanceAction(prepared, action))
    throw Error("income_repair_execution_unbound");
  const currentCost = {
    clicks: actionClickCost(action),
    credits: state[side].credits - prepared[side].credits,
  };
  if (
    prepared.cardInstances[target.instanceId]?.maintenance ||
    prepared.cardInstances[target.instanceId]?.rezzed !== target.rezzed ||
    prepared.stateVersion !== state.stateVersion ||
    prepared.run ||
    !expectedCorpRepairProjectionChoice(prepared, operationBinding) ||
    prepared[side].credits !== state[side].credits - currentCost.credits ||
    prepared[side].clicks !== state[side].clicks - currentCost.clicks ||
    (operation &&
      (!prepared.corp.archives.includes(source.instanceId) ||
        corpOperationOrigin(prepared,source.instanceId)))
  )
    throw Error("income_repair_execution_drift");
  const restoredIncome = incomeFunctions(prepared, target.instanceId).sort(
    (a, b) =>
      b.creditedGain - a.creditedGain || a.sourceAbilityId - b.sourceAbilityId,
  )[0];
  if (!restoredIncome) return;
  const basic = applyCreditGain(cloneGameStateForAction(state), {
    side: source.controller,
    baseAmount: 1,
    source: { kind: "basic_action", reason: "gain_credit" },
  }).creditedAmount;
  const currentIncomePerAction = Math.max(
    basic,
    ...installedIds(state, side).flatMap((id) =>
      incomeFunctions(state, id).map((a) => a.creditedGain),
    ),
  );
  return {
    schemaVersion: "maintenance-income-repair-v2",
    side,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    targetCardInstanceId: target.instanceId,
    targetDefinitionId: target.definitionId,
    currentCost,
    creditsBeforeRepair: state[side].credits,
    creditsAfterRepair: prepared[side].credits,
    actionsAfterRepair: prepared[side].clicks,
    currentIncomePerAction,
    restoredIncome,
    futureActivations: "require_fresh_engine_offer",
  };
}
