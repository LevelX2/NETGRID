import { afterEach, expect, it } from "vitest";
import { validateGameState } from "@netgrid/engine";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { corpScorelineFeasibilityForDecisionInput } from "../../runtime/corp-scoreline-feasibility";
import { verifyReplay } from "../../simulation/corp-fort.test-support";
import { visibleRoute } from "./agenda-access-routes.test-support";

afterEach(resetResidentPlanPortfolioMemory);

for (const program of [274, 701] as const)
  it.each([true, false])(
    "binds the chosen response to visible access " +
      program +
      " when the Corp can still win (%s)",
    (installed) => {
      const { game, before } = visibleRoute(program, installed, true);
      const { trace, action, input, decision } = game.decide();
      const line = corpScorelineFeasibilityForDecisionInput(input)!;
      expect(line).toMatchObject({
        feasible: true,
        pointsToWin: 7,
        maxReachablePoints: 8,
      });
      expect(line.affordableScoreActionIds).toHaveLength(
        program === 274 ? 1 : 2,
      );
      expect(decision.selectionKind).toBe("direct");
      expect(trace.selectedPlan?.moduleId).toBe(
        installed ? "corp.score_agenda" : "corp.defend_servers",
      );
      expect(trace.route).toMatchObject({
        actionId: action.actionId,
        actionType: installed ? "install_card" : "draw_card",
        capabilityId: installed
          ? "install_score_agenda"
          : "develop_score_protection",
        stepId: trace.selectedStep!.stepId,
        planInstanceId: trace.selectedStep!.planInstanceId,
        stateVersion: game.state.stateVersion,
      });
      const original = game.state;
      game.apply(action, decision.selectedChoices);
      expect(game.state.corp.clicks).toBe(original.corp.clicks - 1);
      expect(game.state.corp.credits).toBe(original.corp.credits);
      if (!installed) {
        expect(trace.selectedStep!.needId).toContain(
          "score-protection:agenda:",
        );
        expect(game.state.corp.hq).toHaveLength(original.corp.hq.length + 1);
        verifyReplay(before, game.state);
        return;
      }
      expect(line.affordableScoreActionIds).toContain(action.actionId);
      const fort = game.state.corp.servers.find((s) =>
        s.root.includes(action.source),
      )!;
      expect(fort.ice).toHaveLength(0);

      // Controlled continuation after the chosen head. Comparable exposure
      // is no guarantee of safety even after a successful installation.
      game.perform("end_turn");
      game.perform(
        "start_run",
        (a) => a.payload?.serverId === fort.id,
        "runner",
      );
      game.perform("access_card", () => true, "runner");
      game.perform("steal_agenda", () => true, "runner");
      expect(game.state.runner.scoreArea).toContain(action.source);
      if (program === 701) {
        game.perform("gain_credit", () => true, "runner");
        game.perform("gain_credit", () => true, "runner");
        game.perform(
          "start_run",
          (a) => a.payload?.serverId === "hq",
          "runner",
        );
        game.perform("rez_ice");
        game.perform("pump_breaker", () => true, "runner");
        game.perform("break_subroutine", () => true, "runner");
        game.perform("continue_run", () => true, "runner");
        game.perform("continue_run", () => true, "runner");
        game.perform("access_card", () => true, "runner");
        game.perform("steal_agenda", () => true, "runner");
      }
      expect(game.state.winner).toBe("runner");
      expect(validateGameState(game.state).ok).toBe(true);
      verifyReplay(before, game.state);
    },
  );
