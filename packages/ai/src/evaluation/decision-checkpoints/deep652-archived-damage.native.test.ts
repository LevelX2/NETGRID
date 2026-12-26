import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import type { LegalAction } from "@netgrid/shared";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { runnerInformationProbeKnownPathIsAdmitted } from "../../plans/runner-run-purpose";
import { currentRunnerResourceModel } from "../../test-fixtures/current-runner-resource-model.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

function nativeInput() {
  const cp = JSON.parse(
    readFileSync(
      new URL("./fixtures/deep652-d375-archived-damage.json", import.meta.url),
      "utf8",
    ),
  );
  assertReplayFacts(cp.validation);
  const input = currentRunnerResourceModel(cp.input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    structuredClone(cp.runtime),
  );
  return input;
}

afterEach(resetResidentPlanPortfolioMemory);

it("separates the original D375 discarded damage evidence from current active threats", () => {
  const input = nativeInput();
  expect(input.playerView.own).toMatchObject({
    credits: 12,
    clicks: 4,
    stackOrRdCount: 0,
  });
  expect(input.playerView.own.gripOrHq).toHaveLength(3);
  expect(
    input.playerView.servers
      .find((s: { id: string }) => s.id === "archives")
      .root.some((c: { definitionId: number }) => c.definitionId === 440),
  ).toBe(true);
  expect(runnerDamageThreatAssessment(input)).toMatchObject({
    deckBelief: { level: "confirmed", visibleDamageSourceCount: 3 },
    flatlineRisk: {
      level: "suspected",
      activeDamageSourceCount: 0,
      recommendedHandFloor: 2,
    },
  });
});

it("removes the false active-damage barrier while preserving the independent paid-probe limit", () => {
  const input = nativeInput(),
    before = JSON.stringify(input.playerView);
  const decision = chooseAiAction(input),
    plan = decision.decisionDebug!.planFirstDecision!;
  const action = input.legalActions.find(
    (a: LegalAction) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  expect(decision.fallbackUsed).toBe(false);
  const hq = evaluateRunnerRunTargets({ input }).find(
    (t) => t.targetServerId === "hq",
  )!;
  expect(hq.pathPassability).toBe("reachable");
  expect(hq.pathCost).toBeGreaterThan(1);
  expect(runnerInformationProbeKnownPathIsAdmitted(hq)).toBe(false);
  const central = plan.portfolio.filter(
    (p) => p.moduleId === "runner.pressure_central",
  );
  for (const p of central)
    expect(
      p.evidenceCodes.some((code) =>
        code.startsWith(
          "runner_confirmed_damage_central_pressure_requires_hand_buffer:",
        ),
      ),
    ).toBe(false);
  expect(central.find((p) => p.target?.id === "hq")?.evidenceCodes).toContain(
    "runner_central_information_probe_known_path_not_admitted:hq",
  );
  expect(decision.timeoutUsed).not.toBe(true);
  const rd = plan.portfolio.find(
    (p) =>
      p.moduleId === "runner.pressure_central" &&
      p.target?.kind === "server" &&
      p.target.id === "rd",
  )!;
  expect(rd.evidenceCodes).not.toContain(
    "runner_confirmed_damage_central_pressure_requires_hand_buffer:rd",
  );
  expect(input.legalActions).toContainEqual(
    expect.objectContaining({
      actionId: decision.actionId,
      expiresAtStateVersion: input.playerView.stateVersion,
    }),
  );
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(JSON.stringify(input.playerView)).toBe(before);
});
