import { describe, expect, it } from "vitest";
import type { CatalogCard } from "@netgrid/catalog";
import profilesData from "../../../data/decks/deck-format-profiles-1.3.0.json";
import {
  validateEditableDeck,
  type DeckFormatProfile,
  type EditableDeck,
} from "./index";

const officialFixture = profilesData.profiles.find(
  (candidate) => candidate.profileId === "netgrid_private_local_v1",
);
if (!officialFixture) throw Error("Official-size fixture profile not found");
const profile: DeckFormatProfile = {
  ...(officialFixture as DeckFormatProfile),
  copyLimit: { defaultLimit: 100 },
};
delete profile.influence;
delete profile.identityRules;

function syntheticCard(
  id: number,
  side: CatalogCard["side"],
  type: CatalogCard["type"],
  agendaPoints: number | null = null,
): CatalogCard {
  return {
    catalogCardId: id,
    printingId: `test-${id}`,
    engineCardId: id,
    title: `Test card ${id}`,
    side,
    type,
    subtypes: [],
    faction: "neutral_demo",
    setId: "testset",
    setName: "Synthetic fixture",
    collectorNumber: String(id),
    text: "",
    displayOnlyText: false,
    numeric: {
      cost: null,
      installCost: null,
      memoryCost: null,
      strength: null,
      rezCost: null,
      trashCost: null,
      advancementRequirement: null,
      agendaPoints,
    },
    playCost: null,
    strengthModel: { kind: "not_applicable" },
    statuses: {
      imported: true,
      validated: true,
      catalog_ready: true,
      implemented: true,
      engine_supported: true,
      playable: true,
      human_playable: true,
      ai_supported: false,
      deck_legal: true,
      format_legal: true,
      blocked: false,
    },
    blockReasons: [],
    implementationManifest: null,
  };
}
const CORP_IDENTITY = 3;
const RUNNER_IDENTITY = 587;
const ONE_POINT = 9201;
const TWO_POINTS = 9202;
const CORP_FILLER = 9203;
const RUNNER_FILLER = 9204;
const context = {
  profile,
  cardsById: {
    [CORP_IDENTITY]: syntheticCard(CORP_IDENTITY, "corp", "identity"),
    [RUNNER_IDENTITY]: syntheticCard(RUNNER_IDENTITY, "runner", "identity"),
    [ONE_POINT]: syntheticCard(ONE_POINT, "corp", "agenda", 1),
    [TWO_POINTS]: syntheticCard(TWO_POINTS, "corp", "agenda", 2),
    [CORP_FILLER]: syntheticCard(CORP_FILLER, "corp", "operation"),
    [RUNNER_FILLER]: syntheticCard(RUNNER_FILLER, "runner", "program"),
  },
};
function deck(size: number, points: number): EditableDeck {
  // Three two-point cards contribute six points; at least one test boundary
  // has no one-point cards. Deck size and point total are independent.
  const twos = 3;
  const ones = points - 2 * twos;
  return {
    deckId: "range-probe",
    deckVersion: "test",
    name: "Range probe",
    side: "corp",
    identityCardId: CORP_IDENTITY,
    cardPoolSnapshotId: profile.cardPoolSnapshotId,
    formatProfileId: profile.profileId,
    cards: [
      { cardId: TWO_POINTS, quantity: twos },
      ...(ones > 0 ? [{ cardId: ONE_POINT, quantity: ones }] : []),
      { cardId: CORP_FILLER, quantity: size - twos - ones },
    ],
    createdAt: "2026-09-13T00:00:00Z",
    updatedAt: "2026-09-13T00:00:00Z",
  };
}

describe("official Corp agenda point range", () => {
  it.each([
    [40, 18, 19],
    [44, 18, 19],
    [45, 20, 21],
    [49, 20, 21],
    [50, 22, 23],
    [54, 22, 23],
    [55, 24, 25],
    [59, 24, 25],
    [60, 26, 27],
    [100, 42, 43],
  ])(
    "validates %s cards against %s–%s points through the common validator",
    (size, minimum, maximum) => {
      for (const points of [minimum, maximum])
        expect(
          validateEditableDeck(deck(size!, points!), context),
        ).toMatchObject({ ok: true, errors: [], agendaPoints: points });
      for (const [actual, code] of [
        [minimum! - 1, "agenda_points_too_low"],
        [maximum! + 1, "agenda_points_too_high"],
      ] as const) {
        expect(
          validateEditableDeck(deck(size!, actual), context),
        ).toMatchObject({
          ok: false,
          agendaPoints: actual,
          errorCodes: [code],
          issues: [
            {
              code,
              severity: "error",
              params: { actual, cards: size, minimum, maximum },
            },
          ],
        });
      }
    },
  );
  it("requires at least 40 cards even when an enabled profile has a lower static minimum", () => {
    expect(validateEditableDeck(deck(39, 18), context).errorCodes).toEqual([
      "minimum_deck_size",
    ]);
  });
  it("keeps a deliberately permissive fixture profile on its declared point minimum", () => {
    const fixtureContext = {
      ...context,
      profile: {
        ...profile,
        agenda: {
          policy: "points_minimum" as const,
          missingDataPolicy: "block" as const,
        },
      },
    };
    expect(validateEditableDeck(deck(45, 7), fixtureContext).ok).toBe(true);
    expect(validateEditableDeck(deck(45, 30), fixtureContext).ok).toBe(true);
    expect(
      validateEditableDeck(deck(45, 6), fixtureContext).errorCodes,
    ).toEqual(["minimum_agenda_points"]);
  });
  it.each([20, 40])(
    "does not apply Corp size or point bounds to a Runner deck of %s cards",
    (size) => {
      const runner = {
        ...deck(size, 7),
        side: "runner" as const,
        identityCardId: RUNNER_IDENTITY,
        cards: [{ cardId: RUNNER_FILLER, quantity: size }],
      };
      expect(validateEditableDeck(runner, context)).toMatchObject({
        ok: true,
        errors: [],
        agendaPoints: null,
      });
    },
  );
});
