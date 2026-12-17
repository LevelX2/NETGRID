import { expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { apply, assertReplay, offers, ready, runnerDeck } from "./fixture";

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

it("publishes both R030 planning signals without promising a fixed or unconditional payout", () => {
  const hint = AI_HINTS_BY_CARD.get(1067)!;
  const signals = hint.functionSignals ?? [];
  for (const signal of [
    "economy.runner_credit_burst",
    "condition.corp_scored_asset_agenda_last_turn",
  ])
    expect(signals.filter((value) => value === signal)).toHaveLength(1);
  expect(hint.conditions).toContainEqual({
    kind: "requires_corp_scored_asset_agenda_last_turn",
  });
  const payouts = hint.effects?.filter(
    (effect) => effect.target === "economy.burst_credit",
  );
  expect(payouts).toEqual([
    {
      kind: "economy",
      scope: "runner",
      timing: "action",
      resource: "credits",
      target: "economy.burst_credit",
      amountKind: "dynamic",
      finite: true,
    },
  ]);
  const nonAsset = ready({ asset: false, pay: true, defended: true });
  expect(offers(nonAsset.runner, nonAsset.cards)).toEqual([]);
});
