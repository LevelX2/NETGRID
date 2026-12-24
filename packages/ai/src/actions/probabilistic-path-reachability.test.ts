import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../input-dto";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [4, 178, "hq"],
  [34, 203, "r1"],
] as const)(
  "preserves the real unbreakable path at G%i D%i",
  (g, d, server) => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          `../../../../data/scenarios/ai-decision-checkpoints/cp-meta-459-g${g}-d${d}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    );
    expect(cp.validation).toMatchObject({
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
    const input: AiDecisionInput = {
      ...cp.input,
      ...buildAiDecisionInputDto(cp.input),
    };
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
    const runOffer = input.legalActions.find(
      a => a.type === "start_run" && a.source === "basic_action" && a.payload?.serverId === server,
    );
    expect(runOffer).toBeDefined();
    const target = evaluateRunnerRunTargets({ input }).find(
      (x) => x.actionId === runOffer!.actionId,
    )!;
    expect(target.routeQuote!.reachability).toBe("no_access");
    expect(target.pathPassability).not.toBe("reachable");
    restoreAiRuntimeCheckpoint(
      input,
      cp.input.ownDeckSnapshot.deckSnapshotId,
      cp.runtime,
    );
    const result = chooseAiAction(input);
    expect(result.fallbackUsed).toBe(false);
    expect(result.actionId).not.toBe(target.actionId);
    const selected = input.legalActions.find(a => a.actionId === result.actionId);
    expect(selected).toBeDefined();
    const plan = result.decisionDebug?.planFirstDecision;
    expect(plan?.selectedStep.planInstanceId).toBe(plan?.leafExecutorInstanceId);
    expect(plan?.selectedStep.stepId).toBeTruthy();
    expect(plan?.route).toMatchObject({
      actionId: selected!.actionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: plan!.leafExecutorInstanceId,
      stepId: plan!.selectedStep.stepId,
    });
  },
);
