import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { bindCurrentRunnerMainComponentQuotes } from "../../evaluation/decision-checkpoints/search-preparation-quote.test-support";
import { referencesDefaultDeckCard } from "../../evaluation/decision-checkpoints/compact-card-reference.test-support";
import { runnerAffordableCoverageSearchActionIds } from "./coverage-search-alternatives";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
afterEach(resetResidentPlanPortfolioMemory);
it("keeps the affordable search in Grip when no installed visible ICE requires a sentry answer", () => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta587-affordable-search.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(Object.values(cp.validation).every(Boolean)).toBe(true);
  const input = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  } as AiDecisionInputWithDeckCapabilities;
  bindCurrentRunnerMainComponentQuotes(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const snapshot = JSON.stringify(input),
    decision = chooseAiAction(input);
  const search = input.legalActions.find(
    (a: { type: string; source: string }) =>
      a.type === "play_event" && referencesDefaultDeckCard(a.source, 326),
  )!;
  expect(search.payload!.cardImplementationEffectKind).toBeUndefined();
  expect(
    input.playerView.servers
      .flatMap((s) => s.ice)
      .some((c) => c.known && c.subtypes?.includes("sentry")),
  ).toBe(false);
  expect(
    input.playerView.own.gripOrHq.some(
      (c) => c.instanceId === search.source && c.definitionId === 326,
    ),
  ).toBe(true);
  expect(decision.actionId).not.toBe(search.actionId);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).toBe("gain_credit");
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(JSON.stringify(input)).toBe(snapshot);
});

it.each([
  "affordable_hand",
  "no_memory",
  "full_hand",
  "no_stack_copy",
  "insufficient_cash",
  "non_stack_search",
] as const)("preserves acquisition boundary %s", (boundary) => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta587-affordable-search.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const input = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  } as AiDecisionInputWithDeckCapabilities;
  bindCurrentRunnerMainComponentQuotes(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const action = input.legalActions.find(
    (a) =>
      a.type === "play_event" &&
      input.playerView.own.gripOrHq.some(
        (c) => c.instanceId === a.source && c.definitionId === 326,
      ),
  )!;
  const held = input.playerView.own.gripOrHq.find(
    (c) => c.definitionId === 218,
  )!;
  const answer = input.ownDeckCapabilities!.runner!.breakerInventory.find(
    (c) => c.cardId === 284,
  )!;
  expect(held.type).toBe("program");
  expect(answer.locations).toContain("in_deck");
  expect(answer.installCost).toBeLessThan(held.installCost!);
  // The admission unit receives an explicit sentry need. The captured board
  // above is the negative integration control with no such observed need.
  const gap = {
    answerInHand: true,
    answerInstallCost: held.installCost!,
    directSearchActionIds: [action.actionId],
    directSearchChoiceBindings: [
      {
        actionId: action.actionId,
        sourceDefinitionId: 326,
        targetDefinitionId: 284,
      },
    ],
  } as RunnerCoverageGapSignal;
  const effects = AI_HINTS_BY_CARD.get(326)!.actionCapabilitySemantics!.find(
    (s) => s.capabilityKey === action.payload!.cardImplementationAbilityKey,
  )!.effects;
  const candidate = {
    actionId: action.actionId,
    functionalEffects: effects,
    costProfile: { costKnownStatus: "known", creditCost: 1 },
  } as unknown as ActionSemanticCandidate;
  expect(
    runnerAffordableCoverageSearchActionIds(input, [candidate], gap),
  ).toEqual([action.actionId]);
  if (boundary === "affordable_hand") input.playerView.own.credits = 10;
  if (boundary === "no_memory")
    input.playerView.own.memoryUsed = input.playerView.own.memoryLimit!;
  if (boundary === "full_hand")
    input.playerView.own.maxHandSize = input.playerView.own.gripOrHq.length;
  if (boundary === "no_stack_copy") {
    const target = input.ownDeckCapabilities!.runner!.breakerInventory.find(
      (c: { cardId: number }) =>
        c.cardId === gap.directSearchChoiceBindings![0]!.targetDefinitionId,
    )!;
    target.quantityKnownInDeck = 0;
    target.locations = ["discarded"];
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
