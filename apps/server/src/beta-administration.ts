import { DatabaseSync } from "node:sqlite";
import type { ReleaseChannelOverride } from "./release-channel";
import {
  openSqliteAccountDatabase,
  runSqliteStorageOperation,
  runSqliteTransaction,
} from "./storage-sqlite";

export type BetaAccountMetadata = { note: string; priority: boolean };
export type BetaServerAnnouncement = {
  text: string;
  deadlineAt: number | null;
  important: boolean;
};

/** The operator's own texts, shown to everyone including signed-out visitors. */
const LEGAL_PAGE_LIMITS = {
  imprint: 4_000,
  privacyDe: 30_000,
  privacyEn: 30_000,
  privacyFr: 30_000,
  termsDe: 15_000,
  termsEn: 15_000,
  termsFr: 15_000,
} as const;
export type LegalPages = Record<keyof typeof LEGAL_PAGE_LIMITS, string>;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS beta_account_administration (
    account_id TEXT PRIMARY KEY NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    priority INTEGER NOT NULL DEFAULT 0 CHECK (priority IN (0,1))
  ) STRICT;
  CREATE TABLE IF NOT EXISTS beta_runtime_state (
    key TEXT PRIMARY KEY NOT NULL,
    payload TEXT NOT NULL CHECK (json_valid(payload))
  ) STRICT;
