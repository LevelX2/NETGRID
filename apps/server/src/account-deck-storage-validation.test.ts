import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { AccountDeckService, SqliteAccountDeckStorage } from "./account-decks";
import { AccountSessionService, SqliteAccountStorage } from "./account-session";

describe("stored account deck card identifiers", () => {
  it("rejects invalid persisted identities, cards and table layouts before list or detail responses", async () => {
    const directory = await mkdtemp(
      join(tmpdir(), "netgrid-deck-identifiers-"),
    );
    const dbPath = join(directory, "netgrid.sqlite");
    const accountStorage = new SqliteAccountStorage({ dbPath });
    const sessions = new AccountSessionService(accountStorage, {
      tokenSalt: "stored-deck-identifiers",
    });
    const service = new AccountDeckService(
      new SqliteAccountDeckStorage({ dbPath }),
    );
    const db = new DatabaseSync(dbPath);
    try {
      await sessions.createAccount({
        accountId: "acct_deck_identifiers",
        loginName: "deck-identifiers",
        displayName: "DeckIdUser",
      });
      const standard = service.getStandard("standard_corp_cheap_bag_tricks");
      const intendedCards = new Map(
        standard.cards.map(({ cardId, quantity }) => [cardId, quantity]),
      );
      const record = await service.create("acct_deck_identifiers", {
        ...standard,
        tableLayout: {
          schemaVersion: "deck-table-layout-v0.1",
          showPileNames: true,
          piles: [
            {
              id: "pile-1",
              name: "Eigene Anordnung",
              order: 0,
              entries: [{ ...standard.cards[0]!, order: 0 }],
            },
          ],
        },
      });
      const update = db.prepare(
        "UPDATE account_decks SET deck_json = ? WHERE cloud_deck_id = ?",
      );
      const corruptions = [
        {
          patch: { identityCardId: "corp_identity_001" },
          field: "deck.identityCardId",
        },
        { patch: { identityCardId: 0 }, field: "deck.identityCardId" },
        { patch: { cards: null }, field: "deck.cards" },
        {
          patch: {
            cards: [{ cardId: "onr_proteus_007_project-venice", quantity: 1 }],
          },
          field: "deck.cards[0]",
        },
        {
          patch: {
            cards: [{ cardId: String(standard.cards[0]!.cardId), quantity: 1 }],
          },
          field: "deck.cards[0]",
        },
        {
          patch: {
            cards: [{ cardId: standard.cards[0]!.cardId, quantity: 0 }],
          },
          field: "deck.cards[0]",
        },
        {
          patch: {
            tableLayout: {
              ...record.deck.tableLayout,
              piles: [
                {
                  id: "pile-1",
                  order: 0,
                  entries: [
                    {
                      cardId: "onr_proteus_007_project-venice",
                      quantity: 1,
                      order: 0,
                    },
                  ],
                },
              ],
            },
          },
          field: "deck.tableLayout",
        },
      ];
      for (const { patch, field } of corruptions) {
        update.run(
          JSON.stringify({
            schemaVersion: "netgrid-account-deck-v1",
            deck: { ...record.deck, ...patch },
          }),
          record.cloudDeckId,
        );
        const expected = {
          code: "account_deck_storage_invalid",
          diagnostic: { cloudDeckId: record.cloudDeckId, field },
        };
        await expect(service.list(record.ownerAccountId)).rejects.toMatchObject(
          expected,
        );
        await expect(
          service.get(record.ownerAccountId, record.cloudDeckId),
        ).rejects.toMatchObject(expected);
      }
      update.run(
        JSON.stringify({
          schemaVersion: "netgrid-account-deck-v1",
          deck: record.deck,
        }),
        record.cloudDeckId,
      );
      expect((await service.list(record.ownerAccountId)).decks).toEqual([
        record,
      ]);
      const loaded = await service.get("acct_deck_identifiers", record.cloudDeckId);
      expect(loaded).toEqual(record);
      expect(loaded).toMatchObject({
        ownerAccountId: "acct_deck_identifiers",
        deck: {
          side: "corp",
          identityCardId: standard.identityCardId,
          cardPoolSnapshotId: standard.cardPoolSnapshotId,
          tableLayout: {
            showPileNames: true,
            piles: [{
              id: "pile-1",
              entries: [{ ...standard.cards[0]!, order: 0 }],
            }],
          },
        },
      });
      expect(loaded.deck.cards).toHaveLength(standard.cards.length);
      expect(
        new Map(loaded.deck.cards.map(({ cardId, quantity }) => [cardId, quantity])),
      ).toEqual(intendedCards);
    } finally {
      db.close();
      service.close();
      accountStorage.close();
      await rm(directory, { recursive: true, force: true });
    }
  });
});
