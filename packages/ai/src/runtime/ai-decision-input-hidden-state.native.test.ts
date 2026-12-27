import { forecastTwins, traceTagAtTurnExit } from "../../../engine/src/test-fixtures/corp-forecast-twins";
import {
  applyAction,
  applyRandomizedIceInstallSelection,
  applyRandomizedTraceBidSelection,
  applyRandomizedTurnPlanSelection,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  playerRuleQueries,
} from "@netgrid/engine";
import {
  exchangeReferences,
  hiddenTwin,
} from "@netgrid/engine/test-fixtures/hidden-information-twin";
import {
  aiVariationKey,
  DEMO_DECKS,
  type GameState,
  type Side,
} from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { loanSetup } from "../../../../tests/project-lion/loan-fixture";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";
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
  return chooseAiAction(input, playerRuleQueries(state, input.side));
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
    const compared = { runner: 0, corp: 0, installations: 0 };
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
        return { context, decision: decide(variant.state, comparable) };
      });
      restoreAiRuntimeCheckpoint(input, deckId, memory, {
        preserveLiveCommitment: true,
      });
      const decision = decide(state, input);
      for (const alternative of alternatives)
        expect(alternative.decision, alternative.context).toEqual(decision);
      compared[side] += 1;
      compared.installations += variants.filter(({ name }) =>
        name.startsWith("concealed installation"),
      ).length;
      state = advance(state, side, decision);
    }
    expect(compared.runner).toBeGreaterThan(3);
    expect(compared.corp).toBeGreaterThan(3);
    expect(compared.installations).toBeGreaterThan(3);
  }, 180_000);

  it("gives the Runner the same input whichever card the Corp installs face down", () => {
    let state = createGameAfterSetup({
      matchId: MATCH,
      seed: SEED,
      runnerDeck: DECKS.runner,
      corpDeck: DECKS.corp,
    });
    const act = (position: GameState, actionId: string) => {
      const result = applyAction(position, {
        matchId: MATCH,
        side: "corp",
        actionId,
        clientKnownStateVersion: position.stateVersion,
      });
      if (!result.ok) throw new Error(result.error.message);
      return result.state;
    };
    const offers = (position: GameState) => getLegalActions(position, "corp");
    state = act(state, offers(state)[0]!.actionId);
    let compared = 0;
    for (const install of offers(state)) {
      const installed = install.payload?.cardId;
      if (install.type !== "install_card" || typeof installed !== "string")
        continue;
      const after = act(state, install.actionId);
      if (after.cardInstances[installed]!.rezzed) continue;
      const input = inputFor(after, "runner");
      for (const other of state.corp.rd) {
        const twin = hiddenTwin(state, installed, other);
        const actionId = exchangeReferences(install.actionId, installed, other);
        const offer = offers(twin).find((a) => a.actionId === actionId);
        // ICE and root cards are told apart by their public position.
        if (offer?.payload?.placement !== install.payload?.placement) continue;
        const next = act(twin, actionId);
        if (next.cardInstances[other]!.rezzed) continue;
        expect(inputFor(next, "runner")).toEqual(input);
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(10);
  }, 60_000);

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
it("keeps personal human window holds out of AI facts and simulation quotes", () => {
  const state = createGameAfterSetup({
    seed: "ai-window-hold-policy",
    runnerDeck: DECKS.runner,
    corpDeck: DECKS.corp,
  });
  const originalHash = hashState(state);
  const baseline = inputFor(state, "corp");
  const held = { ...state, reinforcedWindowHold: { corp: true, runner: true } };
  const heldHash = hashState(held);
  expect(inputFor(held, "corp")).toEqual(baseline);
  expect(hashState(state)).toBe(originalHash);
  expect(hashState(held)).toBe(heldHash);
});

it("distinguishes entering Runner turn end from the final pass with an unpayable Loan from Chiba", () => {
  const { s, loan } = loanSetup(278);
  expect(s.runner.credits).toBeLessThan(10);
  expect(s.runner.clicks).toBeGreaterThan(0);
  const input = nativeInput(s, "runner");
  const opening = input.legalActions.filter((a) => a.type === "end_turn");
  expect(opening).toMatchObject([
    {
      source: "game_rule",
      payload: { runnerEndTurnActionsForgone: s.runner.clicks },
    },
  ]);
  // Controlled entry, then a free AI decision on the actual closing offer.
  const result = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: opening[0]!.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const closing = result.state;
  const options = nativeInput(closing, "runner");
  expect(
    options.legalActions.find((a) => a.source === loan)?.payload,
  ).toMatchObject({
    cardImplementationLifecycleAction: "end_of_runner_turn",
    cardImplementationLifecycleLeavePlayPaymentStatus: "unpayable",
  });
  const pass = options.legalActions.find(
    (a) => a.type === "end_turn" && a.source === "game_rule",
  );
  expect(pass?.payload).toMatchObject({ runnerEndTurnFinal: true });
  try {
    const decision = decide(closing, options);
    expect(decision).toMatchObject({
      actionId: pass!.actionId,
      reasonCode: "plan_first.runner.complete_turn",
      fallbackUsed: false,
    });
    const final = advance(closing, "runner", decision);
    expect(final.activeSide).toBe("corp");
    expect(final.runner.rig.resources).toContain(loan);
    expect(final.winner).toBeNull();
  } finally {
    releaseAiMatchRuntime(s.matchId);
  }
});

it.each([545, 1007] as const)(
  "LION-29 gives identical complete planning inputs before a hidden defense is used (%i)",
  (asset) => {
    const { left, right } = forecastTwins(asset);
    for (const key of ["before", "passed", "final"] as const) {
      function input(state: GameState) {
        releaseAiMatchRuntime(state.matchId);
        return structuredClone(nativeInput(state, "corp"));
      }
      const a = input(left[key]),
        b = input(right[key]);
      expect(
        a.legalActions.some((x) => x.payload?.corpActionRiskProjectionJson),
      ).toBe(true);
      expect(a).toEqual(b);
      if (key === "before")
        expect(input(traceTagAtTurnExit(left.before))).toEqual(
          input(traceTagAtTurnExit(right.before)),
        );
    }
    releaseAiMatchRuntime(left.before.matchId);
  },
);
