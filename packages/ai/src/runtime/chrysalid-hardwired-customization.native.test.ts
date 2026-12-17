import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  hardwiredFixture,
  offer,
  runnerDeck,
} from "../../../../tests/chrysalid-matrix/hardwired-customization/fixture";
function decide(f: ReturnType<typeof hardwiredFixture>) {
  const input = buildAiDecisionInput(f.state, "runner", {
    decisionId: f.state.matchId + "-mandatory-run",
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: runnerDeck.id,
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const selected = chooseAiAction(input);
  expect(selected.fallbackUsed).toBe(false);
  const action = offer(
    f.state,
    "runner",
    (a) => a.actionId === selected.actionId,
  );
  return { action, next: apply(f.state, action, selected.selectedChoices) };
}
it("spends the native compulsory run capacity on an unobstructed central, and normally ends the same empty-click turn without the card", () => {
  const f = hardwiredFixture();
  const yes = decide(f);
  expect(yes.action.payload).toMatchObject({
    mandatoryRunOnlyAction: true,
    serverId: "hq",
  });
  expect(yes.next.runner.clicks).toBe(0);
  expect(
    yes.next.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn,
  ).toContain(f.source);
  const control = hardwiredFixture({ installed: false });
  expect(decide(control).action.type).toBe("end_turn");
});
