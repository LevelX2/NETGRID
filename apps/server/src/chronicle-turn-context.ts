import {
  chronicleTurnContextByEventId,
  initialChronicleTurnCursor,
  type MatchEventId,
  type PublicGameEvent,
} from "@netgrid/shared";

export {
  advanceChronicleTurnContext,
  chronicleTurnContextByEventId,
  initialChronicleTurnCursor,
  type ChronicleTurnContext,
  type ChronicleTurnCursor,
} from "@netgrid/shared";

export function chronicleTurnNumberForEvent(
  events: readonly PublicGameEvent[],
  eventId: MatchEventId,
  initial = initialChronicleTurnCursor(),
): number | undefined {
  return chronicleTurnContextByEventId(events, initial)[eventId]?.turnNumber;
}
