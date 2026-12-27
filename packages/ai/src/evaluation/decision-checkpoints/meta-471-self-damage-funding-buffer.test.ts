import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectBoundTerminalCashPreparation } from "../../test-fixtures/terminal-remote-liquidity.test-support";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { readFileSync } from "node:fs";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { currentRuleTagRemovalCounterInput } from "./current-rule-tag-removal-counter.test-support";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";
import { runnerTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";

function selfDamageFunding(input: AiDecisionInputWithDeckCapabilities) {
  const sources = input.playerView.own.gripOrHq.filter((card) => card.definitionId === 40);
  expect(sources).toHaveLength(1);
  const offers = input.legalActions.filter(
    (action) => action.type === "play_event" && action.source === sources[0]!.instanceId,
  );
  expect(offers.length).toBeGreaterThan(0);
  return offers;
}

function fundingForDamage(input: AiDecisionInputWithDeckCapabilities, amount: number) {
  const offers = selfDamageFunding(input).filter((action) => action.payload?.damageAmount === amount);
  expect(offers).toHaveLength(1);
  expect(offers[0]).toMatchObject({
    expiresAtStateVersion: input.playerView.stateVersion,
    costs: [{ clicks: 1, credits: 0 }],
    payload: { damageType: "core", damageCannotBePrevented: true, gainCreditsAmount: 4 * amount },
  });
  return offers[0]!;
}

function replay(
  game: number,
  number: number,
  currentRuleCountermodel = false,
  ordinaryCompanion = false,
) {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-471-r6-g${game}-d${number}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assertReplayFacts(cp.validation);
  let input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  if (currentRuleCountermodel) {
    // The stored snapshot predates the quantity-preserving DTO. Keep it
    // immutable and explicitly distinguish this current-rule countermodel.
    expect(() => chooseAiAction(input)).toThrow(/missing_action_semantics/);
    resetResidentPlanPortfolioMemory();
    input = currentRuleTagRemovalCounterInput(cp.input);
  }
  if (!input.playerView.run) bindPublicBoardStealQuoteCompanion(input);
  if (ordinaryCompanion) {
    input.playerView.opponent.agendaPoints = 2;
    expect(runnerTerminalContestThreat(input)).toBeUndefined();
  } else if (game === 9 || game === 33) {
    expect(runnerTerminalContestThreat(input)?.kind).toBe(
      "visible_four_point_remote",
    );
  }
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  if (game === 9 && number === 443) {
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const executor = portfolio.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    )!;
    expect(executor.moduleState).toMatchObject({
      need: {
        targetCredits: ordinaryCompanion ? 10 : 5,
        currentCreditsAtRevalidation: 4,
        routeAssessment: {
          status: "covered_guaranteed",
          evidenceCodes: expect.arrayContaining(
            ordinaryCompanion
              ? [
                  `runner_funding_consumer_buffer_budget_uncovered:${fundingForDamage(input, 1).actionId}`,
                  "runner_funding_consumer_hand_after_funding:2|required:4",
                  `runner_funding_consumer_buffer_repair_reserved:2|clicks:2|credits:0|action:${currentOffer(input, "draw_card").actionId}`,
                ]
              : ["runner_funding_consumer_hand_buffer_preserved:5|required:0"],
          ),
        },
      },
    });
  }
  if (game === 33 && !ordinaryCompanion) {
    const target = evaluateRunnerRunTargets({ input }).find(
      (candidate) =>
        candidate.targetServerId === "r1" &&
        candidate.runActionProjection.sourceKind === "basic_action",
    )!;
    expectBoundTerminalCashPreparation(input, decision, target);
  }
  return { input, decision };
}

afterEach(resetResidentPlanPortfolioMemory);

it("rejects self-damage funding when buffer repair and the bound run cannot fit: G7 D420", () => {
  const { input, decision } = replay(7, 420);
  const offers = selfDamageFunding(input);
  expect(offers.map((offer) => offer.actionId)).not.toContain(decision.actionId);
  expect(input.legalActions).toContainEqual(
    expect.objectContaining({ actionId: decision.actionId, expiresAtStateVersion: input.playerView.stateVersion }),
  );
});

it.each([
  // Native four-point threats remove only the investment reserve. Buffer
  // repair still fits; the ordinary companions retain the original floor.
  [9, 443, 1, false],
  [21, 123, 2, false],
  [33, 246, 0, false],
  [9, 443, 2, true],
  [33, 246, 1, true],
] as const)(
  "preserves same-turn funding and its buffer: G%i D%i amount%i ordinary%s",
  (game, number, amount, ordinaryCompanion) => {
    const { input, decision } = replay(game, number, game === 33, ordinaryCompanion);
    if (game === 9 && !ordinaryCompanion) {
      expect(decision.actionId).toBe(currentOffer(input, "gain_credit").actionId);
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan,
      ).toMatchObject({
        moduleId: "runner.economy",
        parentInstanceId:
          decision.decisionDebug!.planFirstDecision!.rootPlanInstanceId,
        parentNeedId: "run-support:remote:r1",
      });
      return;
    }
    if (amount === 0) {
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("runner.economy");
      return;
    }
    expect(decision.actionId).toBe(fundingForDamage(input, amount).actionId);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(
      plan.portfolio.find((p) => p.instanceId === plan.rootPlanInstanceId),
    ).toMatchObject({
      moduleId: "runner.contest_remote",
      target: { kind: "server", id: "r1" },
    });
    expect(plan.leafExecutorInstanceId).toBe(plan.selectedPlan!.instanceId);
    expect(plan.selectedPlan?.moduleId).toBe("runner.economy");
  },
);
