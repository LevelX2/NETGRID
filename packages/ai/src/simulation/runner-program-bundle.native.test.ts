import { afterEach, expect, it } from "vitest";
import { buildEngineDeck } from "@netgrid/decks";
import { simulateAiGame } from "../simulation";
import { standardSnapshot } from "./rd-express.test-support";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

afterEach(() => resetResidentPlanPortfolioMemory());

function play(n: number, from: number, through: number) {
  const runner = standardSnapshot("standard_runner_trq07_a5_1");
  const corp = standardSnapshot("standard_corp_trq16_a6_1");
  const steps: AiSimulationAppliedActionCapture[] = [];
  const result = simulateAiGame({
    seed: "panzer-1213-" + n,
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    runnerDeck: buildEngineDeck(runner),
    corpDeck: buildEngineDeck(corp),
    runnerDeckMetadata: runner.publicMetadata,
    corpDeckMetadata: corp.publicMetadata,
    maxActions: through + 1,
    diagnosticAppliedActionCapture(c) {
      if (c.side === "runner" && c.input.playerView.stateVersion >= from)
        steps.push(c);
    },
  });
  expect(result.errors).toEqual([]);
  expect(result.replayOk).toBe(true);
  return steps;
}
function assertRoute({
  input,
  decision,
  legalAction,
}: AiSimulationAppliedActionCapture) {
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision).toMatchObject({
    actionId: legalAction.actionId,
    timeoutUsed: false,
    fallbackUsed: false,
  });
  expect(plan.selectedStep!.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    planInstanceId: plan.leafExecutorInstanceId,
    stepId: plan.selectedStep!.stepId,
    actionId: legalAction.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  return plan;
}

it.each([
  [5, 26, 287],
  [6, 103, 224],
] as const)(
  "does not count the same program twice to open a bundle (seed %i)",
  (n, version, definition) => {
    const steps = play(n, version, version + 4);
    const first = steps[0]!;
    const { input, legalAction } = first;
    const event = input.legalActions.find(
      (a) =>
        a.type === "play_event" &&
        a.payload?.actionCapacityRestriction === "program_install_only",
    )!;
    expect(event).toBeDefined();
    const copies = input.playerView.own.gripOrHq.filter(
      (c) => c.definitionId === definition,
    );
    expect(copies).toHaveLength(2);
    for (const copy of copies)
      expect(
        input.legalActions.some(
          (a) => a.type === "install_card" && a.source === copy.instanceId,
        ),
      ).toBe(true);
    expect(legalAction.actionId).not.toBe(event.actionId);
    const plan = assertRoute(first);
    expect(first.stateAfter.runner.grip).toContain(event.source);
    if (n === 5) {
      expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
      expect(legalAction.type).toBe("install_card");
      expect(copies.map((c) => c.instanceId)).toContain(legalAction.source);
      expect(first.stateAfter.runner.rig.programs).toContain(legalAction.source);
    } else {
      expect(plan.selectedPlan?.moduleId).toBe("runner.economy");
      expect(legalAction.type).toBe("gain_credit");
      expect(steps[1]!.legalAction.type).toBe("start_run");
      expect(assertRoute(steps[1]!).selectedPlan?.moduleId).toBe(
        "runner.pressure_central",
      );
    }
  },
);

it("installs two distinct programs and closes rather than consuming another copy", () => {
  const steps = play(25, 25, 30);
  const sequence = steps.slice(0, 4);
  expect(sequence.map((s) => s.legalAction.type)).toEqual([
    "play_event",
    "install_card",
    "install_card",
    "stop_restricted_action_sequence",
  ]);
  const plans = sequence.map(assertRoute);
  for (const plan of plans)
    expect(plan.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(new Set(plans.map((p) => p.leafExecutorInstanceId)).size).toBe(1);
  const installed = sequence
    .slice(1, 3)
    .map(
      (s) =>
        s.input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === s.legalAction.source,
        )!.definitionId,
    );
  expect(installed).toEqual([157, 287]);
  const stop = sequence[3]!;
  const extra = stop.input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 287,
  )!;
  expect(
    stop.input.legalActions.some(
      (a) => a.type === "install_card" && a.source === extra.instanceId,
    ),
  ).toBe(true);
  expect(stop.stateAfter.runner.grip).toContain(extra.instanceId);
  expect(stop.stateAfter.runner.credits).toBe(3);
  expect(stop.stateAfter.runner.clicks).toBe(
    sequence[0]!.stateBefore.runner.clicks - 1,
  );
  expect(
    steps[4]!.input.legalActions.some((a) => a.type === "gain_credit"),
  ).toBe(true);
});
