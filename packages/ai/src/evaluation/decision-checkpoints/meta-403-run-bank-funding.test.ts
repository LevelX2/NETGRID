import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import originJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-run-bank-origin-d26.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { residentPlanPortfolioSnapshot, resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

const checkpointJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-run-bank-funding-d188.json",
    import.meta.url,
  ),
);
const paymentJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-run-bank-payment-d186.json",
    import.meta.url,
  ),
);

function checkpoint() {
  return structuredClone(checkpointJson);
}

function expectPaymentOffers(input: AiDecisionInputWithDeckCapabilities) {
  const original = input.legalActions.find(
    (action) => action.payload?.runnerCostPenaltySupportContinuation === true,
  )!;
  const bank = input.legalActions.find(
    (action) => action.payload?.costPenaltySupportOriginalActionId === original.actionId,
  )!;
  const ice = input.playerView.run!.encounteredIce!;
  expect(input.playerView.own.rig).toContainEqual(
    expect.objectContaining({ instanceId: bank.source, definitionId: 191 }),
  );
  expect(original).toMatchObject({
    type: "break_subroutine",
    costs: [{ credits: 2 }],
    payload: { iceId: ice.instanceId, breakerId: original.source, subroutineIndex: 0 },
  });
  const windowId = original.payload!.runnerCostPenaltySupportWindowId;
  expect(windowId).toBeDefined();
  expect(bank).toMatchObject({
    type: "activated_card_ability",
    costs: [{ credits: 1 }],
    payload: {
      costPenaltySupportWindowId: windowId,
      cardImplementationTrashSourceCost: true,
      gainCreditsAmount: 4,
    },
  });
  return { original, bank };
}

function expectBreakContinuation(
  input: AiDecisionInputWithDeckCapabilities,
  decision: ReturnType<typeof chooseAiAction>,
  original: AiDecisionInputWithDeckCapabilities["legalActions"][number],
) {
  const selected = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(selected).toMatchObject({
    actionId: original.actionId,
    type: "break_subroutine",
    source: original.source,
    expiresAtStateVersion: input.playerView.stateVersion,
    costs: original.costs,
    payload: {
      iceId: original.payload!.iceId,
      subroutineIndex: original.payload!.subroutineIndex,
      runnerCostPenaltySupportWindowId: original.payload!.runnerCostPenaltySupportWindowId,
    },
  });
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(plan).toMatchObject({
    selectionAuthority: "engine_window",
    selectedStep: {
      planInstanceId: plan.leafExecutorInstanceId,
      stepId: String(original.payload!.runnerCostPenaltySupportWindowId),
    },
  });
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const root = portfolio.instances.find((p) => p.instanceId === plan.rootPlanInstanceId)!;
  const executor = portfolio.instances.find((p) => p.instanceId === plan.leafExecutorInstanceId)!;
  const run = input.playerView.run!;
  expect(root.target).toEqual({ kind: "server", id: run.attackedServerId });
  expect(executor).toMatchObject({
    moduleId: "runner.convert_run_window",
    parentInstanceId: root.instanceId,
    target: { kind: "window", id: `run:${run.runId}` },
  });
  return { root, executor };
}

