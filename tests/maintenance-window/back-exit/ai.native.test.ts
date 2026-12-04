import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedDefenseRootToHq } from "../../../packages/ai/src/corp/defense/root-to-hq";
import { fixture, run, corpDeck, assertReplay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([599, 674])(
  "native Defense rescues %s through its exact current choice and applies it",
  (definition) => {
    const f = fixture(definition),
      before = structuredClone(f.state),
      state = run(f);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      decisionId: "back-exit-native",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const copy = structuredClone(input),
      d = chooseAiAction(input);
    expect(input).toEqual(copy);
    expect(d.fallbackUsed).toBe(false);
    expect(d.timeoutUsed).toBe(false);
    expect(d.selectedChoices?.selectedOptionIds).toEqual([f.target]);
    const debug = d.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(debug.route).toMatchObject({
      actionId: d.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(() => selectedDefenseRootToHq(input, action)).toThrow();
    const drift = structuredClone(input);
    drift.playerView.stateVersion++;
    expect(() =>
      selectedDefenseRootToHq(
        drift,
        action,
        residentPlanPortfolioSnapshot(input),
      ),
    ).toThrow();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: d.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: d.selectedChoices!,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.corp.hq).toContain(f.target);
    expect(result.state.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
    expect(result.state.run?.breach).toBeDefined();
    assertReplay(before, result.state);
  },
);
