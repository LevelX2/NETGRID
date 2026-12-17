import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, finishRun, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r035-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1072, quantity: 1 }],
};
export function scenario() {
  let state = createGameAfterSetup({
    seed: "cm-r035",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1001, 449, 435, 491, 462, 455, 450, 448].map((id) => ({
          id,
          quantity: 1,
        })),
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const root = putCorpRootInRemote(state, 1001);
  for (const id of ["r2", "r3", "r4"] as const)
    state.corp.servers.push({
      id,
      kind: "remote",
      label: id,
      ice: [],
      root: [],
    });
  const ice = putCorpIceOnServer(state, "r1", 449);
  const other = putCorpIceOnServer(state, "rd", 435);
  putCorpIceOnServer(state, "r2", 491);
  putCorpIceOnServer(state, "r3", 462);
  putCorpIceOnServer(state, "r4", 455);
  putCorpIceOnServer(state, "hq", 450);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 12;
  const source = moveRunnerCardToGrip(state, 1072);
  return { state, source, root, ice, other };
}
export function archives(s: GameState) {
  return finishRun(
    apply(
      s,
      offer(
        s,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "archives",
      ),
    ),
  );
}
export function play(s: GameState, source: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "play_event" && a.source === source),
  );
}
export function opened() {
  const f = scenario();
  const success = archives(f.state);
  return { ...f, success, opened: play(success, f.source) };
}
export function choose(s: GameState, selectedOptionIds: string[]) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds },
  );
}
export function hasPlay(s: GameState, source: string) {
  return getLegalActions(s, "runner").some(
    (a) => a.type === "play_event" && a.source === source,
  );
}
