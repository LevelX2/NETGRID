import { type VisibleCard, type Side, isRemoteServerId } from "@netgrid/shared";
import type { PlayerView } from "../../lib/presented-player-view";

export type InactiveCardZone = "heap" | "archives";

export function inactiveCardZoneBadgeLabel(zone: InactiveCardZone): string {
  return zone === "heap" ? "Ablage" : "Archiv";
}

export function inactiveCardZoneAriaSuffix(zone: InactiveCardZone): string {
  return zone === "heap" ? ", in der Ablage abgelegt" : ", im Archiv abgelegt";
}

export function inactiveCardZoneClassName(zone: InactiveCardZone): string {
  return zone === "heap" ? "inactiveZoneHeap" : "inactiveZoneArchives";
}

export function isConcealedRunnerResourceCard(
  card: Pick<
    VisibleCard,
    "concealed" | "hiddenRunnerResource" | "type" | "subtypes"
  >,
): boolean {
  if (card.concealed !== true) return false;
  if (card.hiddenRunnerResource === true) return true;
  return (
    card.type === "resource" &&
    (card.subtypes ?? []).includes("hidden_runner_resource")
  );
}

export function selectedSubtypeDetailLabel(
  card: Pick<VisibleCard, "selectedSubtypeLabel">,
): string | null {
  if (!card.selectedSubtypeLabel) return null;
  return `Gewählter Typ: ${card.selectedSubtypeLabel}`;
}

export function selectedTargetDetailLabel(
  card: Pick<
    VisibleCard,
    | "selectedTargetLabel"
    | "selectedTargetServerLabel"
    | "selectedTargetIcePosition"
  >,
): string | null {
  const target = selectedTargetDisplayLabel(card);
  return target ? `Ziel-ICE: ${target}` : null;
}

export function selectedTargetDisplayLabel(
  card: Pick<
    VisibleCard,
    | "selectedTargetLabel"
    | "selectedTargetServerLabel"
    | "selectedTargetIcePosition"
  >,
): string | null {
  const values = [
    card.selectedTargetServerLabel,
    card.selectedTargetIcePosition !== undefined
      ? `ICE ${card.selectedTargetIcePosition}`
      : undefined,
    card.selectedTargetLabel,
  ].filter((value): value is string => Boolean(value));
  return values.length > 0 ? values.join(" – ") : null;
}

export function hostedOnDetailLabel(
  card: Pick<VisibleCard, "hostedOnLabel">,
): string | null {
  if (!card.hostedOnLabel) return null;
  return `Gehostet auf: ${card.hostedOnLabel}`;
}

export function groupRunnerRigCards(
  cards: VisibleCard[],
  options: { includeEmptyProgramGroup?: boolean } = {},
): Array<{ key: string; label: string; cards: VisibleCard[] }> {
  const visibleRigCardIds = new Set(cards.map((card) => card.instanceId));
  const topLevelCards = cards.filter(
    (card) => !card.hostedOn || !visibleRigCardIds.has(card.hostedOn),
  );
  const groups = [
    {
      key: "program",
      label: "Programme",
      cards: topLevelCards.filter((card) => card.type === "program"),
    },
    {
      key: "hardware",
      label: "Hardware",
      cards: topLevelCards.filter((card) => card.type === "hardware"),
    },
    {
      key: "resource",
      label: "Ressourcen",
      cards: topLevelCards.filter((card) => card.type === "resource"),
    },
    {
      key: "other",
      label: "Sonstiges",
      cards: topLevelCards.filter(
        (card) =>
          card.type !== "program" &&
          card.type !== "hardware" &&
          card.type !== "resource",
      ),
    },
  ];
  return groups.filter(
    (group) =>
      group.cards.length > 0 ||
      (group.key === "program" && options.includeEmptyProgramGroup),
  );
}

