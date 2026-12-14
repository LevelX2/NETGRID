import { it, expect } from "vitest";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import {
  classicFormatProfile,
  createDeckSnapshot,
  type EditableDeck,
} from "@netgrid/decks";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { RUNTIME_CARDS } from "./ai-hints";
import { buildDeckTactics, deckTactic } from "./deck-tactics";
import { keepWorkshopChip } from "./runner/hand-development/workshop-follow-up";

function snapshot(id: string) {
  const d = standardDeckCatalogData.decks.find((d) => d.standardDeckId === id)!;
  const profile = classicFormatProfile("revised_constructed");
  return createDeckSnapshot(
    {
      ...d,
      deckId: d.standardDeckId,
      deckVersion: d.version,
      createdAt: "2026-12-12",
      updatedAt: "2026-12-12",
      formatProfileId: profile.profileId,
      formatProfileVersion: profile.version,
    } as EditableDeck,
    { profile, cardsById: RUNTIME_CARDS },
    {
      snapshotId: "simulation-test",
      rulesBaselineId: profile.rulesBaselineIds[0]!,
    },
  );
}

it.each([
  ["standard_runner_umweg_uebers_archiv", "archive_recovery", 3, 12, 2],
  ["standard_runner_restwert_express", "workshop_reinstallation", 3, 6, 3],
  ["standard_corp_noch_eine_tuer", "ice_reserve", 5, 16, 3],
  ["standard_corp_zoll_oder_zunder", "access_traps", 4, 3, 4],
] as const)(
  "binds the reviewed mechanics for %s only",
  (id, tactic, sources, material, payoffs) => {
    const list = snapshot(id);
    expect(buildDeckTactics(list)).toEqual({
      source: "curated",
      tactic,
      sources,
      material,
      payoffs,
    });
    expect(
      buildDeckTactics({ ...list, cards: [...list.cards].reverse() })?.tactic,
    ).toEqual(tactic);
    expect(
      buildDeckTactics({ ...list, sourceDeckId: "private-copy" }),
    ).toBeUndefined();
    expect(
      buildDeckTactics({ ...list, cards: list.cards.slice(1) }),
    ).toBeUndefined();
    expect(
      deckTactic({
        side: list.side === "runner" ? "corp" : "runner",
        ownDeckSnapshot: list,
      } as unknown as AiDecisionInput),
    ).toBeUndefined();
  },
);

it("reserves only the last chip for a funded workshop follow-up at discard", () => {
  const ownDeckSnapshot = snapshot("standard_runner_restwert_express");
  const chip = {
    instanceId: "chip",
    known: true,
    definitionId: 1236,
    type: "hardware",
    subtypes: ["chip"],
  } as VisibleCard;
  const workshop = {
    instanceId: "shop",
    known: true,
    definitionId: 1242,
    type: "resource",
  };
  const run = {
    instanceId: "run",
    known: true,
    definitionId: 1240,
    type: "event",
  };
  const heap = [
    { instanceId: "target", known: true, definitionId: 668, type: "hardware" },
  ];
  const grip = [chip, workshop, run];
  function keeps(
    credits: number,
    gripOrHq = grip,
    heapOrArchives = heap,
    source = "discard_phase",
  ) {
    return keepWorkshopChip(
      {
        side: "runner",
        ownDeckSnapshot,
        playerView: {
          own: { credits, gripOrHq, rig: [], heapOrArchives, tags: 0 },
          opponent: { handCount: 2, deckCount: 4 },
          pendingChoice: { source },
        },
      } as unknown as AiDecisionInput,
      chip,
    );
  }
  // Workshop (3), discounted Aster (0), then the central run (1).
  expect(keeps(4)).toBe(true);
  expect(keeps(3)).toBe(false);
  expect(keeps(5, [...grip, { ...chip, instanceId: "second" }])).toBe(false);
  expect(keeps(5, [chip, workshop])).toBe(false);
  expect(keeps(5, grip, [])).toBe(false);
  expect(keeps(5, grip, heap, "payment")).toBe(false);
});
