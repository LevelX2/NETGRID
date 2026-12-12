import { byCurrentRun, currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  { name: "g25-d46", onlyHq: false },
  { name: "g25-d46", onlyHq: true },
  { name: "g38-d208", onlyHq: false },
])(
  "binds coverage or independent liquidity in $name with only HQ offered=$onlyHq",
  ({ name, onlyHq }) => {
    const fixture = JSON.parse(
      readFileSync(
        new URL(`fixtures/meta490-${name}.json`, import.meta.url),
        "utf8",
      ),
    );
    expect(Object.keys(fixture.validation)).toHaveLength(9);
    expect(
      Object.values(fixture.validation).every((value) => value === true),
    ).toBe(true);
    const input = {
      ...fixture.input,
      ...buildAiDecisionInputDto(fixture.input),
    } as AiDecisionInput;
    bindPublicBoardStealQuoteCompanion(input);
    if (onlyHq) {
      // Isolate HQ offers. This does not certify fresh HQ knowledge or a funding need.
      input.legalActions = input.legalActions.filter(
        (action) =>
          action.payload?.serverId !== "rd" &&
          action.payload?.serverId !== "archives",
      );
      input.playerView.legalActions = input.legalActions;
    }
    if (name === "g38-d208") {
      const target = evaluateRunnerRunTargets({ input }).find(
        byCurrentRun(input, "r1"),
      )!;
      expect(target).toMatchObject({
        pathPassability: "blocked_unpayable",
        accessPayoffContestable: false,
        accessPayoffRequiresFunding: true,
      });
      const unquoted = structuredClone(input);
      delete unquoted.playerView.servers.find((server) => server.id === "r1")!
        .runnerAgendaStealCostQuote;
      expect(
        evaluateRunnerRunTargets({ input: unquoted }).find(
          (entry) => entry.actionId === target.actionId,
        )?.accessPayoffRequiresFunding,
      ).toBeUndefined();
    }
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      fixture.input.ownDeckSnapshot.deckSnapshotId,
      fixture.runtime,
    );
    restoreResidentPlanPortfolioMemorySnapshot(
      input,
      structuredClone(fixture.runtime.residentPlanPortfolio),
    );

    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    if (onlyHq) {
      const { root, executor, action, portfolio } = expectCurrentPlanBinding(
        input,
        decision,
        {
          root: "runner.economy",
          executor: "runner.economy",
          target: { kind: "capability", id: "runner-portfolio-credit-reserve" },
        },
      );
      expect(action.type).toBe("gain_credit");
      expect(root.instanceId).toBe(executor.instanceId);
      expect(root.parentInstanceId).toBeUndefined();
      expect(root.moduleState).toMatchObject({
        kind: "economy",
        need: {
          kind: "portfolio_reserve",
          currentCreditsAtRevalidation: input.playerView.own.credits,
        },
      });
      expect(
        evaluateRunnerRunTargets({ input }).find(
          byCurrentRun(input, "hq"),
        ),
      ).toMatchObject({
        accessPayoff: "unknown",
        routeQuote: { reachability: "conditional_access", fundingGap: 0 },
        fundingNeed: { reason: "post_run_floor_gap", postRunFloorGap: 1 },
      });
      const hq = portfolio.instances.find(
        (plan) =>
          plan.moduleId === "runner.pressure_central" &&
          plan.target?.id === "hq",
      );
      expect(hq?.moduleState).toMatchObject({
        signal: {
          reachable: false,
          evidenceCode: "runner_central_pressure_below_material_value:hq",
        },
      });
      expect(hq?.moduleState).not.toHaveProperty("signal.supportNeedId");
      return;
    }
    const draw = currentOffer(input, "draw_card");
    expect(decision.actionId).toBe(draw.actionId);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: draw.actionId,
      capabilityId: "draw_for_answer_breaker_wall",
      stateVersion: input.playerView.stateVersion,
    });
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const executor = portfolio.instances.find(
      (entry) => entry.instanceId === portfolio.executorInstanceId,
    )!;
    expect(executor.moduleId).toBe("runner.rig_and_coverage");
    expect(executor.moduleState).toMatchObject({
      phase: "draw_for_answer",
      gap: {
        needKind: "cost_ineffective_coverage",
        requiredRole: "breaker_wall",
        answerInHand: false,
        installActionIds: [],
        recoveryMode: "draw_for_known_role",
        drawForAnswerActionIds: expect.arrayContaining([draw.actionId]),
      },
    });
    expect(
      decision.decisionDebug?.actionAlternatives?.find(
        (action) => action.actionId === draw.actionId,
      )?.excluded,
    ).not.toBe(true);
  },
);
