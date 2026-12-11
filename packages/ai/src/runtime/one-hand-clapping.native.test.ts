import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  encounterIce,
  finishRun,
  oneHandClappingRunnerDeck,
  oneHandClappingSetup,
} from "../../../engine/src/test-fixtures/one-hand-clapping-fixture";
import { runnerEncounterPaymentForAction } from "./runner-encounter-credit-budget";
import type { GameState } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
function inputFor(s: GameState) {
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: oneHandClappingRunnerDeck.id,
      side: "runner",
      cards: oneHandClappingRunnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}

it.each([true, false])(
  "native run owner pays mixed Stealth and refuses ordinary pool substitution (funded=%s)",
  (funded) => {
    const f = oneHandClappingSetup(449, true);
    // Controlled continuation: one own credit requires exactly one external Stealth credit.
    f.state.cardInstances[f.breaker]!.counters = { bit: 1 };
    f.state.cardInstances[f.cloak!]!.counters = { bit: funded ? 1 : 0 };
    f.state.runner.credits = funded ? 0 : 20;
    const before = structuredClone(f.state);
    let s = encounterIce(f.state, "hq", 449);
    const input = inputFor(s);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(funded ? "break_subroutine" : "continue_run");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject(
      funded
        ? {
            selectedPlan: { moduleId: "runner.convert_run_window" },
            route: { actionId: action.actionId, stateVersion: s.stateVersion },
          }
        : {
            selectionAuthority: "engine_window",
            engineWindowAction: {
              actionId: action.actionId,
              reasonCode: "engine_window_single_legal_resolution",
            },
          },
    );
    if (!funded)
      expect(input.legalActions.map((a) => a.type)).toEqual(["continue_run"]);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedStep,
    ).toBeDefined();
    if (funded) {
      expect(action.source).toBe(f.breaker);
      expect(runnerEncounterPaymentForAction(input, action)).toMatchObject({
        affordable: true,
        cashCost: 0,
        restrictedSpent: 2,
      });
    }
    const result = applyAction(s, {
      matchId: s.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: s.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw new Error(result.error.message);
    s = result.state;
    if (funded) {
      expect(s.run?.brokenSubroutineIndexes).toEqual([0]);
      expect(s.cardInstances[f.breaker]?.counters?.bit ?? 0).toBe(0);
      expect(s.cardInstances[f.cloak!]?.counters?.bit ?? 0).toBe(0);
      s = finishRun(s);
      expect(s.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
      expect(s.runner.credits).toBe(0);
    } else {
      expect(s.run).toBeUndefined();
      expect(s.runner.credits).toBe(20);
      expect(s.cardInstances[f.breaker]?.counters?.bit).toBe(1);
    }
    expect(validateGameState(s).ok).toBe(true);
    const replay = replayEvents(
      before,
      s.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(s));
  },
);
