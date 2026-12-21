import { printedPlay } from "../../test-fixtures/printed-card.test-support";
import { buildAiDecisionInputDto } from "../../input-dto";
import { activatedTagRemovalFixture } from "../../../../engine/src/test-fixtures/activated-tag-removal-fixture";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function fixture(tags: number) {
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    cards: [...ONR_V1_1_2K_RUNNER_DECK.cards, { id: 643, quantity: 3 }],
  };
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: `native-tag-variants:${tags}`,
      runnerDeck,
      corpDeck: ONR_V1_1_2K_CORP_DECK,
    }),
  );
  const source = moveRunnerCardCopyToGrip(state, 643);
  state.runner.tags = tags;
  state.runner.credits = 2;
  state.runner.clicks = 4;
  return { state, source, runnerDeck };
}

it.each([
  { tags: 1, activated: false, removed: 1 },
  { tags: 2, activated: false, removed: 2 },
  { tags: 2, activated: true, removed: 2 },
  { tags: 3, activated: true, removed: 3 },
  { tags: 5, activated: true, removed: 3 },
])(
  "chooses $removed of $tags tags in either offer order (activated=$activated)",
  ({ tags, activated, removed }) => {
    const { state, source, runnerDeck } = activated
      ? activatedTagRemovalFixture(tags)
      : fixture(tags);
    for (const reversed of [false, true]) {
      resetResidentPlanPortfolioMemory();
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: "native-tag-variants",
          side: "runner",
          cards: runnerDeck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      Object.assign(input, buildAiDecisionInputDto(input));
      if (reversed) input.legalActions.reverse();
      const zero = input.legalActions.find(
        (a) =>
          a.source === source && a.payload?.cardImplementationTagAmount === 0,
      )!;
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      const selected = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(selected.source).toBe(source);
      expect(selected.payload?.cardImplementationTagAmount).toBe(removed);
      expect(selected.executionParameters).toEqual({
        removeTagAmount: removed,
      });
      const debug = decision.decisionDebug!.planFirstDecision!;
      expect(
        debug.turnPlanning!.heads.some((h) => h.actionId === zero.actionId),
      ).toBe(false);
      const heads = debug.turnPlanning!.heads.filter(
        (h) => h.semanticActionType === "tag.remove",
      );
      expect(new Set(heads.map((h) => h.candidateId)).size).toBe(heads.length);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: decision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: `native-tag-variant:${reversed}`,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error(JSON.stringify(result.error));
      expect(result.state.runner.tags).toBe(tags - removed);
      expect(result.state.runner.credits).toBe(
        activated ? 0 : state.runner.credits - printedPlay(643),
      );
      expect(result.state.runner.clicks).toBe(state.runner.clicks - 1);
      if (activated) expect(result.state.runner.heap).toContain(source);
      // The next real decision consumes the Engine's applied-action receipt.
      const next = buildAiDecisionInput(result.state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: input.ownDeckSnapshot!,
      });
      expect(next.observedTurnPlanAction?.boundChoices).toContainEqual({
        choiceId: "action_parameter:removeTagAmount",
        role: "route_defining",
        value: { kind: "number", value: removed },
      });
      const continuation = chooseAiAction(next);
      expect(continuation.fallbackUsed || continuation.timeoutUsed).toBe(false);
      const replay = replayEvents(
        state,
        result.state.eventLog.slice(state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(result.state));
    }
  },
);

it("declines the same legal tag-removal card when no tags exist", () => {
  const { state, source, runnerDeck } = fixture(0);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "native-tag-variants",
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  expect(input.legalActions.some((a) => a.source === source)).toBe(true);
  const decision = chooseAiAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.source,
  ).not.toBe(source);
});

it.each(["missing", "shifted", "effect"])(
  "fails closed on %s execution parameter declarations",
  (mode) => {
    const { state, source, runnerDeck } =
      mode === "effect" ? activatedTagRemovalFixture(1) : fixture(1);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "native-tag-parameters",
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const action = input.legalActions.find(
      (a) => a.source === source && a.payload?.removeTagAmount === 1,
    )!;
    if (mode === "missing") delete action.executionParameters;
    else if (mode === "effect") action.payload!.cardImplementationTagAmount = 0;
    else action.executionParameters = { removeTagAmount: 0 };
    expect(() => chooseAiAction(input)).toThrow("engine_quote_contract_failed");
  },
);
