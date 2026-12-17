import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerHardwareForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  choose,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  choose,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "jukebox-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[27, 446].map((id) => ({ id, quantity: 1 })),
  ],
};
export const jukeboxRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "jukebox-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[1052, 273, 257, 226, 270, 1039].map((id) => ({ id, quantity: 1 })),
  ],
};

export function jukeboxFixture(
  installed = true,
  withDamageSource = false,
  rezzedShock = false,
) {
  let state = createGameAfterSetup({
    seed: "cm-r015-native",
    corpDeck,
    runnerDeck: jukeboxRunnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.runner.credits = 25;
  state.corp.credits = 15;
  const host = installed
    ? installRunnerHardwareForTest(state, 1052)
    : moveRunnerCardToGrip(state, 1052);
  const shield = moveRunnerCardToGrip(state, 273);
  const filter = moveRunnerCardToGrip(state, 257);
  const breaker = moveRunnerCardToGrip(state, 226);
  const seeya = moveRunnerCardToGrip(state, 270);
  if (withDamageSource) {
    const ice = putCorpIceOnServer(state, "hq", 446);
    Object.assign(state.cardInstances[ice]!, { rezzed: true, faceup: true });
  }
  const shock = putCorpRootInRemote(state, 27);
  if (rezzedShock)
    Object.assign(state.cardInstances[shock]!, { rezzed: true, faceup: true });
  state = toRunnerTurnFromCorpMain(state);
  return { state, host, shield, filter, breaker, seeya };
}

export function pile(state: GameState, host: string, ...cards: string[]) {
  for (const card of cards)
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) =>
          a.type === "install_card" &&
          a.source === card &&
          a.payload?.hostOnCardId === host &&
          a.payload?.orderedProgramHostInstall === true,
      ),
    );
  return state;
}

export function nextRunnerTurn(state: GameState, retain?: string) {
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  const discard = () => {
    while (state.pendingChoice?.source === "discard_phase")
      state = choose(
        state,
        (state.pendingChoice.options.find((item) => item.value !== retain) ??
          state.pendingChoice.options[0])!.id,
      );
  };
  discard();
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "end_turn"),
  );
  discard();
  return state;
}

export function accessShock(state: GameState) {
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  for (let i = 0; i < 30 && state.run; i++) {
    if (state.pendingChoice) {
      const o = state.pendingChoice.options.find((item) => item.id !== "pass");
      if (o) state = choose(state, o.id);
      else throw Error("jukebox_shock_prevention_missing");
      continue;
    }
    const actions = getLegalActions(state, state.activeSide);
    const a = [
      "access_card",
      "decline_rez",
      "continue_run",
      "decline_trash",
    ].flatMap((t) => actions.filter((a) => a.type === t))[0];
    if (!a) break;
    state = apply(state, a);
  }
  return state;
}
