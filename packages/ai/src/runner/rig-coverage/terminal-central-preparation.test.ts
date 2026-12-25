import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

describe("terminal central access preserves its quoted preparation", () => {
  it("binds the native SP-026 last-chance subtype change before starting R&D", () => {
    const checkpoint = JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-531-r2-g39-d422-preparation.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    expect(checkpoint.validation).toMatchObject({
      snapshotHashMatches: true,
      sideSafeInput: true,
      inputMatchesActor: true,
      inputMatchesStateVersion: true,
      legalActionSetMatchesHistoricalAudit: true,
      actorStateMatchesHistoricalSnapshot: true,
      publicEventPrefixComplete: true,
      deckConsumersMatchPersistedProjection: true,
      humanPrivateHandExcluded: true,
    });
    const input = {
      ...checkpoint.input,
      ...buildAiDecisionInputDto(checkpoint.input),
    };
    const rd = evaluateRunnerRunTargets({ input }).find(
      (target) => target.actionId === currentOffer(input, "start_run", "rd").actionId,
    )!;
    expect(rd.recommendation).toBe("run_now");
    expect(rd.routeQuote?.fundingGap).toBe(0);
    expect(rd.creditsAfterRun).toBeGreaterThanOrEqual(0);
    expect(input.playerView.own.credits).toBeGreaterThanOrEqual(
      rd.routeQuote!.knownCost,
    );
    expect(rd.routeQuote).toMatchObject({
      reachability: "guaranteed_access",
      knownCost: 5,
      preRunPreparation: {
        credits: 1,
        clicks: 1,
        subtypeChanges: [{ selectedSubtype: "code_gate" }],
      },
    });
    const preparationAction = input.legalActions.find(
      (action: { type: string; payload?: Record<string, unknown> }) =>
        action.type === "trigger_ability" &&
        action.payload?.runnerAbility === "change_icebreaker_subtype" &&
        action.payload.selectedSubtype === "code_gate",
    )!;
    expect(preparationAction).toBeDefined();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot.deckSnapshotId,
      checkpoint.runtime,
    );
    const decision = chooseAiAction(input);
    const plan = decision.decisionDebug?.planFirstDecision;
    const { root: owner } = expectCurrentPlanBinding(input, decision, {
      root: "runner.pressure_central",
      executor: "runner.rig_and_coverage",
      target: { kind: "server", id: "rd" },
    });
    const root = owner.instanceId;
    expect(decision.actionId).toBe(preparationAction.actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(plan?.rootPlanInstanceId).toBe(root);
    expect(
      plan?.portfolio.find(
        (instance) => instance.instanceId === plan?.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("runner.rig_and_coverage");
    expect(plan?.selectedStep).toMatchObject({
      parentInstanceId: root,
    });
    expect(plan?.route).toMatchObject({
      actionId: preparationAction.actionId,
      stateVersion: checkpoint.stateVersion,
    });
    expect(plan?.executionOrigin).toMatchObject({
      rootPlanInstanceId: root,
      leafPlanInstanceId: plan?.leafExecutorInstanceId,
      side: "runner",
      stateVersion: checkpoint.stateVersion,
    });
  });
});
