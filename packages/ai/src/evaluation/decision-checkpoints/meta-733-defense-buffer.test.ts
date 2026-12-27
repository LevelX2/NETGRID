import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import storedGame12 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-733-g12-defense-buffer.json";
import storedGame13 from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-733-g13-defense-buffer.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { currentStoredAiInputs } from "./stored-ai-input.test-support";

const game12 = currentStoredAiInputs(storedGame12);
const game13 = currentStoredAiInputs(storedGame13);

afterEach(resetResidentPlanPortfolioMemory);

it.each([game12, game13])(
  "keeps the survival draw bound before installing deferred support in game $provenance.game",
  (fixture) => {
    assertReplayFacts(fixture.validation);
    const input = structuredClone(fixture.input) as unknown as AiDecisionInputWithDeckCapabilities;
    const deckSnapshotId = input.ownDeckSnapshot?.deckSnapshotId;
    if (!deckSnapshotId) throw Error("Missing immutable deck snapshot");
    restoreAiRuntimeCheckpoint(input, deckSnapshotId, fixture.runtime as unknown as AiRuntimeCheckpointV1);

    const install = input.legalActions.find(
      (action) => action.type === "install_card" && input.playerView.own.gripOrHq.some(
        card => card.instanceId === action.source && card.definitionId === 58,
      ),
    );
    expect(install).toBeDefined();
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(a => a.actionId === decision.actionId)!;
    expect(action.type === "draw_card" || Number(action.payload?.projectedNetHandDelta) > 0).toBe(true);
    expect(action.actionId).not.toBe(install!.actionId);
    expect(decision).toMatchObject({
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          route: {
            actionId: decision.actionId,
            stateVersion: input.playerView.stateVersion,
          },
        },
      },
    });
  },
);
