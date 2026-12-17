import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { resetStrategicIntentMemory } from "../strategic-intent-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import type { GameState, Side } from "@netgrid/shared";
import {
  apply,
  assertReplay,
  corpDeck,
  counterTag,
  netPacket,
  runnerDeck,
} from "../../../../tests/chrysalid-matrix/tenebrum-sidecar/fixture";

beforeEach(() => {
  resetResidentPlanPortfolioMemory();
  resetStrategicIntentMemory();
});

function decide(state: GameState, side: Side) {
  const deck = side === "corp" ? corpDeck : runnerDeck;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
    decisionId: `sidecar:${state.matchId}:${state.stateVersion}:${side}`,
  });
  const result = chooseAiAction(input);
  expect(result.fallbackUsed).toBe(false);
  const a = input.legalActions.find(
    ({ actionId }) => actionId === result.actionId,
  );
  expect(a).toBeDefined();
  return {
    input,
    state: apply(state, a!, result.selectedChoices),
    selected: Array.isArray(result.selectedChoices?.selectedOptionIds)
      ? result.selectedChoices.selectedOptionIds[0]
      : undefined,
  };
}

it.each([
  { credits: 5, payoff: true, bought: 1 },
  { credits: 4, payoff: true, bought: 0 },
  { credits: 5, payoff: false, bought: 0 },
])(
  "Corp buys through only with a funded payoff: $credits credits, payoff $payoff",
  ({ credits, payoff, bought }) => {
    const f = counterTag({ credits, payoff });
    const result = decide(f.state, "corp");
    expect(result.selected).toBe(`buy_through_${bought}`);
    expect(result.state.runner.tags).toBe(bought);
    expect(result.state.corp.credits).toBe(credits - bought);
    assertReplay(f.initial, result.state);
  },
);

it("uses the complete two-point net-prevention quote and pays a legal Connection, retaining the stronger economy resource", () => {
  const f = netPacket();
  const result = decide(f.state, "runner");
  const option = result.input.playerView.pendingChoice?.options.find(
    (o) => o.id === result.selected,
  );
  expect(option?.runnerPreventionQuote).toMatchObject({
    complete: true,
    preventedAmount: 2,
    creditCost: 0,
    packetAmount: 2,
  });
  expect(result.state.runner.grip).toHaveLength(f.state.runner.grip.length);
  expect(result.state.cardInstances[f.sidecar]!.tapped).toBe(true);
  expect(result.state.runner.heap).toContain(f.first);
  expect(result.state.runner.rig.resources).toContain(f.second);
  const hint = AI_HINTS_BY_CARD.get(1054)!;
  expect(hint.functionSignals).toEqual(
    expect.arrayContaining([
      "defense.tag_prevention",
      "defense.net_damage_prevention",
    ]),
  );
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "global_modifier",
        target: "bypass_automatic_avoidance_per_tag",
        amount: 1,
      }),
    ]),
  );
});

it("takes a cheap nonlethal point instead of burning a Connection and tapping the Deck", () => {
  const f = netPacket({ damage: 1 });
  const result = decide(f.state, "runner");
  expect(result.selected).toBe("pass");
  expect(result.state.runner.grip).toHaveLength(f.state.runner.grip.length - 1);
  expect(result.state.cardInstances[f.sidecar]!.tapped ?? false).toBe(false);
  expect(result.state.runner.rig.resources).toContain(f.first);
});
