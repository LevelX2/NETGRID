import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import type { ActivatedCardAbilityImplementation } from "../ability-engine/definition-types";

export function installedCardSacrificeCost(
  ability: Pick<ActivatedCardAbilityImplementation, "costs">,
) {
  const costs = ability.costs.filter((c) => c.kind === "trash_installed_card");
  if (
    costs.length > 1 ||
    costs.some(
      (c) =>
        c.amount !== 1 ||
        !["source_fort", "runner_rig_resource"].includes(c.scope),
    )
  )
    throw Error("installed_card_sacrifice_cost_invalid");
  return costs[0];
}

export function installedCardSacrificeTargets(
  state: GameState,
  sourceId: CardInstanceId,
  scope: "source_fort" | "runner_rig_resource" = "source_fort",
) {
  const source = state.cardInstances[sourceId];
  const zone = source?.zone;
  if (scope === "runner_rig_resource") {
    if (
      source?.controller !== "runner" ||
      zone?.side !== "runner" ||
      zone.zone !== "rig"
    )
      return [];
    return state.runner.rig.resources
      .filter((id) => {
        const card = state.cardInstances[id];
        return (
          id !== sourceId &&
          card?.owner === "runner" &&
          card.controller === "runner" &&
          card.zone.side === "runner" &&
          card.zone.zone === "rig" &&
          CARD_DEFINITIONS_BY_ID[card.definitionId]?.type === "resource"
        );
      })
      .sort();
  }
  if (
    source?.controller !== "corp" ||
    zone?.side !== "corp" ||
    (zone.zone !== "serverRoot" && zone.zone !== "serverIce")
  )
    return [];
  const server = state.corp.servers.find((s) => s.id === zone.serverId);
  return [...(server?.root ?? []), ...(server?.ice ?? [])]
    .filter((id) => state.cardInstances[id]?.controller === "corp")
    .sort();
}

export function boundInstalledCardSacrifice(
  state: GameState,
  sourceId: CardInstanceId,
  ability: Pick<ActivatedCardAbilityImplementation, "costs">,
  action: LegalAction,
): CardInstanceId | undefined {
  const cost = installedCardSacrificeCost(ability);
  const paidCards = action.costs.flatMap((c) =>
    c.trashInstalledCardId ? [c.trashInstalledCardId] : [],
  );
  if (!cost) {
    if (paidCards.length) throw Error("installed_card_sacrifice_unexpected");
    return undefined;
  }
  const id = paidCards[0];
  if (
    paidCards.length !== 1 ||
    !id ||
    action.payload?.sacrificeCardId !== id ||
    !installedCardSacrificeTargets(state, sourceId, cost.scope).includes(id)
  )
    throw Error("installed_card_sacrifice_target_invalid");
  return id;
}
