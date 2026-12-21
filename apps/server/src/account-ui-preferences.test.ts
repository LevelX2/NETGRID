import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { AccountSessionService, SqliteAccountStorage } from "./account-session";
import {
  AccountUiPreferenceService,
  SqliteAccountUiPreferenceStorage,
} from "./account-ui-preferences";

describe("account UI preferences", () => {
  it("persists each profile across reopen, rejects invalid data and deletes preferences with private account data", async () => {
    const directory = await mkdtemp(join(tmpdir(), "netgrid-ui-preferences-"));
    const dbPath = join(directory, "accounts.sqlite");
    const accounts = new SqliteAccountStorage({ dbPath });
    const sessions = new AccountSessionService(accounts);
    let storage = new SqliteAccountUiPreferenceStorage({ dbPath });
    let service = new AccountUiPreferenceService(storage);
    try {
      const alpha = await sessions.createAccount({
        loginName: "alpha",
        displayName: "Alpha",
      });
      const beta = await sessions.createAccount({
        loginName: "beta",
        displayName: "Beta",
      });
      expect(await service.load(alpha.accountId)).toEqual({
        chronicleWidth: "wide",
        options: { portrait: "netgrid" },
      });
      await service.save(alpha.accountId, { chronicleWidth: "narrow" });
      await service.save(beta.accountId, { chronicleWidth: "off" });
      await service.save(alpha.accountId, { options: { cards: "compact" } });
      await service.save(alpha.accountId, {
        options: { portrait: "neutral-24" },
      });
      storage.close();
      storage = new SqliteAccountUiPreferenceStorage({ dbPath });
      service = new AccountUiPreferenceService(storage);
      expect(await service.load(alpha.accountId)).toEqual({
        chronicleWidth: "narrow",
        options: { cards: "compact", portrait: "neutral-24" },
      });
      expect(await service.load(beta.accountId)).toEqual({
        chronicleWidth: "off",
        options: { portrait: "netgrid" },
      });
      await expect(
        service.save(alpha.accountId, { chronicleWidth: "invalid" }),
      ).rejects.toMatchObject({ code: "account_ui_preferences_invalid" });
      expect(await service.load(alpha.accountId)).toEqual({
        chronicleWidth: "narrow",
        options: { cards: "compact", portrait: "neutral-24" },
      });

      const database = new DatabaseSync(dbPath);
      try {
        database
          .prepare(
            "UPDATE account_ui_preferences SET preferences_json = ? WHERE account_id = ?",
          )
          .run('{"chronicleWidth":"invalid"}', alpha.accountId);
      } finally {
        database.close();
      }
      await expect(service.load(alpha.accountId)).rejects.toMatchObject({
        code: "account_ui_preferences_invalid",
      });
      await service.save(alpha.accountId, { chronicleWidth: "narrow" });

      const record = await accounts.loadAccount(alpha.accountId);
      if (!record) throw new Error("Missing test account");
      await accounts.deleteAccountPrivateData({ ...record, status: "deleted" });
      expect(await service.load(alpha.accountId)).toEqual({
        chronicleWidth: "wide",
        options: { portrait: "netgrid" },
      });
      expect(await service.load(beta.accountId)).toEqual({
        chronicleWidth: "off",
        options: { portrait: "netgrid" },
      });
    } finally {
      storage.close();
      accounts.close();
      await rm(directory, { recursive: true, force: true });
    }
  });
});
