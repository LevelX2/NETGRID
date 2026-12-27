import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-540-r1-g38-d98-defense-disposition.json";
import engineActions from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-540-r1-g38-d98-engine-legal-actions.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { applyAction, createGameAfterSetup } from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import {
  emptyRunnerGripForTest,
  installRunnerHardwareForTest,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it("uses the captured Prep-only credit pool for an otherwise unaffordable tag-clear event", () => {
  assertReplayFacts(checkpoint.validation);
  const { input, runtime } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  const actions = input.legalActions.map((action) => {
    const captured = engineActions.find((a) => a.actionId === action.actionId)!;
    expect(captured.expiresAtStateVersion).toBe(input.playerView.stateVersion);
    expect(captured.costs).toEqual(action.costs);
    const current = structuredClone(action);
    if (captured.payload === undefined) delete current.payload;
    else
      current.payload = structuredClone(captured.payload) as NonNullable<
        typeof current.payload
      >;
    return current;
  });
  Object.assign(
    input,
    buildAiDecisionInputDto({
      ...input,
      legalActions: actions,
      playerView: { ...input.playerView, legalActions: actions },
    }),
  );
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  expect(input.playerView.own).toMatchObject({
    credits: 1,
    clicks: 4,
    tags: 4,
  });
  const action = input.legalActions.find(
    (a) => a.payload?.cardImplementationEffectKind === "remove_tags",
  )!;
  expect(action.costs).toContainEqual({ credits: 2, clicks: 2 });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(decision.actionId).toBe(action.actionId);
  const selected = input.legalActions.find(
    (offer) => offer.actionId === decision.actionId,
  )!;
  expect(selected).toBeDefined();
  const prepPool = input.playerView.own.rig!.find(
    (card) => card.definitionId === 56,
  )!;
  expect(prepPool.counterDisplays).toContainEqual(
    expect.objectContaining({
      amount: 1,
      creditPool: expect.objectContaining({ uses: ["play_events"] }),
    }),
  );
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: input.playerView.stateVersion,
  });
});

it.each([0, 1])(
  "quotes and spends the native Prep pool exactly once: %i bit",
  (bits) => {
    resetResidentPlanPortfolioMemory();
    const runnerDeck = {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      id: "current-tag-clear-prep-pool",
      cards: [
        { id: 44, quantity: 1 },
        { id: 56, quantity: 1 },
        ...ORIGINALSET_DEFAULT_DECKS.runner.cards.filter(
          (card) => ![44, 56].includes(card.id),
        ),
      ],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "current-tag-clear-prep-pool",
        runnerDeck,
      }),
    );
    emptyRunnerGripForTest(state);
    const event = moveRunnerCardToGrip(state, 44);
    const hardware = installRunnerHardwareForTest(state, 56);
    state.cardInstances[hardware]!.counters = { bit: bits };
    state.runner.credits = 1;
    state.runner.clicks = 4;
    state.runner.tags = 4;
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const offer = input.legalActions.find(
      (action) => action.type === "play_event" && action.source === event,
    );
    expect(offer !== undefined).toBe(bits === 1);
    if (!offer) return;
    expect(offer.costs).toEqual([{ clicks: 2, credits: 2 }]);
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(offer.actionId);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw new Error(applied.error.message);
    state = applied.state;
    expect(state.runner.credits).toBe(0);
    expect(state.cardInstances[hardware]!.counters?.bit).toBeUndefined();
    expect(state.runner.tags).toBe(2);
    expect(state.runner.grip).toHaveLength(3);
  },
);
