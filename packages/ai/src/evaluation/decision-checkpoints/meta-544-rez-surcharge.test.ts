import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { currentRunnerResourceModel } from "../../test-fixtures/current-runner-resource-model.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { runnerCardRunHasVisibleDifferentialPayoff } from "../../plans/runner-run-payoff";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function fixture(game: number, decision: number) {
  const captured = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-544-r2-g" +
          game +
          "-d" +
          decision +
          "-rez-surcharge.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  captured.input = currentRunnerResourceModel(captured.input);
  return captured;
}
function candidates(input: AiDecisionInputWithDeckCapabilities) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      input.playerView.own.gripOrHq.map((c) => [c.instanceId, c.definitionId!]),
    ),
  });
}
for (const [game, index] of [
  [2, 259],
  [13, 198],
] as const) {
  it(
    "does not invent surcharge payoff on fully rezzed native G" +
      game +
      "/D" +
      index,
    () => {
      const { input, validation } = fixture(game, index);
      expect(Object.keys(validation)).toHaveLength(9);
      expect(Object.values(validation).every(Boolean)).toBe(true);
      expect(
        input.playerView.servers
          .find((s) => s.id === "hq")!
          .ice.every((i) => i.rezzed),
      ).toBe(true);
      const event = candidates(input).find(
        (c) =>
          c.runProjectionSummary?.serverId === "hq" &&
          c.effectTargets?.includes("matching_printed_rez_cost_surcharge"),
      )!;
      expect(event).toBeDefined();
      expect(event.effectTargets).toContain(
        "matching_printed_rez_cost_surcharge",
      );
      expect(
        runnerCardRunHasVisibleDifferentialPayoff(input, event, "hq"),
      ).toBe(false);
    },
  );
  it(
    "prefers the cheaper HQ route within Central pressure in native G" +
      game +
      "/D" +
      index,
    () => {
      const { input, runtime } = fixture(game, index),
        view = structuredClone(input.playerView),
        legals = structuredClone(input.legalActions);
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        runtime,
      );
      const decision = chooseAiAction(input);
      expect(input.playerView).toEqual(view);
      expect(input.legalActions).toEqual(legals);
      expect(decision.fallbackUsed).toBe(false);
      expect(decision.timeoutUsed).toBe(false);
      const plan = decision.decisionDebug?.planFirstDecision;
      if (game === 2) {
        // The terminal remote now has priority over the otherwise ready HQ route.
        expect(plan?.selectedPlan).toMatchObject({
          moduleId: "runner.rig_and_coverage",
          evidenceCodes: expect.arrayContaining([
            "terminal_remote_coverage:r1",
          ]),
        });
        expect(plan?.portfolio).toContainEqual(
          expect.objectContaining({
            moduleId: "runner.pressure_central",
            target: { kind: "server", id: "hq" },
            viability: "ready",
          }),
        );
      } else {
        const hq = evaluateRunnerRunTargets({ input }).find(
          (t) =>
            t.targetServerId === "hq" &&
            t.runActionProjection.actionType === "start_run",
        )!;
        expect(hq.pathCost).toBeGreaterThan(1);
        expect(plan?.portfolio).toContainEqual(
          expect.objectContaining({
            moduleId: "runner.pressure_central",
            target: { kind: "server", id: "hq" },
            viability: "blocked",
            evidenceCodes: expect.arrayContaining([
              "runner_central_information_probe_known_path_not_admitted:hq",
            ]),
          }),
        );
        expect(
          input.legalActions.find((a) => a.actionId === decision.actionId)
            ?.type,
        ).not.toBe("play_event");
      }
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action.expiresAtStateVersion).toBe(view.stateVersion);
      expect(plan?.route?.actionId).toBe(action.actionId);
      expect(plan?.route?.stateVersion).toBe(view.stateVersion);
      expect(plan?.route?.planInstanceId).toBe(plan?.leafExecutorInstanceId);
      expect(plan?.selectedStep?.planInstanceId).toBe(
        plan?.leafExecutorInstanceId,
      );
    },
  );
}
it("retains potential surcharge support on the native unrezzed Remote path", () => {
  const { input, validation } = fixture(18, 258);
  expect(Object.values(validation).every(Boolean)).toBe(true);
  expect(
    input.playerView.servers
      .find((s) => s.id === "r1")!
      .ice.some((i) => i.rezzed === false),
  ).toBe(true);
  const event = candidates(input).find(
    (c) =>
      c.runProjectionSummary?.serverId === "r1" &&
      c.effectTargets?.includes("matching_printed_rez_cost_surcharge"),
  )!;
  expect(event).toBeDefined();
  expect(runnerCardRunHasVisibleDifferentialPayoff(input, event, "r1")).toBe(
    true,
  );
});
