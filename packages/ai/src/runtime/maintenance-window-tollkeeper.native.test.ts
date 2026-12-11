import { afterEach, expect, it } from "vitest";
import { hashState, validateGameState } from "../../../engine/src/index";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  apply,
  fixture,
  runnerDeck,
  resolveEncounter,
  assertReplay,
} from "../../../../tests/maintenance-window/tollkeeper/fixture";

afterEach(resetResidentPlanPortfolioMemory);

it.each([0, 1, 2])(
  "resolves the native encounter with %s credits using only currently payable actions",
  (credits) => {
    const f = fixture(credits, true);
    const input = buildAiDecisionInput(f.state, "runner", {
      difficulty: "hard",
      decisionId: "tollkeeper-run-window",
      actionNumber: f.state.stateVersion,
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const endRunIndex =
      input.playerView.run!.encounteredIce!.effectiveRunQuote!.subroutines.findIndex(
        (subroutine) => subroutine.type === "end_the_run",
      );
    expect(endRunIndex).toBeGreaterThanOrEqual(0);
    const inputBefore = structuredClone(input);
    const stateHash = hashState(f.state);
    const decision = chooseAiAction(input);
    expect(input).toEqual(inputBefore);
    expect(hashState(f.state)).toBe(stateHash);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    const action = input.legalActions.find(
      (candidate) => candidate.actionId === decision.actionId,
    )!;
    if (credits === 0) {
      expect(decision.evidence).toContain("plan_first_lane:engine_window");
      expect(
        input.legalActions.some((a) => a.type === "break_subroutine"),
      ).toBe(false);
      expect(action.type).toBe("continue_run");
      let ended = apply(f.state, action, decision.selectedChoices);
      const subroutines =
        input.playerView.run!.encounteredIce!.effectiveRunQuote!.subroutines;
      for (let group = 1; ended.run && group < subroutines.length; group++)
        ended = resolveEncounter(ended);
      expect(ended.run).toBeUndefined();
      expect(ended.runner.credits).toBe(0);
      expect(validateGameState(ended).ok).toBe(true);
      assertReplay(f.before, ended);
      return;
    }
    expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(action.type).toBe("break_subroutine");
    if (credits === 1)
      expect(action.payload?.subroutineIndex).toBe(endRunIndex);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    let broken = apply(f.state, action, decision.selectedChoices);
    expect(broken.runner.credits).toBe(credits - 1);
    if (!broken.run?.brokenSubroutineIndexes.includes(endRunIndex)) {
      const nextInput = buildAiDecisionInput(broken, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: input.ownDeckSnapshot!,
      });
      const next = chooseAiAction(nextInput);
      const nextAction = nextInput.legalActions.find(
        (a) => a.actionId === next.actionId,
      )!;
      expect(nextAction.type).toBe("break_subroutine");
      expect(nextAction.payload?.subroutineIndex).toBe(endRunIndex);
      broken = apply(broken, nextAction, next.selectedChoices);
    }
    expect(broken.run?.brokenSubroutineIndexes).toContain(endRunIndex);
    const state = resolveEncounter(broken);
    expect(state.run).toBeDefined();
    expect(state.runner.credits).toBe(0);
    expect(validateGameState(state).ok).toBe(true);
    assertReplay(f.before, state);
  },
);
