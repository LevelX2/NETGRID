import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
afterEach(resetResidentPlanPortfolioMemory);
function decide(name: string) {
  const f = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/" +
          name +
          ".json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  assertReplayFacts(f.validation);
  const i = f.input;
  i.planningStateIdentity = buildPlanningStateIdentity(i);
  restoreAiRuntimeCheckpoint(i, i.ownDeckSnapshot!.deckSnapshotId, f.runtime);
  const before = JSON.stringify(i),
    d = chooseAiAction(i);
  expect(JSON.stringify(i)).toBe(before);
  expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(i.legalActions.some((a) => a.actionId === d.actionId)).toBe(true);
  return {
    input: i,
    decision: d,
    portfolio: residentPlanPortfolioSnapshot(i)!,
  };
}
it.each([
  "cp-meta571-r1-g8-selftag-preparation",
  "cp-meta571-r2-g37-selftag-preparation",
])(
  "binds required prevention or a funded tag-free basic central run in %s",
  (name) => {
    const { input, decision, portfolio } = decide(name);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    if (name === "cp-meta571-r1-g8-selftag-preparation") {
      // Both basic routes are funded and tag-free. The prevention card
      // must stay in hand regardless of the central tie-break.
      const targets = evaluateRunnerRunTargets({ input });
      for (const server of ["hq", "rd"]) {
        const basic = targets.find(
          (t) =>
            t.targetServerId === server &&
            t.runActionProjection.actionType === "start_run",
        )!;
        expect(basic).toMatchObject({
          pathCost: 1,
          creditsAfterRun: 6,
          fundingNeed: { reason: "none" },
          recommendation: "run_now",
          knownAccessState: "unknown",
        });
        expect(basic.runActionPayoff.riskPenalty).toBe(0);
        expect(basic.runActionProjection.successfulRunSelfTags ?? 0).toBe(0);
      }
      expect(
        input.playerView.own.gripOrHq.some((c) => c.definitionId === 373),
      ).toBe(true);
      expect(action).toMatchObject({
        type: "start_run",
        source: "basic_action",
      });
      const selectedServer = action.payload?.serverId;
      expect(["hq", "rd"]).toContain(selectedServer);
      if (selectedServer !== "hq" && selectedServer !== "rd") throw Error("not a funded tag-free central");
      const { root } = expectCurrentPlanBinding(input, decision, {
        root: "runner.pressure_central",
        executor: "runner.pressure_central",
        target: { kind: "server", id: selectedServer },
      });
      expect(root.moduleState).not.toHaveProperty(
        "signal.selfTagPreventionNeed",
      );
      return;
    }
    expect(action.type).toBe("install_card");
    expect(input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === action.source,
    )?.definitionId).toBe(373);
    const { root } = expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
      executor: "runner.defense_and_recovery",
      target: { kind: "server", id: "hq" },
    });
    const parent = root.instanceId;
    expect(decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      parent,
    );
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.defense_and_recovery");
    const support = portfolio.instances.find(
      (p) =>
        p.moduleId === "runner.defense_and_recovery" &&
        p.parentInstanceId === parent,
    );
    expect(support?.parentNeedId).toBeDefined();
    expect(
      portfolio.instances.find((p) => p.instanceId === parent)?.openNeedIds,
    ).toContain(support!.parentNeedId);
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      stateVersion: input.playerView.stateVersion,
      actionId: decision.actionId,
    });
  },
);
it.each([
  "cp-meta571-r1-g34-selftag-hand-floor",
  "cp-meta571-r1-g26-paid-selftag",
])("does not prepare a displaced or more expensive run in %s", (name) => {
  const { input, decision, portfolio } = decide(name);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  // Normal development may install a resource. This contract excludes the
  // displaced Fall Guy preparation, not every unrelated installation.
  if (action.type === "install_card") {
    const source = input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === action.source,
    );
    expect(source?.definitionId).not.toBe(373);
  }
  expect(
    portfolio.instances
      .filter((p) => p.moduleId === "runner.pressure_central")
      .some(
        (p) =>
          (p.moduleState as { signal: { selfTagPreventionNeed?: unknown } })
            .signal.selfTagPreventionNeed !== undefined,
      ),
  ).toBe(false);
});
