import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  toRunnerTurn,
  scoreRunnerAgendaForTest,
  putCorpRootInRemote,
  setCardCounterForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { icepick } from "../icepick-prototype/fixture";

export const toolkit = 1190;
export const toolkitRunnerDeck = [
  ...ONR_V1_RUNNER_DECK.cards,
  { id: icepick, quantity: 2 },
  { id: toolkit, quantity: 1 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));

export function toolkitFixture({
  credits = 7,
  pressure = false,
  autoRepair = true,
}: { credits?: number; pressure?: boolean; autoRepair?: boolean } = {}) {
  const matchId = `rip-toolkit-${credits}-${pressure}-${autoRepair}`;
  const state = toRunnerTurn(
    createGameAfterSetup({
      matchId,
      seed: matchId,
      agendaPointsToWin: 7,
      corpDeck: ONR_V1_CORP_DECK,
      runnerDeck: ONR_V1_RUNNER_DECK,
    }),
  );
  state.runner.credits = credits;
  state.corp.credits = 0;
  const source = addInstalledRunnerProgramForTest(state, toolkit, "toolkit");
  const first = addInstalledRunnerProgramForTest(
    state,
    icepick,
    "breaker-first",
  );
  const second = addInstalledRunnerProgramForTest(
    state,
    icepick,
    "breaker-second",
  );
  const nonBreaker = addInstalledRunnerProgramForTest(state, 276, "nonbreaker");
  state.runner.memoryUsed = 4;
  state.cardInstances[second]!.strengthModifier = -1;
  if (autoRepair) {
    setCardCounterForTest(state, first, "rip", 2);
    setCardCounterForTest(state, nonBreaker, "rip", 1);
  }
  let agenda: ReturnType<typeof putCorpRootInRemote> | undefined;
  if (pressure) {
    for (const id of [599, 617])
      addCorpCardToHqForTest(state, id, `scored-${id}`);
    scoreRunnerAgendaForTest(state, 599);
    scoreRunnerAgendaForTest(state, 617);
    addCorpCardToHqForTest(state, 599, "agenda");
    agenda = putCorpRootInRemote(state, 599);
    state.cardInstances[agenda]!.faceup = true;
    state.cardInstances[agenda]!.advancementCounters = 3;
    addRezzedCorpIceForTest(state, 1133, "r1", "padlock");
  }
  return { state, source, first, second, nonBreaker, agenda };
}
