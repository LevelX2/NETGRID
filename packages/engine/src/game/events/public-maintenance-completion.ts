import type { GameState, LegalAction, PublicGameEvent } from "@netgrid/shared";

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
    if (
      !card?.rezzed ||
      !target ||
      card.advancementCounters !==
        after.cardInstances[card.instanceId]!.advancementCounters + 1 ||
      typeof action.costs[0]?.credits !== "number"
    )
      throw Error("maintenance_public_reserve_invalid");
    changes.push({
      status: "reserve",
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
  if (typeof p?.hardwareReturnSourceId === "string") {
    const sourceDefinitionId = choice?.sourceCardDefinitionId,
      serverId = before.run?.attackedServerId,
      id = p.hardwareReturnTargetId;
    if (
      !sourceDefinitionId ||
      !serverId ||
      typeof id !== "string" ||
      choice?.source !== "successful_run.return_heap_hardware"
    )
      throw Error("hardware_public_source_invalid");
    if (id === "decline")
      changes.push({
        sourceDefinitionId,
        status: "hardware_declined",
        serverId,
      });
    else {
      const target = before.cardInstances[id];
      if (
        !target?.faceup ||
        !before.runner.heap.includes(id) ||
        !after.runner.grip.includes(id)
      )
        throw Error("hardware_public_target_invalid");
      changes.push({
        sourceDefinitionId,
        status: "hardware_returned",
        serverId,
        targetDefinitionId: target.definitionId,
      });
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
      next.source === "successful_run.return_heap_hardware" &&
      next.sourceCardDefinitionId &&
      after.run
    )
      changes.push({
        sourceDefinitionId: next.sourceCardDefinitionId,
        status: "hardware_opened",
        serverId: after.run.attackedServerId,
      });
  }
  return changes;
}
