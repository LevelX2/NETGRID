import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  activeCardReserveRule,
  cardReserveTargets,
} from "../../ability-engine/card-reserve-facts";
import { placeCardInReserve } from "../install/card-reserve-state";
import { definitionFor } from "../state/card-server-lookup";
import { spendClicks } from "../state/economy-mutation";
import { buildLegalAction } from "./action-builders";

export const SPARE_PART_MEMORY_EFFECT = "reserve_heap_card_for_memory";

function binding(state: GameState, sourceId: CardInstanceId) {
  const rule = activeCardReserveRule(state, sourceId);
  if (
    !rule ||
    !("memoryBonus" in rule) ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingChoice ||
    state.runner.clicks < rule.actions
  )
    return;
  const definitionId = definitionFor(state, sourceId).id;
  const capabilityKey =
    engineCardByDefinitionId(definitionId)?.engine.runnerSparePartMemory
      ?.capabilityKey;
  if (!capabilityKey) throw Error("spare_part_memory_capability_missing");
  return {
    rule,
    capabilityKey,
    capabilityId: canonicalCapabilityId(definitionId, capabilityKey),
  };
}

function payAndPlace(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
): void {
  const b = binding(state, sourceId);
  if (!b || !cardReserveTargets(state, sourceId).includes(targetId))
    throw Error("spare_part_memory_target_or_source_changed");
  spendClicks(state, "runner", b.rule.actions);
  placeCardInReserve(state, sourceId, targetId);
}

export function buildRunnerSparePartMemoryActions(
  state: GameState,
  sourceId: CardInstanceId,
): LegalAction[] {
  const b = binding(state, sourceId);
  if (!b) return [];
  return cardReserveTargets(state, sourceId).map((targetId) => {
    const sourceDefinitionId = definitionFor(state, sourceId).id;
    const targetDefinitionId = definitionFor(state, targetId).id;
    const action = buildLegalAction(
      state,
      "runner",
      "activated_card_ability",
      "Ersatzteil anbringen",
      sourceId,
      [{ clicks: b.rule.actions }],
      {
        cardId: sourceId,
        targetCardId: targetId,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityId: b.capabilityId,
        cardImplementationAbilityKey: b.capabilityKey,
        cardImplementationEffectKind: SPARE_PART_MEMORY_EFFECT,
        sparePartMemoryBonus: b.rule.memoryBonus,
        sparePartTargetDefinitionId: targetDefinitionId,
      },
      {
        abilityRef: {
          sourceCardInstanceId: sourceId,
          sourceAbilityId: b.capabilityId,
        },
        targetRequirements: [
          {
            id: "sparePart",
            kind: "card",
            side: "runner",
            zoneScope: ["runner.heap"],
            visibility: "public",
            targetCardRef: targetId,
          },
        ],
      },
    );
    const after = cloneGameStateForAction(state);
    payAndPlace(after, sourceId, targetId);
    action.runnerSparePartMemoryQuote = {
      schemaVersion: "runner-spare-part-memory-v1",
      boundary: "after_current_reserve_placement",
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      sourceCardId: sourceId,
      sourceDefinitionId,
      targetCardId: targetId,
      targetDefinitionId,
      capabilityId: b.capabilityId,
      memoryLimitBefore: runnerMemoryLimit(state),
      memoryLimitAfter: runnerMemoryLimit(after),
      memoryUsed: after.runner.memoryUsed,
    };
    return action;
  });
}

export function executeRunnerSparePartMemory(
  state: GameState,
  action: LegalAction,
): boolean {
  if (action.payload?.cardImplementationEffectKind !== SPARE_PART_MEMORY_EFFECT)
    return false;
  const sourceId = action.payload.cardId,
    targetId = action.payload.targetCardId;
  const b = typeof sourceId === "string" && binding(state, sourceId);
  if (
    !b ||
    typeof sourceId !== "string" ||
    typeof targetId !== "string" ||
    action.type !== "activated_card_ability" ||
    action.side !== "runner" ||
    action.source !== sourceId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceCardInstanceId !== sourceId ||
    action.abilityRef.sourceAbilityId !== b.capabilityId ||
    action.payload.cardImplementationAbilityId !== b.capabilityId ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== b.rule.actions ||
    action.payload.sparePartMemoryBonus !== b.rule.memoryBonus
  )
    throw Error("spare_part_memory_action_binding_invalid");
  payAndPlace(state, sourceId, targetId);
  action.payload = {
    ...action.payload,
    programReserveStatus: "prepared",
    programReserveSourceDefinitionId: definitionFor(state, sourceId).id,
    programReserveTargetDefinitionId: definitionFor(state, targetId).id,
    sparePartMemoryActionsPaid: b.rule.actions,
  };
  return true;
}
