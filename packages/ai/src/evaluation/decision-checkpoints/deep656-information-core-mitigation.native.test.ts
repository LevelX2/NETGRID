import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { currentEncounterMitigationForAction } from "../../runtime/runner-encounter-mitigation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function native() {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "./fixtures/deep656-d97-information-core-mitigation.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const cp = fixture.checkpoint;
  assertReplayFacts(cp.validation);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const pump = input.legalActions.find((a) => a.type === "pump_breaker")!;
  return { fixture, input, pump };
}

it("retains funded current core mitigation after an information access path becomes unreachable", () => {
  const { input, pump } = native();
  expect(currentEncounterMitigationForAction(input, pump)).toMatchObject({
    supportsCurrentAction: true,
    pumpCost: 8,
    breakCost: 4,
    subroutineIndexes: [0, 1],
    before: { coreDamage: 2 },
    after: { coreDamage: 0 },
  });
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(pump.actionId);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const {
    root,
    executor,
    action: chosen,
    plan,
  } = expectCurrentPlanBinding(input, decision, {
    root: "runner.pressure_central",
    target: { kind: "server", id: "hq" },
    executor: "runner.convert_run_window",
  });
  const run = input.playerView.run!;
  expect(run.attackedServerId).toBe("hq");
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "window", id: "run:" + run.runId },
  });
  expect(plan).toMatchObject({
    selectedStep: { parentInstanceId: root.instanceId },
    route: { capabilityId: "convert_active_run_window" },
  });
  const ice = run.encounteredIce!;
  expect(ice.definitionId).toBe(492);
  expect(chosen).toMatchObject({
    type: "pump_breaker",
    costs: [{ credits: 2 }],
    payload: {
      iceId: ice.instanceId,
      breakerId: chosen.source,
      pumpStrengthAmount: 1,
    },
  });
  expect(JSON.stringify(plan)).toContain("encounter_partial_mitigation:true");
  expect(JSON.stringify(input)).toBe(before);
});

it.each(["unfunded", "prevented"])(
  "keeps the information guard for an explicitly named %s companion",
  (kind) => {
    const { fixture, input, pump } = native();
    // These are prospective controls derived from the native source, not new
    // historical checkpoint binding claims for the modified inputs.
    if (kind === "unfunded") input.playerView.own.credits = 7;
    else input.playerView.own.freeNetOrCoreDamagePreventionRemaining = 2;
    expect(currentEncounterMitigationForAction(input, pump)).toBeUndefined();
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(fixture.historicalActionId);
    const {
      root,
      executor,
      action: chosen,
      plan,
    } = expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
      target: { kind: "server", id: "hq" },
      executor: "runner.convert_run_window",
    });
    const run = input.playerView.run!;
    expect(run.attackedServerId).toBe("hq");
    expect(executor).toMatchObject({
      parentInstanceId: root.instanceId,
      target: { kind: "window", id: "run:" + run.runId },
    });
    expect(plan).toMatchObject({
      selectedStep: { parentInstanceId: root.instanceId },
      route: { capabilityId: "convert_active_run_window" },
    });
    expect(chosen).toMatchObject({
      type: "continue_run",
      source: "game_rule",
      costs: [],
    });
  },
);
