import { intervals } from "./stalls.mjs";
import { DatabaseSync } from "node:sqlite";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
} from "node:fs";
import { join, resolve } from "node:path";
import {
  readPerformanceTurns,
  storePerformance,
  performanceBatch,
  ensurePerformanceSchema,
} from "../../packages/ai/src/deck-performance-local.ts";
import {
  deckMetrics,
  sides,
  measurementVersion,
} from "../../packages/ai/src/deck-performance.ts";
import { createJobDirectory } from "../netgrid-work.mjs";
import { check, digest, slot, primary, root, validId } from "./plan.mjs";

const testDir = process.env.NETGRID_LAB_TEST_DIR;
export const home = testDir
  ? resolve(testDir)
  : join(primary, "data/local/deck-lab");
export const reports = testDir
  ? join(home, "reports")
  : join(primary, "docs/Berichte/Decklabor");
export const now = () => new Date().toISOString();
export function tx(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const x = fn();
    db.exec("COMMIT");
    return x;
  } catch (e) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw e;
  }
}
function open(file) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout=10000; PRAGMA synchronous=FULL");
  return db;
}
export function queue() {
  mkdirSync(home, { recursive: true });
  const q = open(join(home, "index.sqlite"));
  q.exec(
    "CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,dir TEXT UNIQUE NOT NULL,hash TEXT NOT NULL,package TEXT NOT NULL)",
  );
  return q;
}
export function enqueue(q, p, bytes, deferRuntime = false) {
  check(p.matchIdVersion === 2, "lab_new_match_id_version");
  const { id } = p.cfg;
  return tx(q, () => {
    const prior = q.prepare("select * from jobs where id=?").get(id);
    const hash = digest(p),
      pkg = digest(bytes);
    if (prior) {
      check(prior.hash === hash && prior.package === pkg, "lab_id_conflict");
      return prior;
    }
    const dir = createJobFiles(
      p,
      bytes,
      deferRuntime && p.cfg.purpose !== "diagnostic" ? "planned" : "frozen",
    );
    q.prepare("insert into jobs values(?,?,?,?)").run(id, dir, hash, pkg);
    if (deferRuntime && p.cfg.purpose !== "diagnostic") registerArchive(q, p);
    return { id, dir, hash, package: pkg };
  });
}
export function registerArchive(q, p) {
  q.exec(`CREATE TABLE IF NOT EXISTS lab_archive_queue(
        id TEXT PRIMARY KEY REFERENCES jobs(id), games INTEGER NOT NULL,
        archived_at TEXT, error TEXT) STRICT`);
  q.prepare(
    "INSERT INTO lab_archive_queue(id,games) VALUES(?,?) ON CONFLICT(id) DO NOTHING",
  ).run(p.cfg.id, p.size * p.cfg.stages.at(-1));
}
// Complete immutable files before exposing their directory in the queue.
export function storageMode(db) {
  if (
    !db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='lab_storage'",
      )
      .get()
  )
    return "legacy";
  const mode = db.prepare("SELECT mode FROM lab_storage").get()?.mode;
  check(
    ["planned", "frozen", "slim", "session", "archived"].includes(mode),
    "lab_storage_invalid",
  );
  return mode;
}

export function initializeStorage(db, mode) {
  db.exec(
    "CREATE TABLE lab_storage(singleton INTEGER PRIMARY KEY CHECK(singleton=1), mode TEXT NOT NULL)",
  );
  db.prepare("INSERT INTO lab_storage VALUES(1,?)").run(mode);
}

export function hasArchiveQueue(q) {
  return !!q
    .prepare(
      "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='lab_archive_queue'",
    )
    .get();
}

