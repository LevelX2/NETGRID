import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";
import {
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../../packages/ai/src/actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../../packages/ai/src/runtime/visible-source-definitions";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  actionFor,
  apply,
  fixture,
  installDesk,
  protectCentrals,
  putCitySurveillanceInPlay,
  runnerDeck as coverageFixtureDeck,
} from "../runner-economy-draw/fixture";

afterEach(resetResidentPlanPortfolioMemory);

// Small native unit deck with no breaker answer or forced coverage-draw need.
// This is not a validated game deck or a selfplay assignment.
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "pure-draw-owner-native",
  cards: [634, 632, 633].map((id) => ({ id, quantity: 3 })),
};

function drawFixture(handSize: number) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "pure-draw-owner-native",
      runnerDeck,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 525, quantity: 1 }],
      },
    }),
  );
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  state.runner.grip = [];
  const deskId = state.runner.stack.find(
    (id) => state.cardInstances[id]!.definitionId === 634,
  )!;
  state.runner.stack = state.runner.stack.filter((id) => id !== deskId);
  state.runner.grip.push(deskId);
  state.cardInstances[deskId]!.zone = { side: "runner", zone: "grip" };
  state.runner.credits = 3;
  state = installDesk(state);
  protectCentrals(state);
  state.runner.clicks = 4;
  while (state.runner.grip.length < handSize) {
    const id = state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId !== 634,
    )!;
    state.runner.stack = state.runner.stack.filter((other) => other !== id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  return state;
}

function inputFor(state: GameState, deck = runnerDeck) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "runner",
      cards: deck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
}

function project(
  state: GameState,
  action = actionFor(state, 634, "activated_card_ability")!,
) {
  return buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      getPlayerView(state, "runner"),
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  })[0]!;
}

it.each([0, 2])(
  "retains the exact native Recovery route at Grip %s and replays its paid draw",
  (handSize) => {
    const before = drawFixture(handSize),
      input = inputFor(before);
    const beforeHash = hashState(before);
    const draw = actionFor(before, 634, "activated_card_ability")!;
    expect(project(before)).toMatchObject({
      semanticActionType: "draw.card",
      abilityBindingMethod: "canonical_capability_id",
      economyProjection: {
        cardsDrawn: 2,
        cardsConsumed: 0,
        netHandDelta: 2,
        clickCost: 1,
        creditCost: 0,
      },
    });
    const decision = chooseRunnerAction(input);
    expect(hashState(before)).toBe(beforeHash);
    expect(decision.actionId).toBe(draw.actionId);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
    expect(plan.selectedStep).toMatchObject({
      planInstanceId: plan.leafExecutorInstanceId,
    });
    expect(plan.route).toMatchObject({
      actionId: draw.actionId,
      stateVersion: before.stateVersion,
      semanticActionType: "draw.card",
    });
    expect(plan.executionOrigin).toMatchObject({
      rootPlanInstanceId: plan.rootPlanInstanceId,
      leafPlanInstanceId: plan.leafExecutorInstanceId,
      stateVersion: before.stateVersion,
      timingPoint: before.timingPoint,
    });
    const line = plan.turnPlanning!.consideredLines!.find(
      (line) => line.firstActionId === draw.actionId,
    )!;
    expect(line.stopReason).toBe("observation_boundary");
    expect(line.stepCount).toBe(1);
    const after = apply(before, draw, decision.selectedChoices);
    expect(after.runner.grip).toHaveLength(handSize + 2);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.runner.credits).toBe(before.runner.credits);
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
    expect(getPlayerView(after, "corp").opponent).not.toHaveProperty(
      "gripOrHq",
    );
    expect(getPlayerView(after, "corp").opponent).not.toHaveProperty("stack");
  },
);

it.each([4, 5])(
  "explicitly declines only the optional unbound Draw2 at Grip %s",
  (handSize) => {
    const state = drawFixture(handSize),
      input = inputFor(state);
    const draw = actionFor(state, 634, "activated_card_ability")!;
    const decision = chooseRunnerAction(input);
    expect(
      decision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual({
      actionId: draw.actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId: "runner.develop_board_and_hand",
      evidenceCode: "runner_optional_draw_has_no_current_plan_purpose",
    });
    expect(decision.actionId).not.toBe(draw.actionId);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
    });
  },
);

