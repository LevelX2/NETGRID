import type { PlayerView, PublicGameEvent, Side } from "@netgrid/shared";

import { actionSlotCapacityForTurn } from "../../app/action-board-ui";

export function clampReplayFrame(index: number, frameCount: number): number {
  if (frameCount <= 0) return 0;
  return Math.max(0, Math.min(frameCount - 1, Math.floor(index)));
}

export function nextReplayFrame(index: number, frameCount: number): number {
  return clampReplayFrame(index + 1, frameCount);
}

export function playbackDelayMs(speed: number): number {
  return Math.max(100, Math.round(1000 / Math.max(0.25, speed)));
}

export function publicEventsThroughReplayFrame(
  events: readonly PublicGameEvent[],
  frameStateVersion: number,
): PublicGameEvent[] {
  return events.filter((event) => event.stateVersionAfter <= frameStateVersion);
}

export function boardActionCapacities(
  view: PlayerView,
  events: PublicGameEvent[],
): Record<Side, number> {
  const capacity = (side: Side) =>
    actionSlotCapacityForTurn(
      side,
      side === view.side ? view.own.clicks : view.opponent.clicks,
      events,
    );
  return { runner: capacity("runner"), corp: capacity("corp") };
}