export function createJobFiles(p, bytes, mode = "frozen") {
  const dir = testDir
    ? mkdtempSync(join(home, "job-"))
    : createJobDirectory("Selfplay");
  if (!["planned", "session"].includes(mode))
    writeFileSync(join(dir, "game.mjs"), bytes, { flag: "wx" });
  writeFileSync(join(dir, "plan.json"), JSON.stringify(p, null, 2), {
    flag: "wx",
  });
  const db = open(join(dir, "lab.sqlite"));
  try {
    tx(db, () => {
      ensurePerformanceSchema(db);
      initializeStorage(db, mode);
      db.exec(`CREATE TABLE run(stage INTEGER,state TEXT,heartbeat TEXT,lastResult TEXT,error TEXT,report TEXT,sequence INTEGER,peakRss INTEGER);
 INSERT INTO run VALUES(0,'queued',NULL,NULL,NULL,NULL,0,0);
 CREATE TABLE cases(n INTEGER PRIMARY KEY, name TEXT UNIQUE,block INTEGER, state TEXT DEFAULT 'open',game TEXT UNIQUE,checksum TEXT);
 CREATE TABLE attempts(id INTEGER PRIMARY KEY,n INTEGER,started TEXT,ended TEXT,error TEXT,details TEXT,checked TEXT);
 CREATE INDEX attempts_case ON attempts(n);`);
      const put = db.prepare("insert into cases(n,name,block) values(?,?,?)");
      for (let n = 0; n < p.size * p.cfg.stages.at(-1); n++) {
        const x = slot(p, n);
        put.run(n, x.key, x.b);
      }
    });
  } finally {
    db.close();
  }
  return dir;
}
export function job(q, id, readOnly = false) {
  check(validId(id), "lab_invalid_id");
  const row = q.prepare("select * from jobs where id=?").get(id);
  check(row, "lab_unknown_id");
  const dir = row.dir,
    p = JSON.parse(readFileSync(join(dir, "plan.json"), "utf8"));
  check(p.cfg.id === id && digest(p) === row.hash, "lab_plan_changed");
  // Only an already registered, hash-verified plan can bind a frozen v1 run.
  if (p.cfg.schemaVersion === 1 && !Object.hasOwn(p, "matchIdVersion"))
    p.matchIdVersion = 1;
  else check(p.matchIdVersion === 2, "lab_match_id_version");
  const file = join(dir, "lab.sqlite");
  check(existsSync(file), "lab_database_missing");
  return {
    ...row,
    queueDb: q,
    p,
    db: readOnly
      ? new DatabaseSync(file, { readOnly: true, timeout: 10000 })
      : open(file),
  };
}
export function run(j) {
  return j.db.prepare("select * from run").get();
}
export function stage(j) {
  return j.p.cfg.stages[run(j).stage];
}
export function hasAttemptBuilds(db) {
  return !!db
    .prepare(
      "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='lab_attempt_builds'",
    )
    .get();
}

// Before the first current-main session all attempts belonged to the plan.
export function attemptBuilds(j) {
  const builds = new Map();
  if (hasAttemptBuilds(j.db)) {
    for (const row of j.db
      .prepare(
        "SELECT attempt,revision,build_number AS buildNumber,simulator FROM lab_attempt_builds ORDER BY attempt",
      )
      .iterate())
      builds.set(row.attempt, row);
  }
  return builds;
}

