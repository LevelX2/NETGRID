import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { corpInstalledAdvancementPreparations } from "../../plans/corp-installed-advancement-preparation";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

it("does not project archived support into Babylon score protection or a current conversion", () => {
  const checkpoint = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-492-r4-g1-d171.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  const input = checkpoint.input;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    checkpoint.runtime,
  );
  const archivedSupport = input.playerView.servers
    .find((s) => s.id === "archives")!
    .root.find((c) => c.definitionId === 524)!;
  expect(archivedSupport.rezzed).toBe(true);
  expect(corpInstalledAdvancementPreparations(input)).not.toContainEqual(
    expect.objectContaining({ sourceCardId: archivedSupport.instanceId }),
  );
  expect(
    corpSameTurnScoreConversionPaths(input).some((p) =>
      p.steps.some((s) => s.sourceCardId === archivedSupport.instanceId),
    ),
  ).toBe(false);
  const before = JSON.stringify(input),
    decision = chooseAiAction(input),
    action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  const projects = residentPlanPortfolioSnapshot(input)!
    .instances.filter((p) => p.moduleId === "corp.score_agenda")
    .map(
      (p) =>
        (
          p.moduleState as {
            signal: {
              agendaDefinitionId?: number;
              phase: string;
              feasible: boolean;
              routeAssessment?: string;
            };
          }
        ).signal,
    );
  expect(projects).toContainEqual(
    expect.objectContaining({
      agendaDefinitionId: 426,
      phase: "advance_agenda",
      feasible: false,
      routeAssessment: "corp_score_protection_required",
    }),
  );
  expect(action.type).not.toBe("advance_card");
  expect(action.source).not.toBe(archivedSupport.instanceId);
  expect(decision.fallbackUsed).toBe(false);
  expect(JSON.stringify(input)).toBe(before);
});
