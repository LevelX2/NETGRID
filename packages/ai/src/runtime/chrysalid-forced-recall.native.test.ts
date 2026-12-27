import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  chosenProgram,
  corpDeck,
  forcedRecallFixture,
  offer,
} from "../../../../tests/chrysalid-matrix/forced-recall/fixture";

function decide(f: ReturnType<typeof forcedRecallFixture>) {
  const input = buildAiDecisionInput(f.state, "corp", {
    decisionId: f.state.matchId + "-native-choice",
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const result = chooseAiAction(input);
  expect(result.fallbackUsed).toBe(false);
  return {
    action: offer(f.state, "corp", (a) => a.actionId === result.actionId),
    result,
  };
}

it("natively recalls a valuable duplicate breaker but keeps the money if it cannot afford both copies", () => {
  const enough = forcedRecallFixture({ credits: 10 });
  const rich = decide(enough);
  expect(rich.action.payload?.runnerTitleRecallTargetDefinitionId).toBe(
    chosenProgram,
  );
  expect(
    rich.result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.punish_campaign");
  const returned = apply(
    enough.state,
    rich.action,
    rich.result.selectedChoices,
  );
  expect(returned.runner.grip).toEqual(
    expect.arrayContaining(enough.installed),
  );
  expect(returned.corp.credits).toBe(3);
  assertReplay(enough.state, returned);
  const short = forcedRecallFixture({ credits: 6 });
  const alternative = decide(short);
  expect(alternative.action.payload?.runnerTitleRecall).not.toBe(true);
  const after = apply(
    short.state,
    alternative.action,
    alternative.result.selectedChoices,
  );
  expect([...after.runner.rig.programs].sort()).toEqual(
    [...short.installed].sort(),
  );
  assertReplay(short.state, after);
});
