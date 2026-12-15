import { applyAction, getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  wordFixture,
  wordRunnerDeck,
} from "../../../../../tests/cards/word-on-the-street/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
const input = (state: ReturnType<typeof wordFixture>["state"]) =>
  buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "rip-word-native",
      side: "runner",
      cards: wordRunnerDeck,
    },
  });
function play(
  state: ReturnType<typeof wordFixture>["state"],
  actionId: string,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `native-word-${state.stateVersion}-${actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
it("takes three actual useful hidden candidates rather than the strongest two-card alternative", () => {
  const f = wordFixture();
  const init = chooseAiAction(input(f.state));
  expect(init).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    getLegalActions(f.state, "runner").find((a) => a.actionId === init.actionId)
      ?.source,
  ).toBe(f.source);
  const offered = play(f.state, init.actionId!);
  const ai = chooseAiAction(input(offered));
  expect(ai).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(ai.selectedChoices?.selectedOptionIds).toHaveLength(3);
  const chosen = play(offered, ai.actionId!, ai.selectedChoices);
  const alternative = play(offered, ai.actionId!, {
    choiceId: offered.pendingChoice!.choiceId,
    selectedOptionIds: (
      ai.selectedChoices?.selectedOptionIds as string[]
    ).slice(0, 2),
  });
  const candidates = (s: typeof f.state) =>
    s.runner.grip.filter((id) => f.targets.includes(id));
  expect(candidates(chosen)).toHaveLength(3);
  expect(candidates(alternative)).toHaveLength(2);
  expect(chosen.runner.credits).toBe(alternative.runner.credits);
});
