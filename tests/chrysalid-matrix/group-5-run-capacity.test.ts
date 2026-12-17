import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../packages/engine/src/index";
import {
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  aubrey,
  aubreyCorpDeck,
  aubreyRunnerDeck,
  driveAubreyRun,
} from "./aubrey-apprentice-cowboy/fixture";
import { apply, hardwired, offer } from "./hardwired-customization/fixture";

it("spends the mandatory single run before opening the two-run closing window", () => {
  let state = createGameAfterSetup({
    seed: "cm-group5-run-capacity",
    matchId: "cm-group5-run-capacity",
    corpDeck: aubreyCorpDeck,
    runnerDeck: {
      ...aubreyRunnerDeck,
      cards: [...aubreyRunnerDeck.cards, { id: hardwired, quantity: 1 }],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const mandatorySource = installRunnerHardwareForTest(state, hardwired);
  const endTurnSource = installRunnerResourceForTest(state, aubrey);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.clicks = 0;
  state.runner.credits = 6;
  expect(
    getLegalActions(state, "runner").some((act) => act.type === "end_turn"),
  ).toBe(false);
  const mandatory = offer(
    state,
    "runner",
    (act) =>
      act.source === mandatorySource &&
      act.payload?.mandatoryRunOnlyAction === true &&
      act.payload?.serverId === "archives",
  );
  state = driveAubreyRun(apply(state, mandatory), true);
  expect(state.run).toBeUndefined();
  expect(state.runner.clicks).toBe(0);
  expect(
    getLegalActions(state, "runner").some(
      (act) =>
        act.source === endTurnSource &&
        act.payload?.runnerEndRunPairAction === "begin",
    ),
  ).toBe(true);
});
