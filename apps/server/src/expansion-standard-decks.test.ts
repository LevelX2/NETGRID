import { createRuntimeCardsById } from "@netgrid/catalog";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { matchCardPoolFromSelection, type GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "./account-decks";
import { resolveParticipantDeckPair } from "./deck-setup";

const service = new AccountDeckService(new InMemoryAccountDeckStorage());
const cards = createRuntimeCardsById();
const rulesFormatId = "revised_constructed" as const;

function offeredPair(runnerId: string, corpId: string) {
  const runner = service.getStandard(runnerId);
  const corp = service.getStandard(corpId);
  const enabledSets = Object.fromEntries(
    [...runner.cards, ...corp.cards].map(({ cardId }) => [
      cards[cardId]!.setId,
      true,
    ]),
  );
  return {
    runner,
    corp,
    enabledSets,
    selection: {
      runnerDeckSnapshotId: service.standardSnapshot(runnerId).deckSnapshotId,
      corpDeckSnapshotId: service.standardSnapshot(corpId).deckSnapshotId,
    },
  };
}

function openingDeckCounts(
  state: GameState,
  instances: readonly (keyof GameState["cardInstances"])[],
) {
  const counts = new Map<number, number>();
  for (const id of instances) {
    const cardId = state.cardInstances[id]!.definitionId;
    counts.set(cardId, (counts.get(cardId) ?? 0) + 1);
  }
  return counts;
}

function standardDeckCounts(
  list: ReadonlyArray<{ cardId: number; quantity: number }>,
) {
  const counts = new Map<number, number>();
  for (const { cardId, quantity } of list) {
    counts.set(cardId, (counts.get(cardId) ?? 0) + quantity);
  }
  return counts;
}
const groups = [
  [
    "chrysalid-matrix",
    [
      "standard_runner_werkstatt_am_nebengleis",
      "standard_runner_abendschule_fuer_datenlaeufer",
    ],
    [
      "standard_corp_tresor_unter_spannung",
      "standard_corp_signal_unter_beobachtung",
    ],
  ],
  [
    "repeat-intrusion-patterns",
    [
      "standard_runner_prototyp_im_dauerlauf",
      "standard_runner_schlagzeilenjaeger",
    ],
    ["standard_corp_musterlabor", "standard_corp_netzpolizei_nachtschicht"],
  ],
] as const;

describe("Chrysalid Matrix and Repeat Intrusion Patterns standard decks", () => {
  it("binds the Cyberpunk breach events to real Tech, Cop and Solo deck cards", () => {
    const deck = service.getStandard("standard_runner_schlagzeilenjaeger");
    const printed = deck.cards.map(({ cardId }) => cards[cardId]!);
    expect(printed.map(({ title }) => title)).toEqual(
      expect.arrayContaining([
        "Hit on HQ",
        "Hit on R&D",
        "Lylewood, Private Operator",
        "Thane Kent, Senior Engineer",
      ]),
    );
    for (const role of ["tech", "cop", "solo"]) {
      expect(
        printed.some(
          (card) =>
            card.type === "resource" &&
            card.subtypes.includes("cyberpunk") &&
            card.subtypes.includes(role),
        ),
        role,
      ).toBe(true);
    }
  });

  for (const [setId, runners, corps] of groups) {
    for (const deckId of [...runners, ...corps]) {
      it(`validates and resolves guides for ${deckId}`, () => {
        const deck = service.getStandard(deckId);
        const snapshot = service.standardSnapshot(deckId);
        expect(snapshot.validation).toMatchObject({ ok: true, totalCards: 45 });
        if (deck.side === "corp")
          expect(snapshot.validation.agendaPoints).toBeGreaterThanOrEqual(18);
        expect(deck.guideStatus).toBe("available");
        expect(deck.guide?.contentByLocale.de).toBeDefined();
        expect(deck.guide?.contentByLocale.en).toBeDefined();
        expect(deck.formatProfileId).toBe("revised_constructed");
        expect(deck.cards.some((c) => cards[c.cardId]?.setId === setId)).toBe(
          true,
        );
        for (const entry of deck.cards) {
          expect(
            cards[entry.cardId]?.statuses,
            String(entry.cardId),
          ).toMatchObject({
            engine_supported: true,
            human_playable: true,
            deck_legal: true,
            blocked: false,
          });
        }
      });
    }
    it(`rejects the ${setId} pair when only the required set is removed`, () => {
      const { selection, enabledSets } = offeredPair(runners[0], corps[0]);
      const allowedPool = matchCardPoolFromSelection({
        ...enabledSets,
        "originalset-v1": true,
      });
      const restrictedPool = matchCardPoolFromSelection({
        ...enabledSets,
        "originalset-v1": true,
        [setId]: false,
      });

      expect(() =>
        resolveParticipantDeckPair(selection, {
          cardPool: allowedPool,
          rulesFormatId,
        }),
      ).not.toThrow();
      expect(() =>
        resolveParticipantDeckPair(selection, {
          cardPool: restrictedPool,
          rulesFormatId,
        }),
      ).toThrow("deck_snapshot_card_pool_mismatch");
    });

    for (const runnerId of runners) {
      for (const corpId of corps) {
        it(`starts ${runnerId} against ${corpId} with the selected lists in Revised Constructed`, () => {
          const { runner, corp, enabledSets, selection } = offeredPair(
            runnerId,
            corpId,
          );
          const resolved = resolveParticipantDeckPair(selection, {
            cardPool: matchCardPoolFromSelection(enabledSets),
            rulesFormatId,
          });

          const state = createGameAfterSetup({
            seed: `expansion-standard:${runnerId}:${corpId}`,
            runnerDeck: resolved.runnerDeck,
            corpDeck: resolved.corpDeck,
            rulesFormatId,
          });
          expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
          expect(state.rulesFormatId).toBe(rulesFormatId);
          expect(
            openingDeckCounts(state, [
              ...state.runner.grip,
              ...state.runner.stack,
            ]),
          ).toEqual(standardDeckCounts(runner.cards));
          expect(
            openingDeckCounts(state, [...state.corp.hq, ...state.corp.rd]),
          ).toEqual(standardDeckCounts(corp.cards));
        });
      }
    }
  }
});
