import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { actionMatchesCurrentDecision } from "./current-legal-action";
export function reserveDrawAvailable(
  input: AiDecisionInput,
  source: VisibleCard,
) {
  if (
    input.side !== "corp" ||
    !source.known ||
    source.controller !== "corp" ||
    !source.definitionId ||
    source.maintenance
  )
    return false;
  const profile = planningCardByDefinitionId(source.definitionId)?.engine
    .corpMaintenance;
  return (
    profile?.kind === "spend_advancement_for_normal_maintenance" &&
    profile.draw > 0 &&
    input.playerView.own.stackOrRdCount > profile.draw
  );
}

export function currentRepairDraw(input: AiDecisionInput, action: LegalAction) {
  const p = action.payload;
  if (
    !p?.maintenanceReserveId ||
    action.type !== "repair_card" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return false;
  const source = input.playerView.servers
    .find((s) => s.id === p.maintenanceReserveServerId)
    ?.root.find((c) => c.instanceId === p.maintenanceReserveId);
  if (
    !source?.rezzed ||
    source.definitionId !== p.maintenanceReserveDefinitionId ||
    (source.advancementCounters ?? 0) <= 0
  )
    throw Error("corp_maintenance_reserve_binding_missing");
  return reserveDrawAvailable(input, source);
}
