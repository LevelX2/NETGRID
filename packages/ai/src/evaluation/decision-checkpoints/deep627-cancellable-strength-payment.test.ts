import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  completeCancellableEncounterPayment,
  completeEncounterBreakerPayment,
} from "../../runner/run-window/run-window-encounter-payment";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpoint = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-deep627-runner-cancellable-strength-d329.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: Record<string, boolean>;
};

describe("native cancellable encounter effect payment", () => {
  // Controlled boundary inputs retain the native shape; they are not additional
  // captured Engine states or hidden-information permutations.
  const boundary = () => {
    const input = structuredClone(checkpoint.input);
    const action = input.legalActions.find(
      (a) => a.type === "continue_run" && a.payload?.encounterContinue === true,
    )!;
    const ice = input.playerView.run!.encounteredIce!;
    return { input, action, quote: ice.effectiveRunQuote! };
  };

  it.each([0, 2, 5])(
    "quotes the complete cancellation payment %i without mutating the input",
    (cost) => {
      const { input, action, quote } = boundary();
      quote.subroutines[0]!.runFutureStrengthCancelPaymentAmount = cost;
      const before = JSON.stringify(input);
      expect(completeCancellableEncounterPayment(input, action)).toMatchObject({
        cost,
        cashCost: cost,
        liquidCreditsAfterPayment: input.playerView.own.credits - cost,
        runEndTrashSourceIds: [],
      });
      expect(action.costs).toEqual([]);
      expect(JSON.stringify(input)).toBe(before);
    },
  );

  it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid cancellation quote %s",
    (cost) => {
      const { input, action, quote } = boundary();
      quote.subroutines[0]!.runFutureStrengthCancelPaymentAmount = cost;
      expect(
        completeCancellableEncounterPayment(input, action),
      ).toBeUndefined();
    },
  );

  it("does not invent a missing cancellation amount", () => {
    const { input, action, quote } = boundary();
    delete quote.subroutines[0]!.runFutureStrengthCancelPaymentAmount;
    expect(completeCancellableEncounterPayment(input, action)).toBeUndefined();
  });

  it("does not remove another effect with the same numeric metadata", () => {
    const { input, action, quote } = boundary();
    quote.subroutines[0]!.type = "end_the_run";
    expect(completeCancellableEncounterPayment(input, action)).toBeUndefined();
  });

  it("requires one exact unresolved effect rather than cancelling a mixed scope", () => {
    const { input, action, quote } = boundary();
    quote.subroutines.push({
      ...quote.subroutines[0]!,
      id: "another_future_effect",
    });
    Object.assign(action.payload!, {
      unbrokenSubroutineCount: 2,
      encounterRemainingSubroutineCount: 2,
    });
    action.encounterSubroutineIds = quote.subroutines.map((s) => s.id);
    action.encounterRemainingSubroutineIds = action.encounterSubroutineIds;
    expect(completeCancellableEncounterPayment(input, action)).toBeUndefined();
  });

  it("keeps the full-break damage obligation", () => {
    const { input, action } = boundary();
    action.payload!.encounterFullBreakDamage = 2;
    expect(completeCancellableEncounterPayment(input, action)).toBeUndefined();
  });

  it("does not quote the cancellation as a breaker action", () => {
    const { input } = boundary();
    const action = input.legalActions.find(
      (a) => a.type === "break_subroutine",
    )!;
    expect(completeCancellableEncounterPayment(input, action)).toBeUndefined();
  });

  it("requires currently available general or run credits", () => {
    const { input, action } = boundary();
    input.playerView.own.credits = 1;
    expect(completeCancellableEncounterPayment(input, action)).toBeUndefined();
  });

  it("keeps a breaker-funded reply when its restricted pool cannot pay the cancellation", () => {
    const { input, action } = boundary();
    input.playerView.own.credits = 1;
    input.playerView.own.rig!.push({
      instanceId: "synthetic-breaker-credit-pool",
      known: true,
      type: "hardware",
      counterDisplays: [
        {
          id: "restricted-bits",
          amount: 6,
          displayKind: "restricted_pool",
          label: "Breakercredits",
          ariaLabel: "6 Breakercredits",
          creditPool: {
            kind: "restricted_credit",
            uses: ["using_icebreaker_during_run"],
          },
        },
      ],
    });
    const breakAction = input.legalActions.find(
      (a) => a.type === "break_subroutine",
    )!;
    expect(completeEncounterBreakerPayment(input, breakAction)).toMatchObject({
      cost: 6,
      cashCost: 0,
      liquidCreditsAfterPayment: 1,
    });
    expect(completeCancellableEncounterPayment(input, action)).toBeUndefined();
  });

  it("allows a legal run-only pool without spending breaker credits", () => {
    const { input, action } = boundary();
    input.playerView.own.credits = 0;
    input.playerView.run!.badPublicityCredits = 2;
    expect(completeCancellableEncounterPayment(input, action)).toMatchObject({
      cost: 2,
      cashCost: 0,
      liquidCreditsAfterPayment: 0,
    });
  });

  it("preserves the Run parent while declining a six-credit break with a two-credit cancellation route", () => {
    assertReplayFacts(checkpoint.validation);
    const { input, runtime } = structuredClone(checkpoint);
    const before = JSON.stringify(input.playerView);
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const decision = chooseAiAction(input);
    const {
      root,
      executor,
      action: chosen,
      plan,
    } = expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
      target: { kind: "server", id: "hq" },
      executor: "runner.convert_run_window",
    });
    const run = input.playerView.run!;
    expect(run.attackedServerId).toBe("hq");
    expect(executor).toMatchObject({
      parentInstanceId: root.instanceId,
      target: { kind: "window", id: "run:" + run.runId },
    });
    expect(plan).toMatchObject({
      selectedStep: { parentInstanceId: root.instanceId },
      route: { capabilityId: "convert_active_run_window" },
    });
    expect(chosen).toMatchObject({
      type: "continue_run",
      source: "game_rule",
      costs: [],
      payload: {
        encounterContinue: true,
        encounterWillEndRun: false,
        sourceDefinitionId: run.encounteredIce!.definitionId,
      },
    });
    expect(JSON.stringify(input.playerView)).toBe(before);
  });
});
