import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";

export const bypassCode = 1196;

export function bypassCodeFixture({
  duplicate = false,
  outerRezzed = false,
  credits = 6,
  noIce = false,
}: {
  duplicate?: boolean;
  outerRezzed?: boolean;
  credits?: number;
  noIce?: boolean;
} = {}) {
  const key = `rip-bypass-code-${duplicate}-${outerRezzed}-${credits}-${noIce}`;
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: key,
      matchId: key,
      runnerDeck: ONR_V1_RUNNER_DECK,
      corpDeck: ONR_V1_CORP_DECK,
      agendaPointsToWin: 7,
    }),
  );
  state.runner.credits = credits;
  state.corp.credits = 12;
  for (const id of [599, 617])
    addCorpCardToHqForTest(state, id, `scored-${id}`);
  scoreRunnerAgendaForTest(state, 599);
  scoreRunnerAgendaForTest(state, 617);
  addCorpCardToHqForTest(state, 599, "bypass-target-agenda");
  const agenda = putCorpRootInRemote(state, 599);
  state.cardInstances[agenda]!.faceup = true;
  state.cardInstances[agenda]!.advancementCounters = 3;
  addCorpCardToHqForTest(state, 491, "bypass-ice");
  addCorpCardToHqForTest(state, 491, "bypass-second-copy");
  const hqCopy = addCorpCardToHqForTest(state, 491, "bypass-retained-copy");
  const first = noIce ? undefined : putCorpIceOnServer(state, "r1", 491);
  const outer = duplicate ? putCorpIceCopyOnServer(state, "r1", 491) : first;
  if (outerRezzed && outer) {
    state.cardInstances[outer]!.rezzed = true;
    state.cardInstances[outer]!.faceup = true;
  }
  const source = "runner-bypass-code";
  state.runner.grip.push(source);
  state.cardInstances[source] = {
    instanceId: source,
    definitionId: bypassCode,
    faceup: false,
    rezzed: false,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return { state, agenda, first, outer, hqCopy, source };
}
