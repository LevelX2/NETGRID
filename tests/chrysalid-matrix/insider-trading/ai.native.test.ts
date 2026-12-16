import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { apply, assertReplay, ready, runnerDeck } from "./fixture";

it("projects all three live payout offers as exact twelve-credit Runner funding routes", () => {
  const f = ready({ pay: true, defended: true });
  const input = buildAiDecisionInput(f.runner, "runner", {
    difficulty: "hard",
    decisionId: "cm-r030-native-score-payout",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const actualOffers = input.legalActions.filter(
    (a) => a.type === "play_event" && f.cards.includes(a.source),
  );
  expect(actualOffers).toHaveLength(3);
  for (const a of actualOffers) expect(a.payload?.gainCreditsAmount).toBe(12);
  const ai = chooseAiAction(input);
  expect(ai.fallbackUsed).toBe(false);
  expect(
    input.legalActions.some((action) => action.actionId === ai.actionId),
  ).toBe(true);
  // The controller may choose a higher-priority plan; the payout still enters
  // its candidates as an exact, current source-bound liquid-credit gain.
  const candidates = buildActionSemanticCandidates({
    legalActions: actualOffers,
  });
  for (const candidate of candidates) {
    expect(candidate.economyProjection).toMatchObject({
      source: "legal_action_payload",
      confidence: "high",
      netLiquidCreditGain: 12,
    });
  }
  const after = apply(f.runner, actualOffers[0]!);
  expect(after.runner.credits).toBe(12);
  assertReplay(f.before, after);
});
