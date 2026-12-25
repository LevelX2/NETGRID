import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { expectedPlanId, expectedRunExecutor } from "../../test-fixtures/expected-plan-id.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { completeEncounterBreakerPayment } from "./run-window-encounter-payment";
import type { AiDecisionInput } from "@netgrid/shared";
import { applyAction, CARD_DEFINITIONS_BY_ID } from "@netgrid/engine";
import {
  trioFixture,
  useTrioAction,
} from "../../../../../tests/cards/breaker-trio/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function checkpoint(): AiDecisionInput {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-human-ebcb-crowbar-inner-ice-d101.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  assertReplayFacts(cp.validation);
  const input: AiDecisionInput = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  restoreAiRuntimeCheckpoint(
    input,
    cp.input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  return input;
}

it("keeps the only Wall breaker active before unresolved inner ICE in the observed D101", () => {
  const input = checkpoint();
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("break_subroutine");
  expect(action.costs.some((c) => c.maintenanceSourceCardId)).toBe(false);
  expect(completeEncounterBreakerPayment(input, action)).toMatchObject({
    cost: 2,
  });
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.rootPlanInstanceId).toBe(expectedPlanId("runner.contest_remote", "remote:r1"));
  expect(plan.leafExecutorInstanceId).toBe(expectedRunExecutor(input));
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(decision.fallbackUsed).toBe(false);
});

it("still uses the cheaper overload when no ICE remains after this encounter", () => {
  const f = trioFixture([710], CARD_DEFINITIONS_BY_ID[635]!.title);
  const breakerId = f.ids[0]!;
  const state = useTrioAction(
    f.state,
    (a) => a.type === "pump_breaker" && a.source === breakerId,
  );
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: `last-ice-${state.stateVersion}`,
    actionNumber: state.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: "native-last-ice",
      side: "runner",
      cards: f.runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("break_subroutine");
  expect(action.costs.some((c) => c.maintenanceSourceCardId === breakerId)).toBe(
    true,
  );
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(applied.ok).toBe(true);
  if (!applied.ok) throw new Error(applied.error.message);
  expect(applied.state.cardInstances[breakerId]!.maintenance).toBe(true);
});
