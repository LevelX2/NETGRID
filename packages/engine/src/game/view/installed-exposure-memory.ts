import type { CardInstanceId, GameState } from "@netgrid/shared";

/** Public expose observations remain known while their installed position
 * has not been changed. Hidden replacements never inherit an observation. */
export function runnerRemembersInstalledExposure(
  state: GameState,
  cardId: CardInstanceId,
  area: "ice" | "root",
): boolean {
  const instance = state.cardInstances[cardId];
  const server = state.corp.servers.find((s) => s[area].includes(cardId));
  if (!instance || !server) return false;
  const position = `${area}:${server[area].indexOf(cardId)}`;
  let observed = false;
  for (const event of state.eventLog) {
    const p = event.publicPayload;
    const action = p.actionType ?? event.type;
    const affectedServers = [
      p.serverId,
      p.installedServerId,
      p.sourceServerId,
      p.targetServerId,
    ];
    const boardMutation =
      [
        "install_card",
        "trash_accessed_card",
        "trash_card",
        "move_card",
        "swap_card",
        "score_agenda",
      ].includes(String(action)) ||
      p.hiddenZoneAction === "hq_ice_swap_swap" ||
      (typeof p.movedIceCount === "number" && p.movedIceCount > 0) ||
      (typeof p.reorderedIceCount === "number" && p.reorderedIceCount > 0);
    const placement = p.installPlacement ?? p.placement ?? p.installedArea;
    if (
      boardMutation &&
      affectedServers.includes(server.id) &&
      (placement === undefined || placement === area)
    )
      observed = false;
    if (p.publicRevealKind !== "expose" && p.revealKind !== "expose") continue;
    if (p.revealedCount === 0) continue;
    if (
      p.exposedServerId === server.id &&
      p.exposedArea === area &&
      `${area}:${p.exposedIndex}` === position &&
      p.exposedCardDefinitionId === instance.definitionId
    )
      observed = true;
    if (
      typeof p.publicRevealDefinitionIds !== "string" &&
      typeof p.exposedServerIds !== "string"
    )
      continue;
    const ids =
      typeof p.exposedCardInstanceIds === "string"
        ? p.exposedCardInstanceIds.split(",")
        : undefined;
    const servers =
      typeof p.exposedServerIds === "string"
        ? p.exposedServerIds.split(",")
        : [];
    const positions =
      typeof p.exposedPositionKeys === "string"
        ? p.exposedPositionKeys.split(",")
        : [];
    const definitions =
      typeof p.publicRevealDefinitionIds === "string"
        ? p.publicRevealDefinitionIds.split(",")
        : [];
    if (
      [servers, positions].some(
        (values) => values.length !== definitions.length,
      ) ||
      (ids && ids.length !== definitions.length)
    )
      throw new Error("installed_exposure_observation_binding_missing", {
        cause: {
          owner: "engine.installed_exposure_memory",
          eventId: event.eventId,
        },
      });
    const index = positions.findIndex(
      (key, i) => key === position && servers[i] === server.id,
    );
    if (
      index >= 0 &&
      (!ids || ids[index] === cardId) &&
      Number(definitions[index]) === instance.definitionId
    )
      observed = true;
  }
  return observed;
}
