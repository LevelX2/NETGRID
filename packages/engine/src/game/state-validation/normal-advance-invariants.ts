import type { GameState } from "@netgrid/shared";

export function validateNormalAdvanceState(
  errors: string[],
  state: GameState,
): void {
  const history = state.normalRootAdvanceThisTurn;
  if (
    history &&
    (!Number.isSafeInteger(history.turnSerial) ||
      history.turnSerial < 0 ||
      !Array.isArray(history.serverIds) ||
      new Set(history.serverIds).size !== history.serverIds.length ||
      history.serverIds.some(
        (id) => !state.corp.servers.some((s) => s.id === id),
      ))
  ) {
    errors.push(
      "normalRootAdvanceThisTurn must bind a turn and distinct existing forts.",
    );
  }
  const pending = state.pendingNormalAdvanceRewards;
  if (!pending) return;
  const target = state.cardInstances[pending.targetCardId];
  if (
    typeof pending.originActionId !== "string" ||
    !pending.originActionId ||
    pending.turnSerial !== state.turnSerial ||
    history?.turnSerial !== pending.turnSerial ||
    !history.serverIds.includes(pending.serverId) ||
    !target ||
    target.controller !== "corp" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverRoot" ||
    target.zone.serverId !== pending.serverId ||
    !Array.isArray(pending.remaining) ||
    (pending.selectedSourceCardIds !== undefined &&
      (!Array.isArray(pending.selectedSourceCardIds) ||
        new Set(pending.selectedSourceCardIds).size !==
          pending.selectedSourceCardIds.length ||
        pending.selectedSourceCardIds.some(
          (id) => !state.cardInstances[id],
        ))) ||
    pending.remaining.length === 0 ||
    new Set(pending.remaining.map((r) => r.sourceCardId)).size !==
      pending.remaining.length ||
    pending.remaining.some(
      (r) =>
        state.cardInstances[r.sourceCardId]?.definitionId !==
          r.sourceDefinitionId ||
        !Number.isSafeInteger(r.creditCost) ||
        r.creditCost < 0 ||
        !Number.isSafeInteger(r.amount) ||
        r.amount <= 0,
    )
  ) {
    errors.push(
      "pendingNormalAdvanceRewards must retain exact turn, fort, target and copy bindings.",
    );
  }
}
