import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { validateClassicFormats, type EditableDeck } from "@netgrid/decks";
import { RULES_FORMAT_IDS, RULES_FORMAT_REVISION } from "@netgrid/shared";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { resolveDeckSetup } from "./deck-setup";

const cardsById = createRuntimeCardsById();
const common = Object.fromEntries(
  (["runner", "corp"] as const).map((side) => {
    const deck = standardDeckCatalogData.decks.find(
      (deck) =>
        deck.status === "active" &&
        deck.side === side &&
        validateClassicFormats(
          {
            ...deck,
            deckId: deck.standardDeckId,
            deckVersion: "1",
            createdAt: "",
            updatedAt: "",
          } as EditableDeck,
          { cardsById, matchCardPool: "originalset" },
        ).every((report) => report.playable),
    )!;
    if (!deck) throw Error(`no_common_${side}_standard_deck`);
    return [side, `standard_${deck.standardDeckId}_${deck.version}`];
  }),
);
const pair = {
  runnerDeckSnapshotId: common.runner!,
  corpDeckSnapshotId: common.corp!,
};

describe("classical match context", () => {
  it.each(RULES_FORMAT_IDS)(
    "chooses regular legal standard lists for automatic AI policies in %s",
    (rulesFormatId) => {
      for (const aiDeckPolicy of ["fixed", "seeded_random"] as const) {
        const options = {
          rulesFormatId,
          aiDeckPolicy,
          cardPool: "originalset" as const,
          seed: "automatic-classic",
        };
        const setup = resolveDeckSetup({}, options);
        expect(setup.runnerSnapshot.validation.ok).toBe(true);
        expect(setup.corpSnapshot.validation.ok).toBe(true);
        expect(
          setup.runnerSnapshot.cards.reduce(
            (sum, entry) => sum + entry.quantity,
            0,
          ),
        ).toBeGreaterThanOrEqual(45);
        expect(setup.corpSnapshot.formatProfileId).toBe(rulesFormatId);
        expect(resolveDeckSetup({}, options).corpSnapshot.deckHash).toBe(
          setup.corpSnapshot.deckHash,
        );
      }
    },
  );
  it.each(RULES_FORMAT_IDS)(
    "binds %s to server validation, immutable snapshots, game state and the player's view",
    async (rulesFormatId) => {
      const storage = new InMemoryMatchStorage();
      const service = new MultiplayerService(storage, {
        tokenSalt: "classic-formats",
      });
      const created = await service.createMatch({
        mode: "ai_vs_ai",
        hostSide: "runner",
        seed: "same-decks",
        settings: { cardPool: "originalset", rulesFormatId },
        participantADecks: pair,
        participantBDecks: pair,
        aiDeckPolicy: "selected",
      });
      const record = (await storage.load(created.matchId))!;
      expect(record.gameState).toMatchObject({
        rulesFormatId,
        rulesFormatRevision: RULES_FORMAT_REVISION,
      });
      expect(created.playerView).toMatchObject({
        rulesFormatId,
        rulesFormatRevision: RULES_FORMAT_REVISION,
      });
      expect(
        record.privateDeckSnapshots?.participants?.player_a.runner
          .formatProfileId,
      ).toBe(rulesFormatId);
      expect(
        record.privateDeckSnapshots?.participants?.player_a.runner
          .formatProfileVersion,
      ).toBe(RULES_FORMAT_REVISION);
    },
  );

  it("rejects a supplied snapshot for a different match format instead of trusting its cached validation", () => {
    const { runnerSnapshot, corpSnapshot } = resolveDeckSetup(pair, {
      rulesFormatId: "unlimited",
    });
    expect(() =>
      resolveDeckSetup(
        { runnerDeckSnapshot: runnerSnapshot, corpDeckSnapshot: corpSnapshot },
        { rulesFormatId: "revised_constructed" },
      ),
    ).toThrow("deck_snapshot_format_mismatch");
  });

  it.each(RULES_FORMAT_IDS)(
    "keeps the advertised %s format through join, readiness and dealing",
    async (rulesFormatId) => {
      const storage = new InMemoryMatchStorage();
      let now = "2026-12-06T12:00:00.000Z";
      const service = new MultiplayerService(storage, {
        tokenSalt: "classic-lobby",
        now: () => now,
      });
      const created = await service.createMatch({
        mode: "human_vs_human",
        hostSide: "runner",
        settings: { cardPool: "originalset", rulesFormatId },
        participantADecks: pair,
      });
      const { matchId } = created;
      const token = new URL(created.joinUrl!).searchParams.get("joinToken")!;
      expect(await service.getJoinInfo(matchId, token)).toMatchObject({
        rulesFormatId,
      });
      const other = resolveDeckSetup(pair, {
        rulesFormatId:
          rulesFormatId === "unlimited" ? "one_fifteenth" : "unlimited",
      });
      expect(
        await service.joinMatch(matchId, {
          token,
          runnerDeckSnapshot: other.runnerSnapshot,
          corpDeckSnapshot: other.corpSnapshot,
        }),
      ).toMatchObject({ error: { code: "join_deck_invalid" } });
      const joined = await service.joinMatch(matchId, { token, ...pair });
      if ("error" in joined) throw Error(joined.error.code);
      const before = (await storage.load(matchId))!;
      expect(before.startLobby).toMatchObject({ rulesFormatId });
      for (const [side, sessionToken] of [
        [created.hostSide, created.hostSessionToken],
        [joined.side, joined.sessionToken],
      ] as const) {
        expect(
          await service.setLobbyReady({
            matchId,
            side,
            sessionToken,
            ready: true,
          }),
        ).toMatchObject({ ok: true });
      }
      const countdown = (await storage.load(matchId))!;
      expect(countdown.match.status).toBe("countdown");
      expect(countdown.startLobby).toMatchObject({ rulesFormatId });
      expect(countdown.privateDeckSnapshots).toEqual(
        before.privateDeckSnapshots,
      );
      now = "2026-12-06T12:00:10.000Z";
      await service.activateLobbyCountdown(matchId);
      expect((await storage.load(matchId))?.gameState.rulesFormatId).toBe(
        rulesFormatId,
      );
    },
  );
});
