import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  classicFormatProfile,
  createDeckSnapshot,
  validateClassicFormats,
  type EditableDeck,
} from "@netgrid/decks";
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

  it("keeps deck selections on a lobby format change, resets Ready/countdown and blocks a banned list", async () => {
    const storage = new InMemoryMatchStorage();
    let now = "2026-12-06T12:00:00.000Z";
    const service = new MultiplayerService(storage, {
      tokenSalt: "classic-lobby",
      now: () => now,
    });
    const source = resolveDeckSetup(pair, { rulesFormatId: "unlimited" });
    const cards = structuredClone(source.corpSnapshot.cards);
    const filler = cards.find(
      (entry) => cardsById[entry.cardId]?.type !== "agenda",
    )!;
    if (--filler.quantity === 0) cards.splice(cards.indexOf(filler), 1);
    cards.push({ cardId: 432, quantity: 1 });
    const tycho = createDeckSnapshot(
      {
        ...source.corpSnapshot,
        cards,
        deckId: "tycho-probe",
        name: "Tycho probe",
        createdAt: "",
        updatedAt: "",
      },
      {
        cardsById,
        profile: classicFormatProfile("unlimited"),
        matchCardPool: "originalset",
      },
    );
    expect(tycho.validation.ok).toBe(true);
    const created = await service.createMatch({
      mode: "human_vs_human",
      hostSide: "runner",
      settings: { cardPool: "originalset", rulesFormatId: "unlimited" },
      participantADecks: {
        runnerDeckSnapshotId: common.runner!,
        corpDeckSnapshot: tycho,
      },
    });
    const token = new URL(created.joinUrl!).searchParams.get("joinToken")!;
    const joined = await service.joinMatch(created.matchId, { token, ...pair });
    if ("error" in joined) throw Error(JSON.stringify(joined.error));
    const host = {
      matchId: created.matchId,
      side: "runner" as const,
      sessionToken: created.hostSessionToken,
    };
    await service.setLobbyReady({ ...host, ready: true });
    await service.setLobbyReady({
      matchId: created.matchId,
      side: joined.side,
      sessionToken: joined.sessionToken,
      ready: true,
    });
    const changed = await service.setLobbyRulesFormat({
      ...host,
      rulesFormatId: "revised_constructed",
    });
    expect(changed.ok).toBe(true);
    const record = (await storage.load(created.matchId))!;
    expect(record.startLobby).toMatchObject({
      rulesFormatId: "revised_constructed",
      hostReady: false,
      joinerReady: false,
    });
    expect(record.startLobby?.countdownEndsAt).toBeUndefined();
    expect(record.privateDeckSnapshots?.participants?.player_a.corp.name).toBe(
      "Tycho probe",
    );
    expect(await service.setLobbyReady({ ...host, ready: true })).toMatchObject(
      { ok: false, error: { code: "deck_format_invalid" } },
    );
    expect(changed).toMatchObject({
      ok: true,
      actorPayload: { startLobby: { rulesFormatId: "revised_constructed" } },
    });
    expect(
      await service.setLobbyRulesFormat({
        matchId: created.matchId,
        side: joined.side,
        sessionToken: joined.sessionToken,
        rulesFormatId: "unlimited",
      }),
    ).toMatchObject({ ok: false, error: { code: "host_required" } });
    await service.setLobbyRulesFormat({
      ...host,
      rulesFormatId: "one_fifteenth",
    });
    await service.setLobbyReady({ ...host, ready: true });
    await service.setLobbyReady({
      matchId: created.matchId,
      side: joined.side,
      sessionToken: joined.sessionToken,
      ready: true,
    });
    now = "2026-12-06T12:00:10.000Z";
    await service.activateLobbyCountdown(created.matchId);
    expect((await storage.load(created.matchId))?.gameState.rulesFormatId).toBe(
      "one_fifteenth",
    );
    expect(
      await service.setLobbyRulesFormat({
        ...host,
        rulesFormatId: "unlimited",
      }),
    ).toMatchObject({ ok: false, error: { code: "lobby_not_available" } });
  });
});
