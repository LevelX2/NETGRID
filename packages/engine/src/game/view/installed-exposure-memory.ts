import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";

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
      p.revealedInstalledServerId,
      p.upgradeExchangeServerId,
      p.upgradeBuildServerId,
      p.scoreBuildServerId,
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
      (p.hiddenZoneAction === "upgrade_exchange" &&
        ["installed", "complete"].includes(String(p.upgradeExchangeStatus))) ||
      (p.hiddenZoneAction === "hq_upgrade_install" &&
        ["installed", "choice", "drawing", "complete"].includes(
          String(p.upgradeBuildStatus),
        ) &&
        Number(p.upgradeBuildInstalledCount) > 0) ||
      (p.hiddenZoneAction === "score_draw_or_install" &&
        p.scoreBuildStatus === "installed") ||
      p.archivesRootInstalled === true ||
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
    if (
      p.publicRevealKind === "reveal" &&
      instance.publicInstallation !== undefined &&
      p.revealedInstalledCardInstanceId === instance.publicInstallation &&
      p.revealedInstalledCardDefinitionId === instance.definitionId &&
      p.revealedInstalledServerId === server.id
    )
      observed = true;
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
      (!ids || ids[index] === instance.publicInstallation) &&
      Number(definitions[index]) === instance.definitionId
    )
      observed = true;
  }
  return observed;
}

/** Keep an accessed root card known while its observed installation remains bound. */
export function runnerRemembersInstalledRootAccess(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const instance = state.cardInstances[cardId];
  if (instance?.zone.side !== "corp" || instance.zone.zone !== "serverRoot")
    return false;
  const serverId = instance.zone.serverId;
  const server = state.corp.servers.find((entry) => entry.id === serverId);
  if (!server?.root.includes(cardId)) return false;

  let observedPosition: string | undefined;
  for (const event of state.eventLog) {
    const p = event.publicPayload;
    if (![p.serverId, p.targetServerId, p.sourceServerId].includes(serverId))
      continue;

    if (
      p.actionType === "access_card" &&
      p.actor === "runner" &&
      p.serverId === serverId &&
      // Other removals can shift the index. The runner-private access
      // receipt below binds the actual instance, not a neighbouring slot.
      typeof p.accessedCardPositionKey === "string" &&
      /^root:[0-9]+$/.test(p.accessedCardPositionKey) &&
      p.cardDefinitionId === instance.definitionId &&
      typeof p.installedPositionKey === "string"
    ) {
      const action = event.privatePayload?.runner?.legalAction as
        | LegalAction
        | undefined;
      if (
        action?.type === "access_card" &&
        action.side === "runner" &&
        action.payload?.accessedCardId === cardId
      )
        observedPosition = p.installedPositionKey;
    }

    const rootPlacementChanged =
      p.installPlacement !== "ice" &&
      [
        "install_card",
        "move_card",
        "swap_card",
        "trash_card",
        "trash_accessed_card",
        "steal_agenda",
        "score_agenda",
      ].includes(String(p.actionType ?? event.type));
    if (
      observedPosition !== undefined &&
      (p.hiddenZoneAction === "ordered_fort_rebuild_sequence" ||
        (typeof p.trashedCorpInstalledCardCount === "number" &&
          p.trashedCorpInstalledCardCount > 0) ||
        (p.archivesRootInstalled === true &&
          p.targetCardInstanceId === cardId) ||
        (rootPlacementChanged &&
          (p.installedPositionKey === undefined ||
            p.installedPositionKey === observedPosition)))
    )
      observedPosition = undefined;
  }
  return observedPosition !== undefined;
}
