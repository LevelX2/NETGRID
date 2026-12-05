import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { completeEncounterBreakerPayment } from "./run-window-encounter-payment";
import type { AiDecisionInput } from "@netgrid/shared";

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
  expect(Object.values(cp.validation).every(Boolean)).toBe(true);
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
  expect(plan.rootPlanInstanceId).toBe("p1p4xezjcxov79rno40lq3f7rv");
  expect(plan.leafExecutorInstanceId).toBe("p9nj8o6d5ugb27ex6mx3c47438");
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: 194,
  });
  expect(decision.fallbackUsed).toBe(false);
});

it("still uses the cheaper overload when no ICE remains after this encounter", () => {
  const input = checkpoint();
  const server = input.playerView.servers.find((s) => s.id === "r1")!;
  const position = input.playerView.run?.position;
  if (position?.kind !== "ice") throw new Error("Expected the captured ICE encounter");
  server.ice = server.ice.slice(position.iceIndex);
  position.iceIndex = 0;
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("break_subroutine");
  expect(action.costs.some((c) => c.maintenanceSourceCardId === "c4du")).toBe(
    true,
  );
});
