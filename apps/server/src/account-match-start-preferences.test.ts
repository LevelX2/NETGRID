import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AccountDeckService,
  InMemoryAccountDeckStorage,
  SqliteAccountDeckStorage,
} from "./account-decks";
import {
  AccountMatchStartPreferenceService,
  InMemoryAccountMatchStartPreferenceStorage,
  ACCOUNT_MATCH_START_PREFERENCES_SCHEMA_VERSION,
  SqliteAccountMatchStartPreferenceStorage,
  type AccountMatchStartPreferences,
} from "./account-match-start-preferences";
import { AccountSessionService, SqliteAccountStorage } from "./account-session";
import {
  restoreSqliteStorageBackup,
  SqliteMatchStorage,
} from "./storage-sqlite";

describe("account match-start preferences", () => {
  it("preserves the separate AI pair and checks ownership only when used", async () => {
    const decks = new AccountDeckService(new InMemoryAccountDeckStorage());
    const service = new AccountMatchStartPreferenceService(
      new InMemoryAccountMatchStartPreferenceStorage(),
      decks,
    );
    const own = await decks.copyStandard(
      "owner",
      "standard_corp_original_speed_v10",
    );
    const aiDecks = {
      runner: { kind: "random_standard" },
      corp: { kind: "account", cloudDeckId: own.cloudDeckId },
    } as const;
    const selected = preference({
      playMode: "human_vs_ai",
      matchFormat: "two_game_side_swap",
      aiDecks,
    });
    await service.save("owner", selected);
    expect(await service.load("owner")).toMatchObject({
      preferences: { aiDecks },
      invalidDeckSlots: [],
    });
    expect((await service.save("other", selected)).invalidDeckSlots).toEqual([
      "corp",
    ]);
    expect(
      (
        await service.save("other", {
          ...selected,
          aiDeckPolicy: "same_as_participant_a",
        })
      ).invalidDeckSlots,
    ).toEqual([]);
    expect(
      (
        await service.save("owner", {
          ...selected,
          aiDecks: { runner: aiDecks.runner },
        })
      ).invalidDeckSlots,
    ).toEqual(["corp"]);

    await service.save("owner", selected);
    await decks.delete("owner", own.cloudDeckId);
    expect(await service.load("owner")).toMatchObject({
      preferences: { aiDecks },
      invalidDeckSlots: ["corp"],
    });
  });

  it("defaults the clock to player changes and persists only valid reset modes", async () => {
    const service = new AccountMatchStartPreferenceService(
      new InMemoryAccountMatchStartPreferenceStorage(),
      new AccountDeckService(new InMemoryAccountDeckStorage()),
    );
    const settings = preference({ playerClockMode: "player_clock" });
    await service.save("owner", { ...settings, playerClockGraceReset: undefined });
    expect((await service.load("owner")).preferences?.playerClockGraceReset).toBe("player_change");
    await service.save("owner", settings);
    await expect(
      service.save("owner", { ...settings, playerClockGraceReset: "turn" }),
    ).rejects.toMatchObject({ code: "account_match_start_preferences_invalid" });
    expect((await service.load("owner")).preferences?.playerClockGraceReset).toBe("action");
  });

  it("saves and restores a pool without the Original Set", async () => {
    const service = new AccountMatchStartPreferenceService(
      new InMemoryAccountMatchStartPreferenceStorage(),
      new AccountDeckService(new InMemoryAccountDeckStorage()),
    );
    const selected = preference({
      matchCardPool: "classic_maintenance-window",
    });
    expect(await service.save("owner", selected)).toMatchObject({
      preferences: { matchCardPool: "classic_maintenance-window" },
    });
    expect(await service.load("owner")).toMatchObject({
      preferences: { matchCardPool: "classic_maintenance-window" },
    });
  });
  it.each(["invalid", "needs_revalidation"] as const)(
    "revalidates a personal deck instead of trusting the stored %s status",
    async (validationStatus) => {
      const storage = new InMemoryAccountDeckStorage();
      const decks = new AccountDeckService(storage);
      const copied = await decks.copyStandard(
        "owner",
        "standard_corp_original_speed_v10",
      );
      await storage.updateForOwner(
        { ...copied, validationStatus },
        copied.deckVersion,
      );
      const preferences = new AccountMatchStartPreferenceService(
        new InMemoryAccountMatchStartPreferenceStorage(),
        decks,
      );
      const corpDeck = {
        kind: "account",
        cloudDeckId: copied.cloudDeckId,
      } as const;
      expect(
        await preferences.save("owner", preference({ corpDeck })),
      ).toMatchObject({
        invalidDeckSlots: [],
        preferences: { corpDeck },
      });
      expect(await preferences.load("owner")).toMatchObject({
        invalidDeckSlots: [],
        preferences: { corpDeck },
      });
    },
  );

  it("rejects an actually invalid personal deck despite its stored valid status", async () => {
    const storage = new InMemoryAccountDeckStorage();
    const decks = new AccountDeckService(storage);
    const copied = await decks.copyStandard(
      "owner",
      "standard_corp_original_speed_v10",
    );
    await storage.updateForOwner(
      {
        ...copied,
        validationStatus: "valid",
        deck: { ...copied.deck, cards: [] },
      },
      copied.deckVersion,
    );
    const preferences = new AccountMatchStartPreferenceService(
      new InMemoryAccountMatchStartPreferenceStorage(),
      decks,
    );
    const result = await preferences.save(
      "owner",
      preference({
        corpDeck: { kind: "account", cloudDeckId: copied.cloudDeckId },
      }),
    );
    expect(result.invalidDeckSlots).toEqual(["corp"]);
    expect(result.preferences?.corpDeck).toEqual({
      kind: "account",
      cloudDeckId: copied.cloudDeckId,
    });
  });

  it("keeps a player's visibility choices separate and rejects PINs and invalid permissions", async () => {
    const service = new AccountMatchStartPreferenceService(
      new InMemoryAccountMatchStartPreferenceStorage(),
      new AccountDeckService(new InMemoryAccountDeckStorage()),
    );
    const visibility = {
      lobbyAccess: "pin",
      aiGamePublic: false,
      spectatorsAllowed: false,
      replaySharing: "view",
    } as const;
    await service.save("owner", preference({ visibility }));
    expect((await service.load("owner")).preferences?.visibility).toEqual(
      visibility,
    );
    expect((await service.load("other")).preferences).toBeNull();
    for (const extra of [
      { pin: "1234" },
      { replaySharing: "all" },
      { spectatorsAllowed: "yes" },
    ]) {
      await expect(
        service.save("owner", {
          ...preference(),
          visibility: { ...visibility, ...extra },
        }),
      ).rejects.toMatchObject({
        code: "account_match_start_preferences_invalid",
      });
    }
    expect((await service.load("owner")).preferences?.visibility).toEqual(
      visibility,
    );
  });

  it("preserves and restores the private preference record through SQLite backups", async () => {
    const dir = await mkdtemp(
      join(tmpdir(), "netgrid-match-start-preferences-"),
    );
    const dbPath = join(dir, "netgrid.sqlite");
    const backupDir = join(dir, "backups");
    const accounts = new SqliteAccountStorage({ dbPath, backupDir });
    const sessions = new AccountSessionService(accounts);
    const account = await sessions.createAccount({
      loginName: "preferences_backup",
      displayName: "PrefsBackup",
    });
    const accountDecks = new AccountDeckService(
      new SqliteAccountDeckStorage({ dbPath, backupDir }),
    );
    const storage = new SqliteAccountMatchStartPreferenceStorage({
      dbPath,
      backupDir,
    });
    const preferences = new AccountMatchStartPreferenceService(
      storage,
      accountDecks,
      { now: () => "2026-07-27T19:00:00.000Z" },
    );
    const matchStorage = new SqliteMatchStorage({ dbPath, backupDir });
    try {
      await preferences.save(
        account.accountId,
        preference({
          visibility: {
            lobbyAccess: "pin",
            aiGamePublic: false,
            spectatorsAllowed: false,
            replaySharing: "view",
          },
          countdownSeconds: 5,
          matchFormat: "fixed_pairing_repeat",
          seriesGamesPlanned: 6,
        }),
      );
      const backup = await matchStorage.backup("manual");
      await preferences.save(
        account.accountId,
        preference({ countdownSeconds: 10 }),
      );

      preferences.close();
      accountDecks.close();
      accounts.close();
      matchStorage.close();
      restoreSqliteStorageBackup({
        backupDir: backup.backupDir,
        targetPath: dbPath,
        backupRootDir: backupDir,
      });

      const restoredDecks = new AccountDeckService(
        new SqliteAccountDeckStorage({ dbPath, backupDir }),
      );
      const restored = new AccountMatchStartPreferenceService(
        new SqliteAccountMatchStartPreferenceStorage({ dbPath, backupDir }),
        restoredDecks,
      );
      try {
        expect(await restored.load(account.accountId)).toMatchObject({
          preferences: {
            visibility: {
              lobbyAccess: "pin",
              aiGamePublic: false,
              spectatorsAllowed: false,
              replaySharing: "view",
            },
            countdownSeconds: 5,
            matchFormat: "fixed_pairing_repeat",
            seriesGamesPlanned: 6,
          },
          invalidDeckSlots: [],
        });
      } finally {
        restored.close();
        restoredDecks.close();
      }
    } finally {
      try {
        preferences.close();
      } catch {}
      try {
        accountDecks.close();
      } catch {}
      try {
        accounts.close();
      } catch {}
      try {
        matchStorage.close();
      } catch {}
      await rm(dir, { recursive: true, force: true });
    }
  });
});

function preference(
  overrides: Partial<AccountMatchStartPreferences> = {},
): AccountMatchStartPreferences {
  return {
    rulesFormatId: "unlimited" as const,
    schemaVersion: ACCOUNT_MATCH_START_PREFERENCES_SCHEMA_VERSION,
    playMode: "human_vs_human",
    humanSideSelection: "random",
    humanAiSideSelection: "random",
    matchFormat: "rules_match",
    seriesGamesPlanned: 2,
    matchCardPool: "originalset",
    runnerDifficulty: "normal",
    corpDifficulty: "normal",
    aiDeckPolicy: "selected",
    countdownSeconds: 3,
    playerClockMode: "none",
    playerClockMinutes: 10,
    playerClockGraceSeconds: 10,
    playerClockGraceReset: "action",
    ...overrides,
  };
}
