import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import {
  createReadStream,
  mkdirSync,
  readFileSync,
  writeFileSync,
  lstatSync,
  realpathSync,
  unlinkSync,
} from "node:fs";
import { setPriority, constants } from "node:os";
import { check, digest } from "./plan.mjs";
import {
  reports,
  home,
  audit,
  now,
  tx,
  storageMode,
  hasAttemptBuilds,
} from "./store.mjs";
import { triage, thresholds } from "./stalls.mjs";
import { capture } from "./trace.mjs";
import { caseFiles, overview } from "./diagnostic-report.mjs";

const codes = [
  "defect",
  "planning",
  "evaluation",
  "card",
  "deck",
  "opponent",
  "strategy",
  "measurement",
  "unclear",
];
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const save = (file, v) =>
  writeFileSync(file, JSON.stringify(v, null, 2), { flag: "wx" });
function evidencePath(j, folder) {
  check(
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(folder),
    "lab_diagnostic_folder",
  );
  const path = join(j.dir, "diagnostics", folder);
  return {
    path,
    trace: join(path, "trace.jsonl.gz"),
    summary: join(path, "evidence.json"),
  };
}
function loadEvidence(j, row) {
  const files = evidencePath(j, row.folder);
  const record = read(files.summary);
  check(
    digest(record) === row.hash &&
      record.case === row.name &&
      record.planHash === j.hash &&
      record.simulator === j.package,
    "lab_evidence_changed",
  );
  return { files, record };
}
async function checkTrace(files, record) {
  check(lstatSync(files.trace).isFile(), "lab_trace_path");
  const h = createHash("sha256");
  for await (const part of createReadStream(files.trace)) h.update(part);
  check(h.digest("hex") === record.sha256, "lab_trace_changed");
}

export function selectWork(scan, records, options) {
  const done = new Set(
    records
      .filter((r) => r.state !== "failed" || !options.case)
      .map((r) => r.name),
  );
  const signature = (a) => a.pairing + "/" + a.pauses[0].side;
  const seen = new Set(
    scan.candidates.filter((a) => done.has(a.case)).map(signature),
  );
  const pool = scan.candidates.filter((a) => !done.has(a.case));
  if (options.case) {
    check(
      !options.limit && !done.has(options.case),
      "lab_case_already_attempted",
    );
    const item = pool.find((a) => a.case === options.case);
    check(item, "lab_not_a_candidate");
    return [item];
  }
  const limit = Number(options.limit);
  check(Number.isSafeInteger(limit) && limit > 0, "lab_diagnostic_limit");
  const work = [];
  for (const a of pool) {
    if (a.pauses[0].length < scan.thresholds.debug || seen.has(signature(a)))
      continue;
    seen.add(signature(a));
    work.push(a);
    if (work.length === limit) break;
  }
  return work;
}

