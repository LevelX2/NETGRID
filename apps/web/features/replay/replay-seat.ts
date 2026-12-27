import type { SessionInfo } from "../../app/session-recovery";

// The result screen clears recovery data. Carry the guest seat only across
// this client-side navigation, never in the URL or persistent storage.
type Seat = Pick<SessionInfo, "matchId" | "side" | "sessionToken">;
let pending: Seat | undefined;

export function openSeatReplay({ matchId, side, sessionToken }: Seat) {
  const seat = { matchId, side, sessionToken };
  pending = seat;
  globalThis.setTimeout(() => {
    if (pending === seat) pending = undefined;
  }, 30000);
  return `/replays?matchId=${encodeURIComponent(matchId)}`;
}

export function takeReplaySeat(matchId: string) {
  const seat = pending;
  pending = undefined;
  return seat?.matchId === matchId ? seat : undefined;
}
