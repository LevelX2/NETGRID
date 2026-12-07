import { afterEach, expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { chooseRunnerAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "./match-runtime-memory";
import { input } from "../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  chooseBoxProgram,
  mysteryBoxPosition,
} from "../../../engine/src/test-fixtures/mystery-box";

afterEach(resetResidentPlanPortfolioMemory);

it.each(["joan", "umbrella", "backup"] as const)(
  "completes the controlled revealed-program continuation through native AI decisions with %s",
  (protection) => {
    // Controlled prefix: the Runner has already chosen the Box and its program.
    // This verifies the actual response owner, not free selection of a Box plan.
    const f = mysteryBoxPosition(protection);
    let state = chooseBoxProgram(f.state, f.target);
    try {
      for (let step = 0; step < 10 && state.pendingChoice; step++) {
        const decision = chooseRunnerAction(input(state));
        if (!decision.actionId)
          throw Error("Missing native AI response action");
        expect(decision.fallbackUsed).toBe(false);
        expect(decision.timeoutUsed).toBe(false);
        const plan = decision.decisionDebug?.planFirstDecision;
        if (plan?.lane === "engine_window") {
          expect(plan?.executionOrigin?.leafPlanInstanceId).toBe(
            "rules.window_resolution",
          );
          expect(plan?.engineWindowAction?.actionId).toBe(decision.actionId);
        } else {
          expect(plan?.lane).toBe("plan");
          expect(plan?.selectedPlan?.moduleId).toBeTruthy();
          expect(plan?.route?.actionId).toBe(decision.actionId);
        }
        expect(plan?.executionOrigin?.leafPlanInstanceId).toBe(
          plan?.leafExecutorInstanceId,
        );
        expect(plan?.selectedStep?.stepId).toBeTruthy();
        const result = applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: decision.actionId,
          clientKnownStateVersion: state.stateVersion,
          ...(decision.selectedChoices
            ? { selectedChoices: decision.selectedChoices }
            : {}),
        });
        if (!result.ok) throw Error(JSON.stringify(result.error));
        state = result.state;
      }
      expect(state.pendingChoice).toBeUndefined();
      expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
      expect(state.runner.rig.programs).toContain(f.target);
      expect(
        state.runner.rig.programs.filter((id) => id === f.target),
      ).toHaveLength(1);
      const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    } finally {
      releaseAiMatchRuntime(state.matchId);
    }
  },
);
