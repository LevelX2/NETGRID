import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  apply,
  putCorpRootInRemote,
  installRunnerProgramForTest,
  setCardCounterForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

export function patternDevelopmentSetup(withBreakers: boolean) {
  let state = createGameAfterSetup({
    seed: "rip-pattern-development-access",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1107, quantity: 2 }],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 226, quantity: 1 },
        { id: 248, quantity: 1 },
        { id: 144, quantity: 1 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  const copies = Object.values(state.cardInstances).filter(
    (c) => c.definitionId === 1107,
  );
  for (const card of copies) {
    removeFromAllZones(state, card.instanceId);
    state.corp.rd.unshift(card.instanceId);
    card.zone = { side: "corp", zone: "rd" };
    card.faceup = false;
  }
  const nonBreaker = installRunnerProgramForTest(state, 144);
  const breakers = withBreakers
    ? [
        installRunnerProgramForTest(state, 226),
        installRunnerProgramForTest(state, 248),
      ]
    : [];
  if (breakers[0]) setCardCounterForTest(state, breakers[0], "rip", 1);
  return { state, breakers, nonBreaker };
}

export function startRdAccess(state: GameState, server = "rd") {
  let next = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  for (let n = 0; n < 8; n++) {
    const actions = getLegalActions(next, next.activeSide);
    const access = actions.find((a) => a.type === "access_card");
    if (access)
      return apply(next, access.side, (a) => a.actionId === access.actionId);
    const progress = actions.find(
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
    if (!progress) break;
    next = apply(next, progress.side, (a) => a.actionId === progress.actionId);
  }
  throw Error("R&D access not reached");
}

export function simonGravesSetup(rezzed: boolean) {
  let state = createGameAfterSetup({
    seed: "rip-simon-graves-access",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 226, quantity: 1 }],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1177, quantity: 1 }],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const source = putCorpRootInRemote(state, 1177);
  state.corp.credits = 7;
  if (rezzed)
    state = apply(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === source,
    );
  state = toRunnerTurnFromCorpMain(state);
  const breaker = installRunnerProgramForTest(state, 226);
  return { state, breaker, source };
}
