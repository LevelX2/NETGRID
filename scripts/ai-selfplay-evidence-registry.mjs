#!/usr/bin/env node
import {
  closeSync,
  mkdtempSync,
  openSync,
  readFileSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { workDirectories } from "./netgrid-work.mjs";
import {
  allocateRegistryId,
  listRegistryIdAllocations,
  backupEvidenceRegistry,
  completeJob,
  jobPerformanceAudit,
  correctCasePairing,
  getStoredReport,
  getReportingSeries,
  importLegacyArtifacts,
  importPairingBundle,
  openEvidenceRegistry,
  recordReport,
  registerJob,
  registerReportingSeries,
  registryCheck,
  registryStatus,
  resolveDefaultEvidenceDatabasePath,
  writeEvidenceSnapshot,
} from "./lib/ai-selfplay-evidence-registry.mjs";

function options(args) {
  const result = { _: [] };
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--") continue;
    if (!value.startsWith("--")) {
      result._.push(value);
      continue;
    }
    const key = value.slice(2);
    const next = args[index + 1];
    if (!next || next.startsWith("--")) result[key] = true;
    else {
      result[key] = next;
      index += 1;
    }
  }
  return result;
}

function required(opts, key) {
  if (typeof opts[key] !== "string" || opts[key].length === 0) {
    throw new Error(`--${key} is required`);
  }
  return opts[key];
}

function descriptorSink(descriptor) {
  return (chunk) => {
    const bytes = Buffer.from(chunk, "utf8");
    let offset = 0;
    while (offset < bytes.length) {
      const written = writeSync(
        descriptor,
        bytes,
        offset,
        bytes.length - offset,
      );
      if (written === 0) throw new Error("JSON export sink made no progress");
      offset += written;
    }
  };
}

function help() {
  return `NETGRID AI selfplay evidence registry

Usage:
  node scripts/ai-selfplay-evidence-registry.mjs init [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs status [--db PATH] [--json]
  node scripts/ai-selfplay-evidence-registry.mjs register-job --job-id ID [--match-db PATH] [--worktree PATH] [--branch NAME] [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs register-series --series-id ID --recipient ADDRESS --interval COUNT [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs check-performance --job-id ID [--match-db PATH] [--revision COMMIT] [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs complete-job --job-id ID [--match-db PATH] [--revision COMMIT] [--status completed|abandoned] [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs allocate --kind pairing|case --job-id ID [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs allocations --kind pairing|case --job-id ID [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs upsert --input pairing.json [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs correct-case-pairing --job-id ID --case-id ID --pairing-id ID --expected-case-fingerprint SHA256 --reason TEXT [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs record-report --input report.json [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs register-reporting-series --input series.json [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs get-reporting-series --series-id ID [--output FILE] [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs backup [--output FILE] [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs import-legacy --reviews-dir DIR --matrix FILE [--reporting-state FILE] [--reports-dir DIR] [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs export [--pairings 031,032] [--output FILE] [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs export-report --report-id ID|latest --output FILE [--db PATH]
  node scripts/ai-selfplay-evidence-registry.mjs check [--legacy] [--json] [--db PATH]

The default database is the primary checkout's ignored
data/local/ai-selfplay-evidence.sqlite. Override it with --db or
NETGRID_SELFPLAY_EVIDENCE_DB.`;
}

const opts = options(process.argv.slice(2));
const command = opts._[0];
if (!command || command === "help" || opts.help) {
  console.log(help());
  process.exit(0);
}

const databasePath = resolve(opts.db || resolveDefaultEvidenceDatabasePath());
// A missing source must never create a new, empty registry during backup.
const db =
  command === "backup"
    ? new DatabaseSync(databasePath, { readOnly: true })
    : openEvidenceRegistry(databasePath).db;
