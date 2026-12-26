import type { GameState, LegalAction, PublicGameEvent } from "@netgrid/shared";

import { maintenanceReserveEffectId } from "../turn/corp-maintenance-rewards";

export function publicMaintenanceCompletion(
  before: GameState,
  after: GameState,
  action: LegalAction,
) {
  const changes: NonNullable<
    PublicGameEvent["publicPayload"]["maintenanceCompletionChanges"]
  > = [];
  const p = action.payload,
    choice = before.pendingChoice,
    next = after.pendingChoice;
  if (typeof p?.maintenanceReserveId === "string") {
    const card = before.cardInstances[p.maintenanceReserveId],
      target = before.cardInstances[action.source];
    // buildEventWithHost maps the native effect list to public indices in order.
    const reserveEffectId = action.resolvedEffects?.findIndex(
      (effect) => effect.effectId === maintenanceReserveEffectId(before),
    );
    if (
      reserveEffectId === undefined ||
      reserveEffectId < 0 ||
      !card?.rezzed ||
      !target ||
      card.advancementCounters !==
        after.cardInstances[card.instanceId]!.advancementCounters + 1 ||
      typeof action.costs[0]?.credits !== "number"
    )
      throw Error("maintenance_public_reserve_invalid");
    changes.push({
      status: "reserve",
      reserveEffectId,
      sourceDefinitionId: card.definitionId,
      ...(target.rezzed || target.faceup
        ? { targetDefinitionId: target.definitionId }
        : {}),
      credits: action.costs[0].credits,
    });
  }
  if (typeof p?.corpMaintenanceRewardId === "string") {
    const id = p.corpMaintenanceSelection;
    const sourceDefinitionId = choice?.sourceCardDefinitionId;
    if (
      choice?.source !== "maintenance.corp_completion" ||
      !sourceDefinitionId ||
      typeof id !== "string"
    )
      throw Error("maintenance_reward_public_source_invalid");
    if (choice.presentationKey === "corp_maintenance_draw")
      changes.push({
        sourceDefinitionId,
        status: id === "decline" ? "draw_declined" : "draw_taken",
      });
    else if (id === "decline")
      changes.push({ sourceDefinitionId, status: "repair_declined" });
    else {
      const server = before.corp.servers.find((s) => s.ice.includes(id)),
        target = before.cardInstances[id];
      if (!server || !target) throw Error("maintenance_public_ice_missing");
      changes.push({
        sourceDefinitionId,
        status: "repaired",
        serverId: server.id,
        position: server.ice.indexOf(id) + 1,
        ...(target.rezzed || target.faceup
          ? { targetDefinitionId: target.definitionId }
          : {}),
      });
    }
  }
  if (
    choice?.source === "successful_run.search_stack_hardware" ||
    choice?.source === "successful_run.install_stack_hardware"
  ) {
    const sourceDefinitionId = choice.sourceCardDefinitionId;
    const serverId = before.run?.attackedServerId;
    if (!sourceDefinitionId || !serverId)
      throw Error("hardware_public_source_invalid");
    if (choice.source === "successful_run.search_stack_hardware") {
      changes.push({
        sourceDefinitionId,
        serverId,
        status:
          next?.source === "successful_run.install_stack_hardware"
            ? "hardware_searching"
            : "hardware_declined",
      });
    } else {
      if (p?.hardwareSearchSourceId !== choice.sourceCardInstanceId)
        throw Error("hardware_public_search_unbound");
      const id = p?.hardwareSearchInstalledId;
      if (id === undefined)
        changes.push({
          sourceDefinitionId,
          serverId,
          status: "hardware_not_found",
        });
      else {
        if (
          typeof id !== "string" ||
          !before.runner.stack.includes(id) ||
          !after.runner.rig.hardware.includes(id) ||
          !after.cardInstances[id]?.faceup
        )
          throw Error("hardware_public_install_invalid");
        changes.push({
          sourceDefinitionId,
          serverId,
          status: "hardware_installed",
          targetDefinitionId: after.cardInstances[id]!.definitionId,
        });
      }
    }
  }
  if (next && next.choiceId !== choice?.choiceId) {
    if (
      next.source === "maintenance.corp_completion" &&
      next.sourceCardDefinitionId
    )
      changes.push({
        sourceDefinitionId: next.sourceCardDefinitionId,
        status:
          next.presentationKey === "corp_maintenance_draw"
            ? "draw_opened"
            : "repair_opened",
      });
    if (
      next.source === "successful_run.search_stack_hardware" &&
      next.sourceCardDefinitionId &&
      after.run
    )
      changes.push({
        sourceDefinitionId: next.sourceCardDefinitionId,
        status: "hardware_opened",
        credits: after.run.successfulRunHardwareInstallMaxCost!,
        serverId: after.run.attackedServerId,
      });
  }
  return changes;
}
