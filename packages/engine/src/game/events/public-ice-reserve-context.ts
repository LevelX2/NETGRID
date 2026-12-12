import type { GameState, LegalAction, PublicGameEvent } from "@netgrid/shared";

export function publicIceReserveChanges(
  before: GameState,
  after: GameState,
  action: LegalAction,
) {
  const result: NonNullable<
    PublicGameEvent["publicPayload"]["iceReserveChanges"]
  > = [];
  const p = action.payload;
  const sourceId = p?.iceReserveSourceId;
  if (typeof sourceId === "string") {
    const source = before.cardInstances[sourceId];
    const server = before.corp.servers.find((s) => s.root.includes(sourceId));
    const status = p?.iceReserveStatus;
    if (
      !source ||
      !server ||
      !["prepared", "installed", "declined"].includes(String(status))
    )
      throw Error("ice_reserve_public_binding_invalid");
    const id = p?.iceReserveTargetId;
    const target =
      typeof id === "string"
        ? before.cardInstances[id]
        : Object.values(before.cardInstances).find(
            (c) => c.iceReserve?.sourceCardId === sourceId,
          );
    if (status !== "declined" && !target)
      throw Error("ice_reserve_public_target_missing");
    if (status === "installed" && typeof p?.installCostPaid !== "number")
      throw Error("ice_reserve_public_payment_missing");
    result.push({
      status: status as "prepared" | "installed" | "declined",
      sourceDefinitionId: source.definitionId,
      serverId: server.id,
      ...(target ? { targetDefinitionId: target.definitionId } : {}),
      ...(status === "installed"
        ? { credits: p!.installCostPaid as number }
        : {}),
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
      status: "returned",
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
  return result;
}
