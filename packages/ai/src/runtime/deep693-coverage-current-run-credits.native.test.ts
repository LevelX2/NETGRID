import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "./match-runtime-memory";
import type { CoverageState } from "../runner/rig-coverage/coverage-types";
import type { RunnerRemoteContestSignal } from "../plans/runner-tactical-plan-contracts";
const saved = JSON.parse(
  readFileSync(
    new URL(
      "../../../../data/scenarios/ai-decision-checkpoints/cp-deep693-coverage-current-run-credits.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  checkpoints: Array<{
    index: number;
    input: AiDecisionInputWithDeckCapabilities;
    runtime: Parameters<typeof restoreAiRuntimeCheckpoint>[2];
    validation: Record<string, boolean>;
  }>;
};
afterEach(() => releaseAiMatchRuntime(saved.checkpoints[0]!.input.matchId!));
function original(index = 98) {
  const cp = structuredClone(saved.checkpoints.find((c) => c.index === index)!);
  expect(Object.keys(cp.validation)).toHaveLength(9);
  expect(Object.values(cp.validation).every(Boolean)).toBe(true);
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  if (!input.ownDeckSnapshot) throw new Error("native_deck_missing");
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    structuredClone(cp.runtime.residentPlanPortfolio),
  );
  return input;
}
const root = expectedPlanId("runner.contest_remote", "remote:r1");
function executor(input: AiDecisionInputWithDeckCapabilities) {
  const run = currentOffer(input, "start_run", "r1");
  return expectedPlanId("runner.rig_and_coverage", "coverage:breaker_wall:run:" + run.actionId);
}
function expectCard(input: AiDecisionInputWithDeckCapabilities, actionId: string, definitionId: number, credits: number) {
  const offer = input.legalActions.find(a => a.actionId === actionId)!;
  expect(input.playerView.own.gripOrHq.find(c => c.instanceId === offer.source)?.definitionId).toBe(definitionId);
  expect(offer.costs).toEqual([{ clicks: 1, credits }]);
  return offer;
}
function pool(input: AiDecisionInputWithDeckCapabilities) {
  const display = input.playerView.own
    .rig!.flatMap((c) => c.counterDisplays ?? [])
    .find((d) =>
      d.creditPool?.uses?.includes("using_icebreaker_during_run_non_noisy"),
    );
  if (!display?.creditPool)
    throw new Error("native_current_breaker_pool_missing");
  return display;
}
function selected(input: AiDecisionInputWithDeckCapabilities) {
  const before = JSON.stringify({
      view: input.playerView,
      actions: input.legalActions,
    }),
    result = chooseAiAction(input);
  expect(result.fallbackUsed).toBeFalsy();
  expect(result.timeoutUsed).toBeFalsy();
  expect(
    JSON.stringify({ view: input.playerView, actions: input.legalActions }),
  ).toBe(before);
  expect(
    input.legalActions.some(
      (a) =>
        a.actionId === result.actionId &&
        a.expiresAtStateVersion === input.playerView.stateVersion,
    ),
  ).toBe(true);
  if (!result.actionId) throw Error("Expected a current legal action");
  return { ...result, actionId: result.actionId };
}
it("installs the exact remote answer without funding a path already covered by the current compatible pool", () => {
  const input = original();
  expect(input.playerView.own.credits).toBe(6);
  expect(input.playerView.own.gripOrHq).toHaveLength(4);
  expect(pool(input).amount).toBe(2);
  const result = selected(input);
  const install = expectCard(input, result.actionId, 141, 3);
  expect(install.type).toBe("install_card");
  expect(install.payload?.runnerProgramTrashBeforeInstall).not.toBe(true);
  expect(result.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    root,
  );
  expect(result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId).toBe(
    executor(input),
  );
  const child = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) => p.instanceId === executor(input),
  )!;
  const coverage = child.moduleState as CoverageState;
  expect(coverage.kind).toBe("coverage");
  if (coverage.kind !== "coverage") throw new Error("coverage_state_missing");
  expect(coverage.gap.fundingGap).toBe(0);
  expect(coverage.gap.sameTurnRunConversion).toMatchObject({
    requiredCredits: 6,
    projectedKnownPathCost: 4,
    requiredClicksAfterFunding: 2,
    postRunCreditFloor: 1,
  });
});
it("preserves the native low-hand rejection after the old funding prefix", () => {
  const input = original(100);
  expect(input.playerView.own.gripOrHq).toHaveLength(2);
  const result = selected(input);
  expect(expectCard(input, result.actionId, 252, 4).type).toBe("install_card");
  const parent = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) => p.instanceId === root,
  )!;
  const remote = parent.moduleState as {
    kind: "remote_contest";
    signal: RunnerRemoteContestSignal;
  };
  expect(remote.kind).toBe("remote_contest");
  if (remote.kind !== "remote_contest") throw new Error("remote_state_missing");
  expect(remote.signal.reachable).toBe(false);
  expect(remote.signal.evidenceCode).toContain(
    "runner_critical_damage_remote_contest_requires_hand_buffer",
  );
});
it("does not refill a spent recurring pool during the current turn", () => {
  const input = original();
  pool(input).amount = 0;
  const result = selected(input);
  expect(expectCard(input, result.actionId, 320, 5)).toMatchObject({
    type: "play_event", payload: { effectKind: "gain_credits", gainCreditsAmount: 9 },
  });
  expect(result.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    root,
  );
  expect(result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId).toBe(
    executor(input),
  );
});
it("does not spend killer-only credits on the missing wall breaker", () => {
  const input = original();
  pool(input).creditPool!.uses = ["using_killer_during_run"];
  const result = selected(input);
  expect(expectCard(input, result.actionId, 320, 5)).toMatchObject({
    type: "play_event", payload: { effectKind: "gain_credits", gainCreditsAmount: 9 },
  });
  expect(result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId).toBe(
    executor(input),
  );
});
it("retains ordinary cash funding when the restricted pool is empty", () => {
  const input = original();
  pool(input).amount = 0;
  input.playerView.own.credits = 8;
  const result = selected(input);
  const install = expectCard(input, result.actionId, 141, 3);
  expect(install.type).toBe("install_card");
  expect(install.payload?.runnerProgramTrashBeforeInstall).not.toBe(true);
  expect(result.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    root,
  );
  expect(result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId).toBe(
    executor(input),
  );
});
