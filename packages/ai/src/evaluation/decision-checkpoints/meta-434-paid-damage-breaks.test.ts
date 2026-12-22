import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";

function input() {
  return currentStoredAiInputs(JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r16-paid-damage-breaks.json",
        import.meta.url,
      ),
      "utf8",
    ),
  )).input as AiDecisionInputWithDeckCapabilities;
}

it("does not count damage whose breaks the visible path has already paid", () => {
  const current = input();
  // Funding counterfactual on the unchanged historical visible board:
  // 14 credits of strength plus eight breaks at two credits each.
  current.playerView.own.credits = 30;
  const target = evaluateRunnerRunTargets({ input: current }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(target.pathCost).toBe(30);
  expect(target.pathPassability).toBe("reachable");
  expect(
    target.evidence.some((e) =>
      e.startsWith("runner_visible_lethal_ice_damage"),
    ),
  ).toBe(false);
});

it("keeps an actually unfunded known path blocked", () => {
  const current = input();
  const target = evaluateRunnerRunTargets({ input: current }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(target.pathPassability).not.toBe("reachable");
});

it("publishes funding rather than Draw when the exact funded free-break path removes all damage", () => {
  const current = input();
  const worm = planningCardFactsByDefinitionId(286)!;
  current.playerView.own.rig = current.playerView.own.rig!.map((c) =>
    c.type === "program"
      ? {
          ...c,
          definitionId: worm.id,
          title: worm.title,
          strength: worm.strength!,
          subtypes: worm.subtypes.slice(),
        }
      : c,
  );
  current.playerView.own.credits = 13;
  const target = evaluateRunnerRunTargets({ input: current }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(target.pathCost).toBe(15);
  expect(target.pathPassability).toBe("blocked_unpayable");
  expect(target.recommendation).toBe("gain_credits_first");
  expect(target.routeQuote?.reachability).toBe("no_access");
});

it("counts the exact remaining damage while spending the speculative terminal hand buffer", () => {
  const current = input();
  current.playerView.own.credits = 27;
  const target = evaluateRunnerRunTargets({ input: current }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(target.pathCost).toBe(26);
  expect(target.pathPassability).toBe("reachable");
  expect(target.prerunReserveQuote).toMatchObject({
    riskTolerance: "terminal_remote_last_chance",
    requiredHandBuffer: 0,
  });
  expect(
    target.evidence.some((item) =>
      item.startsWith("runner_visible_lethal_ice_damage"),
    ),
  ).toBe(false);
});

it("preserves the ordinary hand buffer after the same remaining damage", () => {
  const current = input();
  current.playerView.own.credits = 27;
  current.playerView.opponent.agendaPoints = 0;
  const target = evaluateRunnerRunTargets({ input: current }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(target.pathPassability).toBe("blocked_by_visible_damage_hand_buffer");
  expect(target.evidence).toEqual(
    expect.arrayContaining([expect.stringContaining("cumulative_damage:4")]),
  );
});

it("keeps the funded legal run bound to the existing contest owner and step", () => {
  const capture = currentStoredAiInputs(JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r16-paid-damage-breaks.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ));
  const current = capture.input as AiDecisionInputWithDeckCapabilities;
  current.playerView.own.credits = 40;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    current,
    current.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  const result = chooseAiAction(current);
  const { root, executor, action } = expectCurrentPlanBinding(current, result, {
    root: "runner.contest_remote",
    target: { kind: "server", id: "r1" },
  });
  expect(root.instanceId).toBe(executor.instanceId);
  expect(action).toMatchObject({
    type: "start_run",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { serverId: "r1" },
  });
  const debug = result.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan!.moduleId).toBe("runner.contest_remote");
  expect(debug.selectedStep!.planInstanceId).toBe(
    debug.selectedPlan!.instanceId,
  );
  expect(debug.selectedStep!.stepId).toBe(
    `${debug.selectedPlan!.instanceId}:contest`,
  );
});

it("does not invent damage breaks when the matching breaker is absent", () => {
  const current = input();
  current.playerView.own.credits = 30;
  current.playerView.own.rig = current.playerView.own.rig!.filter(
    (c) => c.type !== "program",
  );
  const target = evaluateRunnerRunTargets({ input: current }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  )!;
  expect(target.pathPassability).not.toBe("reachable");
});
