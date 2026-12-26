import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

it("D26 uses the fully funded known R&D path before a speculative overflowing Sentry draw", () => {
  const { input, runtime, validation } = captureAt(26);
  expect(Object.values(validation).every(Boolean)).toBe(true);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const draw = input.legalActions.find(
    (a) => a.type === "play_event" && a.payload?.drawCardsAmount === 5,
  )!;
  expect(draw).toBeDefined();
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(input.playerView.own.gripOrHq.length - 1 + 5).toBeGreaterThan(
    input.playerView.own.maxHandSize,
  );
  expect(action).toMatchObject({
    type: "start_run",
    payload: { serverId: "rd" },
  });
  expect(
    evaluateRunnerRunTargets({ input }).find(
      (t) => t.actionId === action.actionId,
    ),
  ).toMatchObject({
    pathCost: 1,
    routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
    fundingNeed: { reason: "none" },
  });
  expectCurrentPlanBinding(input, decision, {
    root: "runner.pressure_central",
    executor: "runner.pressure_central",
  });
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === action.actionId,
  )!;
  expect(target).toMatchObject({
    pathCost: 1,
    creditsAfterRun: 2,
    fundingNeed: { reason: "none" },
    routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
  });
  expect(
    input.playerView.own.gripOrHq.some((c) => c.instanceId === draw.source),
  ).toBe(true);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
});

function captureAt(index: number) {
  return JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-cd482-d${index}-replay.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
}

it("D29 does not create an unbound second draw plan after the coverage draw with eight cards and one click", () => {
  const capture = captureAt(29);
  expect(Object.values(capture.validation).every(Boolean)).toBe(true);
  const { input, runtime } = capture;
  expect(input.playerView.own.gripOrHq).toHaveLength(8);
  expect(input.playerView.own.clicks).toBe(1);
  // The complete current turn contains no steal. Its historical LegalAction
  // projection is updated to the current Engine's bound zero-point quote.
  const currentTurnTypes = input.eventTail
    .filter((event) => event.turnSerial === 7)
    .map((event) => event.type);
  expect(currentTurnTypes).toContain("play_event");
  expect(currentTurnTypes).not.toContain("steal_agenda");
  const conditionalPointEvent = input.legalActions.find(
    (action) => action.source === "c1v5",
  )!;
  expect(conditionalPointEvent.payload).toMatchObject({
    runnerConditionalAgendaPointQuoteSchema:
      "runner-conditional-agenda-point-v1",
    runnerConditionalAgendaPointQuoteStateVersion:
      input.playerView.stateVersion,
    runnerConditionalAgendaPointQuoteSourceCardInstanceId:
      conditionalPointEvent.source,
    runnerConditionalAgendaPointQuoteSourceCapabilityId:
      conditionalPointEvent.abilityRef!.sourceAbilityId,
    runnerConditionalAgendaPointQuoteAmount: 0,
  });
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  const draw = input.legalActions.find(
    (a) => a.type === "play_event" && a.payload?.drawCardsAmount === 5,
  )!;
  expect(draw).toBeDefined();
  expect(decision.actionId).not.toBe(draw.actionId);
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  expect(decision.decisionDebug?.planFirstDecision?.route?.actionId).toBe(
    decision.actionId,
  );
  expect(
    decision.decisionDebug?.planFirstDecision?.dispositions,
  ).toContainEqual(
    expect.objectContaining({
      actionId: draw.actionId,
      ownerModuleId: "runner.develop_board_and_hand",
      evidenceCode: expect.stringContaining("no_current_need"),
    }),
  );
});
