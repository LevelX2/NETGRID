import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

import { bindExplicitZeroPublicStealQuotes } from "./synthetic-public-steal-quotes.test-support";

function checkpoint(game: number) {
  const capture = currentStoredAiInputs(
    JSON.parse(
      readFileSync(
        new URL(
          `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r14-known-path-g${game}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  bindExplicitZeroPublicStealQuotes(capture.input, []);
  return capture;
}

it.each([37, 38, 40])(
  "retains real coverage and the complete known access cost at %i credits",
  (credits) => {
    const { input } = checkpoint(11);
    input.playerView.own.credits = credits;
    const target = evaluateRunnerRunTargets({ input }).find(
      (t) =>
        t.targetServerId === "r1" &&
        t.runActionProjection.sourceKind === "basic_action",
    );
    // Neural Blade's next-ICE lock costs ten; its direct damage break adds
    // two when the whole path can fund it. Haunting costs twenty-eight.
    // Below forty, access can accept the explicitly quoted safe damage.
    const expectedCost = credits >= 40 ? 40 : 38;
    expect(target?.pathPassability).not.toBe("blocked_missing_coverage");
    expect(target?.pathCost).toBe(expectedCost);
    expect(target?.routeQuote?.fundingGap).toBe(
      Math.max(0, expectedCost - credits),
    );
  },
);

it("uses the exact funded remote parent rather than searching for an already installed breaker", () => {
  const { input, runtime } = checkpoint(11);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const result = chooseAiAction(input);
  const { root, executor, action } = expectCurrentPlanBinding(input, result, {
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
});

it("admits the exact terminal contest when the only remaining damage fits the current hand buffer", () => {
  const { input, runtime } = checkpoint(6);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  );
  expect(target).toMatchObject({
    pathPassability: "reachable",
    routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
  });
  const { root, executor, action } = expectCurrentPlanBinding(
    input,
    chooseAiAction(input),
    { root: "runner.contest_remote", target: { kind: "server", id: "r1" } },
  );
  expect(root.instanceId).toBe(executor.instanceId);
  expect(action).toMatchObject({
    type: "start_run",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { serverId: "r1" },
  });
  expect(action.actionId).toBe(target!.actionId);
});

it("does not certify damage-only access when the same known damage is lethal", () => {
  const { input } = checkpoint(6);
  input.playerView.own.gripOrHq = [];
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  );
  expect(target?.pathPassability).not.toBe("reachable");
  expect(target?.routeQuote?.reachability).toBe("no_access");
});

it("keeps actual missing coverage when the required breaker is absent", () => {
  const { input } = checkpoint(11);
  input.playerView.own.rig = (input.playerView.own.rig ?? []).filter(
    (card) => card.definitionId !== 251,
  );
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  );
  expect(target?.pathPassability).toBe("blocked_missing_coverage");
  expect(target?.routeQuote?.reachability).toBe("no_access");
});
