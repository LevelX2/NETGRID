import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { withCurrentPrintedLockCompanion } from "./current-printed-lock.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function checkpoint() {
  const historical = currentStoredAiInputs(JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r17-debt-last-ice.json",
        import.meta.url,
      ),
      "utf8",
    ),
  )) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  return {
    ...historical,
    input: withCurrentPrintedLockCompanion(historical.input),
  };
}

function funding(input: AiDecisionInputWithDeckCapabilities) {
  const brokers = input.playerView.own.rig!.filter(
    (c) => c.definitionId === 366 && c.counters?.bit === 6,
  );
  expect(brokers).toHaveLength(1);
  const broker = brokers[0]!;
  const offers = input.legalActions.filter(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === broker.instanceId &&
      a.payload?.hostedCreditTakeAmount === 6,
  );
  expect(offers).toHaveLength(1);
  const payout = offers[0]!;
  expect(payout).toMatchObject({
    costs: [{ clicks: 1 }],
    payload: {
      cardId: broker.instanceId,
      hostedCreditTakeMode: "all",
      gainCreditsAmount: 6,
    },
  });
  const run = input.legalActions.find(
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === "r2",
  )!;
  expect(run).toMatchObject({
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  return { broker, payout, run };
}

it("binds the available bank payout to the complete urgent path before spending its conversion clicks", () => {
  const { input, runtime } = checkpoint();
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const result = chooseAiAction(input);
  const { broker, payout, run } = funding(input);
  const {
    root: parent,
    executor,
    action,
    plan,
  } = expectCurrentPlanBinding(input, result, {
    root: "runner.contest_remote",
    target: { kind: "server", id: "r2" },
    executor: "runner.credit_bank",
  });
  expect(executor).toMatchObject({
    parentInstanceId: parent.instanceId,
    target: { kind: "bank", id: broker.instanceId },
  });
  expect(plan).toMatchObject({
    selectedStep: {
      parentInstanceId: parent.instanceId,
      needId: "run-support:remote:r2",
    },
    route: { capabilityId: "credit_bank_cash_out" },
  });
  expect(action.actionId).toBe(payout.actionId);
  expect(plan.assessmentEvidenceCodes).toContain(
    "runner_credit_bank_bound_run_action:" + run.actionId,
  );
});

it.each([
  "insufficient_budget",
  "no_conversion_click",
  "cashout_not_offered",
] as const)(
  "does not bind bank support without its complete proof: %s",
  (boundary) => {
    const { input, runtime } = checkpoint();
    const { broker, payout } = funding(input);
    if (boundary === "insufficient_budget") input.playerView.own.credits = 23;
    if (boundary === "no_conversion_click") input.playerView.own.clicks = 1;
    if (boundary === "cashout_not_offered")
      input.legalActions = input.legalActions.filter(
        (a) => a.actionId !== payout.actionId,
      );
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const result = chooseAiAction(input);
    expect(result.fallbackUsed).toBe(false);
    const bank = residentPlanPortfolioSnapshot(input)?.instances.find(
      (p) =>
        p.moduleId === "runner.credit_bank" &&
        p.target?.kind === "bank" &&
        p.target.id === broker.instanceId,
    );
    expect(bank?.parentNeedId).toBeUndefined();
  },
);

it("keeps one provider when two banks can fund the same exact run", () => {
  const { input, runtime } = checkpoint();
  const { broker: first, payout: firstAction } = funding(input);
  const second = input.playerView.own.rig!.find(
    (c) => c.definitionId === 366 && c.instanceId !== first.instanceId,
  )!;
  if (!first.counters || !first.counterDisplays)
    throw Error("Fixture bank must carry its quoted payout");
  second.counters = structuredClone(first.counters);
  second.counterDisplays = structuredClone(first.counterDisplays);
  const secondAction = structuredClone(firstAction);
  secondAction.actionId = "synthetic-second-broker-payout";
  secondAction.source = second.instanceId;
  secondAction.payload!.cardId = second.instanceId;
  secondAction.abilityRef!.sourceCardInstanceId = second.instanceId;
  input.legalActions.push(secondAction);
  const bankTool = input.ownDeckCapabilities!.runner!.economyBankTools.find(
    (t) => t.sourceCardInstanceId === second.instanceId,
  )!;
  Object.assign(bankTool, {
    currentBankAmount: 6,
    currentBankAmounts: [6],
    portfolioStoredAmount: 6,
    estimatedPayout: 6,
    cashOutActionLegal: true,
    cashOutActionIds: [secondAction.actionId],
  });
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const result = chooseAiAction(input);
  expect(result.actionId).toBe(firstAction.actionId);
  const { root, executor, portfolio } = expectCurrentPlanBinding(
    input,
    result,
    {
      root: "runner.contest_remote",
      target: { kind: "server", id: "r2" },
      executor: "runner.credit_bank",
    },
  );
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "bank", id: first.instanceId },
  });
  const providers = portfolio.instances.filter(
    (p) => p.parentNeedId === "run-support:remote:r2",
  );
  expect(providers.map((p) => p.instanceId)).toEqual([executor.instanceId]);
});
