import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  putCorpIceOnServer,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, offer } from "../modal-ice/fixture";

export function liquidityCorpMain(
  ice: 658 | 659 = 659,
  copies = 1,
  firm = false,
) {
  let state = createGameAfterSetup({
    seed: `liquidity-${ice}-${copies}-${firm}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 638, quantity: 3 },
        { id: 658, quantity: 2 },
        { id: 659, quantity: 2 },
        { id: 674, quantity: 1 },
        { id: 541, quantity: 1 },
        { id: 671, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter((card) => card.id !== 660),
        { id: 660, quantity: 1 },
      ],
    },
    traceRulesProfile: "modern_open",
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 50;
  const source = putCorpIceOnServer(state, "rd", ice);
  const agendas = Array.from({ length: copies }, () =>
    scoreCorpAgendaForTest(state, 638),
  );
  const firmId = firm ? putCorpRootInRemote(state, 541) : undefined;
  if (firmId) {
    state.cardInstances[firmId]!.rezzed = true;
    state.cardInstances[firmId]!.faceup = true;
  }
  return { state, source, agendas, firmId };
}

export function liquidityEncounter(
  ice: 658 | 659 = 659,
  copies = 1,
  firm = false,
) {
  let { state, source, agendas, firmId } = liquidityCorpMain(ice, copies, firm);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 2;
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === source),
  );
  state = enterEncounterFromMovementWindow(state);
  return { state, source, agendas, firmId };
}
