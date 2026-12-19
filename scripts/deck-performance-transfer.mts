import {
  initializePerformanceSummaries,
  setBuildExcluded,
  updatePerformanceSummaries,
} from "../packages/ai/src/deck-performance-local.ts";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import {
  exportPerformance,
  importPerformance,
  performanceCursor,
} from "../packages/ai/src/deck-performance-transfer.ts";
import {
  openEvidenceRegistry,
  resolveDefaultEvidenceDatabasePath,
} from "./lib/ai-selfplay-evidence-registry.mjs";

export function vpsArguments(
  host: string,
  program: string,
  source: string,
  after: string | null,
) {
  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(host) ||
    ![program, source].every(
      (p) => /^\/[A-Za-z0-9_./-]+$/.test(p) && !p.split("/").includes(".."),
    ) ||
    !program.endsWith("/deck-export.mjs") ||
    !source.endsWith("/deck-performance.sqlite") ||
    (after !== null && !/^[a-f0-9]{64}$/.test(after))
  )
    throw Error("performance_vps_arguments");
  return [
    "-o",
    "BatchMode=yes",
    "-o",
    "StrictHostKeyChecking=yes",
    "-o",
    "ConnectTimeout=15",
    "-T",
    "--",
    host,
    "node",
    program,
    source,
    ...(after ? [after] : []),
  ];
}

export function pull(
  db: DatabaseSync,
  stream: string,
  fetchPage: (after: string | null) => unknown,
) {
  let total = 0,
    inserted = 0;
  try {
    for (;;) {
      const after = performanceCursor(db, stream);
      const page = fetchPage(after);
      const result = importPerformance(db, page, "vps", stream, true);
      total += result.count;
      inserted += result.inserted;
      if (!result.more)
        return { total, inserted, alreadyPresent: total - inserted };
    }
  } catch (error) {
    // Committed pages retain their cursor even when the network fails.
    if (total) updatePerformanceSummaries(db);
    throw error;
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--") args.shift();
  const { values: v, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      db: { type: "string" },
      out: { type: "string" },
      input: { type: "string" },
      source: { type: "string" },
      host: { type: "string" },
      program: { type: "string" },
      expected: { type: "string" },
      daily: { type: "boolean" },
      revision: { type: "string" },
    },
  });
  const [command] = positionals;
  if (positionals.length !== 1 || !command)
    throw Error("performance_command_required");
  function required(key: keyof typeof v) {
    const value = v[key];
    if (typeof value !== "string" || !value.trim())
      throw Error("performance_missing_" + key);
    return value;
  }
  const destination = () =>
    resolve(v.db ?? resolveDefaultEvidenceDatabasePath());
  if (command === "exclude-build" || command === "include-build") {
    const revision = required("revision");
    const excluded = command === "exclude-build";
    if (!existsSync(destination())) throw Error("performance_database_missing");
    const db = new DatabaseSync(destination());
    try {
      db.exec("PRAGMA busy_timeout=15000");
      console.log(
        JSON.stringify({
          revision,
          excluded,
          changed: setBuildExcluded(db, revision, excluded),
        }),
      );
    } finally {
      db.close();
    }
    return;
  }
  if (command === "refresh-summaries") {
    console.log(
      JSON.stringify({
        updated: initializePerformanceSummaries(destination()),
      }),
    );
    return;
  }
  if (command === "recover") {
    const { recoverPerformance } =
      await import("./lib/deck-performance-jobs.mts");
    console.log(
      JSON.stringify(
        recoverPerformance(required("source"), destination(), v.revision),
      ),
    );
    return;
  }
  if (command === "export-dot") {
    const input = resolve(required("source"));
    const db = new DatabaseSync(input, { readOnly: true });
    try {
      db.exec("PRAGMA query_only=ON; BEGIN");
      const batch = exportPerformance(db, "dot", null, 1000);
      if (
        !batch.count ||
        batch.more ||
        batch.count !== Number(required("expected"))
      )
        throw Error("performance_dot_count");
      writeFileSync(required("out"), JSON.stringify(batch) + "\n", {
        flag: "wx",
        mode: 0o600,
      });
      console.log(JSON.stringify({ count: batch.count, digest: batch.digest }));
    } finally {
      db.close();
    }
    return;
  }
  if (command === "import-dot") {
    const batch = JSON.parse(readFileSync(required("input"), "utf8"));
    if (
      batch?.after !== null ||
      batch?.more !== false ||
      !batch?.count ||
      batch.count !== Number(required("expected"))
    )
      throw Error("performance_dot_count");
    const { db } = openEvidenceRegistry(destination());
    try {
      console.log(JSON.stringify(importPerformance(db, batch, "dot")));
    } finally {
      db.close();
    }
    return;
  }
  if (command !== "pull-vps") throw Error("performance_unknown_command");
  const host = required("host"),
    program = required("program"),
    source = required("source");
  vpsArguments(host, program, source, null);
  const target = destination();
  do {
    const { db } = openEvidenceRegistry(target);
    try {
      const result = pull(db, host + ":" + source, (after) => {
        const text = execFileSync(
          "ssh",
          vpsArguments(host, program, source, after),
          {
            windowsHide: true,
            encoding: "utf8",
            timeout: 120000,
            maxBuffer: 64 * 1024 * 1024,
            stdio: ["ignore", "pipe", "pipe"],
          },
        );
        return JSON.parse(text);
      });
      console.log(
        JSON.stringify({ date: new Date().toISOString(), ...result }),
      );
    } catch (error) {
      if (!v.daily) throw error;
      console.error(
        JSON.stringify({
          date: new Date().toISOString(),
          error: "performance_pull_failed",
        }),
      );
    } finally {
      db.close();
    }
    if (v.daily) await delay(86400000);
  } while (v.daily);
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  main().catch((e) => {
    const message = e instanceof Error ? e.message : "";
    console.error(
      message.startsWith("performance_")
        ? message
        : "performance_transfer_failed",
    );
    process.exitCode = 1;
  });
