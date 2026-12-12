import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { RunnerRemoteContestSignal } from "../../plans/runner-tactical-plan-contracts";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpoint = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r22-control-g3-d549.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};
function funding(input: AiDecisionInputWithDeckCapabilities) {
  const brokers = input.playerView.own.rig!.filter(
    (c) => c.definitionId === 366 && c.counters?.bit === 3,
  );
  expect(brokers).toHaveLength(1);
  const broker = brokers[0]!;
  const offers = input.legalActions.filter(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === broker.instanceId &&
      a.payload?.hostedCreditTakeAmount === 3,
  );
  expect(offers).toHaveLength(1);
  const payout = offers[0]!;
  expect(payout).toMatchObject({
    costs: [{ clicks: 1 }],
    payload: {
      cardId: broker.instanceId,
      hostedCreditTakeMode: "all",
      gainCreditsAmount: 3,
    },
  });
  const run = input.legalActions.find(
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === "r1",
  )!;
  expect(run).toMatchObject({
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  return { broker, payout, run };
}

afterEach(resetResidentPlanPortfolioMemory);

it("preserves exact Remote funding through the generic matchpoint focus", () => {
  const { input, runtime } = structuredClone(checkpoint);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  const { broker, payout, run } = funding(input);
  const {
    root: parent,
    executor,
    action,
    plan,
  } = expectCurrentPlanBinding(input, decision, {
    root: "runner.contest_remote",
    target: { kind: "server", id: "r1" },
    executor: "runner.credit_bank",
  });
  expect(executor).toMatchObject({
    parentInstanceId: parent.instanceId,
    target: { kind: "bank", id: broker.instanceId },
  });
  expect(plan).toMatchObject({
    selectedStep: {
      parentInstanceId: parent.instanceId,
      needId: "run-support:remote:r1",
    },
    route: { capabilityId: "credit_bank_cash_out" },
  });
  expect(action.actionId).toBe(payout.actionId);
  const signal = (parent.moduleState as { signal: RunnerRemoteContestSignal })
    .signal;
  expect(signal).toMatchObject({
    terminalPatternThreat: true,
    reachable: false,
    supportNeedId: "run-support:remote:r1",
  });
  expect(signal.runActionAssessments[run.actionId]).toMatchObject({
    verdict: "explicitly_nonproductive",
  });
});

it.each(["insufficient_payout", "no_cashout", "no_conversion_click"] as const)(
  "does not turn general matchpoint focus into a funded route: %s",
  (boundary) => {
    const { input, runtime } = structuredClone(checkpoint);
    const { broker, payout, run } = funding(input);
    if (boundary === "insufficient_payout") input.playerView.own.credits = 12;
    if (boundary === "no_cashout")
      input.legalActions = input.legalActions.filter(
        (a) => a.actionId !== payout.actionId,
      );
    if (boundary === "no_conversion_click") input.playerView.own.clicks = 1;
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.actionId).not.toBe(run.actionId);
    const provider = residentPlanPortfolioSnapshot(input)!.instances.find(
      (p) =>
        p.moduleId === "runner.credit_bank" &&
        p.target?.kind === "bank" &&
        p.target.id === broker.instanceId,
    );
    expect(provider?.parentNeedId).toBeUndefined();
  },
);
