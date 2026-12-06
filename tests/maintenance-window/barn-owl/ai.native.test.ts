import { afterEach, expect, it } from "vitest";
import {
  hashState,
  applyRandomizedTraceBidSelection,
  quoteRandomizedTraceBidSelection,
  validateGameState,
} from "../../../packages/engine/src/index";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { apply, fixture, corpDeck, runnerDeck, assertReplay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "natively resolves both sides' trace choices and resumes the encounter in %s",
  (profile) => {
    const f = fixture({ profile });
    let state = f.state;
    const bids = new Set<string>();
    for (let step = 0; state.run && step < 8; step++) {
      const side = state.activeSide;
      const deck = side === "corp" ? corpDeck : runnerDeck;
      const input = buildAiDecisionInput(state, side, {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: deck.id,
          side,
          cards: deck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const hash = hashState(state);
      const decision = chooseAiAction(input, {
        quoteRandomizedTraceBidSelection: (request) =>
          quoteRandomizedTraceBidSelection(state, request),
      });
      expect(hashState(state)).toBe(hash);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const actionId =
        decision.selectionKind === "engine_randomized_trace_bid_selection"
          ? decision.engineCommand.quote.actionId
          : decision.actionId;
      const plan = decision.decisionDebug!.planFirstDecision!;
      if (plan.selectionAuthority === "engine_window") {
        expect(input.legalActions).toHaveLength(1);
        expect(plan.leafExecutorInstanceId).toBe("rules.window_resolution");
        expect(plan.engineWindowAction).toMatchObject({ actionId });
        expect(plan.executionOrigin).toMatchObject({
          leafPlanInstanceId: "rules.window_resolution",
          stateVersion: state.stateVersion,
          timingPoint: state.timingPoint,
        });
      } else {
        expect(plan.selectedPlan?.moduleId).toBe(
          side === "corp" ? "corp.defend_servers" : "runner.convert_run_window",
        );
        expect(plan.route).toMatchObject({
          actionId,
          stateVersion: state.stateVersion,
          planInstanceId: plan.selectedStep!.planInstanceId,
          stepId: plan.selectedStep!.stepId,
        });
      }
      const action = input.legalActions.find((a) => a.actionId === actionId)!;
      expect(action).toBeDefined();
      if (state.trace) {
        expect(action.type).toBe("resolve_choice");
        if (
          decision.selectionKind !== "engine_randomized_trace_bid_selection"
        ) {
          expect(decision.selectedChoices?.choiceId).toBe(
            state.pendingChoice!.choiceId,
          );
          const selectedIds = decision.selectedChoices?.selectedOptionIds;
          if (!Array.isArray(selectedIds) || selectedIds.length !== 1)
            throw Error("Expected one native trace bid");
          expect(state.pendingChoice!.options.map((o) => o.id)).toContain(
            selectedIds[0],
          );
        }
        bids.add(side);
      }
      if (decision.selectionKind === "engine_randomized_trace_bid_selection") {
        expect(decision.engineCommand.quote).toMatchObject({
          actionId: action.actionId,
          choiceId: state.pendingChoice!.choiceId,
          stateVersion: state.stateVersion,
        });
        const result = applyRandomizedTraceBidSelection(
          state,
          decision.engineCommand,
        );
        if (!result.ok) throw Error(result.error.message);
        expect(result.receipt.selectedLegalAction.actionId).toBe(
          action.actionId,
        );
        state = result.state;
        expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      } else {
        state = apply(state, action, decision.selectedChoices);
      }
    }
    expect([...bids].sort()).toEqual(["corp", "runner"]);
    expect(state.trace).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run).toBeUndefined();
    assertReplay(f.before, state);
  },
);
