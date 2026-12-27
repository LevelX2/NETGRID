import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { beforeEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { currentDeferredTagRemovalPreparation } from "../runner/defense-recovery/deferred-tag-removal";
import { validateRunnerDrawTaxQuote } from "../actions/runner-draw-tax-quote";
import { runnerDrawProjectionFor } from "../actions/action-economy-projection";
import {
  fixture,
  play,
} from "../../../../tests/maintenance-window/one-step-ahead/fixture";

beforeEach(resetResidentPlanPortfolioMemory);
function inputFor(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "runner")
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `one-step-${state.stateVersion}`,
    profileId: "one-step",
    ownDeckSnapshot: {
      deckSnapshotId: "one-step",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
function decide(state: GameState) {
  const input = inputFor(state);
  const before: unknown = JSON.parse(JSON.stringify(input));
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  expect(JSON.parse(JSON.stringify(input))).toEqual(before);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.stateVersion).toBe(state.stateVersion);
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(true);
  if (!result.ok) throw Error(result.error.message);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return { state: result.state, action, decision, input, plan };
}
it.each([1, 3])(
  "resolves the actual free tag choice through Defense with %i tags and no remaining actions",
  (tags) => {
    const { state, sources } = fixture({ tags, clicks: 1 });
    const pending = play(state, sources[0]!);
    const result = decide(pending);
    expect(result.action.type).toBe("resolve_choice");
    expect(result.plan.selectedPlan?.moduleId).toBe(
      "runner.defense_and_recovery",
    );
    expect(result.decision.selectedChoices).toMatchObject({
      choiceId: pending.pendingChoice!.choiceId,
      selectedOptionIds: ["remove_1"],
    });
    expect(result.state.runner.tags).toBe(tags - 1);
    expect(result.state.runner.grip).toEqual(pending.runner.grip);
    expect(result.state.runner.credits).toBe(0);
    expect(result.state.runner.clicks).toBe(0);
    expect(result.state.pendingChoice).toBeUndefined();
  },
);
it("resolves newly acquired tags after native draw-tax decisions", () => {
  const { state, sources } = fixture({ drawTax: true, clicks: 1 });
  let current = play(state, sources[0]!);
  for (let i = 0; i < 3; i++) {
    const result = decide(current);
    expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([
      "take_tag",
    ]);
    current = result.state;
  }
  expect(current.runner.tags).toBe(3);
  const result = decide(current);
  expect(result.plan.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  expect(result.state.runner.tags).toBe(2);
});

it.each([
  { tags: 1 },
  { tags: 3 },
  { tags: 1, stackSize: 0 },
  { tags: 1, replacement: true },
])(
  "plays the mixed draw/removal event from the full native offer before its free removal: %j",
  (options) => {
    const { state, sources } = fixture({ ...options, clicks: 1 }),
      tags = options.tags;
    const head = decide(state);
    expect(head.action.type).toBe("play_event");
    expect(sources).toContain(head.action.source);
    expect(head.plan.selectedPlan?.moduleId).toBe(
      "runner.defense_and_recovery",
    );
    expect(head.plan.route).toMatchObject({
      actionId: head.action.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: head.plan.selectedStep!.planInstanceId,
      stepId: head.plan.selectedStep!.stepId,
    });
    expect(head.state.runner.tags).toBe(tags);
    let result = head;
    for (let n = 0; result.state.pendingChoice && n < 12; n++)
      result = decide(result.state);
    expect(result.state.pendingChoice).toBeUndefined();
    expect(result.plan.selectedPlan?.moduleId).toBe(
      "runner.defense_and_recovery",
    );
    expect(result.state.runner.tags).toBe(tags - 1);
    expect(result.state.runner.grip).toHaveLength(
      state.runner.grip.length -
        1 +
        runnerDrawProjectionFor(head.action)!.projectedNetHandDelta,
    );
    expect(result.state.runner.credits).toBe(0);
  },
);

it.each(["unfunded_tax", "no_tag_no_draw"])(
  "does not invent a useful later cleanup: %s",
  (mode) => {
    const f = fixture({
      tags: mode === "unfunded_tax" ? 1 : 0,
      drawTax: mode === "unfunded_tax",
      ...(mode === "no_tag_no_draw" ? { stackSize: 0 } : {}),
      clicks: 1,
    });
    const result = decide(f.state),
      action = result.input.legalActions.find(
        (a) => a.type === "play_event" && a.source === f.sources[0],
      )!;
    expect(
      currentDeferredTagRemovalPreparation(result.input, action),
    ).toBeUndefined();
    expect(result.action.type).not.toBe("play_event");
  },
);

it("shares the funded draw-tax budget with the later cleanup in a controlled native continuation", () => {
  const f = fixture({ tags: 1, drawTax: true, clicks: 1 });
  f.state.runner.credits = 4;
  const i = inputFor(f.state),
    action = i.legalActions.find(
      (a) => a.type === "play_event" && a.source === f.sources[0],
    )!;
  expect(currentDeferredTagRemovalPreparation(i, action)).toMatchObject({
    removableTags: 1,
  });
  expect(validateRunnerDrawTaxQuote(action)).toMatchObject({
    complete: true,
    projectedTagsAdded: 0,
    projectedCreditsPaid: 3,
    deferredTagRemoval: { amount: 1 },
  });
  let state = play(f.state, f.sources[0]!);
  for (let n = 0; state.pendingChoice && n < 12; n++)
    state = decide(state).state;
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.tags).toBe(0);
  expect(state.runner.credits).toBe(0);
});

it.each(["missing", "version", "amount", "prefix", "source"])(
  "rejects damaged deferred-removal facts: %s",
  (mode) => {
    const f = fixture({ tags: 1, clicks: 1 }),
      i = inputFor(f.state),
      action = structuredClone(
        i.legalActions.find(
          (a) => a.type === "play_event" && a.source === f.sources[0],
        )!,
      );
    const q = action.runnerDrawTaxQuote!;
    if (!q.complete) throw Error(q.reason);
    if (mode === "missing") delete action.runnerDrawTaxQuote;
    if (mode === "version") q.stateVersion++;
    if (mode === "amount") q.deferredTagRemoval!.amount++;
    if (mode === "prefix") q.deferredTagRemoval!.precedingEffectCount++;
    if (mode === "source") q.sourceCardInstanceId = "foreign";
    expect(() => currentDeferredTagRemovalPreparation(i, action)).toThrow(
      /engine_quote_contract_failed/,
    );
  },
);
