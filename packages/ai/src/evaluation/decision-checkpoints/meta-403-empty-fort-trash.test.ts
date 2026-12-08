import { bindCurrentFortIceTrashQuotes } from "../../test-fixtures/current-fort-ice-trash-quote.test-support";
import { describe, expect, it } from "vitest";
import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-empty-fort-trash-d358.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

describe("meta 403 post-success fort sabotage", () => {
  it.each([0, 1, "missing", "stale"] as const)(
    "binds the development route to the Engine quote: %s",
    (count) => {
      const capture = structuredClone(checkpointJson) as unknown as {
        input: AiDecisionInputWithDeckCapabilities;
        runtime: AiRuntimeCheckpointV1;
      };
      const action = capture.input.legalActions.find(
        (entry) => entry.abilityRef?.sourceAbilityId === 242,
      )!;
      expect(action).toBeDefined();
      const archives = capture.input.playerView.servers.find(
        (s) => s.id === "archives",
      )!;
      expect(archives.ice).toHaveLength(0);
      if (count !== 0) {
        const source = capture.input.playerView.servers.find(
          (s) => s.id !== "archives" && s.ice.some((c) => c.known && c.rezzed),
        );
        if (!source)
          throw Error("Current sabotage control needs an actual rezzed ICE");
        const ice = source.ice.find((c) => c.known && c.rezzed)!;
        source.ice = source.ice.filter((c) => c !== ice);
        archives.ice.push(ice);
      }
      bindCurrentFortIceTrashQuotes(capture.input, {
        lastSuccessfulRunServerId: "archives",
      });
      if (count === "missing") {
        for (const key of Object.keys(action.payload!))
          if (key.startsWith("runnerFortIceTrash")) delete action.payload![key];
      }
      if (count === "stale")
        action.payload!.runnerFortIceTrashQuoteStateVersion =
          capture.input.playerView.stateVersion - 1;
      const dto = buildAiDecisionInputDto(capture.input);
      expect(
        dto.legalActions.find((a) => a.actionId === action.actionId)?.payload,
      ).toMatchObject(action.payload!);
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        capture.input,
        capture.input.ownDeckSnapshot!.deckSnapshotId,
        capture.runtime,
      );
      const decision = chooseAiAction(capture.input);
      expect(decision.fallbackUsed).toBe(false);
      expect(
        capture.input.legalActions.some(
          (entry) => entry.actionId === decision.actionId,
        ),
      ).toBe(true);
      if (count === 1) {
        expect(archives.ice).toHaveLength(1);
        expect(archives.ice[0]!.rezzed).toBe(true);
        expect(action.payload).toMatchObject({
          runnerFortIceTrashServerId: "archives",
          runnerFortIceTrashRezzedIceCount: 1,
        });
        expect(
          decision.decisionDebug?.planFirstDecision?.dispositions.some(
            (d) =>
              d.actionId === action.actionId &&
              d.disposition === "explicitly_nonproductive",
          ),
        ).toBe(false);
      } else {
        expect(decision.actionId).not.toBe(action.actionId);
        expect(decision.decisionDebug?.planFirstDecision?.dispositions).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              actionId: action.actionId,
              ownerModuleId: "runner.develop_board_and_hand",
              disposition: "explicitly_nonproductive",
            }),
          ]),
        );
      }
    },
  );
});
