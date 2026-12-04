import { afterEach, expect, it } from "vitest";
import { applyAction, getPlayerView } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedDefenseEncounterAugmentation } from "../../../packages/ai/src/corp/defense/encounter-augmentation";
import { fixture, corpDeck, assertReplay, strength } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [3, false, "use"],
  [30, false, "decline"],
  [0, false, "decline"],
  [3, true, "use"],
] as const)(
  "native Defense chooses at %s credits (temporary %s): %s",
  (credits, temporary, option) => {
    const f = fixture({ temporary });
    f.state.runner.credits = credits;
    const before = structuredClone(f.state);
    const input = buildAiDecisionInput(before, "corp", {
      difficulty: "hard",
      decisionId: "sheet-pile-native",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const copy = structuredClone(input);
    const d = chooseAiAction(input);
    expect(input).toEqual(copy);
    expect(d.fallbackUsed).toBe(false);
    expect(d.timeoutUsed).toBe(false);
    const debug = d.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(debug.route).toMatchObject({
      actionId: d.actionId,
      stateVersion: before.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    expect(d.selectedChoices?.selectedOptionIds).toEqual([option]);
    const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(() => selectedDefenseEncounterAugmentation(input, action)).toThrow();
    const result = applyAction(before, {
      matchId: before.matchId,
      side: "corp",
      actionId: d.actionId!,
      clientKnownStateVersion: before.stateVersion,
      selectedChoices: d.selectedChoices!,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.pendingChoice).toBeUndefined();
    expect(strength(result.state)).toBe(option === "use" ? 6 : 2);
    expect(result.state.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
    expect(JSON.stringify(getPlayerView(before, "runner"))).not.toContain(
      "currentEncounterDefenseQuotes",
    );
    assertReplay(before, result.state);
  },
);
