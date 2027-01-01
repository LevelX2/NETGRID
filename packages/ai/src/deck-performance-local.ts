export { deckProfiles } from "./deck-performance-profiles";
export {
  deckSummaries,
  matchDeckComparisonProfiles,
  performanceFingerprint,
  privateId,
} from "./deck-performance-summaries";
import {
  ensureSummaryTables,
  refreshDeckSummaries,
} from "./deck-performance-summaries";
import { execFileSync } from "node:child_process";
import { gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { deckMetrics, sides, type PerformanceGame } from "./deck-performance";

export type PerformancePurpose =
  | "play"
  | "selfplay"
  | "reference"
  | "diagnostic"
  | "training";
export type PerformanceSource = {
  source: "match" | "simulation" | "dot" | "vps";
  purpose: PerformancePurpose;
  revision: string;
  buildNumber?: string;
};
const digest = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");

export const revisionPattern = /^[0-9a-f]{40}(?:\+local-[0-9a-f]{16})?$/;

export function registerPerformanceBuild(
  db: DatabaseSync,
  revision: string,
  buildNumber: string,
) {
  if (!revisionPattern.test(revision) || !/^[1-9]\d*$/.test(buildNumber))
    throw Error("performance_build_invalid");
  const result = db
    .prepare(
      `INSERT INTO deck_performance_builds(revision,build_number)
    VALUES(?,?) ON CONFLICT(revision) DO UPDATE SET build_number=excluded.build_number
    WHERE build_number IS NULL OR build_number=excluded.build_number`,
    )
    .run(revision, buildNumber);
  if (!result.changes) throw Error("performance_build_conflict");
}

// A job retains the measured counters for audit. Only replay-confirmed games
// need them in the registry for the portable reference export.
type LabStorage = "job" | "registry";
export function readPerformanceTurns(text: string): PerformanceGame["turns"] {
  const data = JSON.parse(text);
  if (Array.isArray(data)) return data;
  if (data?.storage !== "lab-gzip-1" || typeof data.payload !== "string")
    throw Error("performance_turns_unavailable");
  const turns = JSON.parse(
    gunzipSync(Buffer.from(data.payload, "base64"), {
      maxOutputLength: 16 * 1024 * 1024,
    }).toString("utf8"),
  );
  if (!Array.isArray(turns)) throw Error("performance_turns_invalid");
  return turns;
}

function labTurns(
  game: PerformanceGame,
  origin: PerformanceSource,
  mode: LabStorage,
  metrics: unknown,
) {
  const { players, turns, ...result } = game;
  if (
    origin.source !== "simulation" ||
    game.status !== "finished" ||
    !["selfplay", "reference"].includes(origin.purpose) ||
    !(
      game.replayOk === true ||
      (origin.purpose === "selfplay" && game.replayOk === null)
    )
  )
    throw Error("performance_lab_origin");
  if (mode === "registry" && game.replayOk === null) {
    const checksum = digest([result, players, turns]);
    return {
      storage: "lab-summary-1",
      checksum,
      binding: digest([result, players, metrics, checksum]),
    };
  }
  return {
    storage: "lab-gzip-1",
    payload: gzipSync(JSON.stringify(turns)).toString("base64"),
  };
}

// Single atomic append. The views distinguish repeats from independent samples.
// No game state, decision trace, account, card list or command is serialized.
function appendPerformance(
  db: DatabaseSync,
  game: PerformanceGame,
  origin: PerformanceSource,
  storage?: LabStorage,
) {
  if (origin.buildNumber !== undefined)
    registerPerformanceBuild(db, origin.revision, origin.buildNumber);
  const { players, turns, ...result } = game;
  const cohort = [
    game.version,
    origin.revision,
    game.format,
    game.rules,
    game.traceRules,
    game.target,
    ...sides.map((s) => [
      players[s].listHash,
      players[s].controller,
      players[s].difficulty,
      players[s].profile,
    ]),
  ];
  const sample = digest([
    ...cohort,
    origin.source === "dot" || origin.source === "vps"
      ? game.seed
      : digest(game.seed),
    sides.some((s) => players[s].controller === "human") ? game.matchId : null,
  ]);
  // A later presence update may save a finished server match again on a newer build.
  const id =
    origin.source === "match" || origin.source === "vps"
      ? digest([origin.source, game.version, game.matchId])
      : digest([
          sample,
          origin.source,
          origin.purpose,
          game.matchId,
          game.status,
          origin.source === "dot" ? null : game.finalHash,
        ]);
  const values = {
    runner: deckMetrics(game, "runner"),
    corp: deckMetrics(game, "corp"),
  };
  const stored = storage ? labTurns(game, origin, storage, values) : turns;
  const data = [result, players, stored, values].map((v) => JSON.stringify(v));
  const inserted = db
    .prepare(
      `INSERT INTO deck_performance_games
      (id,sample,recorded_at,source,purpose,revision,result,players,turns,metrics)
      VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,
    )
    .run(
      id,
      sample,
      new Date().toISOString(),
      origin.source,
      origin.purpose,
      origin.revision,
      ...data,
    );
  if (!inserted.changes) {
    const row = db
      .prepare(
        "SELECT result,players,turns,metrics FROM deck_performance_games WHERE id=? AND source=? AND purpose=? AND revision=?",
      )
      .get(id, origin.source, origin.purpose, origin.revision);
    if (
      !row ||
      row.result !== data[0] ||
      row.players !== data[1] ||
      row.metrics !== data[3]
    )
      throw Error("performance_duplicate_conflict");
    const prior = JSON.parse(String(row.turns));
    const same =
      prior?.storage === "lab-summary-1"
        ? game.replayOk === null &&
          JSON.stringify(labTurns(game, origin, "registry", values)) ===
            row.turns
        : JSON.stringify(readPerformanceTurns(String(row.turns))) ===
          JSON.stringify(turns);
    if (!same) throw Error("performance_duplicate_conflict");
  }
  return !!inserted.changes;
}

export function ensurePerformanceSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS deck_performance_games(
      id TEXT PRIMARY KEY, sample TEXT NOT NULL, recorded_at TEXT NOT NULL,
      source TEXT NOT NULL, purpose TEXT NOT NULL, revision TEXT NOT NULL,
      result TEXT NOT NULL CHECK(json_valid(result)),
      players TEXT NOT NULL CHECK(json_valid(players)),
      turns TEXT NOT NULL CHECK(json_valid(turns)),
      metrics TEXT NOT NULL CHECK(json_valid(metrics))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS deck_performance_builds(
      revision TEXT PRIMARY KEY, build_number TEXT, excluded INTEGER NOT NULL DEFAULT 0 CHECK(excluded IN (0,1))
    ) STRICT;
    CREATE INDEX IF NOT EXISTS deck_performance_revision ON deck_performance_games(revision);
    CREATE INDEX IF NOT EXISTS deck_performance_sample ON deck_performance_games(sample);
    CREATE INDEX IF NOT EXISTS deck_performance_match ON deck_performance_games(result->>'$.matchId',result->>'$.finalHash');
    CREATE VIEW IF NOT EXISTS deck_performance_sides AS
      SELECT g.id,g.sample,g.source,g.purpose,g.revision,g.recorded_at,
        g.result->>'$.version' AS version,g.result->>'$.format' AS format,
        g.result->>'$.rules' AS rules,g.result->>'$.traceRules' AS trace_rules,
        g.result->>'$.target' AS target,g.result->>'$.seed' AS seed,
        g.result->>'$.status' AS status,g.result->>'$.winner' AS winner,
        g.result->>'$.reason' AS reason,p.key AS side,p.value->>'$.name' AS deck,
        p.value->>'$.deckId' AS deck_id,p.value->>'$.hash' AS deck_hash,p.value->>'$.listHash' AS list_hash,
        p.value->>'$.deckVersion' AS deck_version,p.value->>'$.controller' AS controller,
        p.value->>'$.difficulty' AS difficulty,p.value->>'$.profile' AS profile,
        q.value->>'$.deckId' AS opponent_id,q.value->>'$.hash' AS opponent_hash,q.value->>'$.listHash' AS opponent_list_hash,
        q.value->>'$.deckVersion' AS opponent_version,q.value->>'$.name' AS opponent,
        q.value->>'$.controller' AS opponent_controller,
        q.value->>'$.difficulty' AS opponent_difficulty,q.value->>'$.profile' AS opponent_profile,
        m.value->>'$.turns' AS turns,m.value->>'$.points' AS points,
        m.value->>'$.economy' AS economy,m.value->>'$.throughput' AS throughput,
        m.value->>'$.tempo' AS tempo,m.value->>'$.flow' AS flow,
        m.value->>'$.effectiveness' AS effectiveness
      FROM deck_performance_games g,json_each(g.players) p,json_each(g.players) q,
           json_each(g.metrics) m WHERE p.key<>q.key AND m.key=p.key;
    CREATE VIEW IF NOT EXISTS deck_performance_samples AS
      SELECT * FROM (SELECT *, row_number() OVER (
        PARTITION BY sample,side ORDER BY CASE purpose WHEN 'reference' THEN 0 ELSE 1 END,
          recorded_at,id) AS occurrence
        FROM deck_performance_sides WHERE status='finished'
          AND purpose IN ('reference','selfplay','play') AND turns>0)
      WHERE occurrence=1;
  `);
}

// Use a savepoint for callers already holding a transaction (including imports).
export type AppendPerformance = (
  game: PerformanceGame,
  origin: PerformanceSource,
  storage?: LabStorage,
) => boolean;
export function performanceBatch<T>(
  db: DatabaseSync,
  write: (append: AppendPerformance) => T,
  deferSummaries = false,
) {
  db.exec("SAVEPOINT performance_batch");
  try {
    ensurePerformanceSchema(db);
    if (deferSummaries) ensureSummaryTables(db);
    const value = write((game, origin, storage) =>
      appendPerformance(db, game, origin, storage),
    );
    if (!deferSummaries) refreshDeckSummaries(db);
    db.exec("RELEASE performance_batch");
    return value;
  } catch (error) {
    db.exec("ROLLBACK TO performance_batch; RELEASE performance_batch");
    throw error;
  }
}

export function storePerformance(
  db: DatabaseSync,
  game: PerformanceGame,
  origin: PerformanceSource,
  storage?: LabStorage,
) {
  return performanceBatch(db, (append) => append(game, origin, storage));
}

export function setBuildExcluded(
  db: DatabaseSync,
  revision: string,
  excluded: boolean,
) {
  if (!revisionPattern.test(revision)) throw Error("performance_build_invalid");
  return performanceBatch(db, () => {
    if (
      !db
        .prepare("SELECT 1 FROM deck_performance_games WHERE revision=?")
        .get(revision)
    )
      throw Error("performance_build_unknown");
    const result = db
      .prepare(
        `INSERT INTO deck_performance_builds(revision,excluded)
      VALUES(?,?) ON CONFLICT(revision) DO UPDATE SET excluded=excluded.excluded
      WHERE deck_performance_builds.excluded<>excluded.excluded`,
      )
      .run(revision, Number(excluded));
    if (result.changes) {
      ensureSummaryTables(db);
      db.prepare(
        `INSERT OR IGNORE INTO deck_performance_pending
        SELECT DISTINCT sample FROM deck_performance_games WHERE revision=?`,
      ).run(revision);
    }
    return !!result.changes;
  });
}

export function updatePerformanceSummaries(db: DatabaseSync) {
  db.exec("BEGIN IMMEDIATE");
  try {
    ensurePerformanceSchema(db);
    const updated = refreshDeckSummaries(db);
    db.exec("COMMIT");
    return updated;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function initializePerformanceSummaries(path: string) {
  if (!existsSync(path)) return 0;
  const db = new DatabaseSync(path);
  try {
    db.exec("PRAGMA busy_timeout=15000");
    if (
      !db
        .prepare(
          "SELECT 1 FROM sqlite_schema WHERE name='deck_performance_games'",
        )
        .get()
    )
      return 0;
    return updatePerformanceSummaries(db);
  } finally {
    db.close();
  }
}

export function recordPerformance(
  path: string,
  game: PerformanceGame,
  origin: PerformanceSource,
) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec(
      "PRAGMA busy_timeout=15000; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL",
    );
    db.exec("BEGIN IMMEDIATE");
    try {
      const inserted = storePerformance(db, game, origin);
      db.exec("COMMIT");
      return inserted;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  } finally {
    db.close();
  }
}

export function performanceEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (
    !env.VITEST &&
    env.NODE_ENV !== "test" &&
    !env.NODE_TEST_CONTEXT &&
    (!env.CI ||
      (env.NETGRID_DECK_PERFORMANCE === "reference" &&
        !!env.NETGRID_SELFPLAY_EVIDENCE_DB?.trim())) &&
    env.NETGRID_DECK_PERFORMANCE !== "off" &&
    (!env.NETGRID_DEPLOYMENT_PROFILE ||
      env.NETGRID_DEPLOYMENT_PROFILE === "local")
  );
}

// Reading an existing registry is independent of enabling capture for this process.
export function localPerformanceDatabasePath() {
  const configured = process.env.NETGRID_SELFPLAY_EVIDENCE_DB?.trim();
  if (configured) return resolve(configured);
  const common = execFileSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-common-dir"],
    { encoding: "utf8", windowsHide: true },
  ).trim();
  return join(dirname(common), "data", "local", "ai-selfplay-evidence.sqlite");
}

