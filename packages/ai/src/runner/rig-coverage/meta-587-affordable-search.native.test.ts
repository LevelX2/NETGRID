import { bindCurrentRunnerMainComponentQuotes } from "../../evaluation/decision-checkpoints/search-preparation-quote.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { runnerAffordableCoverageSearchActionIds } from "./coverage-search-alternatives";
import { runnerPreferredCoverageSearchDefinitionId } from "./coverage-support";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

function captured() {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta587-affordable-search.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    validation: Record<string, boolean>;
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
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
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  bindCurrentRunnerMainComponentQuotes(input);
  return { ...cp, input };
}
function acquisition(input: AiDecisionInputWithDeckCapabilities) {
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 326,
  )!;
  const search = input.legalActions.find(
    (a) => a.type === "play_event" && a.source === source.instanceId,
  )!;
  expect(search).toBeDefined();
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const candidate = candidates.find((c) => c.actionId === search.actionId)!;
  const inventory = input.ownDeckCapabilities!.runner!.breakerInventory;
  const held = inventory.find(
    (c) => c.coverage.includes("sentry") && c.locations.includes("in_hand"),
  )!;
  const targetDefinitionId = runnerPreferredCoverageSearchDefinitionId(
    input.ownDeckCapabilities!,
    "breaker_sentry",
  );
  const target = inventory.find((c) => c.cardId === targetDefinitionId)!;
  if (held.installCost === undefined)
    throw Error("Current held breaker price missing");
  expect(held.installCost).toBeGreaterThan(input.playerView.own.credits);
  expect(target).toMatchObject({
    confidence: "high",
    locations: expect.arrayContaining(["in_deck"]),
  });
  expect(target.quantityKnownInDeck).toBeGreaterThan(0);
  expect(
    search.costs.reduce((n, c) => n + (c.credits ?? 0), 0) +
      target.installCost!,
  ).toBeLessThanOrEqual(input.playerView.own.credits);
  // Unit premise for the acquisition predicate. The whole planner need not
  // admit this unobserved role while an existing run requires funding.
  const gap: RunnerCoverageGapSignal = {
    gapId: "test:held-sentry-acquisition",
    requiredRole: "breaker_sentry",
    priorityClass: "P5",
    evidenceCode: "declared_acquisition_control",
    deckHasAnswer: true,
    answerInHand: true,
    answerInstallCost: held.installCost,
    fundingActionIds: [],
    directSearchActionIds: [search.actionId],
    directSearchChoiceBindings: [
      {
        actionId: search.actionId,
        sourceCardInstanceId: source.instanceId,
        sourceDefinitionId: source.definitionId!,
        targetDefinitionId: target.cardId,
      },
    ],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
  };
  return { search, candidate, gap, target };
}
afterEach(resetResidentPlanPortfolioMemory);
it("funds the current run instead of opening an unobserved generic Sentry acquisition", () => {
  const { input, runtime } = captured();
  const { search } = acquisition(input);
  const knownIce = input.playerView.servers
    .flatMap((s) => s.ice)
    .filter((c) => c.known);
  expect(knownIce.every((c) => !c.subtypes?.includes("sentry"))).toBe(true);
  expect(
    evaluateRunnerRunTargets({ input }).some(
      (t) =>
        t.recommendation === "gain_credits_first" &&
        t.score > 0 &&
        (t.fundingNeed.routeFundingGap > 0 ||
          t.fundingNeed.postRunFloorGap > 0 ||
          (t.prerunReserveQuote?.creditGap ?? 0) > 0),
    ),
  ).toBe(true);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const before = JSON.stringify(input),
    decision = chooseAiAction(input);
  const { action, executor } = expectCurrentPlanBinding(input, decision, {
    root: "runner.economy",
    executor: "runner.economy",
  });
  expect(action.type).toBe("gain_credit");
  expect(executor.moduleState).toMatchObject({
    kind: "economy",
    need: {
      kind: "portfolio_reserve",
      currentCreditsAtRevalidation: input.playerView.own.credits,
    },
  });
  expect(
    decision.decisionDebug!.planFirstDecision!.dispositions,
  ).toContainEqual(
    expect.objectContaining({
      actionId: search.actionId,
      disposition: "explicitly_nonproductive",
      evidenceCode: "runner_program_search_has_no_bound_useful_target:326",
    }),
  );
  expect(JSON.stringify(input)).toBe(before);
});
it.each([
  "affordable_hand",
  "no_memory",
  "full_hand",
  "no_stack_copy",
  "insufficient_cash",
  "non_stack_search",
] as const)("preserves the independent acquisition boundary %s", (boundary) => {
  const { input } = captured();
  const { search, candidate, gap, target } = acquisition(input);
  expect(
    runnerAffordableCoverageSearchActionIds(input, [candidate], gap),
  ).toEqual([search.actionId]);
  if (boundary === "affordable_hand")
    input.playerView.own.credits = gap.answerInstallCost!;
  if (boundary === "no_memory")
    input.playerView.own.memoryUsed = input.playerView.own.memoryLimit!;
  if (boundary === "full_hand")
    input.playerView.own.maxHandSize = input.playerView.own.gripOrHq.length;
  if (boundary === "no_stack_copy") {
    target.quantityKnownInDeck = 0;
    target.locations = [];
  }
  if (boundary === "insufficient_cash") input.playerView.own.credits = 0;
  if (boundary === "non_stack_search")
    candidate.functionalEffects = [
      {
        kind: "search",
        scope: "heap",
        timing: "action",
        resource: "cards",
        target: "program",
        finite: true,
      },
    ];
  expect(
    runnerAffordableCoverageSearchActionIds(input, [candidate], gap),
  ).toEqual([]);
});
