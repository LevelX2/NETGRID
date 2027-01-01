import type { CardInstance, ServerId, ZoneRef } from "@netgrid/shared";

type CorpRootZone = ZoneRef & { side: "corp"; zone: "serverRoot" };

// These predicates check the zone reference, not membership in server.root.
export function isCorpRootZone(zone: ZoneRef): zone is CorpRootZone {
  return zone.side === "corp" && zone.zone === "serverRoot";
}

export function isCorpRootAt<T extends ServerId>(
  zone: ZoneRef,
  serverId: T,
): zone is CorpRootZone & { serverId: T } {
  return isCorpRootZone(zone) && zone.serverId === serverId;
}

type CorpControlledRoot = CardInstance & { controller: "corp"; zone: CorpRootZone };

export function isCorpControlledRoot(
  card: CardInstance,
): card is CorpControlledRoot {
  return card.controller === "corp" && isCorpRootZone(card.zone);
}

export function isRezzedCorpControlledRoot(
  card: CardInstance | undefined,
): card is CorpControlledRoot & { rezzed: true } {
  return !!card?.rezzed && isCorpControlledRoot(card);
}
