import { createGameAfterSetup, getLegalActions } from "../../../packages/engine/src/index";
import { DEMO_DECKS, RandomPurposeCode, type GameState } from "../../../packages/shared/src/index";
import { apply, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { rollDeterministicDie } from "../../../packages/engine/src/game/state/draw-random";
export const shanghai = 1309;

export function shanghaiFixture(seed: number, iceCount = 2, active = true) {
  const matchId = `shanghai-loop-${seed}-${iceCount}-${active}`;
  const state = toRunnerTurn(createGameAfterSetup({
    seed: matchId, matchId, corpDeck: DEMO_DECKS.demo_corp_001, runnerDeck: DEMO_DECKS.demo_runner_001,
  }));
  const region = addRezzedCorpRootForTest(state, shanghai, "r1", "shanghai-grid");
  state.cardInstances[region]!.rezzed = active;
  state.cardInstances[region]!.faceup = active;
  const ice = Array.from({ length: iceCount }, (_, index) => {
    const id = addRezzedCorpIceForTest(state, 440, "r1", `shanghai-ice-${index}`);
    state.cardInstances[id]!.rezzed = false;
    state.cardInstances[id]!.faceup = false;
    return id;
  });
  state.runner.credits = 12;
  state.corp.credits = 10;
  return { state, region, ice };
}

export function shanghaiRoll(expected: number, repeat = false) {
  for (let n = 0; n < 180; n++) {
    const f = shanghaiFixture(n);
    const probe = structuredClone(f.state);
    const runId = probe.stateVersion + 1;
    const first = rollDeterministicDie(probe, [RandomPurposeCode.FortLastIceLoopDie, f.region, runId, 2]);
    const second = rollDeterministicDie(probe, [RandomPurposeCode.FortLastIceLoopDie, f.region, runId, 4]);
    if (first === expected && (!repeat || second === expected)) return f;
  }
  throw Error("shanghai_fixture_roll_not_found");
}

export function enterShanghai(state: GameState) {
  return apply(state, "runner", (a) => a.type === "start_run" && a.payload?.serverId === "r1");
}
export function reachShanghaiPass(state: GameState, number: number): GameState {
  for (let n = 0; n < 25; n++) {
    if ((state.run?.lastIcePassage?.passageNumber ?? 0) >= number) return state;
    const action = getLegalActions(state, state.activeSide).find((a) =>
      a.type === "decline_rez" || a.type === "continue_run",
    );
    if (!action) throw Error(`shanghai_fixture_missing_pass ${state.timingPoint}`);
    state = apply(state, action.side, (a) => a.actionId === action.actionId);
  }
  throw Error("shanghai_fixture_pass_unreachable");
}
