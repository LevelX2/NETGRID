import type { RepairMaintainedCardsEffectImplementation } from "@netgrid/cards/engine";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  Side,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { isInstalledMaintenanceSource } from "./maintenance-state";

export type MaintenanceRepairTargetPrice = {
  cardInstanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  printedCredits: number;
  payableCredits: number;
};
export type MaintenanceRepairSelection = {
  side: Side;
  sourceCardInstanceId: CardInstanceId;
  targets: MaintenanceRepairTargetPrice[];
  creditCost: number;
};

/** Ordinary repair has its own modifier policy, separate from printed-price effects. */
export function normalMaintenanceRepairCost(
  state: GameState,
  targetId: CardInstanceId,
) {
  const target = state.cardInstances[targetId];
  if (!target) throw Error("maintenance_repair_target_missing");
  const repair = cardImplementationForDefinitionId(target.definitionId)
    ?.maintenance?.repair;
  if (!repair) throw Error("maintenance_repair_contract_missing");
  let reduction = 0,
    minimum = 0;
  for (const [id, source] of Object.entries(state.cardInstances)) {
    if (
      id === targetId ||
      source.controller !== target.controller ||
      source.owner !== target.controller ||
      source.rezzed !== true ||
      source.maintenance ||
      !isInstalledMaintenanceSource(state, id)
    )
      continue;
    for (const modifier of cardImplementationForDefinitionId(
      source.definitionId,
    )?.modifiers ?? []) {
      if (modifier.kind !== "maintenance_repair_cost") continue;
      if (
        !Number.isSafeInteger(modifier.amount) ||
        modifier.amount < 0 ||
        !Number.isSafeInteger(modifier.minimum) ||
        modifier.minimum < 0 ||
        modifier.operation !== "reduce" ||
        modifier.target !== "other_own_installed_cards" ||
        modifier.appliesTo.repairAction !== "normal" ||
        modifier.activeWhile !== "installed" ||
        modifier.sourceZone !== "runner_installed"
      )
        throw Error("maintenance_repair_modifier_invalid");
      reduction += modifier.amount;
      minimum = Math.max(minimum, modifier.minimum);
    }
  }
  return {
    actions: repair.actions,
    credits: Math.max(minimum, repair.credits - reduction),
  };
}

function printedRepair(state: GameState, side: Side, id: CardInstanceId) {
  const card = state.cardInstances[id];
  if (
    !card ||
    card.controller !== side ||
    card.owner !== side ||
    !card.maintenance ||
    !isInstalledMaintenanceSource(state, id)
  )
    return;
  const repair = cardImplementationForDefinitionId(card.definitionId)
    ?.maintenance?.repair;
  if (!repair) return;
  if (
    !Number.isSafeInteger(repair.credits) ||
    repair.credits < 0 ||
    !Number.isSafeInteger(repair.actions) ||
    repair.actions < 0 ||
    repair.timing !== "owner_main_outside_run"
  )
    throw Error("maintenance_printed_repair_invalid");
  return {
    cardInstanceId: id,
    definitionId: card.definitionId,
    printedCredits: repair.credits,
  };
}

/** Pure target/currency authority shared by normal card effects on both sides. */
export function quoteMaintenanceRepairTargets(
  state: GameState,
  side: Side,
  sourceId: CardInstanceId,
  effect: RepairMaintainedCardsEffectImplementation,
  targetIds: readonly CardInstanceId[],
): MaintenanceRepairSelection | undefined {
  if (
    state.activeSide !== side ||
    state.timingPoint !== `${side}_action.main` ||
    state.run ||
    state.pendingChoice
  )
    return;
  const p = effect.payment;
  if (
    ![1, 2].includes(effect.minTargets) ||
    effect.minTargets > effect.maxTargets ||
    ![1, 2].includes(effect.maxTargets) ||
    (p.kind === "fixed_per_target"
      ? p.modifiers !== "ignore" ||
        !Number.isSafeInteger(p.credits) ||
        p.credits < 0
      : p.kind !== "printed_repair_credits" ||
        p.modifiers !== "ignore" ||
        !Number.isSafeInteger(p.reductionPerTarget) ||
        p.reductionPerTarget < 0 ||
        !Number.isSafeInteger(p.minimumPerTarget) ||
        p.minimumPerTarget < 0)
  )
    throw Error("maintenance_repair_effect_invalid");
  const source = state.cardInstances[sourceId];
  if (
    !source ||
    source.owner !== side ||
    source.controller !== side ||
    targetIds.length < effect.minTargets ||
    targetIds.length > effect.maxTargets ||
    new Set(targetIds).size !== targetIds.length ||
    (effect.excludeSource && targetIds.includes(sourceId))
  )
    return;
  const targets: MaintenanceRepairTargetPrice[] = [];
  for (const id of targetIds) {
    const printed = printedRepair(state, side, id);
    if (!printed) return;
    targets.push({
      ...printed,
      payableCredits:
        p.kind === "fixed_per_target"
          ? p.credits
          : Math.max(
              p.minimumPerTarget,
              printed.printedCredits - p.reductionPerTarget,
            ),
    });
  }
  const creditCost = targets.reduce(
    (sum, target) => sum + target.payableCredits,
    0,
  );
  if (!Number.isSafeInteger(creditCost))
    throw Error("maintenance_repair_total_invalid");
  return { side, sourceCardInstanceId: sourceId, targets, creditCost };
}

/** Stable unordered target sets: each complete payment is offered as one action. */
export function maintenanceRepairSelections(
  state: GameState,
  side: Side,
  sourceId: CardInstanceId,
  effect: RepairMaintainedCardsEffectImplementation,
): MaintenanceRepairSelection[] {
  const ids = Object.keys(state.cardInstances)
    .sort()
    .filter(
      (id) =>
        printedRepair(state, side, id) !== undefined &&
        (!effect.excludeSource || id !== sourceId),
    );
  const results: MaintenanceRepairSelection[] = [];
  for (const [i, id] of ids.entries()) {
    const single = quoteMaintenanceRepairTargets(
      state,
      side,
      sourceId,
      effect,
      [id],
    );
    if (single) results.push(single);
    if (effect.maxTargets === 2)
      for (const second of ids.slice(i + 1)) {
        const pair = quoteMaintenanceRepairTargets(
          state,
          side,
          sourceId,
          effect,
          [id, second],
        );
        if (pair) results.push(pair);
      }
  }
  return results;
}

/** State mutation only after the calling payment owner has paid the bound cost. */
export function endInstalledMaintenance(
  state: GameState,
  side: Side,
  targetId: CardInstanceId,
): void {
  if (!printedRepair(state, side, targetId))
    throw Error("maintenance_repair_target_unavailable");
  delete state.cardInstances[targetId]!.maintenance;
}

/** Revalidate every target before any marker is removed, including multi-target effects. */
export function resolveMaintenanceRepairSelection(
  state: GameState,
  effect: RepairMaintainedCardsEffectImplementation,
  selection: MaintenanceRepairSelection,
): void {
  const current = quoteMaintenanceRepairTargets(
    state,
    selection.side,
    selection.sourceCardInstanceId,
    effect,
    selection.targets.map((target) => target.cardInstanceId),
  );
  if (!current || JSON.stringify(current) !== JSON.stringify(selection))
    throw Error("maintenance_repair_selection_changed");
  for (const target of current.targets)
    endInstalledMaintenance(state, selection.side, target.cardInstanceId);
}
