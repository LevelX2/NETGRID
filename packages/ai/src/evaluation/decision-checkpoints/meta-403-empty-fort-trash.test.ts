import { bindCurrentFortIceTrashQuotes } from "../../test-fixtures/current-fort-ice-trash-quote.test-support";
import { describe, expect, it } from "vitest";
import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-403-empty-fort-trash-d358.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { runnerStrategicExchangeHardExclusion } from "../../runtime/runner-strategic-exchange";
import { currentRunnerMainBoardCompanion } from "./search-preparation-quote.test-support";
import { runnerFortIceTrashActionPayload } from "../../../../engine/src/game/turn/runner-fort-ice-trash-quote";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

describe("meta 403 post-success fort sabotage", () => {
  it.each([0, 1, "missing", "stale"] as const)(
    "binds the actual post-success quote and target membership: %s",
    (count) => {
      const capture = structuredClone(checkpointJson) as unknown as {
        input: AiDecisionInputWithDeckCapabilities;
        runtime: AiRuntimeCheckpointV1;
      };
      const { input } = capture;
      const source = input.playerView.own.gripOrHq.find(
        (c) => c.definitionId === 179,
      )!;
      const action = input.legalActions.find(
        (a) => a.type === "play_event" && a.source === source.instanceId,
      )!;
      expect(action).toBeDefined();
      const fort = input.playerView.servers.find((s) => s.id === "archives")!;
      expect(fort.ice).toEqual([]);
      expect(
        input.eventTail.some(
          (e) => e.publicPayload.hiddenZoneAction === "archives_breach_reveal",
        ),
      ).toBe(true);
      if (count === 1) {
        // Explicit current-board counterfact. This tests the quote guard, not a
        // claim that spending seven credits plus three tags wins global priority.
        const donor = input.playerView.servers.find((s) =>
          s.ice.some((c) => c.known && c.rezzed),
        )!;
        const ice = donor.ice.find((c) => c.known && c.rezzed)!;
        donor.ice = donor.ice.filter((c) => c.instanceId !== ice.instanceId);
        fort.ice.push(ice);
      }
      const model = currentRunnerMainBoardCompanion(input);
      model.state.runnerTurnFlags = {
        ...model.state.runnerTurnFlags!,
        lastSuccessfulRunServerId: fort.id,
      };
      const quote = runnerFortIceTrashActionPayload(
        model.state,
        CARD_DEFINITIONS_BY_ID[source.definitionId!]!,
      );
      expect(quote.runnerFortIceTrashRezzedIceCount).toBe(count === 1 ? 1 : 0);
      action.payload = { ...action.payload, ...quote };
      if (count === "missing")
        delete action.payload.runnerFortIceTrashQuoteSchemaVersion;
      if (count === "stale")
        action.payload.runnerFortIceTrashQuoteStateVersion =
          input.playerView.stateVersion - 1;
      expect(
        buildAiDecisionInputDto(input).legalActions.find(
          (a) => a.actionId === action.actionId,
        )?.payload,
      ).toMatchObject(action.payload);
      const candidate = buildActionSemanticCandidates({
        legalActions: input.legalActions,
        observerSide: "runner",
        stateVersion: input.playerView.stateVersion,
        visibleSourceDefinitionsByInstanceId:
          visibleSourceDefinitionsByInstanceId(input.playerView),
        cardSemanticProfilesByDefinitionId:
          buildActionCardSemanticProfilesByDefinitionId(),
      }).find((c) => c.actionId === action.actionId)!;
      const exclusion = runnerStrategicExchangeHardExclusion(input, candidate);
      if (count === 1) {
        expect(exclusion).toBeUndefined();
        resetResidentPlanPortfolioMemory();
        restoreAiRuntimeCheckpoint(
          input,
          input.ownDeckSnapshot!.deckSnapshotId,
          capture.runtime,
        );
        const decision = chooseAiAction(input);
        expect(decision.fallbackUsed).toBe(false);
        expect(
          decision.decisionDebug?.planFirstDecision?.dispositions.some(
            (d) =>
              d.actionId === action.actionId &&
              d.disposition === "explicitly_nonproductive",
          ),
        ).toBe(false);
      } else {
        expect(exclusion).toBe(
          count === 0
            ? "runner_fort_ice_trash_has_no_rezzed_targets"
            : "runner_fort_ice_trash_quote_incomplete",
        );
        resetResidentPlanPortfolioMemory();
        restoreAiRuntimeCheckpoint(
          input,
          input.ownDeckSnapshot!.deckSnapshotId,
          capture.runtime,
        );
        const decision = chooseAiAction(input);
        expect(decision.fallbackUsed).toBe(false);
        expect(decision.actionId).not.toBe(action.actionId);
        expect(
          input.legalActions.some((a) => a.actionId === decision.actionId),
        ).toBe(true);
      }
    },
  );
});
