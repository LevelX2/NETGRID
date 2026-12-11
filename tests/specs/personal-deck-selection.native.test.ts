import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "../../packages/catalog/src/index";
import {
  createGameAfterSetup,
  validateGameState,
} from "../../packages/engine/src/index";
import { matchCardPoolFromSelection } from "../../packages/shared/src/index";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
} from "../../apps/server/src/account-decks";
import {
  deckSetupForParticipants,
  resolveParticipantDeckSetup,
} from "../../apps/server/src/deck-setup";
import { buildMatchStartDeckPayload } from "../../apps/web/features/match-start/deck-selection-payload";

describe("personal deck selection through native match setup", () => {
  it.each(["corp", "runner"] as const)(
    "uses both selected personal Maintenance Window snapshots with the human as %s",
    async (humanSide) => {
      const cards = createRuntimeCardsById();
      const service = new AccountDeckService(new InMemoryAccountDeckStorage());
      const personal = {} as Record<
        "runner" | "corp",
        Awaited<ReturnType<AccountDeckService["snapshot"]>>
      >;
      for (const side of ["runner", "corp"] as const) {
        const standard = service
          .listStandards()
          .find(
            (deck) =>
              deck.side === side &&
              deck.cards.some(
                (entry) => cards[entry.cardId]?.setId === "maintenance-window",
              ),
          )!;
        const copy = await service.copyStandard(
          "owner",
          standard.standardDeckId,
        );
        personal[side] = await service.snapshot("owner", copy.cloudDeckId);
      }
      const payload = buildMatchStartDeckPayload({
        playMode: "human_vs_ai",
        matchFormat: "rules_match",
        aiDeckPolicy: "selected",
        testSetupMode: false,
        primaryDecks: {
          runnerDeckSnapshot: personal.runner,
          corpDeckSnapshot: personal.corp,
        },
      });
      const participants = resolveParticipantDeckSetup(payload, {
        seed: `personal-decks-${humanSide}`,
        aiPlayer: "player_b",
        cardPool: matchCardPoolFromSelection({
          "originalset-v1": true,
          "maintenance-window": true,
        }),
      });
      const setup = deckSetupForParticipants(participants, {
        runnerPlayer: humanSide === "runner" ? "player_a" : "player_b",
        corpPlayer: humanSide === "corp" ? "player_a" : "player_b",
      });
      expect(setup.runnerSnapshot).toEqual(personal.runner);
      expect(setup.corpSnapshot).toEqual(personal.corp);
      const state = createGameAfterSetup({
        seed: "personal-decks",
        runnerDeck: setup.runnerDeck,
        corpDeck: setup.corpDeck,
      });
      expect(validateGameState(state).ok).toBe(true);
      for (const side of ["runner", "corp"] as const) {
        for (const entry of personal[side].cards) {
          expect(
            Object.values(state.cardInstances).filter(
              (card) =>
                card.owner === side && card.definitionId === entry.cardId,
            ),
          ).toHaveLength(entry.quantity);
        }
      }
    },
  );
});
