import {
  applyAction,
  applyRandomizedIceInstallSelection,
  applyRandomizedTraceBidSelection,
  applyRandomizedTurnPlanSelection,
  createGameAfterSetup,
  hashState,
  quoteCorpPunishRoute,
  quoteRandomizedIceInstallSelection,
  quoteRandomizedTraceBidSelection,
  quoteRandomizedTurnPlanSelection,
} from "@netgrid/engine";
import {
  aiVariationKey,
  DEMO_DECKS,
  type GameState,
  type Side,
} from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { assertAiInputIsSideSafe } from "../simulation/side-safe-input";
import { hiddenStateVariants } from "../test-fixtures/hidden-state-variants.test-support";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "./ai-decision-input";
import { releaseAiMatchRuntime } from "./match-runtime-memory";

const MATCH = "hidden-state-match";
const SEED = "sentinel-seed-5f1c9e";
const DECISIONS = 24;
const DECKS = {
  runner: DEMO_DECKS.demo_runner_001,
  corp: DEMO_DECKS.demo_corp_001,
};

function inputFor(state: GameState, side: Side) {
  const deck = DECKS[side];
  return buildAiDecisionInput(state, side, {
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
}

function decide(state: GameState, input: ReturnType<typeof inputFor>) {
  return chooseAiAction(input, {
    quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
    quoteRandomizedIceInstallSelection: (request) =>
      quoteRandomizedIceInstallSelection(state, request),
    quoteRandomizedTurnPlanSelection: (request) =>
      quoteRandomizedTurnPlanSelection(state, request),
    quoteRandomizedTraceBidSelection: (request) =>
      quoteRandomizedTraceBidSelection(state, request),
  });
}

function advance(
  state: GameState,
  side: Side,
  decision: ReturnType<typeof decide>,
): GameState {
  const applied =
    decision.selectionKind === "engine_randomized_ice_install_selection"
      ? applyRandomizedIceInstallSelection(state, decision.engineCommand)
      : decision.selectionKind === "engine_randomized_turn_plan_selection"
        ? applyRandomizedTurnPlanSelection(state, decision.engineCommand)
        : decision.selectionKind === "engine_randomized_trace_bid_selection"
          ? applyRandomizedTraceBidSelection(state, decision.engineCommand)
          : applyAction(state, {
              matchId: state.matchId,
              side,
              actionId: decision.actionId,
              clientKnownStateVersion: state.stateVersion,
              ...(decision.selectedChoices
                ? { selectedChoices: decision.selectedChoices }
                : {}),
            });
  if (!applied.ok) throw new Error(applied.error.message);
  return applied.state;
}

afterEach(() => releaseAiMatchRuntime(MATCH));

describe("AI input and hidden state", () => {
  it("gives both sides the same input and decision for positions they cannot tell apart", () => {
    let state = createGameAfterSetup({
      matchId: MATCH,
      seed: SEED,
      runnerDeck: DECKS.runner,
      corpDeck: DECKS.corp,
    });
    const compared = { runner: 0, corp: 0 };
    for (let step = 0; step < DECISIONS && !state.winner; step += 1) {
      const { side } = selectAiDecisionSideForState(state);
      if (!side) throw new Error("ai_side_missing");
      const input = inputFor(state, side);
      const deckId = input.ownDeckSnapshot!.deckSnapshotId;
      const memory = exportAiRuntimeCheckpoint(input, deckId);
      const variants = hiddenStateVariants(state, side);
      const alternatives = variants.map((variant) => {
        restoreAiRuntimeCheckpoint(input, deckId, memory, {
          preserveLiveCommitment: true,
        });
        const seen = inputFor(variant.state, side);
        const context = `step ${step}, ${side}, ${variant.name}`;
        if (variant.changesSeed)
          expect(seen.variationKey, context).not.toBe(input.variationKey);
        const comparable = { ...seen, variationKey: input.variationKey };
        expect(comparable, context).toEqual(input);
        return { context, decision: decide(state, comparable) };
      });
      restoreAiRuntimeCheckpoint(input, deckId, memory, {
        preserveLiveCommitment: true,
      });
      const decision = decide(state, input);
      for (const alternative of alternatives)
        expect(alternative.decision, alternative.context).toEqual(decision);
      compared[side] += 1;
      state = advance(state, side, decision);
    }
    expect(compared.runner).toBeGreaterThan(3);
    expect(compared.corp).toBeGreaterThan(3);
  }, 180_000);

  it("proves that the variants really change the authoritative state", () => {
    const state = createGameAfterSetup({ matchId: MATCH, seed: SEED });
    for (const side of ["runner", "corp"] as const)
      for (const variant of hiddenStateVariants(state, side))
        if (variant.name === "recorded state hashes")
          expect(variant.state.eventLog).not.toEqual(state.eventLog);
        else expect(hashState(variant.state)).not.toBe(hashState(state));
  });

  it("keeps the match seed and the state hashes out of the complete input", () => {
    const state = createGameAfterSetup({ matchId: MATCH, seed: SEED });
    expect(state.eventLog.length).toBeGreaterThan(0);
    for (const side of ["runner", "corp"] as const) {
      const input = inputFor(state, side);
      const serialized = JSON.stringify(input);
      expect(serialized).not.toContain(SEED);
      for (const { stateHashAfter } of state.eventLog)
        expect(serialized).not.toContain(stateHashAfter);
      expect(input.variationKey).toBe(aiVariationKey(SEED));
      expect(assertAiInputIsSideSafe(input)).toBe(true);
    }
  });
});
