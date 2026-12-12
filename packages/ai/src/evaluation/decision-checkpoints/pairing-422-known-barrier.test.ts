import { byCurrentRun, currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { quoteRunnerRunRoute } from "../../run-analysis/runner-run-route-quote";
import type { VisibleCard } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint, type AiRuntimeCheckpointV1 } from "./runtime-checkpoint";

const checkpointJson = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-422-known-barrier-d280.json",
    import.meta.url,
  ),
);

it("does not waive a known break lock and ETR as a last-chance damage floor", () => {
  const { input, runtime } = structuredClone(checkpointJson);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(input, input.ownDeckSnapshot!.deckSnapshotId, runtime);
  const target = evaluateRunnerRunTargets({ input }).find(
    byCurrentRun(input, "r2"),
  );
  expect(target).toMatchObject({
    pathPassability: "blocked_unbreakable",
    routeQuote: { reachability: "no_access", noAccessReason: "harmful_unbroken_run_effect" },
  });
  const decision = chooseAiAction(input);
  expect(decision.actionId).not.toBe(currentOffer(input, "start_run", "r2").actionId);
  expect(decision.fallbackUsed).toBe(false);
  expect(input.legalActions.some((action) => action.actionId === decision.actionId)).toBe(true);
  expect(decision.decisionDebug?.planFirstDecision?.dispositions).toContainEqual(
    expect.objectContaining({ actionId: currentOffer(input, "start_run", "r2").actionId, ownerModuleId: "runner.contest_remote", disposition: "explicitly_nonproductive" }),
  );
});

it("continues past direct damage to preserve a later known ETR barrier", () => {
  const input = checkpointJson.input as unknown as AiDecisionInputWithDeckCapabilities;
  const wall = input.playerView.servers.find((server) => server.id === "r2")!.ice.find(
    (card) => card.definitionId === 490,
  )!;
  const path = assessKnownRezzedIcePath([wall, damageOnlyIce()], [], 4);
  expect(path).toMatchObject({
    knownPathBlockedByEtr: true,
    noAccessReason: "missing_breaker_coverage",
    assessedKnownIceCount: 2,
  });
  expect(quoteRunnerRunRoute({ path, availableCredits: 4 }).blockedOnlyByDamage).toBeUndefined();
});

it("certifies the damage-only exception after every known encounter is checked", () => {
  const path = assessKnownRezzedIcePath([damageOnlyIce()], [], 4);
  expect(path).toMatchObject({
    blocked: true,
    knownPathBlockedOnlyByDamage: true,
    assessedKnownIceCount: 1,
    creditsAfterPath: 4,
  });
  expect(quoteRunnerRunRoute({ path, availableCredits: 4 })).toMatchObject({
    reachability: "no_access",
    blockedOnlyByDamage: true,
    fundingGap: 0,
  });
});

function damageOnlyIce(): VisibleCard {
  return {
    instanceId: "known-data-darts",
    definitionId: 446,
    title: "Data Darts",
    known: true,
    rezzed: true,
    owner: "corp",
    controller: "corp",
    type: "ice",
    subtypes: ["ap", "hellbolt", "sentry"],
    strength: 3,
    advancementCounters: 0,
    effectiveRunQuote: {
      iceInstanceId: "known-data-darts",
      iceDefinitionId: 446,
      effectiveStrength: 3,
      subroutines: [
        { id: "damage", type: "do_damage", damageType: "net", amount: 3, sourceDefinitionId: 446, unbrokenRunEffect: { causesDamageOrProgramTrash: true } },
        { id: "next-break-lock", type: "set_next_encounter_no_break_subroutines", sourceDefinitionId: 446, unbrokenRunEffect: { preventsFutureBreaking: true } },
      ],
    },
  };
}
