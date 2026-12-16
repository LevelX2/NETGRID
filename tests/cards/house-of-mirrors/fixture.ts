import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState, type DeckDefinition } from "../../../packages/shared/src/index";
import { apply, applyChoice, toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest, addRezzedCorpIceForTest, addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";

export const mirrors = 1312;
export const traceTarget = 440;
export const wallTarget = 457;
export function mirrorsFixture(temporary = false, credits = 12, setup?: (state: GameState) => GameState, runnerDeck: DeckDefinition = DEMO_DECKS.demo_runner_001) {
  const matchId = `rip-mirrors-${temporary}-${credits}`;
  let state = toRunnerTurn(createGameAfterSetup({
    seed: matchId, matchId, corpDeck: DEMO_DECKS.demo_corp_001, runnerDeck,
  }));
  const source = temporary
    ? addCorpCardToHqForTest(state, mirrors, "mirrors-dreff-source")
    : addRezzedCorpIceForTest(state, mirrors, "r1", "mirrors-installed");
  if (temporary) addRezzedCorpRootForTest(state, 570, "r1", "mirrors-dreff");
  const trace = addRezzedCorpIceForTest(state, traceTarget, "rd", "mirrors-trace");
  const traceTwin = addRezzedCorpIceForTest(state, traceTarget, "hq", "mirrors-trace-twin");
  const wall = addRezzedCorpIceForTest(state, wallTarget, "archives", "mirrors-wall");
  const arena = addRezzedCorpIceForTest(state, 1311, "r2", "mirrors-target-arena");
  const hidden = addRezzedCorpIceForTest(state, 450, "rd", "mirrors-hidden");
  Object.assign(state.cardInstances[hidden]!, { rezzed: false, faceup: false });
  state.corp.credits = credits;
  state.runner.credits = 20;
  if (setup) state = setup(state);
  const approach = apply(state, "runner", (a) => a.type === "start_run" && a.payload?.serverId === "r1");
  const offered = temporary
    ? applyChoice(approach, "corp", approach.pendingChoice!.options.find((o) => o.value === source)!.id)
    : approach;
  return { state, approach, offered, source, trace, traceTwin, wall, arena, hidden };
}
