import {
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  scoreCorpAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, offer, choose, openModes } from "../modal-ice/fixture";
export { apply, offer, choose, openModes };
export const HOURGLASS = 705;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "hourglass-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards.filter((c) => ![638, 541].includes(c.id)),
    { id: HOURGLASS, quantity: 1 },
    { id: 638, quantity: 1 },
    { id: 541, quantity: 1 },
    { id: 450, quantity: 1 },
  ],
};
export function fixture(
  clicks = 3,
  options: {
    breaker?: boolean | 1184 | 1220;
    server?: "hq" | "rd";
    runnerCredits?: number;
    innerIce?: boolean;
    reward?: boolean;
    investment?: boolean;
  } = {},
) {
  const server = options.server ?? "hq";
  const breakerId = typeof options.breaker === "number" ? options.breaker : 629;
  let state = createGameAfterSetup({
    seed: "hourglass-native",
    corpDeck,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: breakerId, quantity: 1 },
      ],
    },
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 30;
  if (options.reward) scoreCorpAgendaForTest(state, 638);
  if (options.investment) {
    const firm = moveCorpCardToHq(state, 541);
    state = apply(
      state,
      offer(
        state,
        "corp",
        "install_card",
        (a) => a.source === firm && a.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", "rez_card", (a) => a.source === firm),
    );
  }
  if (options.innerIce) {
    const inner = putCorpIceOnServer(state, server, 450);
    Object.assign(state.cardInstances[inner]!, { rezzed: true, faceup: true });
  }
  const source = moveCorpCardToHq(state, HOURGLASS);
  const beforeInstall = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) => a.source === source && a.payload?.serverId === server,
    ),
  );
  const installed = structuredClone(state);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = options.runnerCredits ?? 20;
  if (options.breaker) {
    const breaker = moveRunnerCardToGrip(state, breakerId);
    state = apply(
      state,
      offer(state, "runner", "install_card", (a) => a.source === breaker),
    );
  }
  state.runner.clicks = clicks + 1;
  const before = structuredClone(state);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === server),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === source),
  );
  state = enterEncounterFromMovementWindow(state);
  return { beforeInstall, installed, before, state, source };
}
export function assertReplay(before: GameState, after: GameState) {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok || hashState(replay.state) !== hashState(after))
    throw Error("hourglass_replay_mismatch");
}
export function repairTurn(state: GameState) {
  state = apply(state, offer(state, "runner", "end_turn"));
  if (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    state = apply(state, offer(state, "runner", "resolve_choice"), {
      choiceId: choice.choiceId,
      selectedOptionIds: choice.options
        .slice(0, choice.minSelections)
        .map((o) => o.id),
    });
  }
  return apply(state, offer(state, "corp", "mandatory_draw"));
}
