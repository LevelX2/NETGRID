import type {
  CardInstance,
  CardInstanceId,
  GameState,
  Side,
  ZoneRef,
} from "@netgrid/shared";
import { mustInstance } from "./card-server-lookup";
import { clearDepartedBreakerStrength } from "./temporary-breaker-strength";
import { cardInstanceWithoutCounters } from "./turn-flags-counters";
import { ensureSpecialZones, removeFromAllZones } from "./zone-mutation";

/** Every zone outside the installed areas. Moves between two installed
 * positions keep their installation and therefore have their own owners. */
export type OutOfPlayZoneRef =
  | { side: "corp"; zone: "hq" | "rd" | "archives" | "scoreArea" }
  | { side: "runner"; zone: "grip" | "stack" | "heap" | "scoreArea" }
  | Extract<ZoneRef, { side: "special" }>;

/**
 * Moves a card to a zone outside play and ends everything bound to its current
 * placement: zone lists, hosting, counters, breaker strength and receipts.
 *
 * The instance is read only after the canonical removal, so no caller can write
 * back state which that removal has just cleared. Callers keep ownership of
 * prevention, memory, hosted cards, leave-play effects and public results.
 */
export function moveCard(
  state: GameState,
  cardId: CardInstanceId,
  to: OutOfPlayZoneRef,
  face: {
    faceup: boolean;
    /** Unchanged when omitted. */
    rezzed?: boolean;
    controller?: Side;
    /** Position in the target pile; the end of the pile by default. */
    index?: number;
  },
): CardInstance {
  removeFromAllZones(state, cardId);
  const {
    hostedOn: _hostedOn,
    orderedHostedProgramIds: _orderedHostedProgramIds,
    microtechBackupOrder: _microtechBackupOrder,
    installedAsRunnerProgram: _installedAsRunnerProgram,
    variableIceState: _variableIceState,
    ...departed
  } = mustInstance(state.cardInstances, cardId);
  void _hostedOn;
  void _orderedHostedProgramIds;
  void _microtechBackupOrder;
  void _installedAsRunnerProgram;
  void _variableIceState;
  const pile = outOfPlayPile(state, to);
  pile.splice(face.index ?? pile.length, 0, cardId);
  state.cardInstances[cardId] = {
    ...cardInstanceWithoutCounters(departed),
    ...(face.controller ? { controller: face.controller } : {}),
    faceup: face.faceup,
    rezzed: face.rezzed ?? departed.rezzed,
    zone: to,
  };
  clearDepartedBreakerStrength(state, cardId);
  return mustInstance(state.cardInstances, cardId);
}

function outOfPlayPile(
  state: GameState,
  zone: OutOfPlayZoneRef,
): CardInstanceId[] {
  if (zone.side === "special") {
    const special = ensureSpecialZones(state);
    return zone.zone === "set_aside"
      ? special.setAside
      : special.removedFromGame;
  }
  return zone.side === "corp" ? state.corp[zone.zone] : state.runner[zone.zone];
}
