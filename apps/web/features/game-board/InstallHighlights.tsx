"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import type { PlayerView } from "../../lib/presented-player-view";

type Board = Pick<
  PlayerView,
  "stateVersion" | "side" | "servers" | "publicEvents" | "own" | "opponent"
>;
type Server = Board["servers"][number];
type Highlights = ReadonlyMap<string, number>;
const none: Highlights = new Map();

function root(server: Server) {
  return server.id === "archives"
    ? (server.archivesInstalledRoot ?? [])
    : server.root;
}

function rig(view: Board) {
  return (view.side === "runner" ? view.own : view.opponent).rig ?? [];
}

// All keys belong to this side's view. In particular a concealed ICE key
// names a slot, so an insertion can reuse it and shift the existing cards.
export function installationHighlights(
  before: Board,
  after: Board,
  current: Highlights,
  now: number,
): Highlights {
  if (
    before.side !== after.side ||
    after.stateVersion < before.stateVersion ||
    (before.publicEvents.at(-1)?.historyRevision ?? 0) !==
      (after.publicEvents.at(-1)?.historyRevision ?? 0)
  )
    return none;
  if (after.stateVersion === before.stateVersion) return current;

  const next = new Map<string, number>();
  const preserve = (id: string, previous: string) => {
    const start = current.get(previous);
    if (start !== undefined) next.set(id, start);
  };
  const oldRig = rig(before);
  const newRig = rig(after);
  const oldIds = new Set(oldRig.map((card) => card.instanceId));
  const revealedResource = oldRig.some(
    (old) =>
      !old.known && !newRig.some((card) => card.instanceId === old.instanceId),
  );
  for (const card of newRig) {
    if (oldIds.has(card.instanceId)) preserve(card.instanceId, card.instanceId);
    else if (newRig.length > oldRig.length || (card.known && !revealedResource))
      next.set(card.instanceId, now);
  }

  const events = after.publicEvents.filter(
    (e) => e.stateVersionAfter > before.stateVersion,
  );
  const revealedInstalls = new Set(
    events.map((e) => e.publicPayload.revealedInstalledCardInstanceId),
  );
  const prior = new Map(before.servers.map((server) => [server.id, server]));
  const previousCards = new Set(
    before.servers.flatMap((s) =>
      [...s.ice, ...root(s)].map((c) => c.instanceId),
    ),
  );
  for (const server of after.servers) {
    const old = prior.get(server.id);
    for (const area of ["root", "ice"] as const) {
      const cards = area === "ice" ? server.ice : root(server);
      const previous = !old ? [] : area === "ice" ? old.ice : root(old);
      const slots: (string | undefined)[] = previous.map(
        (card) => card.instanceId,
      );
      for (const { publicPayload: p } of events) {
        if (
          p.actionType !== "install_card" ||
          p.actor !== "corp" ||
          p.serverId !== server.id ||
          p.installPlacement !== area
        )
          continue;
        if (
          area === "root" &&
          typeof p.replacedRootIndices === "string" &&
          p.replacedRootIndices !== ""
        )
          for (const i of p.replacedRootIndices
            .split(",")
            .map(Number)
            .sort((a, b) => b - a))
            slots.splice(i, 1);
        const index =
          area === "ice" && typeof p.iceInstallIndex === "number"
            ? p.iceInstallIndex
            : slots.length;
        slots.splice(index, 0, undefined);
      }
      cards.forEach((card, i) => {
        const id = card.instanceId;
        if (
          after.side === "corp" ||
          (card.known && (previousCards.has(id) || revealedInstalls.has(id)))
        ) {
          if (previousCards.has(id)) preserve(id, id);
          else next.set(id, now);
          return;
        }
        // An ordinary rez or exposure can change an opaque slot into a
        // visible reference. Keep its original time, never start a new one.
        if (slots.length === cards.length) {
          const priorId = slots[i];
          if (priorId === undefined) next.set(id, now);
          else preserve(id, priorId);
        } else if (cards.length > previous.length && i >= previous.length) {
          next.set(id, now);
        }
      });
    }
  }
  return next.size ? next : none;
}

export const InstallHighlights = createContext<{
  starts: Highlights;
  seconds: number;
}>({ starts: none, seconds: 0 });

export function useInstallHighlights(view: Board, seconds: number) {
  const prior = useRef(view);
  const [starts, setStarts] = useState<Highlights>(none);
  useLayoutEffect(() => {
    const before = prior.current;
    prior.current = view;
    if (!seconds) {
      setStarts(none);
      return;
    }
    const now = performance.now();
    setStarts((current) => installationHighlights(before, view, current, now));
  }, [view, seconds]);

  useLayoutEffect(() => {
    if (!starts.size || !seconds) return;
    const timeout = window.setTimeout(
      () => {
        const cutoff = performance.now() - seconds * 1000;
        setStarts(
          (current) =>
            new Map([...current].filter(([, start]) => start > cutoff)),
        );
      },
      Math.max(
        0,
        Math.min(...starts.values()) + seconds * 1000 - performance.now(),
      ),
    );
    return () => window.clearTimeout(timeout);
  }, [starts, seconds]);
  return useMemo(() => ({ starts, seconds }), [starts, seconds]);
}

export function InstallGlow({ id }: { id: string }) {
  const { starts, seconds } = useContext(InstallHighlights);
  const start = starts.get(id);
  return start !== undefined && seconds > 0 ? (
    <GlowFrame key={start} start={start} seconds={seconds} />
  ) : null;
}

function GlowFrame({ start, seconds }: { start: number; seconds: number }) {
  const frame = useRef<HTMLSpanElement>(null);
  // A remount (e.g. after expanding a pile) resumes the original fade.
  useLayoutEffect(() => {
    if (frame.current)
      frame.current.style.animationDelay = `${start - performance.now()}ms`;
  }, [start]);
  return (
    <span
      ref={frame}
      className="installGlow"
      aria-hidden="true"
      style={{ animationDuration: `${seconds}s` }}
    />
  );
}
