import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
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

function runTarget(input: AiDecisionInput, serverId: string) {
  const offers = input.legalActions.filter(
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === serverId,
  );
  expect(offers).toHaveLength(1);
  expect(offers[0]).toMatchObject({
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === offers[0]!.actionId,
  )!;
  expect(target.targetServerId).toBe(serverId);
  return target;
}

function keeperTarget(input: AiDecisionInput) {
  const servers = input.playerView.servers.filter(
    (s) => s.ice.length === 1 && s.ice[0]!.definitionId === 464,
  );
  expect(servers).toHaveLength(1);
  return runTarget(input, servers[0]!.id);
}

function expectHqRun(input: AiDecisionInput) {
  const { plan, root, executor, action } = expectCurrentPlanBinding(
    input,
    chooseOwned(input),
    { root: "runner.pressure_central", target: { kind: "server", id: "hq" } },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(action).toMatchObject({
    type: "start_run",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { serverId: "hq" },
  });
  expect(plan).toMatchObject({
    selectedPlan: { moduleId: root.moduleId, target: root.target },
    route: { capabilityId: "pressure_hq_access" },
  });
  return plan;
}

describe("Sperrbezirk public run windows", () => {
  it.each(["cp-5c95-central-last-chance", "cp-5c95-last-click-preparation"])(
    "keeps a live current-turn winning attempt ahead of future ICE preparation (%s)",
    (name) => {
      const input = checkpoint(name);
      const advanced = input.playerView.servers.filter((s) =>
        s.root.some((c) => c.advancementCounters === 2),
      );
      expect(advanced).toHaveLength(1);
      const remote = runTarget(input, advanced[0]!.id);
      expect(remote).toMatchObject({
        pathPassability: "blocked_unpayable",
        pathCost: 10,
        knownAccessState: "known_payoff",
      });
      expect(expectHqRun(input).priority).toMatchObject({
        effectiveClass: "P2",
        horizon: "current_turn",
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
    const signal = (rd.moduleState as { signal: { routePreparation?: string } }).signal;
    expect(signal.routePreparation).not.toBe("targeted_ice_trash");
  });

  it("retains useful multi-turn ICE preparation without the imminent scoring deadline", () => {
    const input = checkpoint("cp-5c95-last-click-preparation");
    input.playerView.opponent.agendaPoints = 0;
    const decision = chooseOwned(input);
    const forgedOrders = input.playerView.own.gripOrHq!.filter(
      (c) => c.definitionId === 298,
    );
    expect(forgedOrders).toHaveLength(1);
    const { plan, root, executor, action } = expectCurrentPlanBinding(
      input,
      decision,
      { root: "runner.pressure_central", target: { kind: "server", id: "rd" } },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(action).toMatchObject({
      type: "play_event",
      source: forgedOrders[0]!.instanceId,
      costs: [{ clicks: 1, credits: 1 }],
      payload: {
        cardImplementationAbilityKey:
          "abilities_on_play_corp_choice_rez_or_trash_ice",
      },
    });
    expect(plan).toMatchObject({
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
    const jettison = input.playerView.own.gripOrHq!.find(
      (c) => c.definitionId === 292,
    )!;
    expect(expectHqRun(input).selectedPlan?.evidenceCodes).toContain(
      "runner_hq_success_window_setup:" + jettison.definitionId,
    );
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
    const target = keeperTarget(input);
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
    const { plan, root, executor, action } = expectCurrentPlanBinding(
      input,
      decision,
      {
        root: "runner.contest_remote",
        target: { kind: "server", id: target.targetServerId },
      },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(action.actionId).toBe(target.actionId);
    expect(plan).toMatchObject({
      selectedPlan: { moduleId: root.moduleId, target: root.target },
      priority: { effectiveClass: "P2" },
      route: { capabilityId: "contest_remote" },
    });
  });

  it("retains the ordinary reserve outside the two-point scoring window", () => {
    const input = checkpoint("cp-b815-remote-credit-reserve");
    input.playerView.opponent.agendaPoints = 2;
    const target = keeperTarget(input);
    expect(target.prerunReserveQuote?.riskTolerance).toBe("standard");
    expect(chooseOwned(input).actionId).not.toBe(target.actionId);
  });

  it("does not invent access when the Keeper payment is actually missing", () => {
    const input = checkpoint("cp-b815-remote-credit-reserve");
    input.playerView.own.credits = 0;
    const target = keeperTarget(input);
    expect(target.pathPassability).toBe("blocked_unpayable");
    expect(chooseOwned(input).actionId).not.toBe(target.actionId);
  });
});