describe("meta 403 installed payment source funds the remaining run", () => {
  it("preserves the original break across a voluntarily selected run-owner bank action", () => {
    const capture = structuredClone(originJson) as unknown as ReturnType<
      typeof checkpoint
    > & { nextInput: AiDecisionInputWithDeckCapabilities };
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      capture.input,
      capture.input.ownDeckSnapshot!.deckSnapshotId,
      capture.runtime,
    );
    const { original, bank } = expectPaymentOffers(capture.input);
    expect(bank.payload!.costPenaltySupportAmountDue).toBe(2);
    const support = expectCurrentPlanBinding(capture.input, chooseAiAction(capture.input), {
      root: "runner.pressure_central",
      executor: "runner.convert_run_window",
      target: { kind: "server", id: "rd" },
    });
    expect(support.action).toBe(bank);
    expect(capture.nextInput.playerView.own.credits).toBe(
      capture.input.playerView.own.credits + 4 - 1,
    );
    const continuation = expectBreakContinuation(
      capture.nextInput, chooseAiAction(capture.nextInput), original,
    );
    expect(continuation.root.instanceId).toBe(support.root.instanceId);
    expect(continuation.executor.instanceId).toBe(support.executor.instanceId);
  });
  it("preserves only owner-visible installed payment abilities through the live DTO", () => {
    const { input } = checkpoint();
    const bank = input.playerView.own.rig!.find(
      (card) => card.runnerPaymentSupportAbilities?.length,
    )!;
    input.playerView.opponent.rig = [structuredClone(bank)];
    const dto = buildAiDecisionInputDto(input);
    expect(
      dto.playerView.own.rig!.find(
        (card) => card.instanceId === bank.instanceId,
      )?.runnerPaymentSupportAbilities,
    ).toEqual(bank.runnerPaymentSupportAbilities);
    expect(
      dto.playerView.opponent.rig![0]!.runnerPaymentSupportAbilities,
    ).toBeUndefined();
    bank.known = false;
    expect(
      buildAiDecisionInputDto(input).playerView.own.rig!.find(
        (card) => card.instanceId === bank.instanceId,
      )?.runnerPaymentSupportAbilities,
    ).toBeUndefined();
  });
  it.each([2, 5])(
    "retains activation liquidity in the current bound payment window: %i",
    (credits) => {
      const capture = structuredClone(paymentJson) as unknown as ReturnType<
        typeof checkpoint
      >;
      capture.input.playerView.own.credits = credits;
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        capture.input,
        capture.input.ownDeckSnapshot!.deckSnapshotId,
        capture.runtime,
      );
      const { original, bank } = expectPaymentOffers(capture.input);
      // This old capture predates the explicit Engine cash-target projection.
      // Its exact pending break costs 2, with no restricted or run-only pool.
      bank.payload!.costPenaltySupportRunnerCreditTarget = 2;
      const decision = chooseAiAction(capture.input);
      if (credits === 2) {
        const { action, executor } = expectCurrentPlanBinding(capture.input, decision, {
          root: "runner.contest_remote",
          executor: "runner.convert_run_window",
          target: { kind: "server", id: "r1" },
        });
        expect(action).toBe(bank);
        expect(executor.target).toEqual({
          kind: "window", id: `run:${capture.input.playerView.run!.runId}`,
        });
      } else {
        const { root } = expectBreakContinuation(capture.input, decision, original);
        expect(root.moduleId).toBe("runner.contest_remote");
        expect(root.target?.id).toBe("r1");
      }
    },
  );
  it.each([true, false])(
    "retains the exact remote run only with its available bank: %s",
    (withBank) => {
      const capture = checkpoint();
      capture.input = {
        ...capture.input,
        ...buildAiDecisionInputDto(capture.input),
      };
      if (!withBank)
        capture.input.playerView.own.rig =
          capture.input.playerView.own.rig!.filter(
            (card) => !card.runnerPaymentSupportAbilities?.length,
          );
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        capture.input,
        capture.input.ownDeckSnapshot!.deckSnapshotId,
        capture.runtime,
      );
      const decision = chooseAiAction(capture.input);
      const { action, executor } = expectCurrentPlanBinding(capture.input, decision, {
        root: "runner.contest_remote",
        executor: "runner.convert_run_window",
        target: { kind: "server", id: "r1" },
      });
      const run = capture.input.playerView.run!;
      expect(run).toMatchObject({ phase: "movement", attackedServerId: "r1" });
      expect(executor.target).toEqual({ kind: "window", id: `run:${run.runId}` });
      expect(action).toMatchObject({
        type: withBank ? "continue_run" : "jack_out",
        source: "game_rule",
        costs: [],
      });
    },
  );

  it("quotes each source once and never pays bank activation from run-only credits", () => {
    const { input } = checkpoint();
    const rig = input.playerView.own.rig!;
    const ice = input.playerView.servers.find(
      (server) => server.id === "r1",
    )!.ice[0]!;
    const budget = runnerRunPathCreditBudgetWithVisiblePools(3, rig, {
      liquidCredits: 3,
    });
    const one = assessKnownRezzedIcePath([ice], rig, budget);
    expect(one).toMatchObject({ canReachAccess: true, creditsAfterPath: 2 });
    expect(one.creditBudgetAfterPath).toMatchObject({
      paymentSupportSources: [],
      paymentSupportCreditsGained: 3,
    });
    const two = assessKnownRezzedIcePath(
      [
        {
          ...ice,
          instanceId: "second-wall",
          effectiveRunQuote: {
            ...ice.effectiveRunQuote!,
            iceInstanceId: "second-wall",
          },
        },
        ice,
      ],
      rig,
      budget,
    );
    expect(two.canReachAccess).toBe(false);
    expect(
      assessKnownRezzedIcePath(
        [ice],
        rig,
        runnerRunPathCreditBudgetWithVisiblePools(3, rig, { liquidCredits: 0 }),
      ).canReachAccess,
    ).toBe(false);
    const empty = assessKnownRezzedIcePath([], rig, budget);
    expect(empty.creditsAfterPath).toBe(3);
    expect(budget.paymentSupportSources).toHaveLength(1);
  });
});
