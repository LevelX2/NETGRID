import {
  type PublicGameEvent,
  isCardDefinitionId,
  type MatchEventId,
  readChoiceBindings,
  isChoiceSourceOf,
} from "@netgrid/shared";
import type { AccessPresentationId } from "../access-reveal-ui";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { isApproachIceExposeAction } from "./action-context";

export function retainedAccessRevealEvent(
  events: PublicGameEvent[],
  dismissedEventId: AccessPresentationId | null,
): PublicGameEvent | null {
  const newerEvents: PublicGameEvent[] = [];
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (!event || event.eventId === dismissedEventId) return null;
    if (event.publicPayload.actionType !== "access_card") {
      newerEvents.push(event);
      continue;
    }
    if (!isCardDefinitionId(event.publicPayload.cardDefinitionId)) return null;
    if (typeof event.publicPayload.title !== "string") return null;
    return newerEvents.every((newerEvent) =>
      accessRevealCanBeRetainedPast(newerEvent, event),
    )
      ? event
      : null;
  }
  return null;
}

export function latestRetainableAccessRevealEvent(
  events: PublicGameEvent[],
): PublicGameEvent | null {
  return retainedAccessRevealEvent(events, null);
}

export function retainedExposeReviewEvent(
  events: PublicGameEvent[],
  dismissedEventId: MatchEventId | null,
): PublicGameEvent | null {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (!event || event.eventId === dismissedEventId) return null;
    if (event.publicPayload.approachIceExposeViewDecision === "finish")
      return null;
    if (event.publicPayload.hiddenZoneAction === "approach_ice_expose_finish")
      return null;
    if (event.publicPayload.hiddenZoneAction === "expose_installed_card_review")
      return null;
    if (event.publicPayload.hiddenZoneAction === "expose_installed_card_finish")
      return null;
    if (
      event.publicPayload.hiddenZoneAction ===
      "schematics_search_engine_expose_installed_cards_review"
    )
      return null;
    if (
      event.publicPayload.hiddenZoneAction ===
      "schematics_search_engine_expose_installed_cards_finish"
    )
      return null;
    if (event.publicPayload.publicRevealKind !== "expose") continue;
    if (event.publicPayload.hiddenZoneAction === "approach_ice_expose")
      return null;
    if (event.publicPayload.approachIceExposeDecision) return null;
    if (!eventHasPublicRevealDefinition(event)) return null;
    return event;
  }
  return null;
}

export function exposedCardInstanceIdsForEvent(
  event: PublicGameEvent,
): string[] {
  const hiddenZoneAction = event.publicPayload.hiddenZoneAction;
  if (
    hiddenZoneAction !== "multi_expose_installed_corp_cards" &&
    hiddenZoneAction !== "expose_installed_cards_single_fort" &&
    hiddenZoneAction !==
      "schematics_search_engine_expose_installed_cards_review" &&
    hiddenZoneAction !== "schematics_search_engine_expose_installed_cards"
  )
    return [];
  if (
    event.publicPayload.publicRevealKind !== "expose" ||
    typeof event.publicPayload.exposedCardInstanceIds !== "string"
  )
    return [];
  return [
    ...new Set(
      event.publicPayload.exposedCardInstanceIds
        .split(",")
        .map((cardId) => cardId.trim())
        .filter((cardId) => cardId.length > 0),
    ),
  ];
}

export function approachIceExposeViewingIceId(
  actions: LegalAction[],
): string | null {
  const action = actions.find(
    (candidate) =>
      isApproachIceExposeAction(candidate) &&
      candidate.payload?.approachIceExposeViewDecision === "finish" &&
      typeof candidate.payload.iceId === "string",
  );
  return typeof action?.payload?.iceId === "string"
    ? action.payload.iceId
    : null;
}

export function isSingleInstalledCorpExposeChoice(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
): boolean {
  return Boolean(
    choice &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "p3_36.expose_installed_card") &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1,
  );
}

export function isInstalledCorpExposeReviewChoice(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
): boolean {
  return Boolean(
    choice &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "p3_36.expose_installed_card_review"),
  );
}

export function installedCorpExposeReviewCardId(
  choice: NonNullable<PlayerView["pendingChoice"]> | null | undefined,
): string | null {
  if (!isInstalledCorpExposeReviewChoice(choice)) return null;
  return (
    readChoiceBindings(choice?.source, "p3_36.expose_installed_card_review")
      ?.targetCardId ?? null
  );
}

function accessRevealCanBeRetainedPast(
  newerEvent: PublicGameEvent,
  accessEvent: PublicGameEvent,
): boolean {
  if (newerEvent.stateVersionAfter === accessEvent.stateVersionAfter)
    return true;
  const actionType = String(newerEvent.publicPayload.actionType ?? "");
  if (
    actionType === "resolve_choice" &&
    (isCardDefinitionId(newerEvent.publicPayload.ambushDefinitionId) ||
      isCardDefinitionId(
        newerEvent.publicPayload.accessEffectSourceDefinitionId,
      ))
  )
    return true;
  return [
    "continue_run",
    "decline_trash",
    "steal_agenda",
    "trash_accessed_card",
    "end_turn",
  ].includes(actionType);
}

function eventHasPublicRevealDefinition(event: PublicGameEvent): boolean {
  if (isCardDefinitionId(event.publicPayload.publicRevealDefinitionId))
    return true;
  return (
    typeof event.publicPayload.publicRevealDefinitionIds === "string" &&
    event.publicPayload.publicRevealDefinitionIds
      .split(",")
      .some((item) => item.trim().length > 0)
  );
}
