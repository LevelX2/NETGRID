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