try {
  if (command === "init") {
    console.log(
      JSON.stringify({ databasePath, ...registryStatus(db) }, null, 2),
    );
  } else if (command === "status") {
    const status = { databasePath, ...registryStatus(db) };
    console.log(
      opts.json
        ? JSON.stringify(status, null, 2)
        : Object.entries(status)
            .map(([key, value]) => `${key}: ${value}`)
            .join("\n"),
    );
  } else if (command === "register-job") {
    registerJob(db, {
      jobId: required(opts, "job-id"),
      worktreePath: opts.worktree,
      branchName: opts.branch,
    });
    if (opts["match-db"])
      db.prepare(
        `INSERT INTO job_performance_sources(job_id,match_path)
      VALUES(?,?) ON CONFLICT(job_id) DO UPDATE SET match_path=excluded.match_path`,
      ).run(opts["job-id"], resolve(required(opts, "match-db")));
    console.log(JSON.stringify({ registered: opts["job-id"], databasePath }));
  } else if (command === "register-series") {
    const series = registerReportingSeries(db, {
      id: required(opts, "series-id"),
      recipient: required(opts, "recipient"),
      interval: Number(required(opts, "interval")),
    });
    console.log(JSON.stringify({ registeredSeries: series.id, databasePath }));
  } else if (command === "complete-job" || command === "check-performance") {
    const jobId = required(opts, "job-id");
    if (!db.prepare("SELECT job_id FROM jobs WHERE job_id=?").get(jobId))
      throw Error("performance_job_unknown");
    const registered = db
      .prepare("SELECT match_path FROM job_performance_sources WHERE job_id=?")
      .get(jobId)?.match_path;
    const source = opts["match-db"]
      ? resolve(required(opts, "match-db"))
      : registered;
    if (registered && source !== registered)
      throw Error("performance_job_source_mismatch");
    let recovery;
    if (
      source &&
      (command === "check-performance" || opts.status !== "abandoned")
    ) {
      const { tsImport } = await import("tsx/esm/api");
      const { recoverPerformance } = await tsImport(
        "./lib/deck-performance-jobs.mts",
        import.meta.url,
      );
      recovery = recoverPerformance(source, databasePath, opts.revision);
    }
    const audit =
      command === "complete-job"
        ? completeJob(db, { jobId, status: opts.status ?? "completed" })
        : jobPerformanceAudit(db, jobId);
    if (command === "check-performance" && audit.problems.length)
      process.exitCode = 1;
    console.log(
      JSON.stringify({
        ...(command === "complete-job"
          ? { completed: jobId, status: opts.status ?? "completed" }
          : { checked: jobId }),
        audit,
        recovery,
        databasePath,
      }),
    );
  } else if (command === "allocations") {
    console.log(
      JSON.stringify({
        allocations: listRegistryIdAllocations(
          db,
          required(opts, "kind"),
          required(opts, "job-id"),
        ),
      }),
    );
  } else if (command === "allocate") {
    const id = allocateRegistryId(
      db,
      required(opts, "kind"),
      required(opts, "job-id"),
    );
    console.log(JSON.stringify({ kind: opts.kind, id, databasePath }));
  } else if (command === "correct-case-pairing") {
    const corrected = correctCasePairing(db, {
      jobId: required(opts, "job-id"),
      caseId: required(opts, "case-id"),
      pairingId: required(opts, "pairing-id"),
      expectedCaseFingerprint: required(opts, "expected-case-fingerprint"),
      reason: required(opts, "reason"),
    });
    console.log(JSON.stringify({ databasePath, ...corrected }));
  } else if (command === "upsert") {
    const inputPath = resolve(required(opts, "input"));
    const pairingId = importPairingBundle(
      db,
      JSON.parse(readFileSync(inputPath, "utf8")),
    );
    console.log(
      JSON.stringify(
        { pairingId, databasePath, status: registryStatus(db) },
        null,
        2,
      ),
    );
  } else if (command === "register-reporting-series") {
    const inputPath = resolve(required(opts, "input"));
    console.log(
      JSON.stringify(
        registerReportingSeries(
          db,
          JSON.parse(readFileSync(inputPath, "utf8")),
        ),
        null,
        2,
      ),
    );
  } else if (command === "get-reporting-series") {
    const series = getReportingSeries(db, required(opts, "series-id"));
    const content = `${JSON.stringify(series, null, 2)}\n`;
    if (opts.output) {
      const outputPath = resolve(opts.output);
      writeFileSync(outputPath, content, "utf8");
      console.log(JSON.stringify({ seriesId: series.id, outputPath }));
    } else console.log(content);
  } else if (command === "record-report") {
    const inputPath = resolve(required(opts, "input"));
    const input = JSON.parse(readFileSync(inputPath, "utf8"));
    if (input.htmlPath && !input.htmlBody) {
      input.htmlBody = readFileSync(resolve(input.htmlPath), "utf8");
      input.outputPath ??= resolve(input.htmlPath);
    }
    const reportId = recordReport(db, input);
    console.log(
      JSON.stringify(
        { reportId, databasePath, status: registryStatus(db) },
        null,
        2,
      ),
    );
  } else if (command === "backup") {
    if (
      !db
        .prepare("SELECT value FROM registry_meta WHERE key = 'schema_version'")
        .get()
    ) {
      throw new Error("NETGRID_EVIDENCE_SCHEMA_MISSING");
    }
    let target;
    if (opts.output !== undefined) {
      target = resolve(required(opts, "output"));
    } else {
      const { aiEvidence } = workDirectories().backups;
      const prefix = "registry-" + new Date().toISOString().slice(0, 10) + "-";
      target = resolve(
        mkdtempSync(resolve(aiEvidence, prefix)),
        "evidence.sqlite",
      );
    }
    if (target === databasePath)
      throw new Error("NETGRID_EVIDENCE_BACKUP_IS_SOURCE");
    const outputPath = await backupEvidenceRegistry(db, target);
    const copy = new DatabaseSync(outputPath, { readOnly: true });
    try {
      const checks = copy.prepare("PRAGMA quick_check").all();
      if (
        checks.length !== 1 ||
        checks[0].quick_check !== "ok" ||
        copy.prepare("PRAGMA foreign_key_check").get()
      ) {
        throw new Error("NETGRID_EVIDENCE_BACKUP_INVALID " + outputPath);
      }
    } finally {
      copy.close();
    }
    console.log(JSON.stringify({ databasePath, outputPath }));
  } else if (command === "import-legacy") {
    const result = importLegacyArtifacts(db, {
      reviewsDir: resolve(required(opts, "reviews-dir")),
      matrixPath: resolve(required(opts, "matrix")),
      reportingStatePath: opts["reporting-state"]
        ? resolve(opts["reporting-state"])
        : null,
      reportsDir: opts["reports-dir"] ? resolve(opts["reports-dir"]) : null,
    });
    console.log(
      JSON.stringify(
        { databasePath, imported: result, status: registryStatus(db) },
        null,
        2,
      ),
    );
  } else if (command === "export") {
    const pairingIds =
      typeof opts.pairings === "string"
        ? opts.pairings
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean)
        : [];
    const outputPath = opts.output ? resolve(opts.output) : undefined;
    const descriptor = outputPath
      ? openSync(outputPath, "w")
      : process.stdout.fd;
    db.exec("BEGIN");
    try {
      writeEvidenceSnapshot(db, pairingIds, descriptorSink(descriptor));
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    } finally {
      if (outputPath) closeSync(descriptor);
    }
    if (outputPath) {
      console.log(JSON.stringify({ databasePath, outputPath, pairingIds }));
    }
  } else if (command === "export-report") {
    const report = getStoredReport(db, required(opts, "report-id"));
    const outputPath = resolve(required(opts, "output"));
    writeFileSync(outputPath, report.html_body, "utf8");
    console.log(
      JSON.stringify({
        databasePath,
        reportId: report.report_id,
        status: report.status,
        outputPath,
        coveredPairingIds: report.covered_pairing_ids_json,
      }),
    );
  } else if (command === "check") {
    const check = registryCheck(db, {
      verifyLegacySources: Boolean(opts.legacy),
    });
    console.log(
      opts.json
        ? JSON.stringify({ databasePath, ...check }, null, 2)
        : Object.entries({ databasePath, ...check })
            .map(
              ([key, value]) =>
                `${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`,
            )
            .join("\n"),
    );
    if (!check.ok) process.exitCode = 1;
  } else {
    throw new Error(`Unknown command: ${command}`);
  }
} finally {
  db.close();
}