/** Placement is derived only from known sources on the viewer's board. */
export function attachedSpareParts(view: PlayerView): VisibleCard[] {
  return (
    view.specialZones?.setAside.filter((part) => {
      if (!part.known) return false;
      const sourceId =
        part.programReserve?.sourceCardId ?? part.iceReserve?.sourceCardId;
      if (!sourceId) return false;
      const matches = (card: VisibleCard) =>
        card.known && card.instanceId === sourceId;
      if (part.programReserve)
        return (view.side === "runner" ? view.own : view.opponent).rig?.some(
          matches,
        );
      return (
        (view.side === "corp" ? view.own : view.opponent).scoreArea.some(
          matches,
        ) ||
        view.servers.some((server) =>
          (server.id === "archives"
            ? server.archivesInstalledRoot
            : server.root
          )?.some(matches),
        )
      );
    }) ?? []
  );
}

export function runnerHostedCardsForHost(
  cards: VisibleCard[],
  hostCardId: string,
): VisibleCard[] {
  return cards.filter((card) => card.hostedOn === hostCardId);
}

export function runnerRigMemorySummary(
  view: PlayerView,
  owner: "own" | "opponent",
): { used: number; limit: number; text: string; ariaLabel: string } | null {
  const source = owner === "own" ? view.own : view.opponent;
  if (
    typeof source.memoryUsed !== "number" ||
    typeof source.memoryLimit !== "number"
  )
    return null;
  return {
    used: source.memoryUsed,
    limit: source.memoryLimit,
    text: `${source.memoryUsed}/${source.memoryLimit}`,
    ariaLabel: `MU ${source.memoryUsed} von ${source.memoryLimit}`,
  };
}

export function corpInstalledCardState(
  card: VisibleCard,
): "hidden" | "unrezzed" | "rezzed" | "known" {
  if (!card.known) return "hidden";
  if (card.rezzed === false) return "unrezzed";
  if (card.rezzed === true) return "rezzed";
  return "known";
}

export function showInstalledCorpState(
  serverId: PlayerView["servers"][number]["id"],
  laneKind: "ice" | "root",
): boolean {
  if (laneKind === "ice") return true;
  return serverId !== "archives";
}

export function hiddenCorpRootCardForOpponent(card: VisibleCard): VisibleCard {
  if (card.known) return card;
  return {
    instanceId: card.instanceId,
    known: false,
    rezzed: false,
    ...(typeof card.advancementCounters === "number"
      ? { advancementCounters: card.advancementCounters }
      : {}),
    ...(card.counterDisplays ? { counterDisplays: card.counterDisplays } : {}),
  };
}

export function corpRootCardsForDisplay(
  viewerSide: Side,
  serverId: PlayerView["servers"][number]["id"],
  cards: VisibleCard[],
): VisibleCard[] {
  if (serverId === "archives") return cards;
  const visibleCards =
    viewerSide === "runner" ? cards.map(hiddenCorpRootCardForOpponent) : cards;
  if (!isRemoteServerId(serverId)) return visibleCards;

  const agendasAndNodes: VisibleCard[] = [];
  const concealed: VisibleCard[] = [];
  const upgrades: VisibleCard[] = [];
  // Root cards arrive in installation order. The newest in each group goes on the left.
  for (const card of [...visibleCards].reverse()) {
    const open = card.known && (card.rezzed || card.publiclyExposedInRoot);
    if (open && card.type === "upgrade") upgrades.push(card);
    else if (open && (card.type === "asset" || card.type === "agenda"))
      agendasAndNodes.push(card);
    else concealed.push(card);
  }
  return [...agendasAndNodes, ...concealed, ...upgrades];
}

export function splitArchiveCardsForDisplay(
  viewerSide: Side,
  cards: VisibleCard[],
  totalArchivesCount: number,
): {
  faceupCards: VisibleCard[];
  facedownCards: VisibleCard[];
  facedownCount: number;
} {
  if (viewerSide === "runner") {
    const faceupCards = cards.filter((card) => card.known);
    return {
      faceupCards,
      facedownCards: [],
      facedownCount: Math.max(0, totalArchivesCount - faceupCards.length),
    };
  }

  const faceupCards = cards.filter((card) => card.rezzed === true);
  const facedownCards = cards.filter((card) => card.rezzed !== true);
  return {
    faceupCards,
    facedownCards,
    facedownCount: Math.max(
      facedownCards.length,
      totalArchivesCount - faceupCards.length,
    ),
  };
}