export function status(j) {
  const { db, p, id } = j;
  const current = run(j),
    limit = p.cfg.stages[current.stage];
  const { verified, failed, inFlight, total } = db
    .prepare(
      `select sum(state='verified') verified,sum(state='failed') failed,sum(state='running') inFlight,count(*) total from cases where block<=?`,
    )
    .get(limit);
  check(total === limit * p.size, "lab_case_count");
  const counts = db
    .prepare(
      "select block,count(*) n from cases where state='verified' group by block",
    )
    .all();
  const completeBlocks = counts.filter(
    (a) => a.n === p.size && a.block <= limit,
  ).length;
  const active = db
    .prepare("select name from cases where state='running'")
    .get();
  const open = total - verified - failed;
  const storage = storageMode(db);
  const archiveError =
    ["slim", "session", "archived"].includes(storage) &&
    p.cfg.purpose !== "diagnostic" &&
    hasArchiveQueue(j.queueDb)
      ? (j.queueDb
          .prepare("SELECT error FROM lab_archive_queue WHERE id=?")
          .get(id)?.error ?? null)
      : null;
  const lastStall = db
    .prepare("select 1 from sqlite_schema where type='table' and name='stalls'")
    .get()
    ? db
        .prepare(
          "select c.name,s.pauses from stalls s join cases c using(n) join attempts a using(n) where a.error is null and a.ended is not null order by a.id desc limit 1",
        )
        .get()
    : undefined;
  const recent = db
    .prepare(
      "select started,ended from attempts where ended is not null order by id desc limit 1",
    )
    .get();
  const stats = db
    .prepare(
      "select count(*) attempts,avg((julianday(ended)-julianday(started))*86400) meanSeconds from attempts where error is null and ended is not null",
    )
    .get();
  const latest =
    hasAttemptBuilds(db) &&
    db
      .prepare(
        "SELECT revision,build_number AS buildNumber FROM lab_attempt_builds ORDER BY attempt DESC LIMIT 1",
      )
      .get();
  return {
    id,
    ...current,
    storage,
    archiveError,
    stageTarget: total,
    verified,
    failed,
    open,
    inFlight,
    active: active?.name ?? null,
    lastStall: lastStall
      ? { case: lastStall.name, pauses: JSON.parse(lastStall.pauses) }
      : null,
    secondsLastAttempt:
      recent && Number.isFinite(Date.parse(recent.started))
        ? (Date.parse(recent.ended) - Date.parse(recent.started)) / 1000
        : null,
    completeBlocks,
    balancedGames: completeBlocks * p.size,
    nextStopAfterBlock: limit,
    revision: latest ? latest.revision : p.cfg.revision,
    buildNumber: latest ? latest.buildNumber : p.buildNumber,
    dir: j.dir,
    etaMinutes:
      stats.attempts >= p.size
        ? Math.round((open * stats.meanSeconds) / 60)
        : null,
    ...db
      .prepare(
        "select count(*) attempts,count(error) failures,count(case when error is not null and checked is null then 1 end) unchecked from attempts",
      )
      .get(),
  };
}
// An earlier separate follow-up can have closed a locally failed case.
// Check across revisions, including old v1 identities with the same seed.
export function checkRetry(j, n, registry) {
  const x = slot(j.p, n);
  check(j.p.matchIdVersion === 2, "lab_legacy_retry_locked");
  // These five historical series contain the 55 completed games without
  // transferable measurements and the manually stopped long case.
  check(
    ![
      "zufall-07-normal-b12470",
      "zufall-08-normal-b12472",
      "zufall-09-normal-b12478",
      "zufall-10-normal-b12478",
      "zufall-11-normal-b12478",
    ].includes(j.id),
    "lab_historical_retry_locked",
  );
  if (registry) {
    check(
      !registry
        .prepare(
          `SELECT 1 FROM deck_performance_games
      WHERE result->>'$.status'='finished'
      AND (result->>'$.matchId'=? OR result->>'$.seed'=?) LIMIT 1`,
        )
        .get(x.matchId, x.seed),
      "lab_already_measured",
    );
  }
}

export function guardRetries(j, numbers) {
  if (!numbers.length) return;
  const db =
    root === primary && !testDir
      ? new DatabaseSync(
          join(primary, "data/local/ai-selfplay-evidence.sqlite"),
          { readOnly: true, timeout: 10000 },
        )
      : null;
  try {
    for (const n of numbers) checkRetry(j, n, db);
  } finally {
    db?.close();
  }
}

