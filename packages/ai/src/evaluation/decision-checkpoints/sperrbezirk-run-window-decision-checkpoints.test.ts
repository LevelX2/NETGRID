import { readFileSync } from "node:fs";
import type { AiDecisionInput } from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function checkpoint(name: string) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/${name}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(cp.validation).toMatchObject({
    snapshotHashMatches: true,
    sideSafeInput: true,
    legalActionSetMatchesHistoricalAudit: true,
    publicEventPrefixComplete: true,
    humanPrivateHandExcluded: true,
  });
  const input: AiDecisionInput = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  restoreAiRuntimeCheckpoint(
    input,
    cp.input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  return input;
}

function chooseOwned(input: AiDecisionInput) {
  const before = JSON.stringify({
    view: input.playerView,
    actions: input.legalActions,
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(
    input.legalActions.some(
      (a) =>
        a.actionId === decision.actionId &&
        a.expiresAtStateVersion === input.playerView.stateVersion,
    ),
  ).toBe(true);
  expect(
    JSON.stringify({ view: input.playerView, actions: input.legalActions }),
  ).toBe(before);
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return decision;
}

describe("Sperrbezirk public run windows", () => {
  it.each(["cp-5c95-central-last-chance", "cp-5c95-last-click-preparation"])(
    "keeps a live current-turn winning attempt ahead of future ICE preparation (%s)",
    (name) => {
      const input = checkpoint(name);
      const remote = evaluateRunnerRunTargets({ input }).find(
        (r) => r.actionId === "rs.r2",
      )!;
      expect(remote).toMatchObject({
        pathPassability: "blocked_unpayable",
        pathCost: 10,
        knownAccessState: "known_payoff",
      });
      const decision = chooseOwned(input);
      expect(decision.actionId).toBe("rs.hq");
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        rootPlanInstanceId: "pa7nez1ioecg7mf06q1uwqq57o",
        selectedPlan: {
          moduleId: "runner.pressure_central",
          target: { id: "hq" },
        },
        priority: { effectiveClass: "P2", horizon: "current_turn" },
        route: {
          actionId: "rs.hq",
          stateVersion: input.playerView.stateVersion,
        },
      });
    },
  );

  it("does not admit a last-click ICE preparation beyond the public deadline", () => {
    const input = checkpoint("cp-5c95-last-click-preparation");
    chooseOwned(input);
    const rd = residentPlanPortfolioSnapshot(input)!.instances.find(
      (p) => p.moduleId === "runner.pressure_central" && p.target?.id === "rd",
    )!;
    expect(rd.phase).not.toBe("develop_payoff");
    expect(JSON.stringify(rd.moduleState)).not.toContain(
      '"routePreparation":"targeted_ice_trash"',
    );
  });

  it("retains useful multi-turn ICE preparation without the imminent scoring deadline", () => {
    const input = checkpoint("cp-5c95-last-click-preparation");
    input.playerView.opponent.agendaPoints = 0;
    const decision = chooseOwned(input);
    expect(decision.actionId).toBe("rh.c1ub.c1ub.382");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: {
        moduleId: "runner.pressure_central",
        target: { id: "rd" },
        phase: "develop_payoff",
      },
      priority: { effectiveClass: "P4", horizon: "multi_turn" },
    });
  });

  it("retains the admitted first HQ setup with a useful removal payoff", () => {
    const input = checkpoint("cp-meta-434-r8-hq-window-g27");
    const decision = chooseOwned(input);
    expect(decision.actionId).toBe("rs.hq");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: "pa7nez1ioecg7mf06q1uwqq57o",
      selectedPlan: { moduleId: "runner.pressure_central" },
      route: { actionId: "rs.hq", stateVersion: input.playerView.stateVersion },
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.evidenceCodes,
    ).toContain("runner_hq_success_window_setup:292");
  });

  it.each(["cp-5c95-hq-first-preparation", "cp-5c95-hq-repeated-preparation"])(
    "removes the fictional HQ setup payoff at %s",
    (name) => {
      const input = checkpoint(name);
      chooseOwned(input);
      const owner = residentPlanPortfolioSnapshot(input)!.instances.find(
        (p) =>
          p.moduleId === "runner.pressure_central" && p.target?.id === "hq",
      )!;
      expect(owner).toBeDefined();
      const signal = (
        owner.moduleState as {
          signal: {
            evidenceCode: string;
            marginalValue: number;
            runActionEvidence?: Record<string, string[]>;
          };
        }
      ).signal;
      expect(signal.evidenceCode).not.toContain("hq_success_window_setup");
      expect(signal.marginalValue).toBeLessThan(320);
      expect(JSON.stringify(signal.runActionEvidence)).not.toContain(
        "success_window_setup",
      );
    },
  );

  it("contests the protected two-point scoring window through the single Keeper (B815 D57)", () => {
    const input = checkpoint("cp-b815-remote-credit-reserve");
    const target = evaluateRunnerRunTargets({ input }).find(
      (r) => r.actionId === "rs.r1",
    )!;
    expect(target).toMatchObject({
      pathPassability: "reachable",
      pathCost: 10,
      knownAccessState: "unknown",
      prerunReserveQuote: {
        purpose: "contest",
        riskTolerance: "terminal_remote_last_chance",
        requiredCredits: 0,
      },
    });
    const decision = chooseOwned(input);
    expect(decision.actionId).toBe("rs.r1");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: "p1p4xezjcxov79rno40lq3f7rv",
      selectedPlan: { moduleId: "runner.contest_remote", target: { id: "r1" } },
      priority: { effectiveClass: "P2" },
      route: { actionId: "rs.r1", stateVersion: input.playerView.stateVersion },
    });
  });

  it("retains the ordinary reserve outside the two-point scoring window", () => {
    const input = checkpoint("cp-b815-remote-credit-reserve");
    input.playerView.opponent.agendaPoints = 2;
    const target = evaluateRunnerRunTargets({ input }).find(
      (r) => r.actionId === "rs.r1",
    )!;
    expect(target.prerunReserveQuote?.riskTolerance).toBe("standard");
    expect(chooseOwned(input).actionId).not.toBe("rs.r1");
  });

  it("does not invent access when the Keeper payment is actually missing", () => {
    const input = checkpoint("cp-b815-remote-credit-reserve");
    input.playerView.own.credits = 0;
    expect(
      evaluateRunnerRunTargets({ input }).find((r) => r.actionId === "rs.r1")
        ?.pathPassability,
    ).toBe("blocked_unpayable");
    expect(chooseOwned(input).actionId).not.toBe("rs.r1");
  });
});
