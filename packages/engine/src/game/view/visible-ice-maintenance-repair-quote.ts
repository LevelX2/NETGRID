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

export function visibleIceMaintenanceRepairQuote(
  state: GameState,
  action: LegalAction,
): CorpIceMaintenanceRepairQuote | undefined {
  if (action.side !== "corp" || action.type !== "repair_card") return;
  const source = state.cardInstances[action.source];
  if (!source || CARD_DEFINITIONS_BY_ID[source.definitionId]?.type !== "ice")
    return;
  const fort = state.corp.servers.find((s) =>
    s.ice.includes(source.instanceId),
  );
  if (
    !fort ||
    !source.maintenance ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.run ||
    state.pendingChoice ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload?.cardId !== source.instanceId ||
    action.payload.serverId !== fort.id
  )
    throw Error("corp_ice_maintenance_repair_action_binding_invalid");
  const currentCost = {
    clicks: action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0),
    credits: action.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
  };
  const binding = {
    schemaVersion: "corp-ice-maintenance-repair-v1" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    serverId: fort.id,
    sourceRezzed: source.rezzed === true,
    iceOrder: [...fort.ice],
    rootOrder: [...fort.root],
    currentCost,
    creditsBeforeRepair: state.corp.credits,
    actionsBeforeRepair: state.corp.clicks,
  };
  // Guard before any counterfactual or hidden installed definition is read.
  if (hasUnprovenInstalledRunnerVisibility(state))
    return { ...binding, complete: false, reason: "hidden_runner_background" };
  const repaired = cloneGameStateForAction(state);
  if (!executeMaintenanceAction(repaired, structuredClone(action)))
    throw Error("corp_ice_maintenance_repair_execution_unbound");
  if (
    repaired.cardInstances[source.instanceId]?.maintenance ||
    repaired.cardInstances[source.instanceId]?.rezzed !== source.rezzed ||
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