function prepare(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS investigations(
 name TEXT PRIMARY KEY, folder TEXT UNIQUE NOT NULL, state TEXT NOT NULL, hash TEXT,
 error TEXT, updated TEXT NOT NULL, finding TEXT, findingHash TEXT)`);
}

async function investigate(j, db, a, game, dir, play) {
  const folder = randomUUID(),
    files = evidencePath(j, folder);
  mkdirSync(files.path, { recursive: true });
  db.prepare(
    "insert into investigations(name,folder,state,updated) values(?,?,'capturing',?) on conflict(name) do update set folder=excluded.folder,state='capturing',error=null,updated=excluded.updated where investigations.state='failed'",
  ).run(a.case, folder, now());
  try {
    const trace = await play(j, game, files.trace);
    const record = {
      ...a,
      job: j.id,
      revision: j.p.cfg.revision,
      planHash: j.hash,
      simulator: j.package,
      seed: game.x.seed,
      matchId: game.x.matchId,
      finalHash: game.g.finalHash,
      measurement: digest(game.g),
      ...trace,
    };
    save(files.summary, record);
    const hash = digest(record);
    check(digest(read(files.summary)) === hash, "lab_evidence_write");
    await checkTrace(files, record);
    const result = caseFiles(dir, record, files);
    db.prepare(
      "update investigations set state='verified',hash=?,updated=? where name=?",
    ).run(hash, now(), a.case);
    return {
      case: a.case,
      actions: trace.actions,
      debugged: trace.debugged,
      bytes: trace.bytes,
      finalHash: record.finalHash,
      ...result,
    };
  } catch (e) {
    const code = /^lab_[a-z0-9_]+$/.test(e?.message)
      ? e.message
      : (e.code ?? "lab_diagnostic_failed");
    db.prepare(
      "update investigations set state='failed',error=?,updated=? where name=?",
    ).run(code, now(), a.case);
    throw e;
  }
}
function finding(db, row, entry) {
  check(
    row?.state === "verified" || row?.state === "open",
    "lab_no_verified_diagnosis",
  );
  check(
    entry &&
      codes.includes(entry.code) &&
      typeof entry.note === "string" &&
      entry.note.trim() &&
      entry.case === row.name &&
      entry.sha256 === row.traceHash &&
      typeof entry.closed === "boolean" &&
      !(entry.closed && entry.code === "unclear"),
    "lab_finding_invalid",
  );
  const value = {
    case: row.name,
    sha256: entry.sha256,
    code: entry.code,
    note: entry.note,
    closed: entry.closed,
    at: now(),
  };
  db.prepare(
    "update investigations set state=?,finding=?,findingHash=?,updated=? where name=?",
  ).run(
    value.closed ? "reviewed" : "open",
    JSON.stringify(value),
    digest(value),
    value.at,
    row.name,
  );
}

async function cleanup(j, db, rows, games, expect) {
  const eligible = [];
  check(
    j.p.node === process.version &&
      digest(readFileSync(join(j.dir, "game.mjs"))) === j.package,
    "lab_runtime_changed",
  );
  for (const row of rows.filter((r) => r.state === "reviewed")) {
    const { files, record } = loadEvidence(j, row);
    const game = games.find((g) => g.x.key === row.name);
    check(
      game && digest(game.g) === record.measurement,
      "lab_measurement_changed",
    );
    const report = JSON.parse(row.finding);
    check(
      report.closed &&
        report.sha256 === record.sha256 &&
        digest(report) === row.findingHash,
      "lab_finding_changed",
    );
    check(
      realpathSync(files.path) ===
        join(realpathSync(j.dir), "diagnostics", row.folder),
      "lab_trace_path",
    );
    await checkTrace(files, record);
    eligible.push({
      case: row.name,
      file: files.trace,
      bytes: record.bytes,
      sha256: record.sha256,
      findingHash: row.findingHash,
    });
  }
  const fingerprint = digest([j.hash, eligible]);
  if (!expect) return { eligible, fingerprint };
  check(eligible.length && fingerprint === expect, "lab_cleanup_changed");
  for (const item of eligible) {
    db.prepare("update investigations set state='cleaning' where name=?").run(
      item.case,
    );
    unlinkSync(item.file);
    db.prepare(
      "update investigations set state='cleaned',updated=? where name=?",
    ).run(now(), item.case);
  }
  return { cleaned: eligible.map((x) => x.case) };
}

export async function diagnostics(j, cmd, v = {}, play = capture) {
  // A separate lease serializes all diagnostic writers without holding a
  // transaction on the game database for the duration of a simulation.
  const lock = new DatabaseSync(join(home, "diagnostic-lock.sqlite"));
  let db;
  try {
    try {
      lock.exec("BEGIN IMMEDIATE");
    } catch (e) {
      if (e.errcode === 5) throw Error("lab_diagnostics_busy");
      throw e;
    }
    const games = tx(j.db, () => audit(j));
    if (cmd !== "scan")
      check(
        storageMode(j.db) !== "session" && !hasAttemptBuilds(j.db),
        "lab_diagnostic_requires_pinned_job",
      );
    check(
      cmd === "scan" || !games.some(({ g }) => g.pauses),
      "lab_already_archived",
    );
    const options = v.input ? read(v.input) : undefined;
    const scan = triage(games, thresholds(cmd === "finding" ? {} : options));
    const dir = join(reports, j.id, "Diagnosen");
    mkdirSync(dir, { recursive: true });
    // A read-only scan must not create a diagnostic hold on a regular series.
    if (cmd === "scan" && ["session", "archived"].includes(storageMode(j.db))) {
      return {
        id: j.id,
        games: scan.games,
        counts: scan.counts,
        created: [],
        ...overview(dir, j, scan, []),
      };
    }
    db = new DatabaseSync(join(j.dir, "diagnostics.sqlite"));
    prepare(db);
    db.exec(
      "update investigations set state='failed',error='lab_interrupted' where state='capturing'",
    );
    const rows = () =>
      db.prepare("select * from investigations order by name").all();
    const prior = rows();
    if (cmd === "cleanup-plan" || cmd === "cleanup") {
      check(
        cmd === "cleanup" ? !!v.expect : v.expect === undefined,
        "lab_cleanup_arguments",
      );
      return await cleanup(j, db, prior, games, v.expect);
    }
    if (cmd === "finding") {
      const row = prior.find((r) => r.name === v.case);
      check(row?.hash, "lab_no_verified_diagnosis");
      const { record, files } = loadEvidence(j, row);
      await checkTrace(files, record);
      finding(db, { ...row, traceHash: record.sha256 }, options);
    }
    const created = [];
    if (cmd === "diagnose") {
      const work = selectWork(scan, prior, v);
      setPriority(0, constants.priority.PRIORITY_BELOW_NORMAL);
      for (const a of work) {
        const game = games.find((g) => g.x.key === a.case);
        created.push(await investigate(j, db, a, game, dir, play));
      }
    }
    const result = overview(dir, j, scan, rows());
    return {
      id: j.id,
      games: scan.games,
      counts: scan.counts,
      created,
      ...result,
    };
  } finally {
    db?.close();
    lock.close();
  }
}
