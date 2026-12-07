import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type ServerId,
} from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
  choose,
  assertReplay,
} from "../repair-reactive-group/fixture";
export { apply, offer, choose, assertReplay };
export const IDENTIFICATION = 725;
export function fixture(
  credits = 2,
  copies = 1,
  fort: ServerId = "rd",
  prevention = false,
  rezzed = true,
  preventionId = 678,
  preventionQuantity = 1,
) {
  let state = createGameAfterSetup({
    seed: "identification-please",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: IDENTIFICATION, quantity: 3 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: preventionId, quantity: preventionQuantity },
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.corp.clicks = 10;
  state.runner.credits = 30;
  const sources: string[] = [];
  let serverId = fort;
  for (let n = 0; n < copies; n++) {
    const id = [...state.corp.hq, ...state.corp.rd].find(
      (id) => state.cardInstances[id]!.definitionId === IDENTIFICATION,
    );
    if (!id) throw Error("unused source missing");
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
    const installed = state.cardInstances[id]!;
    const zone = installed.zone;
    if (zone.zone !== "serverRoot") throw Error("root required");
    serverId = zone.serverId;
    if (rezzed)
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "rez_card" && a.source === id),
      );
    sources.push(id);
  }
  state = toRunnerTurnFromCorpMain(state);
  if (prevention) {
    const id = moveRunnerCardToGrip(state, preventionId);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  state.runner.credits = credits;
  return {
    state,
    serverId: serverId as Exclude<ServerId, "new_remote">,
    sources,
  };
}
export function run(f: ReturnType<typeof fixture>, serverId = f.serverId) {
  let state = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === serverId,
    ),
  );
  return toSuccess(state);
}
export function toSuccess(state: GameState) {
  for (
    let n = 0;
    n < 12 && state.run && !state.pendingChoice && !state.run.breach;
    n++
  )
    state = apply(
      state,
      offer(
        state,
        state.activeSide,
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      ),
    );
  return state;
}
export function finishRun(state: GameState) {
  for (let n = 0; n < 25 && state.run; n++) {
    const action = getLegalActions(state, state.activeSide).find((a) =>
      [
        "continue_run",
        "decline_rez",
        "access_card",
        "decline_trash",
        "steal_agenda",
      ].includes(a.type),
    );
    if (!action) throw Error("finish action missing");
    state = apply(state, action);
  }
  if (state.run) throw Error("run unfinished");
  return state;
}
