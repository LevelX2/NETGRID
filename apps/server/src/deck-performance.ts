import {
  createPerformanceObserver,
  type PerformancePlayer,
} from "@netgrid/ai/deck-performance";
import {
  localPerformanceTarget,
  recordPerformance,
  reportPerformanceFailure,
} from "@netgrid/ai/deck-performance-local";
import { hashState, getPlayerView } from "@netgrid/engine";
import type { GameEvent, GameState, Side } from "@netgrid/shared";
import type { MultiplayerService, StoredMatch } from "./multiplayer";
import type { SqliteMatchStorage } from "./storage-sqlite";

export function measureStoredGame(
  record: StoredMatch,
  storage: Pick<SqliteMatchStorage, "performanceFrames">,
) {
  const { match, gameState: state, resultSnapshot: result } = record;
  if (
    !state ||
    !state.stateVersion ||
    !["finished", "forfeited", "abandoned", "cancelled"].includes(match.status)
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
  if (!prior || prior.event.stateHashAfter !== finalHash)
    throw Error("performance_final_mismatch");
  observer.observe(prior.before, state, prior.event);
  const player = (side: Side): PerformancePlayer => {
    const ai = match.aiControllers?.[side];
    const slot = match.deckSetup.assignment?.[`${side}Player`];
    const snapshot = slot
      ? record.privateDeckSnapshots?.participants[slot][side]
      : undefined;
    return {
      controller: ai ? "ai" : "human",
      difficulty: ai?.difficulty ?? null,
      deckVersion: snapshot?.deckVersion ?? null,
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
      reason: result?.reason ?? match.status,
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

export function attachLocalPerformance(
  service: MultiplayerService,
  storage: SqliteMatchStorage,
) {
  service.addPersistenceObserver(async (record) => {
    if (
      !["finished", "forfeited", "abandoned", "cancelled"].includes(
        record.match.status,
      )
    )
      return;
    try {
      const target = localPerformanceTarget();
      if (!target) return;
      const game = measureStoredGame(record, storage);
      if (game)
        recordPerformance(target.path, game, {
          source: "match",
          revision: target.revision,
          purpose: "play",
        });
    } catch (error) {
      // The match is already committed. Quarantine a failed measurement.
      reportPerformanceFailure(error);
    }
  });
}
