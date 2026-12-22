"use client";

import {
  SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
  spectatorEventCursor,
  type ApiSpectatorResponse,
  type ApiSpectatorView,
} from "@netgrid/shared";
import { useEffect, useState } from "react";

import { configuredServerHttp } from "../../lib/server-endpoint";

export const SPECTATOR_POLL_MS = 1500;
const SPECTATOR_RETRY_MS = 5000;

export type SpectatorMatchState = {
  status: "loading" | "live" | "ended" | "unavailable" | "interrupted";
  /** The last received position stays on the table when the game ends. */
  view?: ApiSpectatorView;
};

export function nextSpectatorState(
  current: SpectatorMatchState,
  response: ApiSpectatorResponse,
): SpectatorMatchState {
  if (response.status === "active") {
    if (!response.onlyNewEvents) return { status: "live", view: response.view };
    const publicEvents = [
      ...(current.view?.publicEvents ?? []),
      ...response.view.publicEvents,
    ].slice(-SIDE_PAYLOAD_EVENT_TAIL_LIMIT);
    return { status: "live", view: { ...response.view, publicEvents } };
  }
  const status = response.status === "ended" ? "ended" : "live";
  return current.status === status ? current : { ...current, status };
}

/** Follows a public game and asks only for positions it has not received. */
export function useSpectatorMatch(matchId: string | null): SpectatorMatchState {
  const [state, setState] = useState<SpectatorMatchState>({
    status: "loading",
  });

  useEffect(() => {
    // The cursor of the next request must match the view it is added to.
    let current: SpectatorMatchState = { status: "loading" };
    const update = (next: SpectatorMatchState) => {
      current = next;
      setState(next);
    };
    update(current);
    if (!matchId) return;
    const abort = new AbortController();
    let timer: number | undefined;
    let version = "";
    let running = false;
    let finished = false;

    const load = async () => {
      window.clearTimeout(timer);
      if (running || finished || document.hidden) return;
      running = true;
      let delay = SPECTATOR_POLL_MS;
      try {
        const query = new URLSearchParams({
          version,
          after: current.view
            ? spectatorEventCursor(
                current.view.historyRevision,
                current.view.publicEvents.at(-1),
              )
            : "",
        });
        const response = await fetch(
          `${configuredServerHttp()}/api/public/matches/${encodeURIComponent(matchId)}/spectator?${query}`,
          { cache: "no-store", credentials: "include", signal: abort.signal },
        );
        if (response.status === 404) {
          finished = true;
          update({ ...current, status: "unavailable" });
        } else if (!response.ok) {
          throw new Error("spectator_load_failed");
        } else {
          const next = (await response.json()) as ApiSpectatorResponse;
          version = next.version;
          finished = next.status === "ended";
          update(nextSpectatorState(current, next));
        }
      } catch {
        if (abort.signal.aborted) return;
        delay = SPECTATOR_RETRY_MS;
        update({ ...current, status: "interrupted" });
      } finally {
        running = false;
      }
      if (!finished && !abort.signal.aborted)
        timer = window.setTimeout(() => void load(), delay);
    };

    const resume = () => void load();
    document.addEventListener("visibilitychange", resume);
    void load();
    return () => {
      abort.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [matchId]);

  return state;
}
