import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import type { VisibleCard } from "@netgrid/shared";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r4-g16-d103.json";
import { buildDeckCapabilityProfileFromInput } from "../../deck-capabilities";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { cardProvidesBreakerCoverage } from "../../plans/tactical-plan-breaker-cards";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it.each([
  [140, true, false, false],
  [138, false, false, true],
  [145, false, false, true],
  [153, false, true, false],
  [146, true, true, true],
  [150, true, true, true],
] as const)(
  "uses canonical acquisition coverage for %s",
  (id, wall, gate, sentry) => {
    const card = {
      ...planningCardFactsByDefinitionId(id),
      definitionId: id,
      known: true,
    } as VisibleCard;
    expect(cardProvidesBreakerCoverage(card, "breaker_wall")).toBe(wall);
    expect(cardProvidesBreakerCoverage(card, "breaker_code_gate")).toBe(gate);
    expect(cardProvidesBreakerCoverage(card, "breaker_sentry")).toBe(sentry);
  },
);

it("does not add a conditional Sentry rider to the canonical deck inventory", () => {
  const input = structuredClone<unknown>(
    checkpoint.input,
  ) as AiDecisionInputWithDeckCapabilities;
  const profile = buildDeckCapabilityProfileFromInput(
    input,
    input.ownDeckSnapshot,
  );
  const bulldozer = profile.runner!.breakerInventory.find(
    (c) => c.cardId === 140,
  )!;
  expect(bulldozer.coverage).toContain("wall");
  expect(bulldozer.coverage).not.toContain("sentry");
  expect(profile.runner!.breakerCoverageMatrix.sentry.inHand).toBe(false);
});

it("replans the historical turn without funding a false Sentry answer", () => {
  const { input, runtime } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  input.ownDeckCapabilities = buildDeckCapabilityProfileFromInput(
    input,
    input.ownDeckSnapshot,
  );
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  expect(
    decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
  ).not.toContain("breaker_sentry");
  expect(input.playerView.own.credits).toBe(0);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId),
  ).toMatchObject({
    type: "gain_credit",
    source: "basic_action",
    payload: { gainCreditsAmount: 1 },
  });
  expectCurrentPlanBinding(input, decision, {
    root: "runner.economy",
    executor: "runner.economy",
  });
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(selected.type).toBe("gain_credit");
  expect(selected.source).toBe("basic_action");
  expect(
    input.playerView.own.gripOrHq.some((c) => c.definitionId === 140),
  ).toBe(true);
  expect(
    input.ownDeckCapabilities!.runner!.breakerCoverageMatrix.sentry.inHand,
  ).toBe(false);
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: 102,
  });
});
