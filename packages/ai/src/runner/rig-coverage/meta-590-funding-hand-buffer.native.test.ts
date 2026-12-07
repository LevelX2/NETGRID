import assert from "node:assert/strict";
import { getLegalActions, getPlayerView, hashGameState } from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerExactFundingRouteContract } from "../../runtime/runner-exact-funding-routes";
import { runnerCoverageFundingActionIds } from "./coverage-support";
import type { RunnerCoverageServices } from "./coverage-services";
import { visibleCardCoversRequiredCoverage } from "./runner-search-coverage-need";
import {
  fundingHandPosition,
  handBufferDecision,
  handBufferInput,
  nativeHandStep,
  releaseHandBufferFixtures,
} from "./meta-590-hand-buffer.test-support";

afterEach(releaseHandBufferFixtures);

function fundingRoutes(
  input: ReturnType<typeof handBufferInput>,
  requiredHand?: number,
) {
  const answer = input.playerView.own.gripOrHq.find(
    (card) => card.definitionId === 150,
  );
  assert.ok(answer?.installCost);
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const before = structuredClone(input);
  const routes = runnerCoverageFundingActionIds(
    input,
    candidates,
    "coverage:breaker_code_gate",
    answer.installCost,
    answer.installCost - input.playerView.own.credits,
    true,
    1,
    { runnerExactFundingRouteContract } as RunnerCoverageServices,
    requiredHand,
  );
  expect(input).toEqual(before);
  return routes;
}

it("selects and executes current Coverage search while retaining the separate draw-before-income reserve", () => {
  const { state: initial, deck } = fundingHandPosition();
  const selected = handBufferDecision(initial, deck);
  const income = selected.input.legalActions.find(
    (a) =>
      a.type === "play_event" &&
      initial.cardInstances[a.source]?.definitionId === 320,
  );
  const draw = selected.input.legalActions.find((a) => a.type === "draw_card");
  assert.ok(income && draw);
  expect(selected.action.payload?.cardImplementationEffectKind).toBe(
    "search_stack_to_grip",
  );
  const root = selected.portfolio.instances.find(
    (p) => p.instanceId === selected.portfolio.rootForegroundInstanceId,
  )!;
  expect(root.moduleId).toBe("runner.rig_and_coverage");
  expect((root.moduleState as any).gap.requiredRole).toBe("breaker_code_gate");
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.route,
  ).toMatchObject({
    actionId: selected.action.actionId,
    stateVersion: initial.stateVersion,
  });
  expect(
    selected.decision.decisionDebug?.planFirstDecision?.dispositions,
  ).toContainEqual(
    expect.objectContaining({
      actionId: income.actionId,
      ownerModuleId: "runner.economy",
      disposition: "explicitly_nonproductive",
    }),
  );
  const reserve = selected.portfolio.instances.find(
    (p) => (p.moduleState as any)?.need?.routeAssessment?.handPreparation,
  );
  assert.ok(
    reserve,
    "The draw-before-income reserve must remain a real portfolio need",
  );
  const preparation = (reserve.moduleState as any).need.routeAssessment
    .handPreparation;
  expect(preparation).toMatchObject({
    drawActionId: draw.actionId,
    incomeActionId: income.actionId,
    drawCount: 1,
    requiredHandBuffer: initial.runner.grip.length,
  });
  const afterDraw = nativeHandStep(initial, draw).state;
  const currentIncome = getLegalActions(afterDraw, "runner").find(
    (a) => a.type === "play_event" && a.source === income.source,
  );
  assert.ok(currentIncome);
  let afterIncome = nativeHandStep(afterDraw, currentIncome).state;
  // This quote includes basic income from the actions left in the turn.
  for (let remaining = afterIncome.runner.clicks; remaining > 0; remaining--) {
    const credit = getLegalActions(afterIncome, "runner").find(
      (action) => action.type === "gain_credit",
    );
    assert.ok(credit);
    afterIncome = nativeHandStep(afterIncome, credit).state;
  }
  expect(afterIncome.runner.clicks).toBe(0);
  expect(preparation.projectedEndCredits).toBe(afterIncome.runner.credits);
  expect(preparation.projectedEndHand).toBe(afterIncome.runner.grip.length);
  expect(afterIncome.runner.grip.length).toBeGreaterThanOrEqual(
    preparation.requiredHandBuffer,
  );
  let applied = nativeHandStep(
    initial,
    selected.action,
    selected.decision.selectedChoices,
  );
  const next = handBufferDecision(applied.state, deck);
  expect(next.portfolio.rootForegroundInstanceId).toBe(root.instanceId);
  expect(next.action.type).toBe("resolve_choice");
  const ids = next.decision.selectedChoices?.selectedOptionIds;
  assert.ok(Array.isArray(ids));
  const option = next.input.playerView.pendingChoice!.options.find(
    (o) => o.id === ids[0],
  );
  assert.ok(option?.card?.instanceId);
  const firstCommand = applied.command;
  applied = nativeHandStep(
    applied.state,
    next.action,
    next.decision.selectedChoices,
  );
  const found = getPlayerView(applied.state, "runner").own.gripOrHq.find(
    (card) => card.instanceId === option.card!.instanceId,
  );
  assert.ok(found);
  expect(visibleCardCoversRequiredCoverage(found, "breaker_code_gate")).toBe(
    true,
  );
  let replayed = initial;
  for (const command of [firstCommand, applied.command]) {
    const action = getLegalActions(replayed, "runner").find(
      (a) => a.actionId === command.actionId,
    );
    assert.ok(action);
    replayed = nativeHandStep(replayed, action, command.selectedChoices).state;
  }
  expect(hashGameState(replayed)).toBe(hashGameState(applied.state));
});

