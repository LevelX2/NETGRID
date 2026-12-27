import { describe, expect, it } from "vitest";

import { assessCorpDrawAdmission } from "./corp-draw-admission";

describe("Corp draw admission", () => {
  it("rejects an ordinary draw that cannot fit the current clicks", () => {
    expect(assessment({ handSize: 3, currentClicks: 0 }).disposition).toBe(
      "blocked_unknown_projection",
    );
  });

  it("admits an exact hand-reducing redraw for the bound central defense search", () => {
    expect(
      assessment({
        ownerModuleId: "corp.defend_servers",
        purpose: "central_defense_answer_search",
        handSize: 6,
        drawProjection: {
          cardsDrawn: 5,
          netDeckConsumption: -6,
          netHandDelta: -1,
          selfContainedDispositionCount: 0,
          clickCost: 1,
        },
      }),
    ).toMatchObject({
      ownerModuleId: "corp.defend_servers",
      disposition: "admitted",
      projectedHandAfterDraw: 5,
      projectedEndTurnOverflow: 0,
      mandatoryDrawHorizonAfterDraw: 26,
    });
  });

  it("defers a terminal central draw to a current funding head", () => {
    expect(
      assessment({
        ownerModuleId: "corp.defend_servers",
        purpose: "central_defense_answer_search",
        priorityClass: "P2",
        currentFundingHeadActionId: "free-rez",
        currentClicks: 2,
      }),
    ).toMatchObject({ disposition: "defer_for_current_funding" });
  });

  it("rejects a negative draw delta beyond the available HQ cards", () => {
    expect(
      assessment({
        handSize: 6,
        drawProjection: {
          cardsDrawn: 5,
          netDeckConsumption: -1,
          netHandDelta: -7,
          selfContainedDispositionCount: 0,
          clickCost: 1,
        },
      }).disposition,
    ).toBe("blocked_unknown_projection");
  });

  it("defers a same-class draw that would fill HQ until an exact conversion releases capacity", () => {
    expect(
      assessment({
        handSize: 4,
        maximumHandSize: 5,
        currentClicks: 2,
        capacityReleaseRoutes: [
          {
            actionId: "convert-accounts",
            priorityClass: "P4",
            clickCost: 1,
            netHandDelta: -1,
            withinClassValue: 80,
          },
        ],
      }),
    ).toMatchObject({
      disposition: "defer_for_capacity_release",
      projectedHandAfterDraw: 5,
      projectedEndTurnOverflow: 0,
      exactCapacityReleaseActionIds: ["convert-accounts"],
    });
  });

  it("admits the revalidated draw after the conversion has released HQ capacity", () => {
    expect(
      assessment({
        handSize: 3,
        maximumHandSize: 5,
        currentClicks: 1,
        capacityReleaseRoutes: [],
      }),
    ).toMatchObject({
      disposition: "admitted",
      projectedHandAfterDraw: 4,
      exactCapacityReleaseActionIds: [],
    });
  });

  it("does not let a lower-class conversion displace a concrete higher-class search", () => {
    expect(
      assessment({
        priorityClass: "P3",
        handSize: 4,
        maximumHandSize: 5,
        currentClicks: 2,
        capacityReleaseRoutes: [
          {
            actionId: "lower-class-conversion",
            priorityClass: "P5",
            clickCost: 1,
            netHandDelta: -1,
            withinClassValue: 100,
          },
        ],
      }),
    ).toMatchObject({
      disposition: "admitted",
      exactCapacityReleaseActionIds: [],
    });
  });

  it("preserves an exact same-turn score-defense replacement draw", () => {
    expect(
      assessment({
        purpose: "score_defense_answer_search",
        handSize: 5,
        maximumHandSize: 5,
        currentClicks: 2,
        parentProvidesExactSameTurnCapacityRelease: true,
        consequenceFacts: consequenceFacts({ safeDiscardCandidateCount: 0 }),
      }),
    ).toMatchObject({
      disposition: "admitted",
      projectedEndTurnOverflow: 1,
    });
  });

  it("converts exact economy before a full-HQ P3 draw when draw and install still fit", () => {
    expect(
      assessment({
        purpose: "score_defense_answer_search",
        priorityClass: "P3",
        handSize: 5,
        maximumHandSize: 5,
        currentClicks: 3,
        parentProvidesExactSameTurnCapacityRelease: true,
        capacityReleaseRoutes: [
          {
            actionId: "convert-exact-economy",
            priorityClass: "P4",
            clickCost: 1,
            netHandDelta: -1,
            withinClassValue: 80,
          },
        ],
      }),
    ).toMatchObject({
      disposition: "defer_for_capacity_release",
      projectedEndTurnOverflow: 1,
      exactCapacityReleaseActionIds: ["convert-exact-economy"],
    });
  });

  it("admits one additional overflow card only for a bounded central-defense search", () => {
    expect(
      assessment({
        purpose: "central_defense_answer_search",
        handSize: 6,
        maximumHandSize: 5,
        currentClicks: 3,
        consequenceFacts: consequenceFacts({ safeDiscardCandidateCount: 2 }),
      }),
    ).toMatchObject({
      disposition: "admitted",
      projectedHandAfterDraw: 7,
      projectedEndTurnOverflow: 2,
      evidence: expect.arrayContaining([
        "corp_draw_existing_end_turn_overflow:1",
        "corp_draw_additional_end_turn_overflow:1",
      ]),
    });

    expect(
      assessment({
        purpose: "score_defense_answer_search",
        handSize: 6,
        maximumHandSize: 5,
        currentClicks: 3,
        consequenceFacts: consequenceFacts({ safeDiscardCandidateCount: 2 }),
      }),
    ).toMatchObject({ disposition: "blocked_end_turn_overflow" });
  });

  it("blocks unknown projections and consumed attempt budgets", () => {
    expect(
      assessment({
        drawProjection: undefined,
      }),
    ).toMatchObject({ disposition: "blocked_unknown_projection" });
    expect(
      assessment({
        remainingAttempts: 0,
      }),
    ).toMatchObject({ disposition: "blocked_attempt_budget" });
  });

  it("blocks full agenda-heavy HQ without a safe cleanup candidate", () => {
    expect(
      assessment({
        handSize: 5,
        maximumHandSize: 5,
        currentClicks: 2,
        consequenceFacts: consequenceFacts({
          knownAgendaCount: 4,
          safeDiscardCandidateCount: 0,
        }),
      }),
    ).toMatchObject({
      disposition: "blocked_cleanup_exposure",
      knownAgendaCount: 4,
      safeDiscardCandidateCount: 0,
    });
  });

  it("blocks a nonterminal voluntary draw that consumes the last safe deck horizon", () => {
    expect(
      assessment({
        handSize: 3,
        maximumHandSize: 5,
        consequenceFacts: consequenceFacts({
          remainingDeckCardsBeforeDraw: 3,
        }),
      }),
    ).toMatchObject({
      disposition: "blocked_deckout_horizon",
      mandatoryDrawHorizonAfterDraw: 2,
    });
  });

  it("spends only the extra buffer for a possible score after the entire gross draw", () => {
    const search = {
      purpose: "agenda_search",
      handSize: 3,
      possibleMatchpointAfterMandatoryDraw: true,
      consequenceFacts: consequenceFacts({
        remainingDeckCardsBeforeDraw: 3,
        mandatoryBaseDrawCount: 1,
        mandatoryGrossDrawCount: 2,
      }),
    } as const;
    expect(assessment(search)).toMatchObject({
      disposition: "admitted",
      terminalNeedBeforeMandatoryDraw: false,
      mandatoryDrawHorizonAfterDraw: 2,
    });
    for (const other of [
      { ...search, purpose: "score_defense_answer_search" as const },
      { ...search, possibleMatchpointAfterMandatoryDraw: false },
      {
        ...search,
        consequenceFacts: {
          ...search.consequenceFacts,
          remainingDeckCardsBeforeDraw: 2,
        },
      },
      {
        ...search,
        consequenceFacts: consequenceFacts({ remainingDeckCardsBeforeDraw: 3 }),
      },
    ]) {
      expect(assessment(other).disposition).toBe("blocked_deckout_horizon");
    }
  });

  it("reserves the current mandatory base draw when it exceeds the standard floor", () => {
    expect(
      assessment({
        consequenceFacts: consequenceFacts({
          remainingDeckCardsBeforeDraw: 4,
          mandatoryBaseDrawCount: 4,
        }),
      }),
    ).toMatchObject({
      disposition: "blocked_deckout_horizon",
      mandatoryDrawHorizonAfterDraw: 3,
    });
  });

  it("admits a terminal defense draw despite a short mandatory-draw horizon", () => {
    expect(
      assessment({
        purpose: "central_defense_answer_search",
        priorityClass: "P2",
        handSize: 3,
        maximumHandSize: 5,
        consequenceFacts: consequenceFacts({
          remainingDeckCardsBeforeDraw: 3,
          terminalNeedBeforeMandatoryDraw: true,
        }),
      }),
    ).toMatchObject({
      disposition: "admitted",
      mandatoryDrawHorizonAfterDraw: 2,
      terminalNeedBeforeMandatoryDraw: true,
    });
  });
});

function assessment(
  overrides: Partial<Parameters<typeof assessCorpDrawAdmission>[0]> = {},
) {
  return assessCorpDrawAdmission({
    routeId: "draw-route",
    ownerModuleId: "corp.hand_and_agenda_management",
    actionId: "draw",
    purpose: "score_defense_answer_search",
    priorityClass: "P4",
    remainingAttempts: 1,
    handSize: 4,
    maximumHandSize: 5,
    currentClicks: 2,
    drawProjection: {
      cardsDrawn: 1,
      netDeckConsumption: 1,
      netHandDelta: 1,
      selfContainedDispositionCount: 0,
      clickCost: 1,
    },
    capacityReleaseRoutes: [],
    parentProvidesExactSameTurnCapacityRelease: false,
    consequenceFacts: consequenceFacts(),
    ...overrides,
  });
}

function consequenceFacts(
  overrides: Partial<
    Parameters<typeof assessCorpDrawAdmission>[0]["consequenceFacts"]
  > = {},
) {
  return {
    knownAgendaCount: 0,
    safeDiscardCandidateCount: 0,
    remainingDeckCardsBeforeDraw: 20,
    terminalNeedBeforeMandatoryDraw: false,
    ...overrides,
  };
}
