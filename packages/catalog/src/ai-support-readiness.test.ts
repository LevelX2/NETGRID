import { describe, expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { cardSetAiReadinessData } from "@netgrid/runtime-data/card-set-ai-readiness";
import inventory from "../../../data/ai/proteus-ai-readiness-inventory-v1.json";
import pilot from "../../../data/ai/proteus-ai-selected-pilot-v1.json";
import deckPool from "../../../data/ai/ai-deck-pool-1.1.0.json";

import {
  activeAiSupportReadinessContract,
  aiSupportReadinessForSet,
  aiSupportStageReady,
} from "./ai-support-readiness";

describe("AI support readiness contract", () => {
  it("tracks Proteus technical eligibility and promoted default pool readiness", () => {
    const contract = activeAiSupportReadinessContract();
    const proteus = aiSupportReadinessForSet("proteus");

    expect(contract.schemaVersion).toBe("netgrid.ai-support-readiness.v1");
    expect(proteus).toMatchObject({
      technicalEligibilityStatus: "ai_supported",
      highestApprovedStage: "default_pool_ready",
      stages: {
        hint_ready: { ready: true },
        selected_ai_playtest_ready: { ready: true },
        default_pool_ready: { ready: true },
      },
    });
    expect(aiSupportStageReady("proteus", "selected_ai_playtest_ready")).toBe(
      true,
    );
    expect(aiSupportStageReady("proteus", "default_pool_ready")).toBe(true);

    const publicProteusIds = listPublicCardViews()
      .filter((card) =>
        card.printings.some((printing) => printing.setId === "proteus"),
      )
      .map((card) => card.cardDefinitionId);
    expect(
      inventory.cards.map((entry) => entry.cardId).sort((a, b) => a - b),
    ).toEqual(publicProteusIds.sort((a, b) => a - b));
    expect(pilot.status).toBe("qualified");
    expect(pilot.gatePassed).toBe(true);
    expect(proteus?.evidence).toMatchObject({
      cardCount: publicProteusIds.length,
      humanReviewedHintCount: inventory.cards.filter(
        (entry) => entry.evidence.hintReviewed,
      ).length,
      selectedPilotGameCount: pilot.totals.games,
      selectedPilotIllegalActionCount: 0,
      selectedPilotReplayFailureCount: 0,
      selectedPilotRedactionFailureCount: 0,
      aiDeckPoolSnapshotCount: deckPool.entries.filter((entry) =>
        entry.tags.includes("proteus_ai_qualified"),
      ).length,
    });
    expect(pilot.totals).toMatchObject({
      illegalActions: 0,
      replayFailures: 0,
      redactionFailures: 0,
    });
  });

  it("returns defensive copies of the active contract", () => {
    const first = activeAiSupportReadinessContract();
    expect(first.sets.map((set) => set.setId).sort()).toEqual(
      cardSetAiReadinessData.sets.map((set) => set.setId).sort(),
    );
    for (const source of cardSetAiReadinessData.sets) {
      expect(first.sets.find((set) => set.setId === source.setId)).toEqual(
        source,
      );
      const queried = aiSupportReadinessForSet(source.setId);
      expect(queried).toEqual(source);
      first.sets.find(
        (set) => set.setId === source.setId,
      )!.stages.hint_ready.ready = !source.stages.hint_ready.ready;
      queried!.evidence.cardCount += 1;
      expect(aiSupportReadinessForSet(source.setId)).toEqual(source);
      expect(
        activeAiSupportReadinessContract().sets.find(
          (set) => set.setId === source.setId,
        ),
      ).toEqual(source);
    }
  });
});