it.each([false, true])(
  "admits hand-consuming funding at the explicit caller floor only after a real neutral draw: %s",
  (drawFirst) => {
    const { state: initial, deck } = fundingHandPosition();
    let state = initial;
    const originalIncome = initial.runner.grip.find(
      (id) => initial.cardInstances[id]!.definitionId === 320,
    )!;
    if (drawFirst) {
      const draw = getLegalActions(state, "runner").find(
        (a) => a.type === "draw_card",
      );
      assert.ok(draw);
      state = nativeHandStep(state, draw).state;
      expect(state.runner.credits).toBe(initial.runner.credits);
      expect(state.runner.rig).toEqual(initial.runner.rig);
      expect(state.runner.grip).toHaveLength(initial.runner.grip.length + 1);
    }
    const input = handBufferInput(state, deck);
    const income = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === originalIncome,
    );
    assert.ok(
      income,
      "The income must be actually offered and payable in both cases",
    );
    const requiredHand = initial.runner.grip.length;
    expect(fundingRoutes(input, requiredHand).includes(income.actionId)).toBe(
      drawFirst,
    );
    // A server parent supplies its own contract; this unit call adds no global floor.
    expect(fundingRoutes(input)).toContain(income.actionId);
    const paid = nativeHandStep(state, income).state;
    expect(paid.runner.grip).toHaveLength(state.runner.grip.length - 1);
    expect(paid.runner.grip.length >= requiredHand).toBe(drawFirst);
    expect(paid.runner.credits).toBeGreaterThan(state.runner.credits);
  },
);

it("keeps the funding gate closed at the same credits and action budget when only the extra hand card is absent", () => {
  const { state: initial, deck } = fundingHandPosition();
  const draw = getLegalActions(initial, "runner").find(
    (a) => a.type === "draw_card",
  );
  assert.ok(draw);
  const sufficient = nativeHandStep(initial, draw).state;
  const short = structuredClone(initial);
  short.runner.clicks = sufficient.runner.clicks;
  expect(short.runner.credits).toBe(sufficient.runner.credits);
  expect(short.runner.rig).toEqual(sufficient.runner.rig);
  for (const [state, admitted] of [
    [short, false],
    [sufficient, true],
  ] as const) {
    const input = handBufferInput(state, deck);
    const income = input.legalActions.find(
      (a) =>
        a.type === "play_event" &&
        state.cardInstances[a.source]?.definitionId === 320,
    );
    assert.ok(income);
    expect(
      fundingRoutes(input, initial.runner.grip.length).includes(
        income.actionId,
      ),
    ).toBe(admitted);
  }
});