`;

/** Private, single-process state in the configured account SQLite database. */
export class BetaAdministrationStore<Snapshot extends object = object> {
  private readonly db: DatabaseSync;

  constructor(path: string, options: { backupDir?: string } = {}) {
    // The test double is explicit; never substitute memory for a failed disk open.
    this.db =
      path === ":memory:"
        ? new DatabaseSync(path)
        : openSqliteAccountDatabase({ dbPath: path, ...options });
    try {
      runSqliteTransaction(this.db, () => this.db.exec(SCHEMA));
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  forgetAccount(accountId: string): void {
    runSqliteStorageOperation(() =>
      this.db
        .prepare("DELETE FROM beta_account_administration WHERE account_id=?")
        .run(accountId),
    );
  }

  readAccount(accountId: string): BetaAccountMetadata {
    return runSqliteStorageOperation(() => {
      const row = this.db
        .prepare(
          "SELECT note, priority FROM beta_account_administration WHERE account_id=?",
        )
        .get(accountId) as { note: string; priority: number } | undefined;
      return { note: row?.note ?? "", priority: row?.priority === 1 };
    });
  }

  updateAccount(
    accountId: string,
    input: Partial<BetaAccountMetadata>,
  ): BetaAccountMetadata {
    const { note, priority } = input;
    if (
      (note !== undefined &&
        (typeof note !== "string" || note.length > 2000)) ||
      (priority !== undefined && typeof priority !== "boolean")
    )
      throw new Error("beta_account_metadata_invalid");
    return runSqliteTransaction(this.db, () => {
      this.db
        .prepare(
          `
        INSERT INTO beta_account_administration (account_id,note,priority)
        VALUES (?,coalesce(?,''),coalesce(?,0))
        ON CONFLICT(account_id) DO UPDATE SET
          note=coalesce(?,beta_account_administration.note),
          priority=coalesce(?,beta_account_administration.priority)
      `,
        )
        .run(
          accountId,
          note ?? null,
          priority === undefined ? null : Number(priority),
          note ?? null,
          priority === undefined ? null : Number(priority),
        );
      return this.readAccount(accountId);
    });
  }

  loadAdmission(): Snapshot | undefined {
    return this.load<Snapshot>("admission_v1");
  }

  saveAdmission(snapshot: Snapshot): void {
    this.save("admission_v1", snapshot);
  }

  readAnnouncement(now = Date.now()): BetaServerAnnouncement | null {
    const row = this.load<BetaServerAnnouncement>("announcement_v1");
    return row && (row.deadlineAt === null || row.deadlineAt > now)
      ? row
      : null;
  }

  saveAnnouncement(value: BetaServerAnnouncement | null): void {
    if (
      value !== null &&
      (typeof value.text !== "string" ||
        !value.text.trim() ||
        value.text.length > 500 ||
        typeof value.important !== "boolean" ||
        (value.deadlineAt !== null && !Number.isSafeInteger(value.deadlineAt)))
    )
      throw new Error("beta_server_announcement_invalid");
    this.save("announcement_v1", value);
  }

  readReleaseChannel(): ReleaseChannelOverride | null {
    return this.load<ReleaseChannelOverride>("release_channel_v1") ?? null;
  }

  saveReleaseChannel(value: ReleaseChannelOverride | null): void {
    this.save("release_channel_v1", value);
  }

  readLegalPages(): LegalPages {
    // Texts saved before the terms of use existed lack those entries.
    return {
      imprint: "",
      privacyDe: "",
      privacyEn: "",
      privacyFr: "",
      termsDe: "",
      termsEn: "",
      termsFr: "",
      ...this.load<Partial<LegalPages>>("legal_pages_v1"),
    };
  }

  saveLegalPages(input: Partial<Record<keyof LegalPages, unknown>>): void {
    const text = (key: keyof LegalPages) => {
      const value = input[key];
      if (typeof value !== "string") throw new Error("legal_pages_invalid");
      const clean = value.replace(/\r\n?/g, "\n").trim();
      if (clean.length > LEGAL_PAGE_LIMITS[key])
        throw new Error("legal_pages_invalid");
      return clean;
    };
    this.save("legal_pages_v1", {
      imprint: text("imprint"),
      privacyDe: text("privacyDe"),
      privacyEn: text("privacyEn"),
      privacyFr: text("privacyFr"),
      termsDe: text("termsDe"),
      termsEn: text("termsEn"),
      termsFr: text("termsFr"),
    } satisfies LegalPages);
  }

  /** Atomically records a known release build, returning the last known one. */
  rememberBuild(build: string): string | undefined {
    if (
      typeof build !== "string" ||
      !build.length ||
      build.length > 32 ||
      /\D/u.test(build)
    )
      throw new Error("beta_release_build_invalid");
    return runSqliteTransaction(this.db, () => {
      const previous = this.load<string>("server_build_v1");
      this.save("server_build_v1", build);
      return previous;
    });
  }

  private load<T>(key: string): T | undefined {
    return runSqliteStorageOperation(() => {
      const row = this.db
        .prepare("SELECT payload FROM beta_runtime_state WHERE key=?")
        .get(key) as { payload: string } | undefined;
      return row ? (JSON.parse(row.payload) as T) : undefined;
    });
  }

  private save(key: string, value: unknown): void {
    const json = JSON.stringify(value);
    if (json === undefined) throw new Error("beta_state_invalid");
    runSqliteStorageOperation(() => {
      this.db
        .prepare(
          `
        INSERT INTO beta_runtime_state (key,payload) VALUES (?,?)
        ON CONFLICT(key) DO UPDATE SET payload=excluded.payload
        WHERE beta_runtime_state.payload <> excluded.payload
      `,
        )
        .run(key, json);
    });
  }

  close(): void {
    this.db.close();
  }
}

export type BetaVpsMetrics = {
  measuredAt: number;
  cpuPercent: number | null;
  ramUsedMiB: number | null;
  ramTotalMiB: number | null;
  stale: boolean;
};

const METRICS_HISTORY = "/var/lib/netgrid-metrics/history.sqlite";
// The VPS collector samples every 30 seconds; three missed slots are stale.
export const BETA_METRICS_STALE_AFTER_MS = 90_000;

export function readBetaVpsMetrics(
  path = METRICS_HISTORY,
  now = Date.now(),
): BetaVpsMetrics | null {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(path, { readOnly: true, timeout: 100 });
    db.exec("PRAGMA query_only=ON; PRAGMA trusted_schema=OFF");
    const row = db
      .prepare(
        `
      SELECT at,cpu_pct,ram_used_mib,ram_total_mib
      FROM samples ORDER BY at DESC LIMIT 1
    `,
      )
      .get();
    if (
      !row ||
      typeof row.at !== "number" ||
      !Number.isSafeInteger(row.at) ||
      row.at < 0 ||
      !Number.isSafeInteger(row.at * 1000)
    )
      return null;
    const measuredAt = row.at * 1000;
    const metric = (value: unknown) =>
      typeof value === "number" && Number.isFinite(value) && value >= 0
        ? value
        : null;
    return {
      measuredAt,
      cpuPercent: metric(row.cpu_pct),
      ramUsedMiB: metric(row.ram_used_mib),
      ramTotalMiB: metric(row.ram_total_mib),
      stale:
        measuredAt > now || now - measuredAt >= BETA_METRICS_STALE_AFTER_MS,
    };
  } catch {
    // Missing, unreadable, busy or incompatible: explicit data gap, no zeros.
    return null;
  } finally {
    db?.close();
  }
}