export function control(j, cmd, args = {}) {
  const { db, p } = j;
  return tx(db, () => {
    check(
      j.queueDb
        .prepare(
          "select 1 from jobs where id=? and dir=? and hash=? and package=?",
        )
        .get(j.id, j.dir, j.hash, j.package),
      "lab_job_changed",
    );
    const { state, stage: i } = run(j);
    const set = (s) => db.prepare("update run set state=?,error=null").run(s);
    if (cmd === "pause" && ["running", "queued"].includes(state))
      set(state === "queued" ? "paused" : "pausing");
    else if (
      cmd === "stop" &&
      ["running", "queued", "pausing", "paused", "stage", "review"].includes(
        state,
      )
    )
      set("stopping");
    else if (cmd === "resume" && ["paused", "blocked"].includes(state))
      set("queued");
    else if (
      cmd === "advance" &&
      state === "stage" &&
      p.cfg.stages[i + 1] !== undefined &&
      String(p.cfg.stages[i + 1]) === args.to
    ) {
      db.exec("update run set stage=stage+1,state='queued',error=null");
    } else if (
      cmd === "retry" &&
      ["review", "blocked"].includes(state) &&
      args.case
    ) {
      const failed = db
        .prepare("SELECT n FROM cases WHERE name=? AND state='failed'")
        .get(args.case);
      check(failed, "lab_not_failed");
      guardRetries(j, [failed.n]);
      const r = db
        .prepare(
          "update cases set state='open' where name=? and state='failed'",
        )
        .run(args.case);
      check(r.changes === 1, "lab_not_failed");
      set("queued");
    } else throw Error("lab_invalid_transition");
    return status(j);
  });
}
export function origin(p) {
  return {
    source: "simulation",
    purpose: p.cfg.purpose,
    revision: p.cfg.revision,
    buildNumber: p.buildNumber,
  };
}
function stamp({ players, turns, ...result }) {
  return digest([result, players, turns]);
}
function validateGame(p, x, g, archived = false) {
  check(
    g &&
      g.seed === x.seed &&
      g.matchId === x.matchId &&
      g.version === p.measurementVersion &&
      g.format === p.cfg.rulesFormatId &&
      g.target === p.cfg.agendaPointsToWin &&
      g.rules === p.baseline.rulesVersion &&
      g.traceRules === p.trace &&
      g.engine === p.baseline.engineSchemaVersion &&
      g.ai === p.baseline.aiControllerSchemaVersion,
    "lab_match_binding",
  );
  for (const side of sides) {
    const { snapshot: s, listHash } =
        p.decks[side][side === "runner" ? x.r : x.c],
      a = g.players[side];
    check(
      a.deckId === s.sourceDeckId &&
        a.hash === s.deckHash &&
        a.deckVersion === s.deckVersion &&
        a.snapshot === s.deckSnapshotId &&
        a.listHash === listHash &&
        a.controller === "ai" &&
        a.profile === p.profiles[side] &&
        a.difficulty === p.cfg[side + "Difficulty"],
      "lab_deck_binding",
    );
  }
  check(
    g.status === "finished" &&
      (g.replayOk === true ||
        (p.cfg.purpose === "selfplay" && g.replayOk === null)) &&
      sides.includes(g.winner) &&
      g.reason &&
      g.finalHash &&
      (archived ? Array.isArray(g.pauses) : Array.isArray(g.turns)),
    "lab_result",
  );
}
export function verify(p, x, m) {
  check(m.measurements?.length === 1, "lab_measurement_count");
  const g = m.measurements[0];
  validateGame(p, x, g);
  check(
    m.terminationKind === "game_result" &&
      m.replayOk === g.replayOk &&
      !m.replayErrors &&
      !m.errors &&
      !m.failures?.length &&
      g.winner === m.winner &&
      g.reason === m.gameEndReason &&
      g.finalHash === m.finalStateHash &&
      sides.every((s) => g.points[s] === m.finalAgendaPoints[s]),
    "lab_result_binding",
  );
  return g;
}
export function accept({ db, p, execution }, x, m) {
  const g = verify(p, x, m);
  check(
    storePerformance(
      db,
      g,
      execution
        ? {
            ...origin(p),
            revision: execution.revision,
            buildNumber: execution.buildNumber,
          }
        : origin(p),
      ["slim", "session"].includes(storageMode(db)) ? "job" : undefined,
    ),
    "lab_unexpected_duplicate",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS stalls(n INTEGER PRIMARY KEY, pauses TEXT NOT NULL)",
  );
  const pauses = intervals(g.turns);
  if (pauses.length)
    db.prepare("insert into stalls values(?,?)").run(
      x.n,
      JSON.stringify(pauses),
    );
  const rec = db
    .prepare(
      "select id from deck_performance_games where result->>'$.matchId'=?",
    )
    .get(x.matchId);
  check(
    db
      .prepare(
        "update cases set state='verified',game=?,checksum=? where n=? and state='running'",
      )
      .run(rec.id, stamp(g), x.n).changes === 1,
    "lab_case_conflict",
  );
}
// Verify membership against the immutable plan, including cases with no observation.
export function audit(j) {
  const { db, p } = j,
    limit = stage(j);
  check(p.measurementVersion === measurementVersion, "lab_measurement_version");
  const rows = db
    .prepare(
      `select c.*,g.sample,g.result,g.players,g.turns,g.metrics,g.revision,g.source,g.purpose,
        (select max(a.id) from attempts a where a.n=c.n) as attempt
        from cases c left join deck_performance_games g on c.game=g.id where c.block<=? order by c.n`,
    )
    .all(limit);
  check(rows.length === limit * p.size, "lab_case_count");
  const games = [];
  const builds = attemptBuilds(j);
  const registeredBuild =
    builds.size &&
    db.prepare(
      "SELECT build_number FROM deck_performance_builds WHERE revision=?",
    );
  const mode = storageMode(db),
    slim = mode === "slim" || mode === "session",
    archived = mode === "archived";
  if (archived)
    check(
      run(j).state === "completed" &&
        p.cfg.purpose !== "diagnostic" &&
        limit === p.cfg.stages.at(-1),
      "lab_archive_state",
    );
  for (let n = 0; n < rows.length; n++) {
    const row = rows[n],
      x = slot(p, n);
    check(
      row.n === n && row.name === x.key && row.block === x.b,
      "lab_case_binding",
    );
    if (row.state !== "verified") {
      check(!archived, "lab_archive_state");
      check(
        !row.game && ["failed", "running", "open"].includes(row.state),
        "lab_unbound_case",
      );
      continue;
    }
    const build = builds.get(row.attempt);
    if (mode === "session" || (archived && builds.size))
      check(build, "lab_attempt_build_missing");
    if (build)
      check(
        registeredBuild.get(build.revision)?.build_number === build.buildNumber,
        "lab_attempt_build_changed",
      );
    check(
      row.result &&
        row.source === "simulation" &&
        row.purpose === p.cfg.purpose &&
        row.revision === (build ? build.revision : p.cfg.revision),
      "lab_missing_result",
    );
    const g = {
      ...JSON.parse(row.result),
      players: JSON.parse(row.players),
    };
    let metrics;
    // A series can still have open cases after earlier games were imported.
    const receipt =
      archived || mode === "session" ? JSON.parse(row.turns) : null;
    const compact = archived || receipt?.storage === "lab-archive-1";
    if (compact) {
      metrics = JSON.parse(row.metrics);
      check(
        receipt?.storage === "lab-archive-1" &&
          receipt.binding ===
            archiveBinding(j, row, g, metrics, receipt.pauses),
        "lab_measurement_changed",
      );
      g.pauses = receipt.pauses;
    } else {
      g.turns = readPerformanceTurns(row.turns);
      metrics = Object.fromEntries(sides.map((s) => [s, deckMetrics(g, s)]));
      check(
        stamp(g) === row.checksum && JSON.stringify(metrics) === row.metrics,
        "lab_measurement_changed",
      );
    }
    validateGame(p, x, g, compact);
    games.push({
      x,
      revision: row.revision,
      buildNumber: build ? build.buildNumber : p.buildNumber,
      g,
      metrics,
      slim,
      game: row.game,
      checksum: row.checksum,
      sample: row.sample,
    });
  }
  check(
    db.prepare("select count(*) n from deck_performance_games").get().n ===
      games.length,
    "lab_unassigned_game",
  );
  return games;
}
export function archiveBinding(j, row, result, metrics, pauses) {
  return digest([
    j.hash,
    j.package,
    row.game,
    row.sample,
    row.checksum,
    result,
    metrics,
    pauses,
  ]);
}

