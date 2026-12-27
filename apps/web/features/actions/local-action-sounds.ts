import {
  publicEventIdentity,
  samePublicEvent,
  type PublicEventIdentity,
  type MatchEventId,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import type { LegalAction } from "../../lib/presented-player-view";
import { confirmedCorpDrawReplacement } from "../chronicle/model/chronicle-corp-draw";

import {
  actionSoundForActionType,
  type ActionSoundKind,
} from "../../app/action-cues";

export function publicEventsAfter(
  events: PublicGameEvent[],
  lastPresentedEventId: MatchEventId | null,
): PublicGameEvent[] {
  if (!lastPresentedEventId) return events;
  const index = events.findIndex(
    (event) => event.eventId === lastPresentedEventId,
  );
  return index >= 0 ? events.slice(index + 1) : [];
}

export function eventActionType(event: PublicGameEvent): string {
  return payloadString(event.publicPayload, "actionType") ?? event.type;
}

export function localActionSoundKey(
  side: Side,
  stateVersion: number,
  actionType: string,
): string {
  return `${side}:${stateVersion}:${actionType}`;
}

// The receipt can precede both the public event and the presentation
// catalog. Bind it as soon as the event arrives, before an undo can reuse
// the same state version and action type.
export function takeConfirmedActionSounds(
  events: readonly PublicGameEvent[],
  side: Side,
  receipts: Set<string>,
  buffered: readonly PublicEventIdentity[],
): PublicEventIdentity[] {
  return events
    .filter(
      (event) =>
        event.publicPayload.actor === side &&
        (receipts.delete(
          localActionSoundKey(
            side,
            event.stateVersionBefore,
            eventActionType(event),
          ),
        ) ||
          buffered.some((prior) => samePublicEvent(event, prior))),
    )
    .map(publicEventIdentity);
}

export function localActionSoundKind(
  action: LegalAction,
): ActionSoundKind | undefined {
  // These acknowledgements are final. Choices, installs, abilities and run
  // outcomes need the resolved public event, including any deferral.
  switch (action.type) {
    case "advance_card":
    case "gain_credit":
    case "play_event":
    case "play_operation":
      return actionSoundForActionType(action.type, "public");
    default:
      return undefined;
  }
}

export function resourceEffectSounds(event: PublicGameEvent): Array<{
  sound: "credit" | "draw" | "credit_loss";
  soundCount: number;
}> {
  const p = event.publicPayload, action = eventActionType(event);
  const primarySound = actionSoundForActionType(action, "public");
  const counts = new Map<"credit" | "draw" | "credit_loss", number>();
  const replacement = confirmedCorpDrawReplacement(action, p);
  // A bound draw is already in the effect stream, in its original position.
  if (replacement && !replacement.effect) counts.set("draw", Math.min(5, replacement.count));
  for (const effect of p.resolvedEffects ?? []) {
    const amount = effect.amount;
    if (
      effect.visibility !== "public" || effect.awaitingCorpDrawChoice ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      continue;
    const sound =
      effect.kind === "gain_credits"
        ? "credit"
        : effect.kind === "draw_cards"
          ? "draw"
          : effect.kind === "lose_credits"
            ? "credit_loss"
            : undefined;
    // Basic credit/draw actions already play their primary sound. Card effects
    // are confirmed separately, even when a local play acknowledgement sounded.
    if (!sound || sound === primarySound) continue;
    counts.set(
      sound,
      sound !== "draw" ? 1 : Math.min(5, (counts.get(sound) ?? 0) + amount),
    );
  }
  return Array.from(counts, ([sound, soundCount]) => ({ sound, soundCount }));
}

function payloadString(
  payload: Record<string, unknown>,
  key: string,
): string | null {
  const value = payload[key];
  return typeof value === "string" && value.trim() ? value : null;
}
