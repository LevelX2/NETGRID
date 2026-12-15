import { applyAction } from "@netgrid/engine";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  pumpVariableDecoder,
  variableAccessFixture,
  variableRunnerDeck,
} from "../../../../../tests/cards/variable-access-code/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it.each([6, 5])(
  "chooses a real route at %i credits before two separate one-credit pumps",
  (credits) => {
    const f = variableAccessFixture({
      credits,
      scenarioKey: `after-pump-${credits}`,
    });
    const state = pumpVariableDecoder(f.encounter, f.primary);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-variable-access-code",
        side: "runner",
        cards: variableRunnerDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    expect(
      input.playerView.run?.encounteredIce?.effectiveRunQuote
        ?.breakSubroutineAdditionalCostPerSubroutine,
    ).toBe(3);
    const chosen = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    const stop = input.legalActions.find((a) => a.type === "continue_run");
    expect(stop?.payload?.encounterWillEndRun).toBe(true);
    const pass = input.legalActions.find((a) => a.type === "break_subroutine");
    if (credits === 6) {
      expect(pass?.costs).toEqual([{ credits: 4 }]);
      expect(chosen?.actionId).toBe(pass?.actionId);
    } else {
      expect(pass).toBeUndefined();
      expect(chosen?.actionId).toBe(stop?.actionId);
    }
    expect(chosen).toBeDefined();
    const actual = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: chosen!.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "rip-ai-break",
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!actual.ok) throw Error(actual.error.message);
    expect(cardCounterAmount(actual.state, f.primary, "rip")).toBe(
      credits === 6 ? 2 : 3,
    );
    if (credits === 6) {
      expect(actual.state.runner.credits).toBe(0);
      const passed = apply(
        actual.state,
        "runner",
        (a) => a.type === "continue_run",
      );
      expect(passed.run).toBeDefined();
      expect(cardCounterAmount(passed, f.primary, "rip")).toBe(3);
      const alternative = apply(
        state,
        "runner",
        (a) => a.actionId === stop?.actionId,
      );
      expect(alternative.run).toBeUndefined();
      expect(alternative.runner.credits).toBe(4);
      expect(cardCounterAmount(alternative, f.primary, "rip")).toBe(3);
    } else {
      expect(actual.state.run).toBeUndefined();
      expect(actual.state.runner.credits).toBe(3);
    }
  },
);

it.each([6, 5])(
  "prices the complete two-pump passage before committing %i credits",
  (credits) => {
    const f = variableAccessFixture({
      credits,
      scenarioKey: `before-pump-${credits}`,
    });
    const state = f.encounter;
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-variable-code-preparation",
        side: "runner",
        cards: variableRunnerDeck,
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const chosen = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    const continueAction = input.legalActions.find(
      (a) => a.type === "continue_run",
    );
    const pump = input.legalActions.find(
      (a) => a.type === "pump_breaker" && a.source === f.primary,
    );
    expect(pump?.costs).toEqual([{ credits: 1 }]);
    expect(continueAction?.payload?.encounterWillEndRun).toBe(true);
    expect(chosen?.actionId).toBe(
      (credits === 6 ? pump : continueAction)?.actionId,
    );
    const transition = (actionId: string) => {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId,
        clientKnownStateVersion: state.stateVersion,
        idempotencyKey: "rip-ai-compare",
      });
      if (!result.ok) throw Error(result.error.message);
      return result.state;
    };
    if (!chosen || !pump || !continueAction) throw Error("missing alternative");
    const chosenState = transition(chosen.actionId);
    const otherState = transition(
      (credits === 6 ? continueAction : pump).actionId,
    );
    const [pumped, stopped] =
      credits === 6 ? [chosenState, otherState] : [otherState, chosenState];
    expect(stopped.run).toBeUndefined();
    expect(stopped.runner.credits).toBe(credits);
    expect(cardCounterAmount(stopped, f.primary, "rip")).toBe(2);
    expect(pumped.run).toBeDefined();
    expect(pumped.runner.credits).toBe(credits - 1);
    expect(cardCounterAmount(pumped, f.primary, "rip")).toBe(2);
    const secondPump = apply(
      pumped,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.primary,
    );
    const after = buildAiDecisionInput(secondPump, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-variable-code-after-pump",
        side: "runner",
        cards: variableRunnerDeck,
      },
    });
    expect(
      after.legalActions.some(
        (a) => a.type === "break_subroutine" && a.source === f.primary,
      ),
    ).toBe(credits === 6);
  },
);
