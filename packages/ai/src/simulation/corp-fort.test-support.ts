import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState, LegalAction, Side } from "@netgrid/shared";
import { expect } from "vitest";

export function actions(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  source?: string,
  site?: string,
) {
  return getLegalActions(state, side).filter(
    (a) =>
      a.type === type &&
      (source === undefined || a.source === source) &&
      (site === undefined || a.payload?.serverId === site),
  );
}

export function play(state: GameState, x: LegalAction) {
  expect(x.expiresAtStateVersion).toBe(state.stateVersion);
  expect(getLegalActions(state, x.side)).toContainEqual(x);
  const r = applyAction(state, {
    matchId: state.matchId,
    side: x.side,
    actionId: x.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!r.ok) throw Error(`${r.error.code}: ${r.error.message}`);
  expect(r.state.stateVersion).toBe(state.stateVersion + 1);
  expect(validateGameState(r.state).ok).toBe(true);
  expect(r.event).toMatchObject({
    stateVersionBefore: state.stateVersion,
    stateVersionAfter: r.state.stateVersion,
    stateHashAfter: hashState(r.state),
  });
  return r.state;
}

export function read(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  source?: string,
  site?: string,
) {
  const found = actions(state, side, type, source, site);
  expect(found, [type, source, site].join(":")).toHaveLength(1);
  return found[0]!;
}

export function verifyReplay(initial: GameState, end: GameState) {
  const replay = replayEvents(
    initial,
    end.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.errors).toEqual([]);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(end));
  expect(hashState(replay.state)).toBe(hashState(end));
}
