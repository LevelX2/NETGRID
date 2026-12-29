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
  damageAudioCuesForEvent,
  publicResourceSound,
  turnStartAudioCue,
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
  // A card play can open a payment window or cause immediate damage.
  // Even the Corp's basic credit may still be awaiting allocation.
  switch (action.type) {
    case "gain_credit":
      return action.side === "runner" && action.source === "basic_action"
        ? "credit"
        : undefined;
    case "advance_card":
      return actionSoundForActionType(action.type, "public");
    default:
      return undefined;
  }
}

type ConfirmedSound = { sound: ActionSoundKind; soundCount: number };

export function confirmedEventSounds(
  event: PublicGameEvent,
  primary: ConfirmedSound | undefined,
): ConfirmedSound[] {
  const p = event.publicPayload;
  const damage = damageAudioCuesForEvent(p);
  if (damage[0]?.sound === "flatline") return damage;
  // A paid shield or an actual tag can have its own damage consequence.
  // A tag sound represents one confirmed source, regardless of its amount.
  // Queue separate impulses so the playback clock spaces them like separate events.
  const action = primary?.sound === "gain_tag"
    ? Array.from({ length: primary.soundCount }, () => ({ sound: "gain_tag" as const, soundCount: 1 }))
    : primary && (!damage.length || primary.sound === "shield") ? [primary] : [];
  const resources = resourceEffectSounds(event);
  const turn = turnStartAudioCue(p);
  if (!turn) return [...action, ...resources, ...damage];

  // The closing action and the new turn's automatic effects can share a receipt.
  const openingHit = p.resolvedEffects?.some(
    effect => effect.atTurnStart && effect.visibility === "public" && effect.kind === "damage",
  );
  return [
    ...action,
    ...resources.filter(cue => !cue.atTurnStart),
    ...(!openingHit ? damage : []),
    { sound: turn, soundCount: 1 },
    ...resources.filter(cue => cue.atTurnStart),
    ...(openingHit ? damage : []),
  ];
}

type ResourceSound = {
  sound: "credit" | "draw" | "credit_loss";
  soundCount: number;
  atTurnStart?: true;
};

export function resourceEffectSounds(event: PublicGameEvent): ResourceSound[] {
  const p = event.publicPayload, action = eventActionType(event);
  const primarySound = actionSoundForActionType(action, "public");
  const groups = new Map<ResourceSound["sound"], ResourceSound>();
  const allocation = p.creditGainReplacement?.resolved;
  if (allocation && allocation.poolCredits > 0)
    groups.set("credit", { sound: "credit", soundCount: 1 });
  const replacement = confirmedCorpDrawReplacement(action, p);
  // A bound draw is already in the effect stream, in its original position.
  if (replacement && !replacement.effect)
    groups.set("draw", { sound: "draw", soundCount: Math.min(5, replacement.count) });
  for (const effect of p.resolvedEffects ?? []) {
    const cue = publicResourceSound(effect);
    if (!cue || cue.sound === primarySound) continue;
    // Keep one group per kind at its first confirmed position, even across a handover.
    const group = groups.get(cue.sound);
    if (!group) {
      groups.set(cue.sound, effect.atTurnStart ? { ...cue, atTurnStart: true } : cue);
    } else if (cue.sound === "draw") {
      group.soundCount = Math.min(5, group.soundCount + cue.soundCount);
    }
  }
  return [...groups.values()];
}

function payloadString(
  payload: Record<string, unknown>,
  key: string,
): string | null {
  const value = payload[key];
  return typeof value === "string" && value.trim() ? value : null;
}
