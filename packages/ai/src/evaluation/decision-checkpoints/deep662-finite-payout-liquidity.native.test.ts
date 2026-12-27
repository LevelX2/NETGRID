import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";

import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { focusCheckpointActions } from "./focus-checkpoint-actions.test-support";

const payoutCapability = canonicalCapabilityId(
  390,
  capabilityKey("abilities_activated_runner_main_take_hosted_credits"),
);

afterEach(resetResidentPlanPortfolioMemory);
function native(file: string) {
  const cp = JSON.parse(
    readFileSync(new URL(`./fixtures/${file}.json`, import.meta.url), "utf8"),
  ).checkpoint;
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
  return input;
}
it("binds a stronger last finite bank payout to the current P6 liquidity need", () => {
  const input = native("deep662-d62-last-finite-payout");
  const action = input.legalActions.find(
    (a) => a.abilityRef?.sourceAbilityId === payoutCapability,
  )!;
  // Isolate residual liquidity from the independently admitted Hunt-based HQ
  // preparation now available in the complete historical hand.
  focusCheckpointActions(
    input,
    (offer) =>
      offer.actionId === action.actionId ||
      ["gain_credit", "draw_card", "end_turn"].includes(offer.type),
  );
  const before = JSON.stringify({
    view: input.playerView,
    legal: input.legalActions,
  });
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(action.actionId);
  const { root, executor, plan } = expectCurrentPlanBinding(input, decision, {
    root: "runner.economy",
    target: {
      kind: "capability",
      id: "economy-liquidity-development:runner:" + input.playerView.turnSerial,
    },
    executor: "runner.credit_bank",
  });
  const source = input.playerView.own.rig!.find(
    (c) => c.instanceId === action.source,
  )!;
  expect(source).toMatchObject({ definitionId: 390, counters: { bit: 2 } });
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "bank", id: source.instanceId },
  });
  expect(action).toMatchObject({
    type: "activated_card_ability",
    costs: [{ clicks: 1 }],
    payload: {
      cardId: source.instanceId,
      hostedCreditTakeAmount: 2,
      gainCreditsAmount: 2,
    },
  });
  expect(plan).toMatchObject({
    priority: { effectiveClass: "P6" },
    route: { capabilityId: "credit_bank_cash_out" },
  });
  expect(
    JSON.stringify({ view: input.playerView, legal: input.legalActions }),
  ).toBe(before);
});
it("keeps a real higher-priority run ahead of residual bank liquidation", () => {
  const input = native("deep662-d270-effective-access-priority");
  expect(
    input.legalActions.some(
      (a) => a.abilityRef?.sourceAbilityId === payoutCapability,
    ),
  ).toBe(true);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(action).toMatchObject({
    type: "play_event",
  });
  expect(["hq", "rd"]).toContain(action?.payload?.serverId);
  const { root, executor } = expectCurrentPlanBinding(input, decision, {
    root: "runner.pressure_central",
    target: { kind: "server", id: String(action!.payload!.serverId) },
  });
  expect(executor.instanceId).toBe(root.instanceId);
  expect(action).toMatchObject({
    costs: [{ clicks: 1, credits: 2 }],
    payload: { runnerEventRun: true, bypassFirstIce: true },
  });
  const targets = evaluateRunnerRunTargets({ input });
  const hqVariant = input.legalActions.find(
    (candidate) =>
      candidate.source === action?.source &&
      candidate.payload?.serverId === "hq",
  )!;
  const rdVariant = input.legalActions.find(
    (candidate) =>
      candidate.source === action?.source &&
      candidate.payload?.serverId === "rd",
  )!;
  expect(
    targets.find((target) => target.actionId === hqVariant.actionId),
  ).toMatchObject({
    creditsAfterRun: 14,
    fundingNeed: { reason: "none" },
  });
  expect(
    targets.find((target) => target.actionId === rdVariant.actionId),
  ).toMatchObject({
    creditsAfterRun: 11,
    fundingNeed: { reason: "none" },
  });
  const planning = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
  const hqLine = planning.consideredLines!.find(
    (line) => line.firstActionId === hqVariant.actionId,
  )!;
  const rdLine = planning.consideredLines!.find(
    (line) => line.firstActionId === rdVariant.actionId,
  )!;
  for (const line of [hqLine, rdLine]) {
    expect(line).toMatchObject({
      priorityClass: "P4",
      violatedObligationCount: 0,
    });
  }
  expect(rdLine.scalarValue).toBe(hqLine.scalarValue);
  expect(rdLine.upperBoundValue).toBe(hqLine.upperBoundValue);
  const hqEnd = hqLine.projectedEndState!;
  const rdEnd = rdLine.projectedEndState!;
  expect(rdEnd).toMatchObject({
    creditMinimum: hqEnd.creditMinimum,
    creditMaximum: hqEnd.creditMaximum,
    unrestrictedActionMinimum: hqEnd.unrestrictedActionMinimum,
    unrestrictedActionMaximum: hqEnd.unrestrictedActionMaximum,
    handMinimum: hqEnd.handMinimum,
    handMaximum: hqEnd.handMaximum,
  });
  expect(rdEnd.pendingBoundaryKind).toBe(hqEnd.pendingBoundaryKind);
  // Equal-value lines have hash-derived identities. A schema-bound context can
  // change which one wins the tie; its action, owner and repeatability stay bound.
  expect([hqLine.lineId, rdLine.lineId]).toContain(
    planning.selectedLine.lineId,
  );
  expect(planning.selectedLine.lineId).toBe(
    planning.consideredLines!.find(
      (line) => line.firstActionId === action?.actionId,
    )!.lineId,
  );
  resetResidentPlanPortfolioMemory();
  expect(
    chooseAiAction(native("deep662-d270-effective-access-priority")).actionId,
  ).toBe(action?.actionId);
});
