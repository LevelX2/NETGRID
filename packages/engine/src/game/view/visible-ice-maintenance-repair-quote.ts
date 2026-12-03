import type {
  CorpIceMaintenanceRepairQuote,
  CorpRepairedActiveIceFact,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cloneGameStateForAction } from "../apply-action-state";
import { executeMaintenanceAction } from "../access/maintenance-access-protection";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { projectCurrentCorpRepairOperationForQuote } from "../corp-repair-operation-quote-projection";
import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import { quoteMaintenanceRepairTargets } from "../../mechanics/maintenance-repair";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { onPlayCardImplementationClickCost } from "../../ability-engine/card-implementation-runtime-shared";

export function visibleIceMaintenanceRepairQuote(
  state: GameState,
  action: LegalAction,
): CorpIceMaintenanceRepairQuote | undefined {
  const operation =
    action.type === "play_operation" &&
    action.payload?.cardImplementationEffectKind === "repair_maintained_cards";
  if (action.side !== "corp" || (action.type !== "repair_card" && !operation))
    return;
  const source = state.cardInstances[action.source];
  const targetId = operation ? action.payload?.targetCardId : action.source;
  const target =
    typeof targetId === "string" ? state.cardInstances[targetId] : undefined;
  if (
    !source ||
    !target ||
    CARD_DEFINITIONS_BY_ID[target.definitionId]?.type !== "ice"
  )
    return;
  const fort = state.corp.servers.find((s) =>
    s.ice.includes(target.instanceId),
  );
  if (
    !fort ||
    !target.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    target.owner !== "corp" ||
    target.controller !== "corp" ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.run ||
    state.pendingChoice ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload?.cardId !== source.instanceId ||
    (!operation && action.payload.serverId !== fort.id)
  )
    throw Error("corp_ice_maintenance_repair_action_binding_invalid");
  const currentCost = {
    clicks: action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0),
    credits: action.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
  };
  if (operation) {
    const definition = CARD_DEFINITIONS_BY_ID[source.definitionId]!;
    const binding = onPlayAbilityBindingForDefinition(definition);
    const ability = binding?.ability;
    const effect =
      ability?.effects.length === 1 ? ability.effects[0] : undefined;
    const selection =
      effect?.kind === "repair_maintained_cards"
        ? quoteMaintenanceRepairTargets(
            state,
            "corp",
            source.instanceId,
            effect,
            [target.instanceId],
          )
        : undefined;
    if (
      definition.type !== "operation" ||
      !state.corp.hq.includes(source.instanceId) ||
      source.zone.side !== "corp" ||
      source.zone.zone !== "hq" ||
      !binding ||
      !ability ||
      ability.costs !== "printed" ||
      ability.condition ||
      effect?.kind !== "repair_maintained_cards" ||
      effect.maxTargets !== 1 ||
      !selection ||
      action.abilityRef?.sourceCardInstanceId !== source.instanceId ||
      action.abilityRef?.sourceAbilityId !== binding.sourceAbilityId ||
      action.payload?.cardImplementationAbilityId !== binding.sourceAbilityId ||
      action.payload?.cardImplementationAbilityKey !== binding.capabilityKey ||
      action.payload?.cardImplementationCapabilityBindingKind !==
        binding.kind ||
      action.payload?.maintenanceRepairCredits !== selection.creditCost ||
      action.costs.some((c) =>
        Object.keys(c).some((k) => k !== "clicks" && k !== "credits"),
      ) ||
      currentCost.clicks !== onPlayCardImplementationClickCost(ability) ||
      currentCost.credits !==
        fixedPlayCostCredits(definition) + selection.creditCost
    )
      throw Error("corp_ice_maintenance_repair_operation_binding_invalid");
  }
  const binding = {
    schemaVersion: "corp-ice-maintenance-repair-v2" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    targetCardInstanceId: target.instanceId,
    targetDefinitionId: target.definitionId,
    serverId: fort.id,
    targetRezzed: target.rezzed === true,
    iceOrder: [...fort.ice],
    rootOrder: [...fort.root],
    currentCost,
    creditsBeforeRepair: state.corp.credits,
    actionsBeforeRepair: state.corp.clicks,
  };
  // Guard before any counterfactual or hidden installed definition is read.
  if (hasUnprovenInstalledRunnerVisibility(state))
    return { ...binding, complete: false, reason: "hidden_runner_background" };
  const repaired = operation
    ? projectCurrentCorpRepairOperationForQuote(state, action)
    : cloneGameStateForAction(state);
  if (
    !operation &&
    !executeMaintenanceAction(repaired, structuredClone(action))
  )
    throw Error("corp_ice_maintenance_repair_execution_unbound");
  if (
    repaired.cardInstances[target.instanceId]?.maintenance ||
    repaired.cardInstances[target.instanceId]?.rezzed !== target.rezzed ||
    (operation &&
      (!repaired.corp.archives.includes(source.instanceId) ||
        repaired.corp.hq.includes(source.instanceId))) ||
    repaired.stateVersion !== state.stateVersion ||
    repaired.run ||
    repaired.pendingChoice ||
    repaired.corp.credits !== state.corp.credits - currentCost.credits ||
    repaired.corp.clicks !== state.corp.clicks - currentCost.clicks
  )
    throw Error("corp_ice_maintenance_repair_execution_drift");
  const active = (s: GameState): CorpRepairedActiveIceFact[] =>
    fort.ice
      .filter(
        (id) =>
          s.cardInstances[id]?.rezzed && !s.cardInstances[id]?.maintenance,
      )
      .map((id) => {
        const card = visibleCorpCard(s, id, "corp", "ice"),
          quote = visibleEffectiveIceRunQuote(s, id, card);
        if (
          !card.known ||
          !card.definitionId ||
          card.strength === undefined ||
          !card.subtypes ||
          !quote
        )
          throw Error("corp_ice_maintenance_repair_active_fact_missing");
        return {
          instanceId: id,
          definitionId: card.definitionId,
          strength: card.strength,
          subtypes: [...card.subtypes],
          effectiveRunQuote: quote,
        };
      });
  return {
    ...binding,
    complete: true,
    creditsAfterRepair: repaired.corp.credits,
    actionsAfterRepair: repaired.corp.clicks,
    activeIceBefore: active(state),
    activeIceAfter: active(repaired),
  };
}
