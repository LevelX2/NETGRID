import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpointJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-422-search-payment-d321.json",
    import.meta.url,
  ),
);

it("restores the preempted coverage search before resolving its source and program choices", () => {
  const { input, runtime, nextInputs } = structuredClone(
    checkpointJson,
  ) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    nextInputs: AiDecisionInputWithDeckCapabilities[];
  };
  const pending =
    runtime.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin!;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const payment = chooseAiAction(input);
  const paymentAction = input.legalActions.find(
    (a) => a.actionId === payment.actionId,
  );
  expect(paymentAction?.abilityRef?.sourceAbilityId).toBe(
    canonicalCapabilityId(
      210,
      capabilityKey("pay_three_trash_source_gain_six"),
    ),
  );
  const continuation = chooseAiAction(nextInputs[0]!);
  expect(continuation.actionId).toBe(pending.originalActionId);
  expect(continuation.fallbackUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(nextInputs[0]!)!;
  expect(portfolio.rootForegroundInstanceId).toBe(pending.rootPlanInstanceId);
  expect(portfolio.executorInstanceId).toBe(pending.executorInstanceId);
  expect(
    portfolio.instances.find(
      (x) => x.instanceId === pending.executorInstanceId,
    ),
  ).toMatchObject({ executionState: "executor", portfolioRole: "foreground" });
  const source = chooseAiAction(nextInputs[1]!);
  expect(source.actionId).toBe(
    nextInputs[1]!.legalActions.find((a) => a.type === "resolve_choice")!
      .actionId,
  );
  expect(source.selectedChoices).toMatchObject({
    selectedOptionIds: ["source_heap"],
  });
  const target = chooseAiAction(nextInputs[2]!);
  expect(target.actionId).toBe(
    nextInputs[2]!.legalActions.find((a) => a.type === "resolve_choice")!
      .actionId,
  );
  const choice = nextInputs[2]!.playerView.pendingChoice!;
  expect(target.selectedChoices?.choiceId).toBe(choice.choiceId);
  const optionIds = target.selectedChoices?.selectedOptionIds;
  if (
    !Array.isArray(optionIds) ||
    optionIds.some((id) => typeof id !== "string")
  )
    throw Error("Expected current program-choice option IDs");
  expect(optionIds).toHaveLength(1);
  const selected = choice.options.find((o) => o.id === optionIds[0])!;
  const card = nextInputs[2]!.playerView.own.heapOrArchives.find(
    (c) => c.instanceId === selected.value,
  )!;
  expect(card.title).toBe("Rent-I-Con");
  const executor = residentPlanPortfolioSnapshot(
    nextInputs[2]!,
  )!.instances.find((x) => x.instanceId === pending.executorInstanceId)!;
  const state = executor.moduleState as {
    kind: string;
    gap: {
      directSearchChoiceBindings: {
        targetCardInstanceId: string;
        installMemorySacrificeBinding: {
          requiredMemoryToFree: number;
          selectedCards: { cardInstanceId: string; memoryCost: number }[];
        };
      }[];
    };
  };
  expect(state.kind).toBe("coverage");
  const binding = state.gap.directSearchChoiceBindings.find(
    (b) => b.targetCardInstanceId === card.instanceId,
  )!;
  expect(binding).toBeDefined();
  expect(binding.installMemorySacrificeBinding.requiredMemoryToFree).toBe(2);
  const sacrifices = binding.installMemorySacrificeBinding.selectedCards;
  const rig = nextInputs[2]!.playerView.own.rig!;
  expect(
    sacrifices
      .map((c) => rig.find((r) => r.instanceId === c.cardInstanceId)!.title)
      .sort(),
  ).toEqual(["Cloak", "Vewy Vewy Quiet"]);
  expect(sacrifices.reduce((sum, c) => sum + c.memoryCost, 0)).toBe(2);
  expect(
    sacrifices.some(
      (c) =>
        rig.find((r) => r.instanceId === c.cardInstanceId)!.title ===
        "Rent-I-Con",
    ),
  ).toBe(false);
});

it.each(["root", "version"])(
  "rejects a changed search %s at payment completion",
  (mismatch) => {
    const capture = structuredClone(checkpointJson) as unknown as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
      nextInputs: AiDecisionInputWithDeckCapabilities[];
    };
    const { input, runtime, nextInputs } = capture;
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    chooseAiAction(input);
    const afterPayment = exportAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
    );
    const pending =
      afterPayment.residentPlanPortfolio!
        .pendingRunnerCostPenaltySupportOrigin!;
    afterPayment.residentPlanPortfolio!.pendingRunnerCostPenaltySupportOrigin =
      {
        ...pending,
        ...(mismatch === "root"
          ? {
              rootPlanInstanceId:
                afterPayment.residentPlanPortfolio!.rootForegroundInstanceId!,
            }
          : { selectedAtStateVersion: pending.selectedAtStateVersion - 1 }),
      };
    restoreAiRuntimeCheckpoint(
      nextInputs[0]!,
      input.ownDeckSnapshot!.deckSnapshotId,
      afterPayment,
    );
    expect(() => chooseAiAction(nextInputs[0]!)).toThrow(
      expect.objectContaining({
        code:
          mismatch === "root"
            ? "window_origin_missing"
            : "invalid_support_graph",
      }),
    );
  },
);
