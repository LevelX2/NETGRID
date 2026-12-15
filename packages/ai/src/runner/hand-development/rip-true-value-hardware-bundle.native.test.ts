import { maxHandSize } from "../../../../engine/src/ability-engine/effective-values";
import { applyAction, getLegalActions } from "@netgrid/engine";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  hardwareBundleFixture,
  hardwareBundleRunnerDeck,
  mram,
  rdInterface,
} from "../../../../../tests/cards/true-value-hardware-bundle/fixture";

const inputFor = (state: ReturnType<typeof hardwareBundleFixture>["state"]) =>
  buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "hardware-bundle-native",
      side: "runner",
      cards: hardwareBundleRunnerDeck,
    },
  });
function execute(
  state: ReturnType<typeof hardwareBundleFixture>["state"],
  actionId: string,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `hardware-bundle-${actionId}-${state.stateVersion}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

it("uses the native zero-click discounted install and actually compares the decline", () => {
  const f = hardwareBundleFixture([mram], 0);
  const event = getLegalActions(f.state, "runner").find(
    (a) => a.source === f.prep,
  )!;
  const state = execute(f.state, event.actionId);
  const input = inputFor(state);
  const ai = chooseAiAction(input);
  expect(ai).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(ai.selectedChoices?.selectedOptionIds).toEqual([
    state.pendingChoice!.options[0]!.id,
  ]);
  const chosen = execute(state, ai.actionId!, ai.selectedChoices);
  const alternative = execute(state, ai.actionId!, {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [],
  });
  expect(chosen.runner.rig.hardware).toContain(f.targets[0]);
  expect(maxHandSize(chosen, "runner")).toBe(
    maxHandSize(alternative, "runner") + 2,
  );
  expect(chosen.runner.clicks).toBe(alternative.runner.clicks);
  expect(chosen.runner.credits).toBe(alternative.runner.credits);
});

it("starts a productive bundle from the regular native action window", () => {
  const f = hardwareBundleFixture([mram, rdInterface], 3);
  const ai = chooseAiAction(inputFor(f.state));
  expect(ai).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = getLegalActions(f.state, "runner").find(
    (a) => a.actionId === ai.actionId,
  )!;
  expect(action.source).toBe(f.prep);
  const started = execute(f.state, action.actionId);
  const alternativeAction = getLegalActions(f.state, "runner").find(
    (a) => a.source === f.targets[0] && a.type === "install_card",
  )!;
  const alternative = execute(f.state, alternativeAction.actionId);
  let current = started;
  while (current.pendingChoice) {
    const next = chooseAiAction(inputFor(current));
    expect(next).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    current = execute(current, next.actionId!, next.selectedChoices);
  }
  expect(current.runner.rig.hardware).toContain(f.targets[0]);
  expect(current.runner.credits).toBeGreaterThanOrEqual(
    alternative.runner.credits - 2,
  );
  expect(current.runner.clicks).toBe(alternative.runner.clicks);
  expect(alternative.runner.grip).toContain(f.prep);
});