it("uses a fresh state and exact offers after the private draw boundary", () => {
  const before = drawFixture(2),
    first = chooseRunnerAction(inputFor(before));
  const draw = actionFor(before, 634, "activated_card_ability")!;
  expect(first.actionId).toBe(draw.actionId);
  const after = apply(before, draw, first.selectedChoices);
  const second = chooseRunnerAction(inputFor(after));
  expect(second.actionId).not.toBe(draw.actionId);
  expect(
    second.decisionDebug?.planFirstDecision?.executionOrigin?.stateVersion,
  ).toBe(after.stateVersion);
  expect(
    applyAction(after, {
      matchId: after.matchId,
      side: "runner",
      actionId: draw.actionId,
      clientKnownStateVersion: before.stateVersion,
    }).ok,
  ).toBe(false);
});

it("preserves an independently bound Coverage draw purpose at the same Grip4", () => {
  const state = installDesk(fixture(634, 10));
  protectCentrals(state);
  while (state.runner.grip.length < 4) {
    const id = state.runner.stack.shift()!;
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  const input = inputFor(state, coverageFixtureDeck);
  const action = actionFor(state, 634, "activated_card_ability")!;
  const decision = chooseRunnerAction(input);
  expect(
    decision.decisionDebug?.planFirstDecision?.dispositions,
  ).not.toContainEqual(
    expect.objectContaining({
      actionId: action.actionId,
      evidenceCode: "runner_optional_draw_has_no_current_plan_purpose",
    }),
  );
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
});

it.each(["missing", "inconsistent", "stale", "wrong_timing"] as const)(
  "does not invent pure draw semantics from a %s quote or offer",
  (corruption) => {
    const state = drawFixture(4),
      action = structuredClone(
        actionFor(state, 634, "activated_card_ability")!,
      );
    if (corruption === "missing") {
      delete action.payload!.runnerDrawProjectionSchemaVersion;
      delete action.payload!.projectedGrossDrawCount;
      delete action.payload!.projectedPostDrawDispositionCount;
      delete action.payload!.projectedNetHandDelta;
      delete action.payload!.visibleDrawTaxSourceCount;
    } else if (corruption === "inconsistent")
      action.payload!.projectedNetHandDelta = 100;
    else if (corruption === "stale") action.expiresAtStateVersion--;
    else
      action.timingPoint = "runner_paid_window" as LegalAction["timingPoint"];
    expect(project(state, action).semanticActionType).toBe(
      "card_ability.unknown",
    );
  },
);

it("rejects a conflicting canonical ability and does not classify an installation as drawing", () => {
  const state = drawFixture(4),
    action = structuredClone(actionFor(state, 634, "activated_card_ability")!);
  action.payload!.cardImplementationAbilityKey = "abilities_on_play_draw_cards";
  expect(() => project(state, action)).toThrow(
    /canonical capability identity conflicts/,
  );
  const uninstalled = fixture(634, 10);
  expect(
    project(uninstalled, actionFor(uninstalled, 634, "install_card")!)
      .semanticActionType,
  ).toBe("install.card");
});

it.each([
  "missing",
  "other_existing_copy",
  "other_existing_definition",
  "nonexistent",
  "empty",
] as const)(
  "leaves a constructed %s payload source unclassified",
  (corruption) => {
    const state = drawFixture(4);
    const action = structuredClone(
      actionFor(state, 634, "activated_card_ability")!,
    );
    const originalSource = action.source;
    if (corruption === "missing") delete action.payload!.cardId;
    else if (corruption === "other_existing_copy") {
      const other = Object.values(state.cardInstances).find(
        (card) =>
          card.owner === "runner" &&
          card.definitionId === 634 &&
          card.instanceId !== originalSource,
      )!;
      expect(other).toBeDefined();
      action.payload!.cardId = other.instanceId;
    } else if (corruption === "other_existing_definition") {
      const other = Object.values(state.cardInstances).find(
        (card) => card.owner === "runner" && card.definitionId !== 634,
      )!;
      expect(other).toBeDefined();
      action.payload!.cardId = other.instanceId;
    } else
      action.payload!.cardId =
        corruption === "empty" ? "" : "not_the_current_source";
    expect(action.source).toBe(originalSource);
    expect(action.abilityRef?.sourceCardInstanceId).toBe(originalSource);
    expect(project(state, action)).toMatchObject({
      semanticActionType: "card_ability.unknown",
      abilityBindingMethod: "canonical_capability_id",
      sourceCardInstanceId: originalSource,
    });
  },
);

it("preserves the actual draw-tax choice instead of treating the printed two cards as free", () => {
  const state = drawFixture(0);
  state.runner.credits = 10;
  putCitySurveillanceInPlay(state);
  // A genuine current action lock prevents a run on the exposed tax source.
  state.runnerTurnFlags!.runLockActionsPending = 1;
  expect(
    getLegalActions(state, "runner").some(
      (action) => action.type === "start_run",
    ),
  ).toBe(false);
  const action = actionFor(state, 634, "activated_card_ability")!;
  expect(action.payload).toMatchObject({
    projectedGrossDrawCount: 2,
    visibleDrawTaxSourceCount: 1,
  });
  expect(project(state).semanticActionType).toBe("draw.card");
  const first = chooseRunnerAction(inputFor(state));
  expect(first.actionId).toBe(action.actionId);
  expect(first.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId).toBe(
    "runner.defense_and_recovery",
  );
  let after = apply(state, action, first.selectedChoices);
  expect(after.pendingChoice).toBeDefined();
  expect(
    getLegalActions(after, "runner").every(
      (action) => action.type === "resolve_choice",
    ),
  ).toBe(true);
  expect(
    applyAction(after, {
      matchId: after.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: after.stateVersion,
    }).ok,
  ).toBe(false);
  let count = 0;
  while (after.pendingChoice) {
    const decision = chooseRunnerAction(inputFor(after));
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan).toMatchObject({
      lane: "engine_window",
      rootPlanInstanceId: "rules",
      leafExecutorInstanceId: "rules.window_resolution",
    });
    expect(plan.executionOrigin).toMatchObject({
      rootPlanInstanceId: "rules",
      leafPlanInstanceId: "rules.window_resolution",
      stateVersion: after.stateVersion,
      timingPoint: after.timingPoint,
    });
    expect(decision.selectedChoices?.choiceId).toBe(
      after.pendingChoice.choiceId,
    );
    expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pay_credit"]);
    const choice = getLegalActions(after, "runner").find(
      (choice) => choice.actionId === decision.actionId,
    )!;
    expect(choice.type).toBe("resolve_choice");
    after = apply(after, choice, decision.selectedChoices);
    expect(++count).toBeLessThanOrEqual(2);
  }
  expect(after.runner.grip).toHaveLength(2);
  expect(after.runner.credits).toBe(8);
  expect(after.runner.tags).toBe(0);
  const replay = replayEvents(
    state,
    after.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
});

it("classifies the same native pure Draw2 shape on an existing condition-gated hardware capability", () => {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "canonical-draw-condition",
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: {
        ...runnerDeck,
        cards: [...runnerDeck.cards, { id: 342, quantity: 1 }],
      },
    }),
  );
  installRunnerHardwareForTest(state, 342);
  expect(actionFor(state, 342, "activated_card_ability")).toBeUndefined();
  state.runnerTurnFlags!.runnerActionOrdinal = 5;
  state.runnerTurnFlags!.lastDamageRunnerActionOrdinal = 5;
  const action = actionFor(state, 342, "activated_card_ability")!;
  expect(action).toBeDefined();
  expect(project(state, action).semanticActionType).toBe("draw.card");
  state.runnerTurnFlags!.runnerActionOrdinal = 8;
  expect(actionFor(state, 342, "activated_card_ability")).toBeUndefined();
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
});

