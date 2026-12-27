import type { SealedSessionView } from "@netgrid/decks";
import type { CorpAiVariant, TraceRulesProfile } from "@netgrid/shared";
import { WEB_AI_LEVELS } from "./match-setup-form";
import type { MatchStartStorageSettings } from "./match-start-storage";

export type SealedSoloPreparation = Pick<
  SealedSessionView,
  | "sessionId"
  | "initialSide"
  | "recipe"
  | "matchCardPool"
  | "status"
  | "requiredSides"
  | "registrations"
>;
export function sealedSoloReady(view: SealedSoloPreparation): boolean {
  return (
    view.status === "registered" &&
    view.recipe.sides === "fixed" &&
    view.requiredSides.length === 1 &&
    view.requiredSides[0] === view.initialSide &&
    view.registrations.some((reg) => reg.side === view.initialSide)
  );
}
export function sealedSoloStartPayload(
  view: SealedSoloPreparation,
  corpAiVariant: CorpAiVariant,
  displayName: string,
  traceRulesProfile: TraceRulesProfile,
  clock: Pick<
    MatchStartStorageSettings,
    "playerClockMode" | "playerClockMinutes" | "playerClockGraceSeconds"
  >,
) {
  if (!sealedSoloReady(view)) throw new Error("sealed_registration_invalid");
  return {
    acquisitionMode: "sealed" as const,
    sealedSessionId: view.sessionId,
    playMode: "human_vs_ai" as const,
    hostSide: view.initialSide,
    humanSide: view.initialSide,
    ...(view.initialSide === "runner" ? { corpAiVariant } : {}),
    displayName,
    ...WEB_AI_LEVELS,
    aiPacingMode: "paced" as const,
    isPublic: false,
    spectatorsAllowed: false,
    settings: {
      matchFormat: "rules_match" as const,
      cardPool: view.matchCardPool,
      rulesFormatId: "unlimited" as const,
      traceRulesProfile,
      agendaPointsToWin: 7,
      playerClock:
        clock.playerClockMode === "player_clock"
          ? {
              mode: "player_clock" as const,
              startingTimeMs: clock.playerClockMinutes * 60_000,
              gracePeriodMs: clock.playerClockGraceSeconds * 1000,
            }
          : { mode: "none" as const },
    },
    // No client-provided deck, pool contents, random seed or standard-deck fallback.
  };
}
export function sealedStartErrorKey(code: string) {
  switch (code) {
    case "sealed_request_invalid":
      return "startRequestInvalid";
    case "sealed_registration_invalid":
      return "startRegistrationInvalid";
    case "sealed_bot_deck_unavailable":
      return "botDeckUnavailable";
    case "sealed_start_already_created":
      return "startAlreadyCreated";
    default:
      return "startFailed";
  }
}
