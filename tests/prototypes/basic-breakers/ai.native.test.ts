import "./ai-adapter";
import { afterEach, expect, it } from "vitest";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import { encounter, apply, runnerDeck } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  [629, 473],
  [630, 449],
  [631, 439],
])(
  "routes prototype %s through native runner encounter planning against %s",
  (id, ice) => {
    let state = encounter(id, ice);
    if (id === 631) {
      // A genuine lethal net-damage encounter makes the paid sentry answer relevant.
      for (const ref of [...state.runner.grip]) {
        state.runner.grip.splice(state.runner.grip.indexOf(ref), 1);
        state.runner.stack.push(ref);
        state.cardInstances[ref]!.zone = { side: "runner", zone: "stack" };
      }
    }
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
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
    const before = hashState(state);
    const decision = chooseRunnerAction(input);
    const action = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    );
    expect(hashState(state)).toBe(before);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    expect(action).toBeDefined();
    expect(["pump_breaker", "break_subroutine"]).toContain(action!.type);
    expect(state.cardInstances[action!.source]?.definitionId).toBe(id);
    const pf = decision.decisionDebug!.planFirstDecision!;
    expect(pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
    expect(pf.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: pf.selectedStep!.planInstanceId,
      stepId: pf.selectedStep!.stepId,
    });
    const after = apply(state, action!);
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  },
);
