import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../engine/src/index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { selectedDefenseEncounterAugmentation } from "../corp/defense/encounter-augmentation";
import {
  fixture,
  temporaryFixture,
  corpDeck,
  apply,
  offer,
  assertReplay,
} from "../../../../tests/maintenance-window/mule/fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [true, false],
  [false, false],
  [true, true],
])(
  "native Defense resolves encounter augmentation (program: %s, temporary: %s)",
  (program, temporary) => {
    const f = temporary ? temporaryFixture() : fixture(program ? [266] : []);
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
      const selectedId = (
        r.d.selectedChoices!.selectedOptionIds as string[]
      )[0];
      const candidates = opened.pendingChoice!.options.filter(
        (o) =>
          typeof o.value === "string" &&
          opened.runner.rig.programs.includes(o.value) &&
          selectedId === `card_${publicInstallationOf(opened, o.value)}`,
      );
      expect(candidates).toHaveLength(1);
      const chosen = candidates[0]!;
      const visibleOption = r.input.playerView.pendingChoice?.options.find(
        (o) => o.id === selectedId,
      );
      expect(visibleOption?.value).toBe(
        publicInstallationOf(opened, chosen.value as string),
      );
      expect(r.state.runner.heap).toContain(chosen.value);
      expect(r.state.runner.rig.programs).not.toContain(chosen.value);
    }
    assertReplay(before, r.state);
  },
);
