import { deckIconFor, standardDeckIcons, isDeckIconId } from "@netgrid/shared";
import { computeDeckHash, importDeck, exportDeck } from "@netgrid/decks";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import { AccountSessionService, SqliteAccountStorage } from "./account-session";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
  SqliteAccountDeckStorage,
} from "./account-decks";

const tempDirs: string[] = [];
afterEach(async () => {
  for (const directory of tempDirs.splice(0))
    await rm(directory, { recursive: true, force: true });
});

describe("AccountDeckService", () => {
  // These cases only read curated standards; account mutations below use their
  // own services. Enumerate the source catalog so omitted decks cannot escape.
  const standardService = new AccountDeckService(
    new InMemoryAccountDeckStorage(),
  );
  const activeStandards = standardDeckCatalogData.decks
    .filter((deck) => deck.status === "active")
    .map(({ standardDeckId, side, identityCardId, cardPoolSnapshotId, cards }) => ({
      standardDeckId,
      side,
      identityCardId,
      cardPoolSnapshotId,
      cards,
    }));

  it("assigns a distinct stable icon to every active standard", () => {
    const ids = activeStandards.map((d) => d.standardDeckId);
    expect(Object.keys(standardDeckIcons).sort()).toEqual([...ids].sort());
    const icons = ids.map((id) => deckIconFor(id));
    expect(icons.every(isDeckIconId)).toBe(true);
    expect(new Set(icons).size).toBe(ids.length);
    expect(isDeckIconId("constructor")).toBe(false);
  });

  it("publishes every active curated standard once with its matching guide", () => {
    const standards = standardService.listStandards();
    const publishedIds = standards.map((deck) => deck.standardDeckId);
    expect(new Set(publishedIds).size).toBe(publishedIds.length);
    expect([...publishedIds].sort()).toEqual(
      activeStandards.map((deck) => deck.standardDeckId).sort(),
    );
    expect(standards.map((deck) => deck.name)).toEqual(
      standards
        .map((deck) => deck.name)
        .sort((left, right) => left.localeCompare(right)),
    );
    expect(
      standards.every(
        (deck) =>
          deck.status === "active" &&
          deck.standardDeckId.startsWith("standard_"),
      ),
    ).toBe(true);
    expect(
      standards.every(
        (deck) =>
          deck.guideStatus === "available" &&
          deck.guide?.standardDeckId === deck.standardDeckId,
      ),
    ).toBe(true);
  });

  it.each(activeStandards)(
    "creates a valid, stable immutable snapshot for $standardDeckId",
    (standard) => {
      const snapshot = standardService.standardSnapshot(
        standard.standardDeckId,
      );
      expect(snapshot).toMatchObject({
        immutable: true,
        side: standard.side,
        identityCardId: standard.identityCardId,
        cardPoolSnapshotId: standard.cardPoolSnapshotId,
        validation: { ok: true },
      });
      expect(snapshot.cards).toHaveLength(standard.cards.length);
      expect(
        new Map(snapshot.cards.map(({ cardId, quantity }) => [cardId, quantity])),
      ).toEqual(
        new Map(standard.cards.map(({ cardId, quantity }) => [cardId, quantity])),
      );
      expect(
        standardService.standardSnapshot(standard.standardDeckId).deckHash,
      ).toBe(snapshot.deckHash);
      expect(JSON.stringify(snapshot)).not.toMatch(
        /internal_ai|test_fixture|retire|ownerAccountId|cloudDeckId|guideStatus|deckIdea/,
      );
    },
  );

  it("builds the public standard catalog once and reuses it", () => {
    const service = new AccountDeckService(new InMemoryAccountDeckStorage());
    const buildSnapshot = vi.spyOn(service, "standardSnapshot");
    const first = service.standardCatalogJson();
    expect(buildSnapshot).toHaveBeenCalledTimes(activeStandards.length);
    expect(service.standardCatalogJson()).toBe(first);
    expect(buildSnapshot).toHaveBeenCalledTimes(activeStandards.length);

    const standards = standardService.listStandards();
    expect(first).toBe(
      JSON.stringify({
        catalog: {
          schemaVersion: "netgrid-standard-deck-catalog-v1",
          decks: standards,
          snapshots: standards.map((deck) =>
            standardService.standardSnapshot(deck.standardDeckId),
          ),
        },
      }),
    );
  });

  it("keeps standards and snapshots available when guides are missing or damaged", () => {
    const storage = new InMemoryAccountDeckStorage();
    const healthy = new AccountDeckService(storage);
    const expectedIds = activeStandards.map((deck) => deck.standardDeckId).sort();
    const expectedSnapshot = healthy.standardSnapshot("standard_runner_adb10896");
    const missing = new AccountDeckService(storage, {
      standardDeckGuideManifest: {
        schemaVersion: "netgrid-standard-deck-guides-v2",
        guideSetId: "missing-fixture",
        catalogId: "netgrid-standard-decks-1.0.0",
        analyzedAt: "2026-08-02",
        guides: [],
      },
    });
    expect(missing.listStandards().map((deck) => deck.standardDeckId).sort())
      .toEqual(expectedIds);
    expect(
      missing.listStandards().every((deck) => deck.guideStatus === "missing"),
    ).toBe(true);
    expect(
      missing.standardSnapshot(expectedSnapshot.sourceDeckId).deckHash,
    ).toBe(expectedSnapshot.deckHash);

    const damaged = new AccountDeckService(storage, {
      standardDeckGuideManifest: null,
    });
    expect(damaged.listStandards().map((deck) => deck.standardDeckId).sort())
      .toEqual(expectedIds);
    expect(
      damaged.listStandards().every((deck) => deck.guideStatus === "invalid"),
    ).toBe(true);
    expect(
      damaged.standardSnapshot(expectedSnapshot.sourceDeckId).deckHash,
    ).toBe(expectedSnapshot.deckHash);
  });

  it("enforces owner isolation, quota, optimistic versions, copy and immutable snapshots", async () => {
    let tick = 0;
    const service = new AccountDeckService(new InMemoryAccountDeckStorage(), {
      limit: 2,
      now: () => `2026-07-18T00:00:0${tick++}.000Z`,
    });
    const standard = service.listStandards()[0]!;
    const first = await service.copyStandard(
      "acct_a",
      standard.standardDeckId,
      "Eigene Kopie",
    );
    expect(first).toMatchObject({
      ownerAccountId: "acct_a",
      deckVersion: 1,
      validationStatus: "valid",
      deck: { name: "Eigene Kopie" },
    });
    await expect(
      service.get("acct_b", first.cloudDeckId),
    ).rejects.toMatchObject({ code: "account_deck_not_found" });

    const updated = await service.update("acct_a", first.cloudDeckId, 1, {
      ...draftFromStandard(standard),
      iconId: "Ghost",
      name: "Überarbeitet",
    });
    expect(updated.deckVersion).toBe(2);
    expect((await service.get("acct_a", first.cloudDeckId)).deck.iconId).toBe(
      "Ghost",
    );
    expect(importDeck(exportDeck(updated.deck))).toMatchObject({
      ok: true,
      deck: { iconId: "Ghost" },
    });
    expect(
      importDeck(
        JSON.stringify({ deck: { ...updated.deck, iconId: "bogus" } }),
      ),
    ).toMatchObject({ ok: false });
    await expect(
      service.update(
        "acct_a",
        first.cloudDeckId,
        1,
        draftFromStandard(standard),
      ),
    ).rejects.toMatchObject({ code: "account_deck_version_conflict" });

    const second = await service.create("acct_a", {
      ...draftFromStandard(standard),
      name: "Zweites Deck",
    });
    await expect(
      service.create("acct_a", {
        ...draftFromStandard(standard),
        name: "51. Deck",
      }),
    ).rejects.toMatchObject({ code: "account_deck_limit_reached" });
    expect((await service.list("acct_a")).quota).toEqual({
      limit: 2,
      used: 2,
      remaining: 0,
    });

    const snapshot = await service.snapshot("acct_a", updated.cloudDeckId);
    expect(computeDeckHash({ ...snapshot, iconId: "Power" })).toBe(
      snapshot.deckHash,
    );
    expect(snapshot.publicMetadata).not.toHaveProperty("iconId");
    expect(snapshot).toMatchObject({
      iconId: "Ghost",
      immutable: true,
      name: "Überarbeitet",
      validation: { ok: true },
    });
    await service.delete("acct_a", second.cloudDeckId);
    expect((await service.list("acct_a")).quota).toEqual({
      limit: 2,
      used: 1,
      remaining: 1,
    });
  });

  it("stores invalid drafts but refuses to hand them to match setup", async () => {
    const service = new AccountDeckService(new InMemoryAccountDeckStorage());
    const standard = service.listStandards()[0]!;
    const draft = await service.create("acct_a", {
      ...draftFromStandard(standard),
      name: "Unvollständiger Entwurf",
      cards: [],
    });
    expect(draft.validationStatus).toBe("invalid");
    const savedDraft = await service.get("acct_a", draft.cloudDeckId);
    expect(savedDraft).toMatchObject({
      ownerAccountId: "acct_a",
      validationStatus: "invalid",
      deck: { side: standard.side, cards: [] },
    });
    await expect(
      service.snapshot("acct_a", draft.cloudDeckId),
    ).rejects.toMatchObject({ code: "account_deck_invalid" });
    expect(await service.get("acct_a", draft.cloudDeckId)).toEqual(savedDraft);
  });

  it("enforces the quota inside the shared SQLite transaction", async () => {
    const directory = await mkdtemp(join(tmpdir(), "netgrid-account-decks-"));
    tempDirs.push(directory);
    const dbPath = join(directory, "netgrid.sqlite");
    const accountStorage = new SqliteAccountStorage({
      dbPath,
      backupDir: join(directory, "backups"),
    });
    const accounts = new AccountSessionService(accountStorage, {
      tokenSalt: "sqlite-account-decks",
    });
    await accounts.createAccount({
      accountId: "acct_sqlite",
      loginName: "sqlite-user",
      displayName: "SqliteUser",
    });
    const deckStorage = new SqliteAccountDeckStorage({
      dbPath,
      backupDir: join(directory, "backups"),
    });
    const service = new AccountDeckService(deckStorage, { limit: 1 });
    const standard = service.listStandards()[0]!;
    try {
      const results = await Promise.allSettled([
        service.create("acct_sqlite", {
          ...draftFromStandard(standard),
          name: "Parallel A",
        }),
        service.create("acct_sqlite", {
          ...draftFromStandard(standard),
          name: "Parallel B",
        }),
      ]);
      expect(
        results.filter((result) => result.status === "fulfilled"),
      ).toHaveLength(1);
      expect(
        results.filter((result) => result.status === "rejected"),
      ).toHaveLength(1);
      expect((await service.list("acct_sqlite")).quota).toEqual({
        limit: 1,
        used: 1,
        remaining: 0,
      });
    } finally {
      service.close();
      accountStorage.close();
    }
  });
});

function draftFromStandard(
  standard: ReturnType<AccountDeckService["listStandards"]>[number],
) {
  return {
    name: standard.name,
    side: standard.side,
    identityCardId: standard.identityCardId,
    cardPoolSnapshotId: standard.cardPoolSnapshotId,
    ...(standard.cardPoolVersion
      ? { cardPoolVersion: standard.cardPoolVersion }
      : {}),
    formatProfileId: standard.formatProfileId,
    ...(standard.formatProfileVersion
      ? { formatProfileVersion: standard.formatProfileVersion }
      : {}),
    cards: standard.cards,
  };
}
