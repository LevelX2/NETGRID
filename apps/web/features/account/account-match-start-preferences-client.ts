import {
  isPlayerClockGraceReset,
  isRulesFormatId,
  isMatchVisibilityPreferences,
  type MatchVisibilityPreferences,
} from "@netgrid/shared";
import {
  AccountClientError,
  accountRequest,
  type AccountFetch,
} from "./account-client";
import { isApiMatchCardPool } from "@netgrid/shared";
import type { ApiMatchCardPool, PlayerClockGraceReset, TraceRulesProfile } from "@netgrid/shared";

export const ACCOUNT_MATCH_START_PREFERENCES_SCHEMA_VERSION =
  "netgrid-account-match-start-preferences-v1" as const;

export type AccountMatchStartDeckSelection =
  | { kind: "random_standard" }
  | { kind: "standard"; standardDeckId: string }
  | { kind: "account"; cloudDeckId: string };

export type AccountMatchStartPreferences = {
  schemaVersion: typeof ACCOUNT_MATCH_START_PREFERENCES_SCHEMA_VERSION;
  visibility?: MatchVisibilityPreferences;
  playMode: "human_vs_human" | "human_vs_ai" | "ai_vs_ai";
  humanSideSelection: "runner" | "corp" | "random";
  humanAiSideSelection: "runner" | "corp" | "random";
  matchFormat: "rules_match" | "two_game_side_swap" | "fixed_pairing_repeat";
  seriesGamesPlanned: 2 | 3 | 4 | 5 | 6;
  matchCardPool: ApiMatchCardPool;
  rulesFormatId: import("@netgrid/shared").RulesFormatId;
  traceRulesProfile?: TraceRulesProfile;
  runnerDifficulty: "easy" | "normal" | "hard";
  corpDifficulty: "easy" | "normal" | "hard";
  aiDeckPolicy:
    | "fixed"
    | "selected"
    | "seeded_random"
    | "same_as_participant_a";
  countdownSeconds: 3 | 5 | 10;
  playerClockMode: "none" | "player_clock";
  playerClockMinutes: 5 | 10 | 15 | 20 | 30 | 45;
  playerClockGraceSeconds: 0 | 5 | 10 | 15 | 30;
  playerClockGraceReset: PlayerClockGraceReset;
  runnerDeck?: AccountMatchStartDeckSelection;
  corpDeck?: AccountMatchStartDeckSelection;
  aiDecks?: {
    runner?: AccountMatchStartDeckSelection;
    corp?: AccountMatchStartDeckSelection;
  };
};

export type AccountMatchStartPreferencesResponse = {
  preferences: AccountMatchStartPreferences | null;
  invalidDeckSlots: Array<"runner" | "corp">;
};

export async function loadAccountMatchStartPreferences(
  fetcher: AccountFetch = fetch,
): Promise<AccountMatchStartPreferencesResponse> {
  const response = await accountRequest<unknown>(
    fetcher,
    "/api/account/match-start-preferences",
    {
      method: "GET",
    },
  );
  return parsePreferencesResponse(response);
}

export async function saveAccountMatchStartPreferences(
  preferences: AccountMatchStartPreferences,
  csrfToken: string,
  fetcher: AccountFetch = fetch,
): Promise<AccountMatchStartPreferencesResponse> {
  const response = await accountRequest<unknown>(
    fetcher,
    "/api/account/match-start-preferences",
    {
      method: "PUT",
      headers: csrf(csrfToken),
      body: JSON.stringify({ preferences }),
    },
  );
  return parsePreferencesResponse(response);
}

function parsePreferencesResponse(
  payload: unknown,
): AccountMatchStartPreferencesResponse {
  if (
    !payload ||
    typeof payload !== "object" ||
    !("preferences" in payload) ||
    !("invalidDeckSlots" in payload) ||
    !Array.isArray(payload.invalidDeckSlots) ||
    payload.invalidDeckSlots.some(
      (slot) => slot !== "runner" && slot !== "corp",
    )
  ) {
    throw new AccountClientError(
      "account_match_start_preferences_invalid",
      "account_match_start_preferences_response_invalid",
      200,
    );
  }
  const preferences = payload.preferences;
  if (
    preferences !== null &&
    (!preferences ||
      typeof preferences !== "object" ||
      ("visibility" in preferences &&
        !isMatchVisibilityPreferences(preferences.visibility)) ||
      !("schemaVersion" in preferences) ||
      preferences.schemaVersion !==
        ACCOUNT_MATCH_START_PREFERENCES_SCHEMA_VERSION ||
      !("matchCardPool" in preferences) ||
      !isApiMatchCardPool(preferences.matchCardPool) ||
      !("playerClockGraceReset" in preferences) ||
      !isPlayerClockGraceReset(preferences.playerClockGraceReset) ||
      !("rulesFormatId" in preferences) ||
      !isRulesFormatId(preferences.rulesFormatId))
  ) {
    throw new AccountClientError(
      "account_match_start_preferences_invalid",
      "account_match_start_preferences_card_pool_invalid",
      200,
    );
  }
  return payload as AccountMatchStartPreferencesResponse;
}

export function resetAccountMatchStartPreferences(
  csrfToken: string,
  fetcher: AccountFetch = fetch,
): Promise<{ ok: true }> {
  return accountRequest(fetcher, "/api/account/match-start-preferences", {
    method: "DELETE",
    headers: csrf(csrfToken),
  });
}

function csrf(csrfToken: string): HeadersInit {
  return { "x-netgrid-csrf": csrfToken };
}
