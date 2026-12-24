import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { MultiplayerService } from "./multiplayer";
import { initialPublicEventHistory } from "./public-event-history";
import { SqliteMatchStorage } from "./storage-sqlite";

describe("SQLite maintenance match sizes", () => {
  it("includes engine, AI, and associated match payloads without JSON hydration", async () => {
    const dir = await mkdtemp(
      join(tmpdir(), "netgrid-maintenance-match-size-"),
    );
    const dbPath = join(dir, "netgrid.sqlite");
    const storage = new SqliteMatchStorage({
      dbPath,
      backupDir: join(dir, "backups"),
    });
    const matches = new MultiplayerService(storage, {
      tokenSalt: "maintenance-match-size",
    });
    const created = await matches.createMatch({
      hostSide: "runner",
    });
    const database = new DatabaseSync(dbPath);
    try {
      const eventHistory = JSON.stringify({
        before: { ...initialPublicEventHistory(), eventCount: 1 },
      });
      const publicEvent = "{}";
      const largeEnginePayload = "engine-event-payload Grüße 🃏".repeat(8_000);
      const largeTracePayload = "ai-decision-trace-payload Größe 🃏".repeat(
        8_000,
      );
      database
        .prepare(
          "INSERT INTO engine_events (match_id, event_id, event_index, event_json) VALUES (?, ?, ?, ?)",
        )
        .run(created.matchId, 2, 1, largeEnginePayload);
      database
        .prepare(
          `INSERT INTO events (match_id, event_id, event_index, state_version_before, state_version_after, state_hash_after, public_payload_json, history_json, private_payload_local_only, hidden_info_barrier) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          created.matchId,
          2,
          1,
          1,
          1,
          "maintenance-state-hash",
          publicEvent,
          eventHistory,
          0,
          0,
        );
      database
        .prepare(
          `INSERT INTO ai_decision_traces (match_id, event_id, state_version, match_version, side, turn, decision_index, created_at, schema_version, trace_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          created.matchId,
          2,
          1,
          1,
          "runner",
          1,
          1,
          "2026-08-19T00:00:00.000Z",
          "test",
          largeTracePayload,
        );
      database
        .prepare(
          "INSERT INTO pending_undo (match_id, pending_undo_json) VALUES (?, ?)",
        )
        .run(created.matchId, "pending-undo-payload");
      database
        .prepare(
          "INSERT INTO start_lobbies (match_id, start_lobby_json) VALUES (?, ?)",
        )
        .run(created.matchId, "start-lobby-payload");
      const entry = (await storage.maintenanceMatches()).find(
        (match) => match.matchId === created.matchId,
      );
      const stored = database
        .prepare(
          `SELECT (SELECT COALESCE(SUM(LENGTH(event_json)), 0) FROM engine_events WHERE match_id = ?) AS engineEventBytes, (SELECT COALESCE(SUM(LENGTH(trace_json)), 0) FROM ai_decision_traces WHERE match_id = ?) AS aiDecisionTraceBytes, (SELECT COALESCE(LENGTH(pending_undo_json), 0) FROM pending_undo WHERE match_id = ?) AS pendingUndoBytes, (SELECT COALESCE(LENGTH(start_lobby_json), 0) FROM start_lobbies WHERE match_id = ?) AS startLobbyBytes`,
        )
        .get(
          created.matchId,
          created.matchId,
          created.matchId,
          created.matchId,
        ) as Record<string, number>;
      expect(entry).toBeDefined();
      const engineBytes = (
        database
          .prepare("SELECT event_json FROM engine_events WHERE match_id = ?")
          .all(created.matchId) as Array<{ event_json: string }>
      ).reduce((sum, row) => sum + Buffer.byteLength(row.event_json), 0);
      const events = database
        .prepare(
          "SELECT public_payload_json, history_json FROM events WHERE match_id = ?",
        )
        .all(created.matchId) as Array<{
        public_payload_json: string;
        history_json: string;
      }>;
      expect(events).toContainEqual({
        public_payload_json: publicEvent,
        history_json: eventHistory,
      });
      const eventBytes = events.reduce(
        (sum, row) =>
          sum +
          Buffer.byteLength(row.public_payload_json) +
          Buffer.byteLength(row.history_json),
        0,
      );
      expect(entry!.sizes.eventPayloadBytes).toBe(eventBytes);
      expect(entry!.sizes.engineEventBytes).toBe(engineBytes);
      expect(entry!.sizes.engineEventBytes).toBeGreaterThan(
        stored.engineEventBytes!,
      );
      expect(entry!.sizes.aiDecisionTraceBytes).toBe(
        Buffer.byteLength(largeTracePayload),
      );
      expect(entry!.sizes.pendingUndoBytes).toBe(stored.pendingUndoBytes);
      expect(entry!.sizes.startLobbyBytes).toBe(stored.startLobbyBytes);
      expect(entry!.sizes.approximateTotalBytes).toBe(
        Object.entries(entry!.sizes)
          .filter(([key]) => key !== "approximateTotalBytes")
          .reduce((sum, [, value]) => sum + value, 0),
      );
      const summary = await storage.maintenanceSummary();
      expect(summary.matchCount).toBe(1);
      expect(summary.largestMatches[0]!.sizes).toEqual(entry!.sizes);
      expect(
        summary.tableSizes.find((table) => table.key === "events")!
          .approximatePayloadBytes,
      ).toBe(eventBytes);
      expect(
        summary.tableSizes.find((table) => table.key === "engine_events")!
          .approximatePayloadBytes,
      ).toBe(engineBytes);
      expect(
        summary.tableSizes.find((table) => table.key === "ai_decision_traces")!
          .approximatePayloadBytes,
      ).toBe(Buffer.byteLength(largeTracePayload));

      const other = await matches.createMatch({ hostSide: "corp" });
      const otherEnginePayload = "andere Partie 🃏";
      database
        .prepare(
          "INSERT INTO engine_events (match_id, event_id, event_index, event_json) VALUES (?, ?, ?, ?)",
        )
        .run(other.matchId, 2, 1, otherEnginePayload);
      const entries = await storage.maintenanceMatches();
      expect(new Set(entries.map((match) => match.matchId))).toEqual(
        new Set([created.matchId, other.matchId]),
      );
      expect(
        entries.find((match) => match.matchId === created.matchId)!.sizes,
      ).toEqual(entry!.sizes);
      const otherEngineBytes = (
        database
          .prepare("SELECT event_json FROM engine_events WHERE match_id = ?")
          .all(other.matchId) as Array<{ event_json: string }>
      ).reduce((sum, row) => sum + Buffer.byteLength(row.event_json), 0);
      expect(otherEngineBytes).toBeGreaterThanOrEqual(
        Buffer.byteLength(otherEnginePayload),
      );
      expect(
        entries.find((match) => match.matchId === other.matchId)!.sizes
          .engineEventBytes,
      ).toBe(otherEngineBytes);
      expect(
        (await storage.maintenanceSummary()).tableSizes.find(
          (table) => table.key === "engine_events",
        )!.approximatePayloadBytes,
      ).toBe(engineBytes + otherEngineBytes);
    } finally {
      database.close();
      matches.closeStorage();
      await rm(dir, { recursive: true, force: true });
    }
  });
});
