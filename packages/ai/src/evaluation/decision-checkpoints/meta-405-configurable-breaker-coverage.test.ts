import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";

import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-405-configurable-breaker-coverage.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";

it("SP-250 binds the legal configurable breaker installation to the missing decoder parent", () => {
  const { input, runtime } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const fubar = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 146,
  )!;
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === fubar.instanceId &&
      a.payload?.runnerProgramTrashBeforeInstall !== true,
  )!;
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    input,
    chooseAiAction(input),
    {
      root: "runner.contest_remote",
      target: { kind: "server", id: "r1" },
      executor: "runner.rig_and_coverage",
    },
  );
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "capability", id: "breaker_code_gate" },
  });
  expect(action).toMatchObject({
    actionId: install.actionId,
    costs: [{ clicks: 1, credits: 10 }],
    payload: { cardId: fubar.instanceId },
  });
  expect(plan.route).toMatchObject({
    capabilityId: "install_breaker_code_gate",
  });
});

it("keeps a once-selected wall Fubar from masquerading as simultaneous decoder coverage", () => {
  const input =
    checkpoint.input as unknown as AiDecisionInputWithDeckCapabilities;
  const fubar = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 146,
  )!;
  const rd = input.playerView.servers.find((s) => s.id === "rd")!;
  const path = (selectedSubtype?: string) =>
    assessKnownRezzedIcePath(
      rd.ice,
      [
        ...(input.playerView.own.rig ?? []),
        { ...fubar, ...(selectedSubtype ? { selectedSubtype } : {}) },
      ],
      26,
      rd.root,
      input.playerView.opponent.credits,
    );
  expect(path().canReachAccess).toBe(true);
  expect(path("code_gate").canReachAccess).toBe(true);
  expect(path("wall").canReachAccess).toBe(false);
});
