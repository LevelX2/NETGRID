import type { PublicGameEvent, Side, VisibleCard } from "@netgrid/shared";
import type { PlayerView } from "../../lib/presented-player-view";

import type { BoardHighlight } from "../../app/action-cues";
import {
  actionSlotCapacityForTurn,
  baseActionSlotCapacity,
  corpInstalledCardState,
  corpRootCardsForDisplay,
} from "../../app/action-board-ui";

export type ServerLane = {
  kind: "ice" | "root";
  label: "ICE" | "Root";
  cards: VisibleCard[];
};

export type HighlightableBoardZone =
  | "hq"
  | "rd"
  | "archives"
  | "grip"
  | "stack"
  | "heap"
  | "rig"
  | "scoreArea";

export function serverLanesForSide(
  side: Side,
  server: PlayerView["servers"][number],
): ServerLane[] {
  const iceLane = {
    kind: "ice" as const,
    label: "ICE" as const,
    cards: server.ice,
  };
  const rootLane = {
    kind: "root" as const,
    label: "Root" as const,
    cards: corpRootCardsForDisplay(side, server.id, server.root),
  };
  return [rootLane, iceLane];
}

export function iceStackSlotClass(card: VisibleCard): string {
  const installedState = corpInstalledCardState(card);
  return installedState === "rezzed"
    ? "iceCardSlot rezzedIceStackSlot"
    : "iceCardSlot unrezzedIceStackSlot";
}

export function opponentSide(side: Side): Side {
  return side === "runner" ? "corp" : "runner";
}

export function sideLabel(side: Side): string {
  return side === "corp" ? "Korp" : "Runner";
}

export function turnSideForView(view: Pick<PlayerView, "phase">): Side | null {
  switch (view.phase) {
    case "corp_draw_phase":
    case "corp_action_phase":
    case "corp_discard_phase":
      return "corp";
    case "runner_action_phase":
    case "runner_discard_phase":
    case "run":
      return "runner";
    case "setup":
    case "game_over":
      return null;
  }
}

export function actionSlotSideForView(
  view: Pick<PlayerView, "phase" | "activeSide">,
): Side {
  // Setup and final board frames display the Engine's active side.
  return turnSideForView(view) ?? view.activeSide;
}

export function turnActionHeaderLabel(
  view: PlayerView,
  side: Side,
  activeAiSide?: Side,
): string {
  const actorLabel = `${sideLabel(side)}${activeAiSide === side ? "-Bot" : ""}`;
  return `Zug: ${currentTurnNumberForView(view)}  ${actorLabel} Aktionen`;
}

export function sideStatusLineForView(view: PlayerView, side: Side): string {
  if (view.pendingChoice?.side === side) return "Entscheidet";
  const turnSide = turnSideForView(view);
  if (turnSide !== side) return "Wartet";
  const choiceOwner = view.pendingChoice?.side;
  if (choiceOwner && choiceOwner !== side)
    return `Am Zug · ${sideLabel(choiceOwner)} entscheidet`;
  return "Am Zug";
}

export function currentTurnNumberForView({
  turnSerial,
}: Pick<PlayerView, "turnSerial">): number {
  // The first Corp turn has serial 0. Public events can be just the match tail.
  if (
    turnSerial === undefined ||
    !Number.isSafeInteger(turnSerial) ||
    turnSerial < 0 ||
    !Number.isSafeInteger(turnSerial + 1)
  )
    throw new Error("player_view_turn_serial_invalid");
  return turnSerial + 1;
}

export function updateActionSlotCapacity(
  capacities: Record<Side, number>,
  side: Side,
  currentClicks: number,
  active: boolean,
  newTurn: boolean,
  events: PublicGameEvent[],
): void {
  const baseCapacity = baseActionSlotCapacity(side);
  const safeClicks = Math.max(0, Math.floor(currentClicks));
  const turnCapacity = active
    ? actionSlotCapacityForTurn(side, safeClicks, events)
    : safeClicks;
  if (active && newTurn) {
    capacities[side] = Math.max(baseCapacity, turnCapacity);
    return;
  }
  if (active) {
    capacities[side] = Math.max(capacities[side] ?? baseCapacity, turnCapacity);
    return;
  }
  if (safeClicks > (capacities[side] ?? baseCapacity))
    capacities[side] = safeClicks;
}

export function centralServerCountLabel(
  view: PlayerView,
  serverId: PlayerView["servers"][number]["id"],
): string | null {
  switch (serverId) {
    case "hq":
      return formatHandLimitCount(
        view.side === "corp"
          ? view.own.gripOrHq.length
          : view.opponent.handCount,
        view.side === "corp" ? view.own.maxHandSize : view.opponent.maxHandSize,
      );
    case "rd":
      return formatCardCount(
        view.side === "corp"
          ? view.own.stackOrRdCount
          : view.opponent.deckCount,
      );
    case "archives":
      return formatCardCount(
        view.side === "corp"
          ? view.own.heapOrArchives.length
          : (view.opponent.discardCount ?? 0),
      );
    default:
      return null;
  }
}

export function serverHighlighted(
  highlight: BoardHighlight | null,
  serverId: string,
): boolean {
  if (!highlight) return false;
  if (highlight.kind === "server" || highlight.kind === "run")
    return Boolean(highlight.serverId && highlight.serverId === serverId);
  return false;
}

export function zoneHighlighted(
  highlight: BoardHighlight | null,
  side: Side,
  zone: HighlightableBoardZone,
): boolean {
  return Boolean(
    highlight?.kind === "zone" &&
    highlight.side === side &&
    highlight.zone === zone,
  );
}

export function formatCardCount(count: number): string {
  return `${count} ${count === 1 ? "Karte" : "Karten"}`;
}

export function formatHandLimitCount(count: number, limit: number): string {
  return `${count} von ${limit} Karten`;
}
