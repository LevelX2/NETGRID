import { describe, expect, it } from "vitest";
import {
  getCardSpecSupportSummary,
  listPublicCardViews,
} from "@netgrid/cards/server";
import scenarioData from "../../../data/scenarios/card-support-ai-supported-current.json";
import {
  activeAiApprovedCardIds,
  activeRuntimeCardIds,
  ACTIVE_CARD_SUPPORT_AI_GROUPS,
  ACTIVE_CARD_SUPPORT_RUNTIME_GROUPS,
  CardSpecSupportError,
  deriveCardSpecSupportEntry,
  resolveCatalogSetName,
} from "./card-set-loader";
import {
  buildAiApprovedCardIds,
  buildRuntimeCardIds,
  findDuplicateAiApprovalCards,
  findDuplicateRuntimeGateCards,
} from "./gate-evidence";

describe("card support evidence projections", () => {
  it("projects runtime and AI batches from active support data", () => {
    const scenario = scenarioData.scenarios.find(
      (entry) => entry.id === "active_card_support_ai_supported",
    );
    expect(scenarioData.status).toBe("ai_supported");
    expect(scenario).toBeDefined();
    const expectedRuntimeIds = listPublicCardViews()
      .flatMap((card) => {
        const evidence = getCardSpecSupportSummary(card.cardDefinitionId);
        return evidence?.validationStatus === "valid" &&
          evidence.runtimeProjectionStatus === "playable_mvp" &&
          evidence.releaseEligibilityStatus === "active"
          ? [card.cardDefinitionId]
          : [];
      })
      .sort();
    const expectedAiIds = expectedRuntimeIds.filter(
      (cardId) =>
        getCardSpecSupportSummary(cardId)?.planningProjectionStatus ===
          "available" && scenario?.coversCards.includes(cardId),
    );
    expect(activeRuntimeCardIds.slice().sort()).toEqual(expectedRuntimeIds);
    expect(activeAiApprovedCardIds.slice().sort()).toEqual(expectedAiIds);
    expect(
      buildRuntimeCardIds(ACTIVE_CARD_SUPPORT_RUNTIME_GROUPS).slice().sort(),
    ).toEqual(expectedRuntimeIds);
    expect(
      buildAiApprovedCardIds(ACTIVE_CARD_SUPPORT_AI_GROUPS).slice().sort(),
    ).toEqual(expectedAiIds);
  });

  it("keeps card support projections duplicate-free", () => {
    expect(
      findDuplicateRuntimeGateCards(ACTIVE_CARD_SUPPORT_RUNTIME_GROUPS),
    ).toEqual([]);
    expect(findDuplicateAiApprovalCards(ACTIVE_CARD_SUPPORT_AI_GROUPS)).toEqual(
      [],
    );
    const batch = ACTIVE_CARD_SUPPORT_RUNTIME_GROUPS.find(
      (entry) => entry.cardIds.length >= 2,
    )!;
    const [first, second] = batch.cardIds;
    const runtimeBatches = [
      { ...batch, auditReleaseId: "test-first", cardIds: [first!] },
      { ...batch, auditReleaseId: "test-second", cardIds: [second!] },
    ];
    const aiBatches = [
      { approvalId: "test-first", cardIds: [first!] },
      { approvalId: "test-second", cardIds: [second!] },
    ];
    expect(findDuplicateRuntimeGateCards(runtimeBatches)).toEqual([]);
    expect(findDuplicateAiApprovalCards(aiBatches)).toEqual([]);
    const duplicates = [
      {
        cardId: first!,
        firstBatchId: "test-first",
        duplicateBatchId: "test-second",
      },
    ];
    runtimeBatches[1]!.cardIds = [first!]; // same size, second card lost
    aiBatches[1]!.cardIds = [first!];
    expect(findDuplicateRuntimeGateCards(runtimeBatches)).toEqual(duplicates);
    expect(findDuplicateAiApprovalCards(aiBatches)).toEqual(duplicates);
  });

  it("derives CardSpec support only from bound registry and scenario evidence", () => {
    const cardId = 366;
    const entry = deriveCardSpecSupportEntry(
      cardId,
      "originalset-v1",
      {
        cardDefinitionId: cardId,
        validationStatus: "valid",
        runtimeProjectionStatus: "playable_mvp",
        planningProjectionStatus: "available",
        releaseEligibilityStatus: "active",
      },
      new Set([cardId]),
    );

    expect(entry.statuses).toEqual({
      imported: true,
      validated: true,
      catalog_ready: true,
      implemented: true,
      engine_supported: true,
      playable: true,
      human_playable: true,
      ai_supported: true,
      deck_legal: true,
      format_legal: true,
      blocked: false,
    });
    expect(entry.support.coverage).toEqual([
      "card_spec_registry",
      "runtime_projection",
      "planning_projection",
      "scenario",
    ]);
    expect(entry.support.coverage).not.toEqual(
      expect.arrayContaining([
        "unit_test",
        "visibility",
        "replay_statehash",
        "wrong_side_revalidation",
      ]),
    );
  });

  it("fails closed for missing, mismatched or absent CardSpec support evidence", () => {
    const cardId = 366;
    const evidence = {
      cardDefinitionId: cardId,
      validationStatus: "valid" as const,
      runtimeProjectionStatus: "playable_mvp" as const,
      planningProjectionStatus: "available" as const,
      releaseEligibilityStatus: "active" as const,
    };

    expectCardSpecSupportFailure(
      () =>
        deriveCardSpecSupportEntry(
          cardId,
          "originalset-v1",
          undefined,
          new Set([cardId]),
        ),
      "missing_registry_evidence",
      cardId,
    );
    expectCardSpecSupportFailure(
      () =>
        deriveCardSpecSupportEntry(
          cardId,
          "originalset-v1",
          { ...evidence, cardDefinitionId: 921 },
          new Set([cardId]),
        ),
      "mismatched_registry_evidence",
      cardId,
    );
    expectCardSpecSupportFailure(
      () =>
        deriveCardSpecSupportEntry(
          cardId,
          "originalset-v1",
          evidence,
          new Set([921]), // evidence for another card cannot qualify this one
        ),
      "missing_ai_scenario_evidence",
      cardId,
    );
  });

  it("keeps SetSpec naming authoritative over drifting legacy card fields", () => {
    expect(
      resolveCatalogSetName(
        {
          cardId: 366,
          setId: "originalset-v1",
          setName: "stale legacy name",
        },
        { setName: "Original Netrunner CCG" },
      ),
    ).toBe("Original Netrunner CCG");
  });

  it("keeps ineligible publication catalog-visible without inferring an editorial block", () => {
    const entry = deriveCardSpecSupportEntry(
      922,
      "experimental_set",
      {
        cardDefinitionId: 922,
        validationStatus: "valid",
        runtimeProjectionStatus: "playable_mvp",
        planningProjectionStatus: "available",
        releaseEligibilityStatus: "ineligible",
      },
      new Set(),
    );
    expect(entry.statuses.playable).toBe(false);
    expect(entry.statuses.ai_supported).toBe(false);
    expect(entry.statuses.blocked).toBe(false);
    expect(entry.blockReasons).toBeUndefined();
    expect(entry.support.scenarioRefs).toEqual([]);
  });
});

function expectCardSpecSupportFailure(
  run: () => unknown,
  code: CardSpecSupportError["code"],
  cardDefinitionId: number,
): void {
  try {
    run();
    throw new Error("Expected CardSpec support derivation to fail.");
  } catch (error) {
    expect(error).toBeInstanceOf(CardSpecSupportError);
    if (!(error instanceof CardSpecSupportError)) return;
    expect(error.code).toBe(code);
    expect(error.cardDefinitionId).toBe(cardDefinitionId);
  }
}
