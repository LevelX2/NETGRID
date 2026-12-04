import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedDefenseEncounterAugmentation } from "../../../packages/ai/src/corp/defense/encounter-augmentation";
import {
  fixture,
  temporaryFixture,
  corpDeck,
  apply,
  offer,
  assertReplay,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [true, false],
  [false, false],
  [true, true],
])(
  "native Defense resolves encounter augmentation (program: %s, temporary: %s)",
  (program, temporary) => {
    const f = temporary
      ? temporaryFixture()
      : fixture(program ? [266, 224] : []);
    if (program) {
      const facedown = f.state.runner.rig.programs.find(
        (id) => f.state.cardInstances[id]!.definitionId === 224,
      )!;
      f.state.cardInstances[facedown]!.faceup = false;
    }
    const before = structuredClone(f.state);
    function decide(s: typeof before) {
      const input = buildAiDecisionInput(s, "corp", {
        difficulty: "hard",
        decisionId: "mule-native",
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
        stateVersion: s.stateVersion,
        planInstanceId: debug.selectedStep!.planInstanceId,
        stepId: debug.selectedStep!.stepId,
      });
      const r = applyAction(s, {
        matchId: s.matchId,
        side: "corp",
        actionId: d.actionId!,
        clientKnownStateVersion: s.stateVersion,
        selectedChoices: d.selectedChoices!,
      });
      if (!r.ok) throw Error(JSON.stringify(r.error));
      return { state: r.state, d, input };
    }
    let r = decide(before);
    expect(r.d.selectedChoices?.selectedOptionIds).toEqual([
      program ? "use" : "decline",
    ]);
    expect(() =>
      selectedDefenseEncounterAugmentation(
        r.input,
        r.input.legalActions[0]!,
        undefined,
      ),
    ).toThrow();
    if (program) {
      const opened = apply(r.state, offer(r.state, "runner", "continue_run"));
      expect(opened.pendingChoice?.source).toContain("trash_installed_program");
      r = decide(opened);
      expect(r.state.runner.heap).toContain(opened.runner.rig.programs[0]);
    }
    assertReplay(before, r.state);
  },
);
