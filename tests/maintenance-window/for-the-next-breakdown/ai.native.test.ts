import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  validateGameState,
} from "../../../packages/engine/src/index";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { RealEngineFixtureBuilder } from "../../../packages/ai/src/evaluation/real-engine-fixture-builder";
import decks from "../../../packages/ai/src/runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { toRunnerTurn } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  runnerMaintenancePayment,
  type DeckDefinition,
} from "../../../packages/shared/src/index";
import { costProfileForAction } from "../../../packages/ai/src/actions/action-cost-timing";
import {
  apply,
  fixture,
  install,
  offer,
  repair,
  replay,
  runnerDeck,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

it("natively chooses the funded maintenance variant in its Development plan and applies the last credit", () => {
  const nativeDeck = {
    ...decks.decks.runner,
    cards: [...decks.decks.runner.cards, { id: 715, quantity: 1 }],
  } as DeckDefinition;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-breakdown-maintenance",
      runnerDeck: nativeDeck,
      corpDeck: decks.decks.corp as DeckDefinition,
    }),
  );
  state.runner.credits = 30;
  const installed = install(state, 715);
  state = installed.state;
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(20)
    .withCorpCredits(10)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRunnerProgramInstalled(629)
    .withRunnerProgramInstalled(630)
    .withRunnerProgramInstalled(631)
    .withRunnerProgramInstalled(686)
    .withRunnerCardInGrip(643)
    .withRunnerCardInGrip(644)
    .withRunnerCardInGrip(650)
    .withRezzedCorpIceOnServer("rd", 635);
  const target = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === 686,
  )!;
  state.cardInstances[target]!.maintenance = true;
  state.cardInstances[installed.id]!.counters = { bit: 1 };
  state.runner.memoryUsed = 4;
  const top = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 627,
  )!;
  state.corp.rd.splice(state.corp.rd.indexOf(top), 1);
  state.corp.rd.unshift(top);
  expect(validateGameState(state).ok).toBe(true);
  const before = structuredClone(state);
  let repaired = false;
  for (
    let step = 0;
    step < 30 && getLegalActions(state, "runner").length;
    step++
  ) {
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "native-breakdown",
        side: "runner",
        cards: nativeDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    Object.assign(input, buildAiDecisionInputDto(input));
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    const isRepair = action.type === "repair_card" && action.source === target;
    if (isRepair) {
      expect(runnerMaintenancePayment(action)).toMatchObject({
        poolCredits: 0,
        hostedCredits: 1,
      });
      expect(costProfileForAction(action)).toMatchObject({
        creditCost: 0,
        hostedCreditCost: 1,
      });
      const plan = decision.decisionDebug!.planFirstDecision!;
      expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
      expect(plan.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: state.stateVersion,
        stepId: plan.selectedStep!.stepId,
        planInstanceId: plan.selectedPlan!.instanceId,
      });
    }
    const credits = state.runner.credits;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
    if (isRepair) {
      expect(state.runner.credits).toBe(credits);
      expect(state.runner.heap).toContain(installed.id);
      expect(state.cardInstances[target]!.maintenance).toBeUndefined();
      repaired = true;
      break;
    }
  }
  expect(repaired).toBe(true);
  replay(before, state);
});

it("natively resolves the reward opened by the funded completion without reusing its trashed source", () => {
  const f = fixture(1, false, true);
  f.state.cardInstances[f.sources[0]!]!.counters = { bit: 2 };
  f.state.runner.credits = 0;
  let state = apply(f.state, repair(f.state, f.target, [2]));
  const before = structuredClone(state);
  for (let n = 0; n < 2; n++) {
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "breakdown-reward",
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    Object.assign(input, buildAiDecisionInputDto(input));
    const decision = chooseAiAction(input);
    const action = offer(state, (a) => a.actionId === decision.actionId);
    expect(decision).toMatchObject({
      fallbackUsed: false,
      timeoutUsed: false,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: ["draw"],
      },
    });
    expect(
      decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("runner.develop_board_and_hand");
    state = apply(state, action, decision.selectedChoices);
  }
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.heap).toContain(f.sources[0]);
  expect(state.runner.grip).toHaveLength(before.runner.grip.length + 3);
  replay(before, state);
});