export function adopt(j, dest, through) {
  check(storageMode(j.db) !== "archived", "lab_already_archived");
  check(
    Number.isSafeInteger(through) &&
      through >= 1 &&
      through <= stage(j) &&
      j.p.cfg.purpose !== "diagnostic",
    "lab_adoption_range",
  );
  const selected = audit(j).filter((row) => row.x.b <= through);
  check(!selected.some(({ g }) => g.pauses), "lab_already_archived");
  check(selected.length === j.p.size * through, "lab_incomplete_blocks");
  return tx(dest, () =>
    performanceBatch(dest, (append) =>
      appendVerified(dest, append, j.p, selected),
    ),
  );
}

export function appendVerified(dest, append, p, selected) {
  let inserted = 0;
  const lookup = dest.prepare(
    "select result,players from deck_performance_games where source='simulation' and revision=? and result->>'$.matchId'=?",
  );
  for (const { g, slim, revision, buildNumber } of selected) {
    check(!g.pauses, "lab_already_archived");
    for (const row of lookup.all(revision, g.matchId)) {
      const other = JSON.parse(row.result);
      const players = JSON.parse(row.players);
      const same = sides.every((s) =>
        ["listHash", "controller", "difficulty", "profile"].every(
          (k) => players[s][k] === g.players[s][k],
        ),
      );
      if (
        same &&
        ["version", "format", "target", "rules", "traceRules", "seed"].every(
          (k) => other[k] === g[k],
        ) &&
        other.status === "finished"
      )
        check(other.finalHash === g.finalHash, "lab_hash_conflict");
    }
    if (
      append(
        g,
        { ...origin(p), revision, buildNumber },
        slim ? "registry" : undefined,
      )
    )
      inserted++;
  }
  return { inserted, alreadyPresent: selected.length - inserted };
}
