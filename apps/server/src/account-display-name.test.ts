import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { displayNameKey, normalizeDisplayName } from "./account-display-name";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { SqliteAccountStorage } from "./account-session";

describe("public display names", () => {
  it("counts normalized Unicode letters and decimal digits, not UTF-16 units", () => {
    expect(normalizeDisplayName("Mu\u0308ller42")).toBe("Müller42");
    expect(normalizeDisplayName("𐐀١")).toBe("𐐀١");
    expect(normalizeDisplayName("अ".repeat(12))).toHaveLength(12);
    for (const name of [
      "A",
      "a".repeat(13),
      "1Lui",
      "Level_X2",
      "Dark Runner",
      "ICE-Breaker",
      "Müller42!",
      "😎Neo",
      " Lui",
      "A\u200D1",
      "A\u115F",
      "Lui\n",
    ]) {
      expect(() => normalizeDisplayName(name)).toThrow("display_name_invalid");
    }
    expect(displayNameKey("lUI")).toBe(displayNameKey("Lui"));
    expect(displayNameKey("Straße")).toBe(displayNameKey("STRASSE"));
    expect(displayNameKey("ΟΣ")).toBe(displayNameKey("ος"));
  });

  it("reserves canonical names atomically without consuming the losing invite", async () => {
    const dir = await mkdtemp(join(tmpdir(), "netgrid-display-name-"));
    const dbPath = join(dir, "accounts.sqlite");
    const storage = new SqliteAccountStorage({ dbPath });
    try {
      const service = new AccountAuthService(storage, {
        tokenSalt: "synthetic-name-invite",
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      });
      const password = "Synthetic only passphrase 82";
      const admin = await service.bootstrapAdmin({
        loginName: "Admin",
        displayName: "Admin",
        password,
      });
      const makeInvite = () =>
        service.createInvite({ createdByAccountId: admin.account.accountId });
      const [a, b] = await Promise.all([makeInvite(), makeInvite()]);
      const accept = (
        inviteToken: string,
        loginName: string,
        displayName: string,
      ) =>
        service.acceptInvite({ inviteToken, loginName, displayName, password });
      const results = await Promise.allSettled([
        accept(a.inviteToken, "first", "Müller42"),
        accept(b.inviteToken, "second", "MU\u0308LLER42"),
      ]);
      const winner = results.findIndex((r) => r.status === "fulfilled");
      expect(winner).not.toBe(-1);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(results[1 - winner]).toMatchObject({
        status: "rejected",
        reason: { message: "display_name_unavailable" },
      });
      const loserToken = winner === 0 ? b.inviteToken : a.inviteToken;
      const loserLogin = winner === 0 ? "second" : "first";
      await expect(
        accept(loserToken, loserLogin, "NewName"),
      ).resolves.toMatchObject({
        account: { displayName: "NewName" },
      });

      // Simulate two legacy rows before the rule existed; a normal account write
      // does not migrate or exclude either row.
      const legacy = new DatabaseSync(dbPath);
      legacy.exec(
        "UPDATE accounts SET display_name = 'An old shared name' WHERE login_name <> 'Admin'",
      );
      legacy.close();
      const original =
        await storage.loadAccountByLoginNameNormalized(loserLogin);
      expect(original?.displayName).toBe("An old shared name");
      if (!original) throw Error("missing legacy fixture");
      await storage.saveAccount({ ...original, status: "disabled" });
      expect((await storage.loadAccount(original.accountId))?.displayName).toBe(
        "An old shared name",
      );
    } finally {
      storage.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
});
