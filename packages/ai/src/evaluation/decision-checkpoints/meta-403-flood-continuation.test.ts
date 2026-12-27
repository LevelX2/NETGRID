import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const twoClicks = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-flood-continuation-d418.json",
    import.meta.url,
  ),
);
const lastClick = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-flood-continuation-d419.json",
    import.meta.url,
  ),
);

describe("meta 403 deckout flood score continuation", () => {
  it.each([0, 20])(
    "keeps the deckout boundary and feasible terminal progress at %i R&D cards",
    (remainingCards) => {
      const { input, runtime } = structuredClone(lastClick);
      input.playerView.own.stackOrRdCount = remainingCards;
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        runtime,
      );
      const result = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === result.actionId,
      )!;
      if (remainingCards === 0) {
        expect(action.type).not.toBe("advance_card");
      } else {
        expect(action.type).toBe("advance_card");
        const target = input.playerView.servers.flatMap(s => s.root)
          .find(c => c.instanceId === action.source);
        expect((target?.agendaPoints ?? 0) + input.playerView.own.agendaPoints)
          .toBeGreaterThanOrEqual(input.playerView.agendaPointsToWin);
      }
      expect(result.fallbackUsed).toBe(false);
    },
  );
  it.each([
    [418, twoClicks],
    [419, lastClick],
  ])(
    "advances an installed winning agenda at D%i instead of opening another score project",
    (_index, json) => {
      const { input, runtime } = structuredClone(json) as unknown as {
        input: AiDecisionInputWithDeckCapabilities;
        runtime: AiRuntimeCheckpointV1;
      };
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        runtime,
      );
      const result = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === result.actionId,
      )!;
      expect(action.type).toBe("advance_card");
      expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
      const agenda = input.playerView.servers
        .flatMap((s) => s.root)
        .find((c) => c.instanceId === action.source)!;
      expect(
        agenda.agendaPoints! + input.playerView.own.agendaPoints,
      ).toBeGreaterThanOrEqual(input.playerView.agendaPointsToWin);
      expect(result.fallbackUsed).toBe(false);
      const plan = result.decisionDebug?.planFirstDecision;
      expect(plan?.selectedPlan?.moduleId).toBe("corp.score_agenda");
      expect(plan?.selectedPlan?.phase).toBe("advance_agenda");
      expect(plan?.rootPlanInstanceId).toBe(plan?.leafExecutorInstanceId);
      expect(plan?.selectedStep?.planInstanceId).toBe(plan?.rootPlanInstanceId);
      expect(plan?.priority?.effectiveClass).toBe("P3");
    },
  );
});
