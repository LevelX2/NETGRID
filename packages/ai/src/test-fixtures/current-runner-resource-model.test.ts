import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { currentRunnerResourceModel } from "./current-runner-resource-model.test-support";

function position(replacement = false, tax = false, empty = false) {
  const state = createGameAfterSetup({
    matchId: "resource-model-control",
    seed: "resource-model-control",
    runnerDeck: {
      id: "resource-model-runner",
      name: "Declared Runner",
      side: "runner",
      identity: 587,
      cards: [
        { id: 391, quantity: 1 },
        { id: 369, quantity: 1 },
        { id: 306, quantity: 12 },
      ],
    },
    corpDeck: {
      id: "resource-model-corp",
      name: "Declared Corp",
      side: "corp",
      identity: 3,
      cards: [
        { id: 525, quantity: 1 },
        { id: 1, quantity: 12 },
      ],
    },
  });
  const b = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerResourceInstalled(391)
    .withRunnerCredits(0)
    .withRunnerClicks(3);
  if (replacement) b.withRunnerResourceInstalled(369);
  if (tax) b.withCorpRemoteRoot("r1", 525, 0, { rezzed: true, faceup: true });
  if (empty) {
    state.runner.heap = state.runner.stack.splice(0);
    for (const id of state.runner.heap)
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runnerTurnRunHistory = { current: [], previous: null };
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: state.matchId,
      side: "runner",
      cards: [
        { cardId: 391, quantity: 1 },
        { cardId: 369, quantity: 1 },
        { cardId: 306, quantity: 12 },
      ],
    },
  });
  const action = input.legalActions.find(
    (a) => a.type === "activated_card_ability" && a.runnerDrawTaxQuote,
  )!;
  expect(action).toBeDefined();
  return { state, input, action };
}
afterEach(() => releaseAiMatchRuntime("resource-model-control"));
it.each([
  [false, false, false],
  [true, false, false],
  [false, true, false],
  [true, true, false],
  [true, true, true],
])(
  "keeps the native count-only ordered quote (replacement=%s, tax=%s, empty=%s)",
  (replacement, tax, empty) => {
    const { input, action } = position(replacement, tax, empty);
    const expected = structuredClone(action.runnerDrawTaxQuote);
    delete action.runnerDrawTaxQuote;
    const before = JSON.stringify(input);
    const current = currentRunnerResourceModel(input);
    expect(JSON.stringify(input)).toBe(before);
    const offer = current.legalActions.find(
      (a) =>
        a.source === action.source &&
        a.payload?.cardImplementationAbilityKey ===
          action.payload?.cardImplementationAbilityKey,
    )!;
    expect(offer.runnerDrawTaxQuote).toEqual(expected);
    expect(offer.runnerDrawTaxQuote).toMatchObject({
      complete: true,
      drawCount: empty ? 0 : replacement ? 2 : 1,
      sourceCount: tax ? 1 : 0,
    });
  },
);
it("agrees with the executed current native resource suffix", () => {
  const { input, action, state } = position();
  delete action.runnerDrawTaxQuote;
  const quoted = currentRunnerResourceModel(input).legalActions.find(
    (a) => a.source === action.source && a.runnerDrawTaxQuote,
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok || !quoted.runnerDrawTaxQuote?.complete)
    throw Error("native_resource_suffix_failed");
  expect(result.state.runner.credits).toBe(
    quoted.runnerDrawTaxQuote.creditsAfterResourceEffectsAndTaxes,
  );
  expect(result.state.runner.grip).toHaveLength(
    quoted.runnerDrawTaxQuote.drawCount,
  );
  expect(result.state.runner.clicks).toBe(
    state.runner.clicks - quoted.runnerDrawTaxQuote.cost.clicks,
  );
});
it("rejects changed source costs instead of fabricating an equivalent offer", () => {
  const { input, action } = position();
  delete action.runnerDrawTaxQuote;
  action.costs = [{ clicks: 2 }];
  expect(() => currentRunnerResourceModel(input)).toThrow(
    "resource_model_offer_not_equivalent",
  );
});
it("rejects an unknown required source instead of borrowing its printed identity", () => {
  const { input, action } = position();
  delete action.runnerDrawTaxQuote;
  input.playerView.own.rig!.find((c) => c.instanceId === action.source)!.known =
    false;
  expect(() => currentRunnerResourceModel(input)).toThrow(
    "resource_model_requires_owned_known_source",
  );
});