it("preserves the credit-and-draw semantics of an actual hybrid ability", () => {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "canonical-hybrid-draw",
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: {
        ...runnerDeck,
        cards: [...runnerDeck.cards, { id: 391, quantity: 1 }],
      },
    }),
  );
  installRunnerResourceForTest(state, 391);
  const action = actionFor(state, 391, "activated_card_ability")!;
  const candidate = project(state, action);
  expect(candidate.semanticActionType).toBe("economy.gain_credit");
  expect(candidate.economyProjection).toMatchObject({
    grossLiquidCreditGain: 1,
    cardsDrawn: 1,
    netHandDelta: 1,
  });
});

it.each([0, 1])(
  "uses the Engine's actual bounded draw at Stack %s instead of the printed amount",
  (stackSize) => {
    const state = drawFixture(4);
    while (state.runner.stack.length > stackSize) {
      const id = state.runner.stack.pop()!;
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      state.cardInstances[id]!.faceup = true;
    }
    const action = actionFor(state, 634, "activated_card_ability")!;
    expect(project(state, action)).toMatchObject({
      semanticActionType: "draw.card",
      economyProjection: { cardsDrawn: stackSize, netHandDelta: stackSize },
    });
    const after = apply(state, action);
    expect(after.runner.grip.length - state.runner.grip.length).toBe(stackSize);
    const replay = replayEvents(
      state,
      after.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
  },
);
