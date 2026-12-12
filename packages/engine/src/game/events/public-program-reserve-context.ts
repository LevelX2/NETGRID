import type { GameState, LegalAction, PublicGameEvent } from "@netgrid/shared";

export function publicProgramReserveChanges(
  before: GameState,
  after: GameState,
  action: LegalAction,
) {
  const changes: NonNullable<
    PublicGameEvent["publicPayload"]["programReserveChanges"]
  > = [];
  const p = action.payload;
  if (typeof p?.programReserveStatus === "string") {
    const source = p.programReserveSourceDefinitionId;
    if (typeof source !== "number")
      throw Error("program_reserve_public_source_missing");
    const status = p.programReserveStatus;
    if (
      status !== "prepared" &&
      status !== "declined" &&
      status !== "installed"
    )
      throw Error("program_reserve_public_status_invalid");
    const target = p.programReserveTargetDefinitionId;
    if (status !== "declined" && typeof target !== "number")
      throw Error("program_reserve_public_target_missing");
    if (status === "installed" && typeof p.installCostPaid !== "number")
      throw Error("program_reserve_public_payment_missing");
    changes.push({
      status,
      sourceDefinitionId: source,
      ...(typeof target === "number" ? { targetDefinitionId: target } : {}),
      ...(status === "installed"
        ? { credits: p.installCostPaid as number }
        : {}),
      ...(typeof p.sparePartMemoryActionsPaid === "number"
        ? {
            actions: p.sparePartMemoryActionsPaid,
            memoryBonus: Number(p.sparePartMemoryBonus),
          }
        : {}),
    });
  }
  for (const [id, card] of Object.entries(before.cardInstances)) {
    const binding = card.programReserve;
    if (
      !binding ||
      after.cardInstances[id]?.programReserve ||
      (p?.programReserveStatus === "installed" && p.cardId === id)
    )
      continue;
    if (after.runner.heap.includes(id)) {
      const source = before.cardInstances[binding.sourceCardId];
      if (!source) throw Error("program_reserve_departed_source_missing");
      changes.push({
        status: "returned",
        sourceDefinitionId: source.definitionId,
        targetDefinitionId: card.definitionId,
      });
    }
  }
  const opened = p?.programReserveOpenedSourceDefinitionId;
  if (typeof opened === "number")
    changes.push({ status: "opened", sourceDefinitionId: opened });
  return changes;
}
