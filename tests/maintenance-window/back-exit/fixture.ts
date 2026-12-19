import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
  chooseCards,
  assertReplay,
} from "../repair-reactive-group/fixture";
export { apply, offer, chooseCards, assertReplay };
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "back-exit-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 700, quantity: 2 },
    { id: 117, quantity: 1 },
    { id: 527, quantity: 1 },
    { id: 57, quantity: 1 },
    { id: 599, quantity: 2 },
    { id: 674, quantity: 1 },
    { id: 675, quantity: 1 },
    { id: 638, quantity: 1 },
    { id: 541, quantity: 1 },
  ],
};
export function fixture(
  targetDefinitionId = 599,
  rezzed = false,
  copies = 1,
  runnerCardDefinitions: readonly number[] = [],
) {
  let state = createGameAfterSetup({
    seed: "back-exit-native",
    corpDeck,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...runnerCardDefinitions.map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.runner.credits = 30;
  state.corp.clicks = 10; // Explicit fixture setup budget, before the replay fragment.
  const target = moveCorpCardToHq(state, targetDefinitionId);
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === target &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const zone = state.cardInstances[target]!.zone;
  if (zone.zone !== "serverRoot") throw Error("root fixture required");
  const serverId = zone.serverId;
  if (rezzed)
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "rez_card" && a.source === target),
    );
  if (targetDefinitionId === 599) {
    for (let i = 0; i < 2; i++)
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) => a.type === "advance_card" && a.source === target,
        ),
      );
  }
  const sources: string[] = [];
  for (let i = 0; i < copies; i++) {
    const id = [...state.corp.hq, ...state.corp.rd].find(
      (candidate) => state.cardInstances[candidate]!.definitionId === 700,
    );
    if (!id) throw Error("unused Back Exit fixture copy missing");
    state.corp.hq = state.corp.hq.filter((x) => x !== id);
    state.corp.rd = state.corp.rd.filter((x) => x !== id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === serverId,
      ),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "rez_card" && a.source === id),
    );
    sources.push(id);
  }
  state = toRunnerTurnFromCorpMain(state);
  return { state, target, sources, serverId };
}
export function finishRun(state: ReturnType<typeof fixture>["state"]) {
  for (let i = 0; i < 20 && state.run; i++) {
    state = apply(
      state,
      offer(state, state.activeSide, (a) =>
        [
          "access_card",
          "decline_trash",
          "continue_run",
          "decline_rez",
        ].includes(a.type),
      ),
    );
  }
  if (state.run) throw Error("fixture run did not finish");
  return state;
}
export function run(f: ReturnType<typeof fixture>) {
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.serverId,
    ),
  );
  for (let i = 0; i < 6 && !state.pendingChoice && !state.run?.breach; i++) {
    const next = getLegalActions(state, state.activeSide).find(
      (a) => a.type === "decline_rez" || a.type === "continue_run",
    );
    if (!next) throw Error("unprotected fixture run continuation missing");
    state = apply(state, next);
  }
  return state;
}
