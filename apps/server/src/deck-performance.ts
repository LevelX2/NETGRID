import {
  createPerformanceObserver,
  deckListHash,
  performanceDeckVersion,
  sides,
  type PerformancePlayer,
} from "@netgrid/ai/deck-performance";
import {
  localPerformanceTarget,
  initializePerformanceSummaries,
  revisionPattern,
  recordPerformance,
  type PerformancePurpose,
} from "@netgrid/ai/deck-performance-local";
import { hashState, getPlayerView } from "@netgrid/engine";
import type { GameEvent, GameState, Side } from "@netgrid/shared";
import type { StateSnapshot, StoredMatch } from "./multiplayer";
import { mkdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { DatabaseSync } from "node:sqlite";
import {
  installDeckReferences,
  portableGame,
} from "@netgrid/ai/deck-performance-transfer";
import { dirname, join, resolve } from "node:path";
import type { SqliteMatchStorage } from "./storage-sqlite";

// Keep the catalogue version that applied when the match started. Rebuilding
// an observation must not silently relabel a deck after a catalogue update.
export function captureDeckVersions(
  record: StoredMatch,
  initial: StateSnapshot,
) {
  const state = initial.gameState;
  if (initial.stateVersion !== 0 || state.stateVersion !== 0)
    throw Error("performance_initial_state_missing");
  if (
    state.matchId !== record.match.matchId ||
    hashState(state) !== initial.stateHash
  )
    throw Error("performance_snapshot_mismatch");
  const bind = (side: Side) => {
    const slot = record.match.deckSetup.assignment?.[`${side}Player`];
    const snapshot = slot
      ? record.privateDeckSnapshots?.participants[slot][side]
      : undefined;
    if (!snapshot) throw Error("performance_decks_missing");
    const listHash = deckListHash(state, side);
    const id = snapshot.sourceDeckId;
    return {
      id,
      listHash,
      version: performanceDeckVersion(side, id, listHash, snapshot.deckVersion),
    };
  };
  return { runner: bind("runner"), corp: bind("corp") };
}

export function measureStoredGame(
  record: StoredMatch,
  storage: Pick<SqliteMatchStorage, "performanceFrames">,
  interruptionReason?: "maintenance_cleanup",
) {
  const { match, gameState: state, resultSnapshot: result } = record;
  const interruptedByCleanup =
    match.status === "active" && interruptionReason === "maintenance_cleanup";
  if (
    !state ||
    (state.stateVersion === 0 && !result) ||
    (!interruptedByCleanup &&
      !["finished", "forfeited", "abandoned", "cancelled"].includes(
        match.status,
      ))
  )
    return;
  if ((match.status === "finished" || match.status === "forfeited") && !result)
    throw Error("performance_result_missing");
  const finalHash = hashState(state);
  if (result && result.finalStateHash !== finalHash)
    throw Error("performance_result_mismatch");
  const observer = createPerformanceObserver();
  let prior: { before: GameState; event: GameEvent } | undefined;
  for (const frame of storage.performanceFrames(match.matchId)) {
    if (
      frame.before.matchId !== match.matchId ||
      frame.beforeHash !== hashState(frame.before)
    )
      throw Error("performance_snapshot_mismatch");
    if (prior) {
      if (prior.event.stateHashAfter !== frame.beforeHash)
        throw Error("performance_journal_mismatch");
      observer.observe(prior.before, frame.before, prior.event);
    }
    prior = frame;
  }
  if (state.stateVersion > 0 && prior?.event.stateHashAfter !== finalHash)
    throw Error("performance_final_mismatch");
  if (prior) observer.observe(prior.before, state, prior.event);
  const player = (side: Side): PerformancePlayer => {
    const ai = match.aiControllers?.[side];
    const slot = match.deckSetup.assignment?.[`${side}Player`];
    const snapshot = slot
      ? record.privateDeckSnapshots?.participants[slot][side]
      : undefined;
    if (
      !snapshot ||
      snapshot.deckSnapshotId !== match.deckSetup[`${side}SnapshotId`] ||
      snapshot.deckHash !== state.deckMetadata?.[side].deckHash
    )
      throw Error("performance_snapshot_binding");
    return {
      deckId: snapshot.sourceDeckId,
      controller: ai ? "ai" : "human",
      difficulty: ai?.difficulty ?? null,
      deckVersion: snapshot.deckVersion,
      profile: ai?.profileId ?? null,
      snapshot: match.deckSetup[`${side}SnapshotId`],
    };
  };
  return observer.finish(
    state,
    { runner: player("runner"), corp: player("corp") },
    {
      status:
        state.winner &&
        result?.winner === state.winner &&
        match.status === "finished"
          ? "finished"
          : "interrupted",
      reason: interruptedByCleanup
        ? "maintenance_cleanup"
        : (result?.reason ?? match.status),
      winner: result?.winner ?? null,
      points: {
        runner: result?.runner.agendaPoints ?? statePoints("runner"),
        corp: result?.corp.agendaPoints ?? statePoints("corp"),
      },
      finalHash,
      replayOk: null,
    },
  );
  function statePoints(side: Side) {
    return getPlayerView(state, side, { publicEventLimit: 0 }).own.agendaPoints;
  }
}

export type MatchPerformanceTarget = {
  path: string;
  revision: string;
  channel: "local" | "vps";
  buildNumber?: string;
  references?: unknown;
  purpose?: PerformancePurpose;
};

export function releasePerformanceDatabasePath(path: string) {
  return join(dirname(path), "deck-performance.sqlite");
}

declare const __NETGRID_DECK_RELEASE__: string;
const release =
  typeof __NETGRID_DECK_RELEASE__ === "string"
    ? (JSON.parse(__NETGRID_DECK_RELEASE__) as {
        revision: string;
        buildNumber: string;
        references: unknown;
        lab?: string;
      })
    : undefined;

export function initializeMatchPerformance(target: MatchPerformanceTarget) {
  if (target.references === undefined)
    return initializePerformanceSummaries(target.path);
  if (!target.buildNumber) throw Error("performance_build_missing");
  mkdirSync(dirname(target.path), { recursive: true });
  const db = new DatabaseSync(target.path);
  try {
    db.exec("PRAGMA busy_timeout=15000; PRAGMA journal_mode=WAL");
    return installDeckReferences(db, target.references, {
      revision: target.revision,
      buildNumber: target.buildNumber,
    });
  } finally {
    db.close();
  }
}

export function matchPerformanceTarget(
  path: string,
  env: NodeJS.ProcessEnv = process.env,
  pack = release,
): MatchPerformanceTarget | undefined {
  if (env.NETGRID_RUNTIME_PROFILE === "release") {
    const profile = env.NETGRID_DEPLOYMENT_PROFILE;
    const vps = profile === "private_internet";
    if (
      vps
        ? env.NETGRID_VPS_DECK_PERFORMANCE !== "enabled"
        : profile !== "local" && profile !== "private_lan"
    )
      return;
    if (
      !pack ||
      !revisionPattern.test(pack.revision) ||
      !pack.buildNumber ||
      !Array.isArray(pack.references)
    )
      throw Error("performance_build_missing");
    let references = pack.references;
    if (vps && pack.lab !== undefined) {
      const extra: unknown = JSON.parse(
        gunzipSync(Buffer.from(pack.lab, "base64")).toString("utf8"),
      );
      if (!Array.isArray(extra) || !extra.length)
        throw Error("performance_lab_empty");
      references = [...references, ...extra];
    }
    return {
      path: releasePerformanceDatabasePath(path),
      revision: pack.revision,
      buildNumber: pack.buildNumber,
      references,
      channel: vps ? "vps" : "local",
    };
  }
  const local = localPerformanceTarget();
  const requested = env.NETGRID_DECK_PERFORMANCE;
  if (local)
    return {
      ...local,
      channel: "local",
      purpose:
        requested === "training" ||
        requested === "reference" ||
        requested === "diagnostic"
          ? requested
          : "play",
    };
}

export function saveMeasurement(
  storage: SqliteMatchStorage,
  record: StoredMatch,
  target: MatchPerformanceTarget,
  versions?: ReturnType<typeof captureDeckVersions>,
  interruptionReason?: "maintenance_cleanup",
) {
  const game = measureStoredGame(record, storage, interruptionReason);
  if (!game) throw Error("performance_not_terminal");
  if (versions)
    for (const side of sides) {
      const player = game.players[side],
        start = versions[side];
      if (
        !start ||
        start.id !== player.deckId ||
        start.listHash !== player.listHash ||
        typeof start.version !== "string" ||
        !start.version.trim()
      )
        throw Error("performance_deck_origin_mismatch");
      player.deckVersion = start.version;
    }
  return recordPerformance(
    resolve(target.path),
    target.channel === "vps" ? portableGame(game) : game,
    {
      source: target.channel === "vps" ? "vps" : "match",
      purpose: target.purpose ?? "play",
      revision: target.revision,
      ...(target.buildNumber ? { buildNumber: target.buildNumber } : {}),
    },
  );
}
