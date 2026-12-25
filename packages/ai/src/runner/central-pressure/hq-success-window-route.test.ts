import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import type { AiDecisionInput } from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { projectRunnerRunActions } from "../../actions/run-action-projection";
import { runnerCentralPressureRunTracePurpose } from "./central-pressure-plan-module";
import { runnerHqSuccessWindowSetupAssessment } from "../../runtime/runner-start-run-score";

afterEach(resetResidentPlanPortfolioMemory);

describe("HQ success-window value belongs to its admitted route", () => {
  it.each([
    [13, "corp_lose_credits", 0, true],
    [5, "runner_spend_corp_lose_credits", 3, true],
    [27, "corp_lose_credits", 3, true],
    [27, "corp_lose_credits", 0, false],
  ] as const)(
    "describes the selected HQ replacement from G%i with replacement %s and %i Corp credits",
    (game, replacement, credits, isCreditDenial) => {
      const fixture = JSON.parse(
        readFileSync(
          new URL(
            `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r8-hq-window-g${game}.json`,
            import.meta.url,
          ),
          "utf8",
        ),
      );
      const input: AiDecisionInput = {
        ...fixture.input,
        ...buildAiDecisionInputDto(fixture.input),
      };
      input.playerView.opponent.credits = credits;
      const projections = projectRunnerRunActions({ input });
      const event = projections.find(
        (projection) => projection.accessReplacement === replacement,
      )!;
      const basic = projections.find(
        (projection) => projection.actionId === currentOffer(input, "start_run", "hq").actionId,
      )!;
      expect(Boolean(runnerCentralPressureRunTracePurpose(input, event))).toBe(
        isCreditDenial,
      );
      expect(
        runnerCentralPressureRunTracePurpose(input, basic),
      ).toBeUndefined();
    },
  );
  it("retains the original basic HQ preparation preceding the actual G27 removal", () => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r8-hq-window-g27.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input: AiDecisionInput = {
      ...cp.input,
      ...buildAiDecisionInputDto(cp.input),
    };
    restoreAiRuntimeCheckpoint(
      input,
      cp.input.ownDeckSnapshot.deckSnapshotId,
      cp.runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(currentOffer(input, "start_run", "hq").actionId);
    expect(decision.fallbackUsed).toBe(false);
    expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
      target: { kind: "server", id: "hq" },
    });
    const owner = residentPlanPortfolioSnapshot(input)!.instances.find(
      (p) => p.moduleId === "runner.pressure_central" && p.target?.id === "hq",
    )!;
    const targets = evaluateRunnerRunTargets({ input });
    const basic = currentOffer(input, "start_run", "hq");
    const route = targets.find((target) => target.actionId === basic.actionId)!;
    expect(runnerHqSuccessWindowSetupAssessment(input, basic, route, targets))
      .toMatchObject({ sourceDefinitionId: 292 });
    expect(owner.moduleState).toMatchObject({
      signal: { runActionIds: expect.arrayContaining([basic.actionId]) },
    });
  });
  it.each([13, 5])(
    "does not transfer the basic run's preparation bonus to a different event in G%i",
    (game) => {
      const cp = JSON.parse(
        readFileSync(
          new URL(
            `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r8-hq-window-g${game}.json`,
            import.meta.url,
          ),
          "utf8",
        ),
      );
      const input: AiDecisionInput = {
        ...cp.input,
        ...buildAiDecisionInputDto(cp.input),
      };
      const targets = evaluateRunnerRunTargets({ input });
      const basic = targets.find((e) => e.actionId === currentOffer(input, "start_run", "hq").actionId)!;
      const event = targets.find(
        (e) => e.targetServerId === "hq" && e.actionId !== basic.actionId,
      )!;
      expect(basic.recommendation).toBe("run_now");
      expect(basic.fundingNeed.reason).toBe("none");
      expect(basic.routeQuote?.fundingGap).toBe(0);
      expect(basic.runActionProjection.sourceKind).toBe("basic_action");
      const eventAction = input.legalActions.find((a) => a.actionId === event.actionId)!;
      expect(runnerHqSuccessWindowSetupAssessment(input, eventAction, event, targets))
        .toBeUndefined();
      expect(event.score).toBeLessThan(0);
      restoreAiRuntimeCheckpoint(
        input,
        cp.input.ownDeckSnapshot.deckSnapshotId,
        cp.runtime,
      );
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed).toBe(false);
      expect(
        input.legalActions.some((a) => a.actionId === decision.actionId),
      ).toBe(true);
      expect(decision.actionId).not.toBe(event.actionId);
      const owner = residentPlanPortfolioSnapshot(input)!.instances.find(
        (p) =>
          p.moduleId === "runner.pressure_central" && p.target?.id === "hq",
      )!;
      expect(owner.moduleState).toMatchObject({
        signal: {
          runActionExclusions: {
            [event.actionId]: expect.any(Array),
          },
          runActionRouteDiagnostics: {
            [event.actionId]: { rawRouteScore: event.score },
          },
        },
      });
      const admitted = (
        owner.moduleState as { signal: { runActionIds: string[] } }
      ).signal.runActionIds;
      expect(admitted).not.toContain(event.actionId);
    },
  );
});
