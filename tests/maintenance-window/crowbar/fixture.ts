import type {
  GameState,
  LegalAction,
} from "../../../packages/shared/src/index";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { trioFixture } from "../../cards/breaker-trio/fixture";

export function fixture(
  iceTitle = "Shotgun Wire",
  programs = [710],
  iceCount = 1,
  credits = 30,
) {
  const f = trioFixture(programs, iceTitle, iceCount, credits);
  return { ...f, breaker: f.ids[0]!, ice: f.iceIds.at(-1)! };
}
export function offer(
  state: GameState,
  predicate: (a: LegalAction) => boolean,
) {
  const a = getLegalActions(state, state.activeSide).find(predicate);
  if (!a)
    throw Error(`Missing ${state.activeSide} action at ${state.timingPoint}`);
  return a;
}
export function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
export function pump(state: GameState, breaker: string) {
  return apply(
    state,
    offer(state, (a) => a.type === "pump_breaker" && a.source === breaker),
  );
}
export function isOverload(a: LegalAction) {
  return (
    a.type === "break_subroutine" &&
    a.costs.some((c) => c.maintenanceSourceCardId === a.source)
  );
}
export function replay(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expectReplay(result.ok, result.actualFinalStateHash === hashState(after));
}
function expectReplay(ok: boolean, equal: boolean) {
  if (!ok || !equal) throw Error("Crowbar replay/state hash mismatch");
}
