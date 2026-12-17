import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerResourceForTest,
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
  putCorpIceCopyOnServer,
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

export const aubrey = 1058;
export const aubreyRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "aubrey-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: aubrey, quantity: 2 }],
};
export const aubreyCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "aubrey-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 544, quantity: 2 },
    { id: 432, quantity: 2 },
    { id: 491, quantity: 3 },
  ],
};

export function aubreyFixture({
  credits = 4,
  clicks = 0,
  installed = true,
  tax = false,
  wall = false,
  interaction = false,
  seed = "aubrey-apprentice-cowboy",
}: {
  credits?: number;
  clicks?: number;
  installed?: boolean;
  tax?: boolean;
  wall?: boolean;
  interaction?: boolean;
  seed?: string;
} = {}) {
  let state = createGameAfterSetup({
    seed,
    matchId: seed,
    corpDeck: aubreyCorpDeck,
    runnerDeck: interaction
      ? {
          ...aubreyRunnerDeck,
          cards: [
            ...aubreyRunnerDeck.cards,
            { id: 1055, quantity: 1 },
            { id: 1073, quantity: 1 },
          ],
        }
      : aubreyRunnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  if (tax) {
    const id = putCorpRootInRemote(state, 544);
    Object.assign(state.cardInstances[id]!, { faceup: true, rezzed: true });
  }
  if (wall) {
    const id = putCorpIceCopyOnServer(state, "rd", 491);
    Object.assign(state.cardInstances[id]!, { faceup: true, rezzed: true });
  }
  const source = installed
    ? installRunnerResourceForTest(state, aubrey)
    : moveRunnerCardCopyToGrip(state, aubrey);
  state = toRunnerTurnFromCorpMain(state);
  // Make successful Archives runs deterministic, but keep the other centrals stocked.
  for (const id of state.corp.archives.splice(0)) {
    state.corp.rd.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  }
  state.runner.credits = credits;
  state.runner.clicks = clicks;
  return { state, source };
}

export function aubreyActivate(f: ReturnType<typeof aubreyFixture>) {
  return apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) =>
        a.source === f.source && a.payload?.runnerEndRunPairAction === "begin",
    ),
  );
}

export function aubreyLaunch(s: GameState, server = "archives") {
  return apply(
    s,
    offer(
      s,
      "runner",
      (a) =>
        a.type === "start_run" &&
        a.payload?.runnerEndRunPairAction === "run" &&
        a.payload?.serverId === server,
    ),
  );
}

export function driveAubreyRun(state: GameState, successful = true) {
  let s = state;
  for (let i = 0; i < 36 && s.run && !s.winner; i++) {
    const options = getLegalActions(s, s.activeSide);
    if (s.pendingChoice)
      throw Error(`unhandled Aubrey run choice ${s.pendingChoice.source}`);
    const step =
      (!successful && options.find((a) => a.type === "jack_out")) ||
      options.find((a) =>
        [
          "access_card",
          "decline_trash",
          "decline_steal",
          "steal_agenda",
        ].includes(a.type),
      ) ||
      options.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    if (!step)
      throw Error(
        `Aubrey run step missing: ${s.timingPoint} ${options.map((a) => a.type).join(",")}`,
      );
    s = apply(s, step);
  }
  if (s.run && !s.winner) throw Error("Aubrey test run did not finish");
  return s;
}

export function toNextAubreyTurn(s: GameState) {
  let state = s;
  for (
    let i = 0;
    i < 20 && state.timingPoint !== "runner_action.main" && !state.winner;
    i++
  ) {
    const side = state.activeSide;
    const c = state.pendingChoice;
    if (c) {
      if (c.source === "discard_phase") {
        const ids = c.options
          .filter((o) => o.selectable !== false)
          .slice(0, c.minSelections)
          .map((o) => o.id);
        state = apply(
          state,
          offer(state, side, (a) => a.type === "resolve_choice"),
          { choiceId: c.choiceId, selectedOptionIds: ids },
        );
      } else {
        const next = c.options.find((o) => o.selectable !== false);
        if (!next)
          throw Error("Aubrey fixture cannot choose turn continuation");
        state = choose(state, next.id);
      }
    } else {
      state = apply(
        state,
        offer(
          state,
          side,
          (a) => a.type === "mandatory_draw" || a.type === "end_turn",
        ),
      );
    }
  }
  return state;
}
