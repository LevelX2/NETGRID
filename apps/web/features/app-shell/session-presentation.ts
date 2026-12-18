export function menuMusicAllowed(
  hasPlayerView: boolean,
  boardVisible: boolean,
) {
  return !hasPlayerView || !boardVisible;
}

export function sessionStatus(
  signedIn: boolean,
  hasSession: boolean,
  connection: "online" | "connecting" | "offline",
  serverUnavailable: boolean,
) {
  if (hasSession && connection === "online")
    return { label: "connected", state: "online" } as const;
  if (serverUnavailable)
    return { label: "serverUnavailable", state: "offline" } as const;
  if (!hasSession)
    return signedIn ? ({ label: "signedIn", state: "online" } as const) : null;
  if (connection === "connecting")
    return { label: "connecting", state: "connecting" } as const;
  return { label: "interrupted", state: "interrupted" } as const;
}
