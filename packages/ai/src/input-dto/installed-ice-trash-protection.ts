import type { PlayerView, VisibleChoiceOption } from "@netgrid/shared";

export function sanitizeCorpIceTrashResponseMetadata(
  side: PlayerView["side"],
  choice: NonNullable<PlayerView["pendingChoice"]>,
  option: VisibleChoiceOption,
  servers: readonly PlayerView["servers"][number][],
  run: PlayerView["run"],
): VisibleChoiceOption["metadata"] {
  if (
    side !== "corp" ||
    choice.side !== "corp" ||
    choice.source !== "corp.installed_ice_trash_protection" ||
    option.id === "decline"
  )
    return;
  const m = option.metadata;
  const rez = m?.optionKind === "rez_installed_ice_protector";
  const server = servers.find((s) => s.id === m?.targetServerId);
  const position = m?.targetIcePosition;
  const source = servers
    .flatMap((s) =>
      s.id === "archives" ? (s.archivesInstalledRoot ?? []) : s.root,
    )
    .find(
      (c) =>
        c.instanceId === m?.sourceCardInstanceId &&
        c.known &&
        c.type === "asset",
    );
  const target =
    position === 0
      ? run?.encounteredIce
      : server && typeof position === "number"
        ? server.ice[position - 1]
        : undefined;
  const money = (x: unknown): x is number =>
    typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
  if (
    !m ||
    !source ||
    !target?.known ||
    !server ||
    !money(position) ||
    (!rez && m.optionKind !== "prevent_installed_ice_trash") ||
    (position === 0 && !rez) ||
    source.rezzed === rez ||
    source.definitionId !== m.sourceDefinitionId ||
    target.definitionId !== m.targetDefinitionId ||
    target.instanceId !== m.targetCardInstanceId ||
    option.id !== `${rez ? "rez" : "prevent"}:${source.instanceId}` ||
    option.value !== option.id ||
    !money(m.amount) ||
    !money(m.secondaryAmount) ||
    !money(m.creditAmount)
  )
    throw Error("corp_ice_trash_response_projection_unbound");
  return {
    optionKind: rez
      ? "rez_installed_ice_protector"
      : "prevent_installed_ice_trash",
    amount: m.amount,
    secondaryAmount: m.secondaryAmount,
    creditAmount: m.creditAmount,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId!,
    targetCardInstanceId: target.instanceId,
    targetDefinitionId: target.definitionId!,
    targetServerId: server.id,
    targetIcePosition: position,
  };
}
