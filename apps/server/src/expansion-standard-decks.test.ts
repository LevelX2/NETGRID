import { createRuntimeCardsById } from "@netgrid/catalog";
import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import { matchCardPoolFromSelection } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "./account-decks";
import { resolveParticipantDeckPair } from "./deck-setup";

const service = new AccountDeckService(new InMemoryAccountDeckStorage());
const cards = createRuntimeCardsById();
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
    for (const runnerId of runners) {
      for (const corpId of corps) {
        it(`starts ${runnerId} against ${corpId}`, () => {
          const runner = service.getStandard(runnerId);
          const corp = service.getStandard(corpId);
          const cardPool = matchCardPoolFromSelection(
            Object.fromEntries(
              [...runner.cards, ...corp.cards].map((c) => [
                cards[c.cardId]!.setId,
                true,
              ]),
            ),
          );
          const resolved = resolveParticipantDeckPair(
            {
              runnerDeckSnapshotId:
                service.standardSnapshot(runnerId).deckSnapshotId,
              corpDeckSnapshotId:
                service.standardSnapshot(corpId).deckSnapshotId,
            },
            { cardPool },
          );
          const state = createGameAfterSetup({
            seed: `expansion-standard:${runnerId}:${corpId}`,
            runnerDeck: resolved.runnerDeck,
            corpDeck: resolved.corpDeck,
          });
          expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
        });
      }
    }
  }
});
