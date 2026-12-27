import { expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-539-r1-g18-d268-action-capacity-prerequisite.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { sameTurnScoreConversionProjects } from "../../corp/score/score-project-signals";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";

it("resolves the native shared-conversion state with complete, conflict-free action coverage", () => {
  const { input, runtime } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  expect(Object.values(checkpoint.validation).every(Boolean)).toBe(true);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  expect(input.playerView.own).toMatchObject({ credits: 10, clicks: 1 });
  const decision = chooseAiAction(input);
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(selected).toBeDefined();
  expect(decision.fallbackUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.turnPlanning?.coverage,
  ).toMatchObject({
    status: "pass",
    coveragePercent: 100,
    missingActionCount: 0,
    conflictingActionCount: 0,
  });
});

it("publishes every agenda bound to the same actual action-capacity action", () => {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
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
  const overtime = input.playerView.own.gripOrHq.find(
    (card) => card.definitionId === 509,
  )!;
  const capacityOffer = input.legalActions.find(
    (action) =>
      action.type === "play_operation" &&
      action.source === overtime.instanceId &&
      action.payload?.scoreConversionCapability === "gain_action_capacity",
  )!;
  const first = candidates.find(
    (candidate) => candidate.actionId === capacityOffer.actionId,
  )!;
  const expected = [
    ...new Set(
      corpSameTurnScoreConversionPaths(input, candidates)
        .filter((p) => p.steps[0]?.actionId === first.actionId)
        .map((p) => p.agendaCardId),
    ),
  ].sort();
  expect(expected.length).toBeGreaterThan(1);
  const zurich = input.playerView.servers.find(
    (server) => server.id === "r3",
  )!.root.find((card) => card.definitionId === 66)!;
  expect(expected).toContain(zurich.instanceId);
  const projects = sameTurnScoreConversionProjects(input, candidates, [])
    .filter((project) => project.actionIds?.includes(first.actionId));
  expect([...new Set(projects.map((p) => p.agendaInstanceId))].sort()).toEqual(
    expected,
  );
  expect(
    projects.every(
      (p) =>
        p.actionIds?.length === 1 &&
        p.actionIds[0] === first.actionId &&
        p.sameTurnConversionProof === "engine_quoted_path",
    ),
  ).toBe(true);
});
