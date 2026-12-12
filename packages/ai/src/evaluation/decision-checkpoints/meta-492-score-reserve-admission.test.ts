import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { referencesDefaultDeckCard } from "./compact-card-reference.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { corpFundedCentralProtectionReserve } from "../../corp/defense/corp-server-protection-reserve";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import {
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

it("rejects original R3 G2 D102 before exposing Tycho across the already funded five-credit central reserve", () => {
  const checkpoint = readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-492-r3-g2-d102.json",
      import.meta.url,
    ),
  );
  const input = checkpoint.input;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    checkpoint.runtime,
  );
  const path = corpSameTurnScoreConversionPaths(input).find(
    (p) =>
      referencesDefaultDeckCard(p.agendaCardId, 432) &&
      p.targetServerId === "new_remote",
  )!;
  expect(path).toMatchObject({ creditsRequired: 8, clicksRequired: 3 });
  expect(
    corpFundedCentralProtectionReserve(input, path.agendaCardId, undefined),
  ).toBe(5);
  const before = JSON.stringify(input),
    decision = chooseAiAction(input),
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action.source).not.toSatisfy((reference: string | undefined) => referencesDefaultDeckCard(reference, 432));
  expect(decision.fallbackUsed).toBe(false);
  expect(JSON.stringify(input)).toBe(before);
});
