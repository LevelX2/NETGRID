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
import { matchAiDeckPolicy } from "../../apps/web/features/match-start/ai-deck-selection";

describe("personal deck selection through native match setup", () => {
  it("uses the visible pair on both sides of a swap when no separate AI pair was saved", () => {
    const primaryDecks = {
      runnerDeckSnapshotId: "standard_standard_runner_trq07_a5_1_1.0.0",
      corpDeckSnapshotId: "standard_standard_corp_geplanter_verschleiss_0.2.0",
    };
    const payload = buildMatchStartDeckPayload({
      playMode: "human_vs_ai",
      matchFormat: "two_game_side_swap",
      aiDeckPolicy: matchAiDeckPolicy("human_vs_ai", "selected", undefined),
      testSetupMode: false,
      primaryDecks,
      secondaryDecks: {
        runnerDeckSnapshotId: "unused_joiner_runner",
        corpDeckSnapshotId: "standard_standard_corp_trq16_a6_1_1.0.0",
      },
    });
    expect(payload).toEqual({
      participantADecks: primaryDecks,
      aiDeckPolicy: "same_as_participant_a",
    });
    const participants = resolveParticipantDeckSetup(payload, {
      seed: "shared-decks-side-swap",
      aiPlayer: "player_b",
      cardPool:
        "originalset_chrysalid-matrix_classic_maintenance-window_proteus_repeat-intrusion-patterns",
      rulesFormatId: "revised_constructed",
    });
    for (const runnerPlayer of ["player_a", "player_b"] as const) {
      const setup = deckSetupForParticipants(participants, {
        runnerPlayer,
        corpPlayer: runnerPlayer === "player_a" ? "player_b" : "player_a",
      });
      expect(setup.runnerSnapshot.deckSnapshotId).toBe(
        primaryDecks.runnerDeckSnapshotId,
      );
      expect(setup.corpSnapshot.deckSnapshotId).toBe(
        primaryDecks.corpDeckSnapshotId,
      );
    }
  });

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
