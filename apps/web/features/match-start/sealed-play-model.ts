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
  | "build"
> & { pvp?: true; opponentReady?: boolean; matchId?: string };
export function sealedStartBlocked(
  view: Pick<SealedSoloPreparation, "pvp">,
  access: { newMatchBlocked: boolean; aiMatchesFull: boolean },
): boolean {
  return access.newMatchBlocked || (!view.pvp && access.aiMatchesFull);
}

function initialReady(view: SealedSoloPreparation): boolean {
  const sides =
    view.recipe.sides === "fixed" ? [view.initialSide] : ["corp", "runner"];
  return (
    !view.matchId &&
    view.status === "registered" &&
    (!view.build ||
      (view.build.phase === "initial" && view.build.state === "frozen")) &&
    (Boolean(view.build) || view.recipe.sides === "fixed") &&
    view.requiredSides.length === sides.length &&
    sides.every(
      (side) =>
        view.requiredSides.some((required) => required === side) &&
        view.registrations.some((reg) => reg.side === side),
    )
  );
}
export function sealedNextReady(view: SealedSoloPreparation): boolean {
  return (
    view.build?.phase === "between" &&
    view.build.state === "frozen" &&
    !view.build.consumed &&
    Boolean(view.build.previousMatchId) &&
    Boolean(view.build.nextSide) &&
    view.build.ownReady &&
    (!view.pvp || view.build.opponentReady === true)
  );
}
export function sealedSoloReady(view: SealedSoloPreparation): boolean {
  return !view.pvp && initialReady(view);
}
export function sealedSoloStartPayload(
  view: SealedSoloPreparation,
  corpAiVariant: CorpAiVariant,
  displayName: string,
  traceRulesProfile: TraceRulesProfile,
  clock: Pick<
    MatchStartStorageSettings,
    "playerClockMode" | "playerClockMinutes" | "playerClockGraceSeconds" | "playerClockGraceReset"
  >,
) {
  if (!sealedSoloReady(view)) throw new Error("sealed_registration_invalid");
  return {
    acquisitionMode: "sealed" as const,
    sealedSessionId: view.sessionId,
    playMode: "human_vs_ai" as const,
    hostSide: view.initialSide,
    humanSide: view.initialSide,
    ...(view.initialSide === "runner" || view.recipe.sides === "side-swap"
      ? { corpAiVariant }
      : {}),
    displayName,
    ...WEB_AI_LEVELS,
    aiPacingMode: "paced" as const,
    isPublic: false,
    spectatorsAllowed: false,
    settings: {
      matchFormat: view.build?.settings.matchFormat ?? "rules_match",
      ...(view.build?.settings.gamesPlanned
        ? { seriesGamesPlanned: view.build.settings.gamesPlanned }
        : {}),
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
              graceReset: clock.playerClockGraceReset,
            }
          : { mode: "none" as const },
    },
    // No client-provided deck, pool contents, random seed or standard-deck fallback.
  };
}
export function sealedPvpReady(view: SealedSoloPreparation): boolean {
  return view.pvp === true && view.opponentReady === true && initialReady(view);
}
/** S4 PvP participants confirm one common visible setup, not their unrelated personal preferences. */
export function sealedPvpStartPayload(
  view: SealedSoloPreparation,
  readyId: string,
  displayName: string,
) {
  if (!sealedPvpReady(view) || !readyId)
    throw new Error("sealed_registration_invalid");
  return {
    acquisitionMode: "sealed" as const,
    sealedSessionId: view.sessionId,
    playMode: "human_vs_human" as const,
    hostSide: view.initialSide,
    readyId,
    displayName,
    isPublic: false,
    spectatorsAllowed: false,
    settings: {
      matchFormat: view.build?.settings.matchFormat ?? "rules_match",
      ...(view.build?.settings.gamesPlanned
        ? { seriesGamesPlanned: view.build.settings.gamesPlanned }
        : {}),
      cardPool: view.matchCardPool,
      rulesFormatId: "unlimited" as const,
      traceRulesProfile: "modern_open" as const,
      agendaPointsToWin: 7,
      playerClock: { mode: "none" as const },
    },
  };
}
export function sealedStartErrorKey(code: string) {
  switch (code) {
    case "sealed_request_invalid":
      return "startRequestInvalid";
    case "sealed_build_not_ready":
    case "sealed_registration_invalid":
      return "startRegistrationInvalid";
    case "sealed_bot_deck_unavailable":
      return "botDeckUnavailable";
    case "sealed_start_awaiting_peer":
      return "startAwaitingPeer";
    case "sealed_start_offline":
    case "match_resume_offline":
      return "startLiveUnavailable";
    case "encounter_storage_full":
    case "encounter_solo_storage_full":
      return "quotaFull";
    case "sealed_start_already_created":
      return "startAlreadyCreated";
    default:
      return "startFailed";
  }
}