// Resolve once per process. Research scripts and the local server share the
// primary checkout. A packaged release without this checkout never auto-exports.
let local:
  | { path: string; revision: string; buildNumber?: string }
  | null
  | undefined;
export function localPerformanceTarget() {
  if (!performanceEnabled()) return;
  if (local !== undefined) return local;
  let root = process.cwd();
  while (!existsSync(join(root, ".git"))) {
    if (root === dirname(root)) return (local = null);
    root = dirname(root);
  }
  if (!existsSync(join(root, "scripts", "ai-selfplay-evidence-registry.mjs")))
    return (local = null);
  return (local = {
    path: localPerformanceDatabasePath(),
    ...performanceBuild(root),
  });
}

export function performanceBuild(root: string) {
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      windowsHide: true,
      encoding: "utf8",
    }).trim();
  let revision = git("rev-parse", "HEAD");
  // A shallow checkout can identify the commit but cannot count its ancestors.
  const buildNumber =
    git("rev-parse", "--is-shallow-repository") === "true"
      ? undefined
      : git("rev-list", "--count", revision);
  const dirs = [
    "packages/ai/src",
    "packages/engine/src",
    "packages/cards/src",
    "packages/shared/src",
    "apps/server/src",
  ];
  const changes = [
    git("diff", "--name-only", "-z", "HEAD", "--", ...dirs),
    git("ls-files", "-z", "--others", "--exclude-standard", "--", ...dirs),
  ]
    .flatMap((v) => v.split("\0"))
    .filter((file) => file.endsWith(".ts"));
  if (changes.length) {
    const hash = createHash("sha256");
    for (const file of changes.sort()) {
      const path = join(root, file);
      hash.update(file).update("\0");
      if (existsSync(path) && lstatSync(path).isFile())
        hash.update(readFileSync(path));
      hash.update("\0");
    }
    revision += "+local-" + hash.digest("hex").slice(0, 16);
  }
  return { revision, ...(buildNumber ? { buildNumber } : {}) };
}

export function reportPerformanceFailure(error: unknown) {
  const reason =
    error instanceof Error && /^performance_[a-z_]+$/.test(error.message)
      ? error.message
      : "performance_capture_or_storage_failed";
  const code =
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    /^(ERR_SQLITE_[A-Z_]+|EACCES|ENOENT|EPERM|ENOSPC)$/.test(error.code)
      ? error.code
      : undefined;
  console.error(
    JSON.stringify({ component: "deck-performance", reason, code }),
  );
}
