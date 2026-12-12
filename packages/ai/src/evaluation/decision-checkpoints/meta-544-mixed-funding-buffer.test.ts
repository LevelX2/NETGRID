import { byCurrentRun, currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { currentRunnerResourceModel } from "../../test-fixtures/current-runner-resource-model.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import {
  evaluateRunnerRunTargets,
  buildRunnerEconomyPosture,
} from "../../runner-run-target-evaluation";
import { runnerRunFundingSupport } from "../../run-analysis/runner-plan-run-funding";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";

afterEach(resetResidentPlanPortfolioMemory);
function native(game: number, decision: number) {
  const cp = readCompactReplay(
    new URL(
      `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-544-r5-g${game}-d${decision}-mixed-funding-buffer.json`,
      import.meta.url,
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };

  cp.input = currentRunnerResourceModel(cp.input);
  return cp;
}
function funding(cp: ReturnType<typeof native>, server: string) {
  const { input } = cp;
  if (!input.ownRunnerStrategicIntent || !input.ownDeckCapabilities) {
    throw new Error(
      "Native funding fixture requires its canonical planning profiles",
    );
  }
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const params = {
    input,
    strategicIntent: input.ownRunnerStrategicIntent,
    deckCapabilities: input.ownDeckCapabilities,
    actionCandidates: candidates,
  };
  const targets = evaluateRunnerRunTargets(params);
  const target = targets.find(byCurrentRun(input, server))!;
  expect(target).toBeDefined();
  return {
    target,
    support: runnerRunFundingSupport(
      input,
      buildRunnerEconomyPosture(params),
      target,
      targets,
      candidates,
    ),
  };
}
function decide(cp: ReturnType<typeof native>) {
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const before = JSON.stringify([cp.input.playerView, cp.input.legalActions]);
  const decision = chooseAiAction(cp.input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(JSON.stringify([cp.input.playerView, cp.input.legalActions])).toBe(
    before,
  );
  const action = cp.input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  expect(action.expiresAtStateVersion).toBe(cp.input.playerView.stateVersion);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route?.actionId).toBe(action.actionId);
  expect(plan.route?.stateVersion).toBe(cp.input.playerView.stateVersion);
  expect(plan.route?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  return { action, plan, decision };
}
it.each([
  [3, 33, "r1"],
  [15, 52, "hq"],
  [22, 161, "r1"],
  [22, 176, "r1"],
] as const)(
  "rejects ordinary funding whose credit, hand-repair and run clicks do not fit: G%i D%i",
  (game, decision, server) => {
    const cp = native(game, decision);
    // This is the ordinary buffer contract. A native terminal deadline is
    // covered separately and does not require the speculative ICE buffer.
    cp.input.playerView.opponent.agendaPoints = 0;
    const { target, support } = funding(cp, server);
    expect(target.prerunReserveQuote?.handBufferGap).toBe(1);
    expect(support?.routeActionIds ?? []).toHaveLength(0);
    const { plan } = decide(cp);
    const executor = residentPlanPortfolioSnapshot(cp.input)!.instances.find(
      (p) => p.instanceId === plan.leafExecutorInstanceId,
    )!;
    const state = executor.moduleState as {
      kind?: string;
      need?: { kind?: string; driver?: { targetId?: string } };
    };
    expect(
      state.kind === "economy" &&
        state.need?.kind === "parent_plan_support" &&
        state.need.driver?.targetId === server,
    ).toBe(false);
  },
);
it("uses independent R&D pressure while the remote mixed funding route remains impossible", () => {
  const cp = native(22, 176);
  cp.input.playerView.opponent.agendaPoints = 0;
  expect(runnerDamageThreatAssessment(cp.input).flatlineRisk).toMatchObject({
    level: "suspected",
    recommendedHandFloor: 2,
    activeDamageSourceCount: 1,
  });
  expect(funding(cp, "r1").support?.routeActionIds ?? []).toHaveLength(0);
  const { action, plan, decision } = decide(cp);
  expect(action.actionId).toBe(currentOffer(cp.input, "start_run", "rd").actionId);
  expectCurrentPlanBinding(cp.input, decision, {
    root: "runner.pressure_central",
    executor: "runner.pressure_central",
    target: { kind: "server", id: "rd" },
  });
  expect(plan.leafExecutorInstanceId).toBe(plan.rootPlanInstanceId);
});
it("preserves ordinary credit funding when the current hand reserve already fits", () => {
  const cp = native(7, 80);
  expect(funding(cp, "r1").support?.routeActionIds[0]).toBe(currentOffer(cp.input, "gain_credit").actionId);
  expectCurrentPlanBinding(cp.input, decide(cp).decision, {
    root: "runner.contest_remote",
    executor: "runner.economy",
    target: { kind: "server", id: "r1" },
  });
});
it("credits Panzer Run's own net draw instead of reserving an unnecessary extra action", () => {
  const cp = native(27, 61);
  const { target, support } = funding(cp, "r1");
  expect(target.prerunReserveQuote?.handBufferGap).toBe(1);
  const { action, plan, decision } = decide(cp);
  expect(support?.routeActionIds[0]).toBe(action.actionId);
  expect(
    visibleSourceDefinitionsByInstanceId(cp.input.playerView)[action.source],
  ).toBe(46);
  expectCurrentPlanBinding(cp.input, decision, {
    root: "runner.contest_remote",
    executor: "runner.economy",
    target: { kind: "server", id: "r1" },
  });
});
it("preserves the exact four-click Drine, repair and bound-run sequence", () => {
  const cp = native(30, 264);
  const { support } = funding(cp, "r2");
  const { action, plan, decision } = decide(cp);
  expect(support?.routeActionIds[0]).toBe(action.actionId);
  expect(
    visibleSourceDefinitionsByInstanceId(cp.input.playerView)[action.source],
  ).toBe(40);
  expectCurrentPlanBinding(cp.input, decision, {
    root: "runner.contest_remote",
    executor: "runner.economy",
    target: { kind: "server", id: "r2" },
  });
});
