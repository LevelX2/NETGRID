import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { installedRunPayoffForTarget } from "../../run-target/payoffs";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { currentRunnerResourceModel } from "../../test-fixtures/current-runner-resource-model.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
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
import { runPurposeForEvaluation } from "../../plans/runner-run-purpose";
afterEach(resetResidentPlanPortfolioMemory);
function fixture(name = "cp-meta574-private-look-mole.json") {
  const f = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/" + name,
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
  if (!f.input.ownDeckCapabilities)
    throw new Error("Missing native deck capability projection");
  f.input = currentRunnerResourceModel(f.input);
  return f;
}
it("does not grant Mole access to an access-replacing private-look run, retaining actual R&D access", () => {
  const { input } = fixture();
  const before = JSON.stringify(input);
  const targets = evaluateRunnerRunTargets({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
  });
  const look = targets.find(
    (t) => t.runActionProjection.accessReplacement === "private_look_top_rd",
  )!;
  const direct = targets.find((t) => t.actionId === currentOffer(input, "start_run", "rd").actionId)!;
  expect(look).toBeDefined();
  expect(look).toMatchObject({ multiaccessAvailable: false });
  expect(direct).toMatchObject({
    multiaccessAvailable: true,
    installedRunPayoff: { multiaccessAvailable: true },
  });
  expect(direct.score).toBeGreaterThan(look.score);
  expect(JSON.stringify(input)).toBe(before);
});
it("selects real hand and credit development instead of the falsely boosted information run", () => {
  const { input, runtime } = fixture();
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const before = JSON.stringify(input),
    decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
  });
  const { action } = expectCurrentPlanBinding(input, decision, {
    root: "runner.develop_board_and_hand",
  });
  expect(action).toMatchObject({
    type: "play_event",
    payload: { gainCreditsAmount: 4, drawCardsAmount: 2 },
  });
  expect(action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0)).toBe(2);
  expect(action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(1);
  expect(input.playerView.own.gripOrHq).toContainEqual(
    expect.objectContaining({ instanceId: action.source, definitionId: 46 }),
  );
  expect(JSON.stringify(input)).toBe(before);
});

it.each([11, 39])(
  "retains information purpose instead of claiming agenda access in native G%i",
  (game) => {
    const { input } = fixture(
      "cp-meta574-g" + game + "-private-look-purpose.json",
    );
    const target = evaluateRunnerRunTargets({
      input,
      deckCapabilities: input.ownDeckCapabilities!,
    }).find(
      (t) => t.runActionProjection.accessReplacement === "private_look_top_rd",
    )!;
    expect(runPurposeForEvaluation(target)).toBe("information");
  },
);
it("retains liquid credits for held economic development instead of repeating a costly one-new-card look", () => {
  const { input, runtime } = fixture(
    "cp-meta574-g11-private-look-purpose.json",
  );
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: currentOffer(input, "gain_credit").actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.economy");
});

it("retains an affordable first private look through its exact information route", () => {
  const { input, runtime } = fixture("cp-meta574-g12-first-private-look.json");
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const target = evaluateRunnerRunTargets({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
  }).find(
    (t) => t.runActionProjection.accessReplacement === "private_look_top_rd",
  )!;
  expect(target).toMatchObject({
    pathCost: 1,
    knownAccessState: "known_payoff",
    multiaccessAvailable: false,
  });
  expect(runPurposeForEvaluation(target)).toBe("information");
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expectCurrentPlanBinding(input, decision, {
    root: "runner.pressure_central",
    target: { kind: "server", id: "rd" },
  });
  const central = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) =>
      p.moduleId === "runner.pressure_central" &&
      p.target?.kind === "server" &&
      p.target.id === "rd",
  )!;
  expect(
    (central.moduleState as { signal: { runActionIds: string[] } }).signal
      .runActionIds,
  ).toContain(target.actionId);
});
it("does not use matchpoint access priority to relabel the native private look", () => {
  const { input, runtime } = fixture(
    "cp-meta574-g39-private-look-purpose.json",
  );
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const look = input.legalActions.find(
    (a) => a.payload?.successfulRunAccessReplacement === "private_look_top_rd",
  )!;
  expect(input.playerView.own.agendaPoints).toBe(6);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.actionId).not.toBe(look.actionId);
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
});

it("does not treat an installed run-start ability as a passive bonus on another R&D action", () => {
  const { input } = fixture();
  const direct = evaluateRunnerRunTargets({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
  }).find((t) => t.actionId === currentOffer(input, "start_run", "rd").actionId)!;
  // The installed run-start source cannot lend its own access replacement
  // to the ordinary run. Compare its passive contribution at the same budget.
  const protocol = input.legalActions.find(
    (a) => a.payload?.successfulRunAccessReplacement === "private_look_top_rd",
  )!;
  const withoutProtocol = structuredClone(input);
  withoutProtocol.playerView.own.rig = withoutProtocol.playerView.own.rig!.filter(
    (card) => card.instanceId !== protocol.source,
  );
  const reference = installedRunPayoffForTarget(
    withoutProtocol, "rd", direct.creditsAfterRun,
    !!input.playerView.servers.find((server) => server.id === "rd")?.ice.length,
  );
  expect(direct.installedRunPayoff.multiaccessAvailable).toBe(true);
  expect(direct.installedRunPayoff.immediateAccessValue).toBe(reference.immediateAccessValue);
});

it("does not admit an eight-credit private look through its ordinary-access sibling", () => {
  const { input, runtime } = fixture(
    "cp-meta574-r2-g11-sibling-information.json",
  );
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const before = JSON.stringify(input);
  const targets = evaluateRunnerRunTargets({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
  });
  const look = targets.find(
    (t) => t.runActionProjection.accessReplacement === "private_look_top_rd",
  )!;
  const direct = targets.find((t) => t.actionId === currentOffer(input, "start_run", "rd").actionId)!;
  expect(look).toMatchObject({ pathCost: 8, multiaccessAvailable: false });
  expect(runPurposeForEvaluation(look)).toBe("information");
  expect(look.score).toBeGreaterThan(direct.score);
  const decision = chooseAiAction(input);
  const central = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) =>
      p.moduleId === "runner.pressure_central" &&
      p.target?.kind === "server" &&
      p.target.id === "rd",
  )!;
  const signal = (
    central.moduleState as {
      signal: {
        runActionIds: string[];
        runActionExclusions: Record<string, string[]>;
      };
    }
  ).signal;
  expect(signal.runActionIds).toContain(direct.actionId);
  expect(signal.runActionIds).not.toContain(look.actionId);
  expect(signal.runActionExclusions[look.actionId]?.length).toBeGreaterThan(0);
  expect(decision.actionId).not.toBe(look.actionId);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  expect(JSON.stringify(input)).toBe(before);
});
