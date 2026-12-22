"use client";

import type { ApiSpectatorResponse, ApiSpectatorView } from "@netgrid/shared";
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
  if (response.status === "active")
    return { status: "live", view: response.view };
  const status = response.status === "ended" ? "ended" : "live";
  return current.status === status ? current : { ...current, status };
}

/** Follows a public game and asks only for positions it has not received. */
export function useSpectatorMatch(matchId: string | null): SpectatorMatchState {
  const [state, setState] = useState<SpectatorMatchState>({
    status: "loading",
  });

  useEffect(() => {
    setState({ status: "loading" });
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
        const response = await fetch(
          `${configuredServerHttp()}/api/public/matches/${encodeURIComponent(matchId)}/spectator?version=${encodeURIComponent(version)}`,
          { cache: "no-store", credentials: "include", signal: abort.signal },
        );
        if (response.status === 404) {
          finished = true;
          setState((current) => ({ ...current, status: "unavailable" }));
        } else if (!response.ok) {
          throw new Error("spectator_load_failed");
        } else {
          const next = (await response.json()) as ApiSpectatorResponse;
          version = next.version;
          finished = next.status === "ended";
          setState((current) => nextSpectatorState(current, next));
        }
      } catch {
        if (abort.signal.aborted) return;
        delay = SPECTATOR_RETRY_MS;
        setState((current) => ({ ...current, status: "interrupted" }));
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
