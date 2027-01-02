import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hashState, replayEvents } from "@netgrid/engine";
import { DatabaseSync } from "node:sqlite";
import { listSealedCardFacts } from "@netgrid/catalog";
import { DEFAULT_SEALED_RECIPE } from "@netgrid/decks";
import {
  AccountAuthService,
  TEST_ACCOUNT_PASSWORD_KDF,
} from "./account-password";
import { SqliteAccountStorage } from "./account-session";
import {
  AccountMatchStatisticsService,
  SqliteAccountStatisticsStorage,
} from "./account-statistics";
import { configureEncounterStorage } from "./encounter-match-integration";
import { matchInterruptionPolicy } from "./match-interruption-policy";
import { MultiplayerService } from "./multiplayer";
import { SealedSessionService } from "./sealed-sessions";
import { SqliteMatchStorage } from "./storage-sqlite";

const day = 86_400_000;
const t0 = Date.parse("2026-12-27T18:00:00Z");

describe("S4 actual shared storage / match lifecycle integration", () => {
  it("keeps a consciously saved Constructed Solo for its promised 100 days through five-day cleanup, then finalizes and frees it once", async () => {
    const temp = mkdtempSync(join(tmpdir(), "netgrid-s4-encounter-match-"));
    const accountPath = join(temp, "accounts.sqlite");
    const matchPath = join(temp, "matches.sqlite");
    const backupDir = join(temp, "backup");
    let time = t0;
    let days = 100;
    const now = () => new Date(time).toISOString();
    const auth = new AccountAuthService(
      new SqliteAccountStorage({ dbPath: accountPath, backupDir }),
      {
        tokenSalt: "synthetic-encounter-match-account",
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      },
    );
    const accountId = (
      await auth.bootstrapAdmin({
        loginName: "solo",
        displayName: "Solo",
        password: "Synthetic Solo Passphrase 2026",
      })
    ).account.accountId;
    auth.close();
    const open = () => {
      const storage = new SqliteMatchStorage({ dbPath: matchPath, backupDir });
      const sessions = new SealedSessionService({
        dbPath: accountPath,
        backupDir,
        nowMs: () => time,
      });
      const statistics = new AccountMatchStatisticsService(
        new SqliteAccountStatisticsStorage({ dbPath: accountPath, backupDir }),
        { now },
      );
      const service = new MultiplayerService(storage, {
        tokenSalt: "synthetic-encounter-match",
        now,
      });
      service.configureMatchInterruptionPolicy(() =>
        matchInterruptionPolicy({ consciousStorageDays: days }),
      );
      // The exact production callbacks; no simulated capacity/reservation.
      const integration = configureEncounterStorage(
        service,
        sessions,
        statistics,
      );
      const removeObserver = service.addPersistenceObserver(async (record) => {
        await statistics.recordTerminalMatch(record);
        await statistics.reconcileSeriesNextParticipantBindings(record);
      });
      return {
        storage,
        sessions,
        statistics,
        service,
        integration,
        close() {
          removeObserver();
          service.closeStorage();
          statistics.close();
          sessions.close();
        },
      };
    };
    let env = open();
    try {
      await env.integration.sweep();
      await env.storage.setMaintenanceCleanupPolicy(
        {
          enabled: false,
          statuses: ["finished", "cancelled", "abandoned", "forfeited"],
          olderThanDays: 1,
        },
        new Date(time),
      );
      const created = await env.service.createMatch({
        hostSide: "corp",
        mode: "human_corp_vs_runner_ai",
        identityKind: "account",
        seed: "synthetic-constructed-encounter-native-seed",
        aiPacingMode: "manual",
        settings: {
          playerClock: {
            mode: "player_clock",
            startingTimeMs: 120_000,
            gracePeriodMs: 10_000,
          },
        },
      });
      await env.statistics.bindAuthenticatedParticipant({
        matchId: created.matchId,
        participantSlot: "player_a",
        accountId,
        bindingSource: "authenticated_create",
      });
      const actor = {
        matchId: created.matchId,
        side: created.hostSide,
        sessionToken: created.hostSessionToken,
      };
      const socket = {};
      await env.service.setConnected(
        actor.matchId,
        actor.side,
        actor.sessionToken,
        true,
        undefined,
        socket,
      );
      expect(env.sessions.encounters.count(accountId, time).used).toBe(0);
      // Complete the native setup and perform a real draw/credit action before
      // saving, without writing any Engine state or fabricating a card.
      const act = async (
        type: "resolve_choice" | "mandatory_draw" | "gain_credit",
        key: string,
      ) => {
        const payload = await env.service.bootstrap(
          actor.matchId,
          actor.side,
          actor.sessionToken,
        );
        if ("error" in payload) throw Error(payload.error.code);
        const offer = payload.playerView.legalActions.find(
          (candidate) => candidate.type === type,
        );
        if (!offer) throw Error("Missing required native offer: " + type);
        const result = await env.service.submitAction({
          ...actor,
          actionId: offer.actionId,
          clientKnownMatchVersion: payload.matchVersion,
          clientKnownStateVersion: payload.playerView.stateVersion,
          idempotencyKey: key,
          ...(type === "resolve_choice" && payload.playerView.pendingChoice
            ? {
                selectedChoices: {
                  choiceId: payload.playerView.pendingChoice.choiceId,
                  selectedOptionIds: ["keep"],
                },
              }
            : {}),
        });
        if (!result.ok) throw Error(result.error.code);
      };
      await act("resolve_choice", "native-keep");
      time += 1_000;
      await act("mandatory_draw", "native-draw");
      time += 2_000;
      await act("gain_credit", "native-credit");
      time += 5_000;
      // Settle normal elapsed clock time before recording the pre-pause state.
      const payload = await env.service.bootstrap(
        actor.matchId,
        actor.side,
        actor.sessionToken,
      );
      if ("error" in payload) throw Error(payload.error.code);
      const before = (await env.storage.load(actor.matchId))!;
      expect(before.gameState.setup?.status).toBe("complete");
      expect(before.gameState.stateVersion).toBeGreaterThan(3);
      expect(before.match.playerClock?.mode).toBe("player_clock");
      expect(before.privateDeckSnapshots).toBeDefined();
      expect(before.stateSnapshots.length).toBeGreaterThan(0);
      const savedAt = time;
      const due = savedAt + 100 * day;
      const saved = await env.service.pauseMatch({
        ...actor,
        knownMatchVersion: before.match.matchVersion,
        action: "request",
      });
      expect(saved.ok).toBe(true);
      const paused = (await env.storage.load(actor.matchId))!;
      expect(paused.match.matchInterruption).toMatchObject({
        reason: "agreed_pause",
        storage: "saved",
        clockFrozen: true,
        startedAt: new Date(savedAt).toISOString(),
        resumeDeadline: new Date(due).toISOString(),
      });
      const reservation = env.sessions.encounters.load(actor.matchId, time)!;
      expect(reservation).toMatchObject({
        encounterId: actor.matchId,
        matchId: actor.matchId,
        accountIds: [accountId],
        mode: "constructed",
        kind: "solo",
        state: "saved",
        retentionKind: "conscious",
        savedAtMs: savedAt,
        expiresAtMs: due,
        finalizedAtMs: null,
      });
      expect(env.sessions.encounters.count(accountId, time)).toMatchObject({
        used: 1,
        savedSolo: 1,
      });
      expect(hashState(paused.gameState)).toBe(hashState(before.gameState));
      expect(paused.gameState.runner.stack).toEqual(
        before.gameState.runner.stack,
      );
      expect(paused.gameState.corp.rd).toEqual(before.gameState.corp.rd);
      expect(paused.gameState.randomCounter).toBe(
        before.gameState.randomCounter,
      );
      expect(paused.gameState.randomDrawRecords).toEqual(
        before.gameState.randomDrawRecords,
      );
      expect(paused.match.playerClock).toEqual(before.match.playerClock);
      await env.service.setConnected(
        actor.matchId,
        actor.side,
        actor.sessionToken,
        false,
        undefined,
        socket,
      );
      env.close();

      time = savedAt + 99 * day;
      days = 3;
      env = open();
      await env.integration.sweep();
      const originalPolicy = await env.storage.maintenanceCleanupPolicy();
      expect(originalPolicy.enabled).toBe(false);
      await env.storage.setMaintenanceCleanupPolicy({
        enabled: true,
        statuses: originalPolicy.statuses,
        olderThanDays: 5,
      });
      expect(
        (await env.storage.runMaintenanceCleanupPolicy(new Date(time)))
          .skippedReason,
      ).toBe("no_matches");
      await env.storage.setMaintenanceCleanupPolicy(originalPolicy);
      const retained = (await env.storage.load(actor.matchId))!;
      expect(retained.match.status).toBe("active");
      expect(retained.match.matchInterruption).toEqual(
        paused.match.matchInterruption,
      );
      expect(retained.match.playerClock).toEqual(paused.match.playerClock);
      expect(retained.privateDeckSnapshots).toEqual(
        paused.privateDeckSnapshots,
      );
      expect(retained.stateSnapshots).toEqual(paused.stateSnapshots);
      expect(hashState(retained.gameState)).toBe(hashState(paused.gameState));
      expect(env.sessions.encounters.load(actor.matchId, time)).toEqual(
        reservation,
      );
      await expect(
        env.statistics.bindingsForMatch(actor.matchId),
      ).resolves.toEqual(
        expect.arrayContaining([expect.objectContaining({ accountId })]),
      );
      expect((await env.storage.maintenanceCleanupPolicy()).enabled).toBe(
        false,
      );
      expect(
        (await env.storage.runMaintenanceCleanupPolicy(new Date(time)))
          .skippedReason,
      ).toBe("disabled");

      // At the exact previously promised deadline, the actual maintenance
      // finalizer completes an unranked match and releases capacity once.
      time = due;
      await env.integration.finalizeDue();
      const terminal = (await env.storage.load(actor.matchId))!;
      expect(terminal.match.status).toBe("cancelled");
      expect(terminal.lifecycleResult).toMatchObject({
        reason: "match_offline_timeout",
        occurredAt: new Date(due).toISOString(),
      });
      expect(terminal.resultSnapshot).toBeUndefined();
      expect(await env.statistics.gameResultsForAccount(accountId)).toEqual([]);
      expect(hashState(terminal.gameState)).toBe(hashState(before.gameState));
      expect(terminal.gameState.eventLog).toEqual(paused.gameState.eventLog);
      expect(terminal.privateDeckSnapshots).toEqual(
        paused.privateDeckSnapshots,
      );
      expect(terminal.stateSnapshots).toEqual(paused.stateSnapshots);
      const snapshot = terminal.stateSnapshots[0]!;
      const replay = replayEvents(
        snapshot.gameState,
        terminal.gameState.eventLog.filter(
          (event) => event.stateVersionAfter > snapshot.stateVersion,
        ),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(terminal.gameState));
      const expired = env.sessions.encounters.load(actor.matchId, time)!;
      expect(expired).toMatchObject({
        state: "expired",
        terminalAtMs: due,
        expiresAtMs: due,
        finalizedAtMs: due,
      });
      expect(env.sessions.encounters.count(accountId, time)).toMatchObject({
        used: 0,
        savedSolo: 0,
      });
      await env.integration.sweep();
      expect(env.sessions.encounters.load(actor.matchId, time)).toEqual(
        expired,
      );
      expect((await env.storage.load(actor.matchId))!.match.matchVersion).toBe(
        terminal.match.matchVersion,
      );
      expect(
        (await env.storage.runMaintenanceCleanupPolicy(new Date(time)))
          .skippedReason,
      ).toBe("disabled");
      expect(
        (await env.storage.load(actor.matchId))!.gameState.eventLog,
      ).toEqual(terminal.gameState.eventLog);
    } finally {
      env.close();
      rmSync(temp, { recursive: true, force: true });
    }
  }, 60_000);

  it("releases an adopted preparation bound to an already terminal legacy Sealed match without deleting its original pool or match", async () => {
    const temp = mkdtempSync(join(tmpdir(), "netgrid-s4-legacy-terminal-"));
    const accountPath = join(temp, "accounts.sqlite");
    const matchPath = join(temp, "matches.sqlite");
    const backupDir = join(temp, "backup");
    let time = t0;
    const now = () => new Date(time).toISOString();
    const auth = new AccountAuthService(
      new SqliteAccountStorage({ dbPath: accountPath, backupDir }),
      {
        tokenSalt: "synthetic-legacy-terminal-account",
        passwordKdf: TEST_ACCOUNT_PASSWORD_KDF,
      },
    );
    const accountId = (
      await auth.bootstrapAdmin({
        loginName: "legacy",
        displayName: "Legacy",
        password: "Synthetic Legacy Passphrase 2026",
      })
    ).account.accountId;
    auth.close();
    const make = () =>
      new SealedSessionService({
        dbPath: accountPath,
        backupDir,
        nowMs: () => time,
      });
    let sessions = make();
    const storage = new SqliteMatchStorage({ dbPath: matchPath, backupDir });
    const statistics = new AccountMatchStatisticsService(
      new SqliteAccountStatisticsStorage({ dbPath: accountPath, backupDir }),
      { now },
    );
    const service = new MultiplayerService(storage, {
      tokenSalt: "synthetic-legacy-terminal-match",
      now,
    });
    // Deliberately do not install common storage callbacks until after the
    // real S3-style game has become terminal.
    try {
      const dealt = sessions.create(
        accountId,
        "legacy-terminal-preparation",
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
        if (facts.get(cardId)?.side !== "runner" || remaining <= 0) return [];
        const picked = Math.min(remaining, quantity);
        remaining -= picked;
        return [{ cardId, quantity: picked }];
      });
      expect(remaining).toBe(0);
      const drafted = sessions.createDraft(accountId, dealt.sessionId, {
        name: "Legacy Runner",
        side: "runner",
        cards,
      });
      const draft = drafted.drafts[0]!;
      expect(draft.deck.validationStatus).toBe("valid");
      sessions.register(
        accountId,
        dealt.sessionId,
        draft.draftId,
        draft.version,
      );
      const frozen = sessions.prepareSoloStart(
        accountId,
        dealt.sessionId,
        "oldboy",
      );
      const created = await service.createMatch({
        hostSide: "runner",
        humanSide: "runner",
        playMode: "human_vs_ai",
        identityKind: "account",
        corpAiVariant: frozen.corpAiVariant,
        aiPacingMode: "manual",
        isPublic: false,
        spectatorsAllowed: false,
        settings: {
          matchFormat: "rules_match",
          rulesFormatId: frozen.recipe.rulesFormatId,
          cardPool: frozen.matchCardPool,
          agendaPointsToWin: 7,
        },
        sealedSolo: {
          sessionId: frozen.sessionId,
          matchId: frozen.matchId,
          initialSide: frozen.initialSide,
          runner: frozen.runner,
          corp: frozen.corp,
        },
      });
      expect(created.matchId).toBe(frozen.matchId);
      await statistics.bindAuthenticatedParticipant({
        matchId: created.matchId,
        participantSlot: "player_a",
        accountId,
        bindingSource: "authenticated_create",
      });
      const original = (await storage.load(created.matchId))!;
      const aborted = await service.abortHumanAiMatch({
        matchId: created.matchId,
        side: created.hostSide,
        sessionToken: created.hostSessionToken,
        knownMatchVersion: original.match.matchVersion,
      });
      expect(aborted.ok).toBe(true);
      const terminal = (await storage.load(created.matchId))!;
      expect(terminal.match.status).toBe("cancelled");
      expect(terminal.lifecycleResult?.reason).toBe("match_aborted");
      expect(terminal.privateSealedSolo).toEqual(original.privateSealedSolo);
      expect(sessions.encounters.load(dealt.sessionId, time)?.state).toBe(
        "preparing",
      );
      // Remove only the S4 common ledger and marker from the synthetic DB:
      // the original S3 session, bot registration, snapshots and game persist.
      sessions.close();
      const legacy = new DatabaseSync(accountPath);
      let persisted: unknown;
      let bot: unknown;
      try {
        legacy.exec("PRAGMA foreign_keys=ON");
        persisted = legacy
          .prepare(
            "SELECT production_json,production_hash FROM sealed_sessions WHERE session_id=?",
          )
          .get(dealt.sessionId);
        bot = legacy
          .prepare("SELECT * FROM sealed_bot_registrations WHERE session_id=?")
          .get(dealt.sessionId);
        expect(persisted).toBeDefined();
        expect(bot).toBeDefined();
        legacy
          .prepare("DELETE FROM encounter_storage WHERE encounter_id=?")
          .run(dealt.sessionId);
        legacy
          .prepare(
            "DELETE FROM sealed_storage_meta WHERE key='shared-encounters-v1'",
          )
          .run();
      } finally {
        legacy.close();
      }
      time += day;
      sessions = make();
      expect(sessions.encounters.load(dealt.sessionId, time)).toMatchObject({
        state: "preparing",
        matchId: created.matchId,
        createdAtMs: t0,
        expiresAtMs: t0 + 100 * day,
      });
      expect(sessions.encounters.count(accountId, time).used).toBe(1);
      const integration = configureEncounterStorage(
        service,
        sessions,
        statistics,
      );
      await integration.sweep();
      const released = sessions.encounters.load(dealt.sessionId, time)!;
      expect(released).toMatchObject({
        state: "released",
        matchId: created.matchId,
        terminalAtMs: time,
      });
      expect(sessions.encounters.count(accountId, time).used).toBe(0);
      expect(await storage.load(created.matchId)).toEqual(terminal);
      const readback = new DatabaseSync(accountPath, { readOnly: true });
      try {
        expect(
          readback
            .prepare(
              "SELECT production_json,production_hash FROM sealed_sessions WHERE session_id=?",
            )
            .get(dealt.sessionId),
        ).toEqual(persisted);
        expect(
          readback
            .prepare(
              "SELECT * FROM sealed_bot_registrations WHERE session_id=?",
            )
            .get(dealt.sessionId),
        ).toEqual(bot);
      } finally {
        readback.close();
      }
      await integration.sweep();
      expect(sessions.encounters.load(dealt.sessionId, time)).toEqual(released);
      expect(await storage.load(created.matchId)).toEqual(terminal);
    } finally {
      service.closeStorage();
      statistics.close();
      sessions.close();
      rmSync(temp, { recursive: true, force: true });
    }
  }, 60_000);
});
