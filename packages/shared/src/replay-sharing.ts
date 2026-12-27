import type { LobbyOptions } from "./lobby-options";

/** Third-party access after the match. Missing consent grants no access. */
export type ReplaySharing = "private" | "view" | "download";

export function isReplaySharing(value: unknown): value is ReplaySharing {
  return value === "private" || value === "view" || value === "download";
}

export function sharedReplayAccess(
  host: ReplaySharing | undefined,
  guest: ReplaySharing | undefined,
): ReplaySharing {
  if (host === "download" && guest === "download") return "download";
  if (
    (host === "view" || host === "download") &&
    (guest === "view" || guest === "download")
  )
    return "view";
  return "private";
}

/** Personal choices for future games. Only the access mode is stored, never a PIN. */
export type MatchVisibilityPreferences = {
  lobbyAccess: LobbyOptions["access"];
  aiGamePublic: boolean;
  spectatorsAllowed: boolean;
  replaySharing: ReplaySharing;
};

export const DEFAULT_MATCH_VISIBILITY: MatchVisibilityPreferences = {
  lobbyAccess: "public",
  aiGamePublic: true,
  spectatorsAllowed: true,
  replaySharing: "download",
};

export function isMatchVisibilityPreferences(
  value: unknown,
): value is MatchVisibilityPreferences {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { lobbyAccess, aiGamePublic, spectatorsAllowed, replaySharing } =
    value as Partial<MatchVisibilityPreferences>;
  return (
    Object.keys(value).length === 4 &&
    (lobbyAccess === "public" ||
      lobbyAccess === "pin" ||
      lobbyAccess === "private") &&
    typeof aiGamePublic === "boolean" &&
    typeof spectatorsAllowed === "boolean" &&
    isReplaySharing(replaySharing)
  );
}
