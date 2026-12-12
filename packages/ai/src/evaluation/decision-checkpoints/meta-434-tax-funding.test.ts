import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpoint = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r13-tax-funding-g6.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

it.each([8, 9, 10, 11])(
  "quotes a two-credit encounter tax instead of an unnecessary ten-credit break with %i credits",
  (credits) => {
    const input = structuredClone(checkpoint.input);
    input.playerView.own.credits = credits;
    const target = evaluateRunnerRunTargets({ input }).find(
      (candidate) =>
        candidate.targetServerId === "r1" &&
        candidate.runActionProjection.sourceKind === "basic_action",
    );
    // Wall of Static: six; Ball and Chain's tax: two; inner Data Wall: two.
    expect(target).toMatchObject({
      pathCost: 10,
      creditsAfterRun: credits - 10,
    });
    expect(target?.routeQuote?.fundingGap).toBe(Math.max(0, 10 - credits));
  },
);

function fundingScenario(bankAvailable = true, loanAvailable = true) {
  const f = structuredClone(checkpoint);
  const { input } = f;
  bindPublicBoardStealQuoteCompanion(input);
  const loans = new Set(
    input.playerView.own.gripOrHq
      .filter((c) => c.definitionId === 380)
      .map((c) => c.instanceId),
  );
  const banks = new Set(
    input.playerView.own
      .rig!.filter((c) => c.definitionId === 366)
      .map((c) => c.instanceId),
  );
  // Keep the taxed Remote and all competing sources of funding; another run
  // would test strategic target selection instead of this funding contract.
  input.legalActions = input.legalActions.filter(
    (a) =>
      !(a.type === "start_run" && a.payload?.serverId !== "r1") &&
      !(
        !bankAvailable &&
        banks.has(a.source) &&
        a.payload?.cardImplementationTakesHostedCredits === true
      ) &&
      !(!loanAvailable && loans.has(a.source)),
  );
  input.playerView.legalActions = input.legalActions;
  return { ...f, loans, banks };
}
function decideFunding(f: ReturnType<typeof fundingScenario>) {
  f.input.planningStateIdentity = buildPlanningStateIdentity(f.input);
  restoreAiRuntimeCheckpoint(
    f.input,
    f.input.ownDeckSnapshot!.deckSnapshotId,
    f.runtime,
  );
  return chooseAiAction(f.input);
}

it.each([
  { loanAvailable: true, bankAvailable: true },
  { loanAvailable: false, bankAvailable: true },
  { loanAvailable: true, bankAvailable: false },
  { loanAvailable: false, bankAvailable: false },
])(
  "funds the same taxed run with bank=$bankAvailable and safe loan=$loanAvailable",
  ({ loanAvailable, bankAvailable }) => {
    const f = fundingScenario(bankAvailable, loanAvailable);
    if (loanAvailable && !bankAvailable) f.input.playerView.own.clicks = 2;
    const action = f.input.legalActions.find((a) =>
      bankAvailable
        ? f.banks.has(a.source) &&
          a.payload?.cardImplementationTakesHostedCredits === true
        : loanAvailable
          ? f.loans.has(a.source) && a.type === "install_card"
          : a.type === "gain_credit",
    )!;
    expect(action).toBeDefined();
    if (bankAvailable || loanAvailable) {
      const target = evaluateRunnerRunTargets({ input: f.input }).find(
        (t) => t.targetServerId === "r1",
      )!;
      expect(target.pathCost).toBe(10);
      expect(
        target.creditsAfterRun + Number(action.payload?.gainCreditsAmount),
      ).toBe(bankAvailable ? 1 : 10);
    }
    const decision = decideFunding(f);
    expect(decision.actionId).toBe(action.actionId);
    const { root, plan } = expectCurrentPlanBinding(f.input, decision, {
      root: "runner.contest_remote",
      executor: bankAvailable ? "runner.credit_bank" : "runner.economy",
      target: { kind: "server", id: "r1" },
    });
    expect(root.openNeedIds).toContain(plan.selectedStep?.needId);
    expect(plan.selectedStep?.parentInstanceId).toBe(root.instanceId);
  },
);

it("preserves the native debt-free two-credit route when three clicks remain", () => {
  const f = fundingScenario(false, true);
  expect(f.input.playerView.own.clicks).toBe(3);
  const decision = decideFunding(f);
  expect(
    f.input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).toBe("gain_credit");
  expectCurrentPlanBinding(f.input, decision, {
    root: "runner.contest_remote",
    executor: "runner.economy",
    target: { kind: "server", id: "r1" },
  });
});
