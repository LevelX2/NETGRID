import type { GameState, LegalAction, PublicGameEvent } from "@netgrid/shared";
import {
  ICE_RESERVE_SCORE,
  ICE_RESERVE_TURN,
} from "../install/corp-ice-reserve-lifecycle";

export function publicIceReserveChanges(
  before: GameState,
  after: GameState,
  action: LegalAction,
) {
  const result: NonNullable<
    PublicGameEvent["publicPayload"]["iceReserveChanges"]
  > = [];
  const p = action.payload,
    sourceId = p?.iceReserveSourceId;
  if (typeof sourceId === "string") {
    const source = before.cardInstances[sourceId];
    const server = before.corp.servers.find((s) => s.root.includes(sourceId));
    const status = p?.iceReserveStatus;
    if (
      !source ||
      ![
        "prepared",
        "installed",
        "declined",
        "turn_installed",
        "turn_declined",
        "preparation_declined",
      ].includes(String(status))
    )
      throw Error("ice_reserve_public_binding_invalid");
    const id = p?.iceReserveTargetId;
    const target =
      typeof id === "string"
        ? before.cardInstances[id]
        : Object.values(before.cardInstances).find(
            (c) => c.iceReserve?.sourceCardId === sourceId,
          );
    if (
      ["prepared", "installed", "turn_installed"].includes(String(status)) &&
      !target
    )
      throw Error("ice_reserve_public_target_missing");
    const installed = status === "installed" || status === "turn_installed";
    if (installed && typeof p?.installCostPaid !== "number")
      throw Error("ice_reserve_public_payment_missing");
    const destination =
      status === "turn_installed"
        ? after.corp.servers.find((s) => s.id === p?.iceReserveServerId)
        : server;
    if ((installed || status === "declined") && !destination)
      throw Error("ice_reserve_public_fort_missing");
    result.push({
      status: status as
        | "prepared"
        | "installed"
        | "declined"
        | "turn_installed"
        | "turn_declined"
        | "preparation_declined",
      sourceDefinitionId: source.definitionId,
      ...(destination ? { serverId: destination.id } : {}),
      ...(target && status !== "preparation_declined"
        ? { targetDefinitionId: target.definitionId }
        : {}),
      ...(installed ? { credits: p!.installCostPaid as number } : {}),
    });
  }
  for (const [id, card] of Object.entries(after.cardInstances)) {
    if (
      !card.iceReserve ||
      before.cardInstances[id]?.iceReserve ||
      p?.iceReserveTargetId === id
    )
      continue;
    const source = after.cardInstances[card.iceReserve.sourceCardId];
    if (!source) throw Error("ice_reserve_prepared_source_missing");
    result.push({
      status: "score_prepared",
      sourceDefinitionId: source.definitionId,
      targetDefinitionId: card.definitionId,
    });
  }
  for (const [id, card] of Object.entries(before.cardInstances)) {
    if (
      !card.iceReserve ||
      after.cardInstances[id]?.iceReserve ||
      !after.corp.archives.includes(id)
    )
      continue;
    const source = before.cardInstances[card.iceReserve.sourceCardId];
    if (!source) throw Error("ice_reserve_departed_source_missing");
    result.push({
      status: before.corp.scoreArea.includes(source.instanceId)
        ? "score_returned"
        : "returned",
      sourceDefinitionId: source.definitionId,
      targetDefinitionId: card.definitionId,
    });
  }
  if (typeof p?.iceReserveOpenedSourceId === "string") {
    const source = after.cardInstances[p.iceReserveOpenedSourceId];
    const server = after.corp.servers.find((s) =>
      s.root.includes(p.iceReserveOpenedSourceId as string),
    );
    if (!source || !server) throw Error("ice_reserve_opened_binding_missing");
    const target = Object.values(after.cardInstances).find(
      (c) => c.iceReserve?.sourceCardId === source.instanceId,
    );
    if (!target) throw Error("ice_reserve_opened_target_missing");
    result.push({
      status: "opened",
      sourceDefinitionId: source.definitionId,
      targetDefinitionId: target.definitionId,
      serverId: server.id,
    });
  }
  const opened = after.pendingChoice;
  if (
    opened &&
    opened.choiceId !== before.pendingChoice?.choiceId &&
    [ICE_RESERVE_SCORE, ICE_RESERVE_TURN].includes(opened.source)
  ) {
    if (!opened.sourceCardDefinitionId)
      throw Error("ice_reserve_choice_source_missing");
    result.push({
      status:
        opened.source === ICE_RESERVE_SCORE
          ? "preparation_opened"
          : "turn_opened",
      sourceDefinitionId: opened.sourceCardDefinitionId,
    });
  }
  return result;
}
