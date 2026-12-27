import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { listSealedCardFacts } from "@netgrid/catalog";
import { DEFAULT_SEALED_RECIPE } from "@netgrid/decks";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { SqliteAccountStorage } from "./account-session";
import { EncounterStorage } from "./encounter-storage";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { SealedSessionService } from "./sealed-sessions";
import { SqliteMatchStorage } from "./storage-sqlite";

const DAY = 86_400_000;
const t0 = Date.parse("2026-12-27T18:00:00Z");
async function isolatedAccount(accountPath: string, backupDir: string) {
  const auth = new AccountAuthService(
    new SqliteAccountStorage({ dbPath: accountPath, backupDir }),
    {
      tokenSalt: "s5-storage-synthetic",
      passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
    },
  );
  try {
    return (
      await auth.bootstrapAdmin({
        loginName: "series",
        displayName: "Series",
        password: "Synthetic Series Passphrase 2026",
      })
    ).account.accountId;
  } finally {
    auth.close();
  }
}

describe("S5 SQLite successor transaction and quota recovery", () => {
  it("keeps the original deadline, atomically binds a conscious saved predecessor once, and rejects stale/conflicting or expired binds", async () => {
    const temp = mkdtempSync(join(tmpdir(), "sealed-s5-encounter-cas-"));
    const accountPath = join(temp, "accounts.sqlite"),
      backupDir = join(temp, "backup");
    const account = await isolatedAccount(accountPath, backupDir);
    const a = new EncounterStorage({ dbPath: accountPath, backupDir });
    const b = new EncounterStorage({ dbPath: accountPath, backupDir });
    const base = {
      mode: "sealed" as const,
      kind: "solo" as const,
      accountIds: [account],
      retentionDays: 100,
    };
    try {
      const first = {
        ...base,
        encounterId: "encounter-a",
        matchId: "prior-a",
        nowMs: t0,
      };
      a.reserve({ ...first, state: "preparing" });
      a.markActive(first.encounterId, t0, first.matchId);
      a.save({ ...first, state: "saved", nowMs: t0 + DAY });
      const before = b.load(first.encounterId, t0 + 2 * DAY)!;
      expect(before).toMatchObject({
        state: "saved",
        retentionKind: "conscious",
        expiresAtMs: t0 + 101 * DAY,
      });
      expect(() =>
        b.bindNextMatch(
          first.encounterId,
          first.matchId,
          "next-a",
          t0 + 2 * DAY,
        ),
      ).toThrow("encounter_conflict");
      expect(a.load(first.encounterId, t0 + 2 * DAY)).toEqual(before);
      const [x, y] = await Promise.all([
        Promise.resolve().then(() =>
          a.bindNextMatch(
            first.encounterId,
            first.matchId,
            "next-a",
            t0 + 2 * DAY,
            { resumeSaved: true },
          ),
        ),
        Promise.resolve().then(() =>
          b.bindNextMatch(
            first.encounterId,
            first.matchId,
            "next-a",
            t0 + 2 * DAY,
            { resumeSaved: true },
          ),
        ),
      ]);
      expect(x).toEqual(y);
      expect(x).toMatchObject({
        state: "active",
        matchId: "next-a",
        expiresAtMs: null,
        createdAtMs: t0,
      });
      expect(() =>
        b.bindNextMatch(
          first.encounterId,
          first.matchId,
          "competing-a",
          t0 + 2 * DAY,
          { resumeSaved: true },
        ),
      ).toThrow("encounter_conflict");
      expect(a.count(account, t0 + 2 * DAY)).toMatchObject({
        used: 1,
        savedSolo: 0,
      });
      a.save({
        ...first,
        matchId: "next-a",
        state: "saved",
        nowMs: t0 + 3 * DAY,
      });
      const later = b.load(first.encounterId, t0 + 3 * DAY);
      expect(() =>
        b.bindNextMatch(
          first.encounterId,
          first.matchId,
          "next-a",
          t0 + 3 * DAY,
          { resumeSaved: true },
        ),
      ).toThrow("encounter_conflict");
      expect(a.load(first.encounterId, t0 + 3 * DAY)).toEqual(later);
      expect(() =>
        b.bindNextMatch(first.encounterId, "next-a", "next-b", t0 + 103 * DAY, {
          resumeSaved: true,
        }),
      ).toThrow("encounter_expired");
      expect(a.load(first.encounterId, t0 + 103 * DAY)).toMatchObject({
        state: "expired",
        matchId: "next-a",
      });
      expect(() =>
        b.bindNextMatch(first.encounterId, "next-a", "next-b", t0 + 103 * DAY, {
          resumeSaved: true,
          committedAtMs: t0 + 103 * DAY,
        }),
      ).toThrow("encounter_expired");
      const recovered = b.bindNextMatch(
        first.encounterId,
        "next-a",
        "next-b",
        t0 + 103 * DAY,
        { resumeSaved: true, committedAtMs: t0 + 102 * DAY },
      );
      expect(recovered).toMatchObject({
        state: "active",
        matchId: "next-b",
        expiresAtMs: null,
        terminalAtMs: null,
      });
      a.save({
        ...first,
        matchId: "next-b",
        state: "saved",
        nowMs: t0 + 104 * DAY,
      });
      a.expire(t0 + 204 * DAY);
      a.finalizeExpired(first.encounterId, t0 + 204 * DAY);
      expect(() =>
        b.bindNextMatch(first.encounterId, "next-b", "next-c", t0 + 204 * DAY, {
          resumeSaved: true,
          committedAtMs: t0 + 203 * DAY,
        }),
      ).toThrow("encounter_expired");
    } finally {
      a.close();
      b.close();
      rmSync(temp, { recursive: true, force: true });
    }
  });

  it("rolls back a partially written native Sealed successor and admits only one immutable child across independent match connections", async () => {
    const temp = mkdtempSync(join(tmpdir(), "sealed-s5-native-successor-"));
    const accountPath = join(temp, "accounts.sqlite"),
      matchPath = join(temp, "matches.sqlite"),
      backupDir = join(temp, "backup");
    const account = await isolatedAccount(accountPath, backupDir);
    const sessions = new SealedSessionService({
      dbPath: accountPath,
      backupDir,
      nowMs: () => t0,
    });
    const a = new SqliteMatchStorage({ dbPath: matchPath, backupDir });
    const b = new SqliteMatchStorage({ dbPath: matchPath, backupDir });
    const service = new MultiplayerService(a, {
      tokenSalt: "sealed-s5-storage-match",
      now: () => new Date(t0).toISOString(),
    });
    const memory = new InMemoryMatchStorage();
    const childService = new MultiplayerService(memory, {
      tokenSalt: "sealed-s5-storage-match",
      now: () => new Date(t0 + 1).toISOString(),
    });
    const sql = new DatabaseSync(matchPath);
    try {
      const dealt = sessions.create(
        account,
        "storage-native-sealed",
        {
          ...DEFAULT_SEALED_RECIPE,
          boosters: [{ setId: "originalset-v1", revision: "v1", count: 16 }],
          sides: "fixed",
        },
        "runner",
      );
      const facts = new Map(
        listSealedCardFacts().map((card) => [card.cardId, card]),
      );
      let remaining = 45;
      const cards = dealt.possession.flatMap(({ cardId, quantity }) => {
        if (facts.get(cardId)?.side !== "runner" || remaining === 0) return [];
        const picked = Math.min(remaining, quantity);
        remaining -= picked;
        return [{ cardId, quantity: picked }];
      });
      expect(remaining).toBe(0);
      const draft = sessions.createDraft(account, dealt.sessionId, {
        name: "Storage Runner",
        side: "runner",
        cards,
      }).drafts[0]!;
      expect(draft.deck.validationStatus).toBe("valid");
      sessions.register(account, dealt.sessionId, draft.draftId, draft.version);
      const plan = sessions.prepareSoloStart(
        account,
        dealt.sessionId,
        "oldboy",
      );
      const core = {
        hostSide: "runner" as const,
        humanSide: "runner" as const,
        playMode: "human_vs_ai" as const,
        identityKind: "account" as const,
        corpAiVariant: "oldboy" as const,
        aiPacingMode: "manual" as const,
        isPublic: false,
        spectatorsAllowed: false,
        settings: {
          matchFormat: "fixed_pairing_repeat" as const,
          seriesGamesPlanned: 2,
          rulesFormatId: plan.recipe.rulesFormatId,
          cardPool: plan.matchCardPool,
          agendaPointsToWin: 7,
        },
      };
      const seal = {
        sessionId: plan.sessionId,
        matchId: plan.matchId,
        initialSide: plan.initialSide,
        runner: plan.runner,
        corp: plan.corp,
      };
      const created = await service.createMatch({ ...core, sealedSolo: seal });
      const ended = await service.forfeitMatch({
        matchId: created.matchId,
        side: created.hostSide,
        sessionToken: created.hostSessionToken,
        scope: "game",
      });
      expect(ended.ok).toBe(true);
      const prior = (await a.load(created.matchId))!;
      const series = prior.match.series!;
      expect(prior.match.status).toBe("forfeited");
      expect(series.results).toHaveLength(1);
      const stableId = "match_s5_storage_fixed_child";
      const candidateInput = (matchId: string) => ({
        ...core,
        sealedSolo: { ...seal, matchId },
        series: {
          seriesId: series.seriesId,
          gameNumber: 2,
          gamesPlanned: 2,
          runnerPlayer: series.runnerPlayer,
          corpPlayer: series.corpPlayer,
          previousResults: series.results,
          previousMatchId: created.matchId,
        },
      });
      await memory.save(prior);
      const child = await childService.createMatch(candidateInput(stableId));
      expect(child.matchId).toBe(stableId);
      const candidate = (await memory.load(stableId))!;
      // Fail after INSERT matches and before child sessions are persisted. The
      // real write transaction must roll back every partial row and not touch
      // the previous game's state, replay or result.
      sql.exec(
        `CREATE TRIGGER fail_s5_child BEFORE INSERT ON sessions WHEN NEW.match_id='${stableId}' BEGIN SELECT RAISE(ABORT,'synthetic controlled successor interruption'); END`,
      );
      await expect(a.createSeriesSuccessor(candidate)).rejects.toThrow(
        "synthetic controlled successor interruption",
      );
      expect(await b.load(stableId)).toBeUndefined();
      expect(await b.load(created.matchId)).toEqual(prior);
      sql.exec("DROP TRIGGER fail_s5_child");
      const results = await Promise.all([
        a.createSeriesSuccessor(candidate),
        b.createSeriesSuccessor(candidate),
      ]);
      expect(results.sort()).toEqual([false, true]);
      const persisted = (await b.load(stableId))!;
      expect(persisted.privateSealedSolo).toEqual(candidate.privateSealedSolo);
      expect(persisted.match.seed).toBe(candidate.match.seed);
      expect((await b.load(created.matchId))!.match.series?.nextMatchId).toBe(
        stableId,
      );
      const conflictingId = "match_s5_storage_competing_child";
      const conflictingMemory = new InMemoryMatchStorage();
      const competing = new MultiplayerService(conflictingMemory, {
        tokenSalt: "competing-synthetic",
        now: () => new Date(t0 + 2).toISOString(),
      });
      await conflictingMemory.save(prior);
      await competing.createMatch(candidateInput(conflictingId));
      await expect(
        b.createSeriesSuccessor((await conflictingMemory.load(conflictingId))!),
      ).rejects.toMatchObject({ code: "stored_match_invalid" });
      expect(await a.load(conflictingId)).toBeUndefined();
      competing.closeStorage();
      // A retry can carry different, freshly generated tokens; accepting the
      // frozen ID must never overwrite durable session hashes or game seed.
      const fresh = new InMemoryMatchStorage();
      const restarted = new MultiplayerService(fresh, {
        tokenSalt: "other-synthetic-retry",
        now: () => new Date(t0 + 2).toISOString(),
      });
      await fresh.save(prior);
      await restarted.createMatch(candidateInput(stableId));
      expect(await a.createSeriesSuccessor((await fresh.load(stableId))!)).toBe(
        false,
      );
      expect(await a.load(stableId)).toEqual(persisted);
      const linked = structuredClone(prior);
      linked.match.series!.nextMatchId = stableId;
      linked.match.matchVersion += 1;
      expect(await a.load(created.matchId)).toEqual(linked);
      expect(
        (await b.list()).map((record) => record.match.matchId).sort(),
      ).toEqual([created.matchId, stableId].sort());
      restarted.closeStorage();
    } finally {
      sql.close();
      childService.closeStorage();
      service.closeStorage();
      b.close();
      sessions.close();
      rmSync(temp, { recursive: true, force: true });
    }
  }, 60_000);
});
