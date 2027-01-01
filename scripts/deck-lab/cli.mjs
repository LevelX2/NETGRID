import { fork, spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { readFileSync, existsSync, statfsSync } from "node:fs";
import { join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { workDirectories } from "../netgrid-work.mjs";
import { root, primary, plan, digest, bundle, check } from "./plan.mjs";
import {
  job,
  queue,
  enqueue,
  status,
  control,
  adopt,
  tx,
  audit,
  home,
} from "./store.mjs";
import { report, collect, compare } from "./report.mjs";
import { drain, inspectFailures, dispatcherActive } from "./dispatch.mjs";

function preview(p) {
  const dir =
    process.env.NETGRID_LAB_TEST_DIR ?? workDirectories().jobs.Selfplay;
  const volume = statfsSync(existsSync(dir) ? dir : root);
  const freeMiB = Math.floor((volume.bavail * volume.bsize) / 1048576);
  const index = join(home, "index.sqlite");
  const sameSeedSet = [];
  if (existsSync(index)) {
    const q = new DatabaseSync(index, { readOnly: true });
    try {
      for (const row of q.prepare("select id,dir,hash from jobs").all()) {
        const old = JSON.parse(
          readFileSync(join(row.dir, "plan.json"), "utf8"),
        );
        check(digest(old) === row.hash, "lab_plan_changed");
        if (old.cfg.seedSet === p.cfg.seedSet) sameSeedSet.push(row.id);
      }
    } finally {
      q.close();
    }
  }
  return { dir, freeMiB, sameSeedSet };
}
function pinned(j, through) {
  return (
    j.p.cfg.purpose !== "diagnostic" &&
    audit(j).filter((row) => row.x.b <= through).length === through * j.p.size
  );
}
function ensureLogon() {
  check(
    process.platform === "win32" && root === primary,
    "lab_logon_primary_required",
  );
  const result = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-File",
      join(root, "scripts/deck-lab/install-logon.ps1"),
      "-Ensure",
    ],
    { windowsHide: true, stdio: "ignore" },
  );
  check(result.status === 0, "lab_logon_task_failed");
}
const file = fileURLToPath(import.meta.url);
function wake() {
  return new Promise((ok, no) => {
    const child = fork(file, ["drain"], {
      cwd: root,
      execArgv: ["--import", "tsx"],
      windowsHide: true,
      detached: true,
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    });
    const alarm = setTimeout(() => no(Error("lab_start_timeout")), 60000);
    child.once("error", (e) => {
      clearTimeout(alarm);
      no(e);
    });
    child.once("exit", () => {
      clearTimeout(alarm);
      no(Error("lab_start_failed"));
    });
    child.once("message", (m) => {
      clearTimeout(alarm);
      child.disconnect();
      child.unref();
      if (m.error) no(Error(m.error));
      else ok(m.dispatch);
    });
  });
}
function output(v) {
  process.stdout.write(JSON.stringify(v) + "\n");
}
const schema = {
  plan: ["input"],
  start: ["input", "expect"],
  scan: ["input"],
  diagnose: ["case", "limit", "input"],
  finding: ["case", "input"],
  "archive-plan": [],
  archive: ["expect"],
  "cleanup-plan": [],
  cleanup: ["expect"],
  list: [],
  sync: [],
  "release-data": [],
  drain: [],
  wake: [],
  status: [],
  collect: ["limit"],
  report: [],
  stop: [],
  pause: [],
  resume: [],
  advance: ["to"],
  retry: ["case"],
  compare: [],
  adopt: ["through"],
};
async function main() {
  const {
    values: v,
    positionals: [cmd, id, other, ...rest],
  } = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: "boolean" },
      input: { type: "string" },
      expect: { type: "string" },
      case: { type: "string" },
      to: { type: "string" },
      through: { type: "string" },
      limit: { type: "string" },
    },
  });
  check(
    Object.hasOwn(schema, cmd) &&
      !rest.length &&
      Object.keys(v).every((k) => k === "json" || schema[cmd].includes(k)) &&
      (cmd === "diagnose"
        ? Boolean(v.case) !== Boolean(v.limit)
        : cmd === "scan" ||
          cmd === "collect" ||
          schema[cmd].every((k) => v[k])),
    "lab_usage",
  );
  check(
    ["plan", "start", "list", "drain", "wake", "sync", "release-data"].includes(
      cmd,
    )
      ? id === undefined
      : !!id,
    "lab_id_required",
  );
  check(cmd === "compare" ? !!other : other === undefined, "lab_arguments");
  let p, bytes;
  if (cmd === "plan" || cmd === "start") {
    p = plan(JSON.parse(readFileSync(v.input, "utf8")));
    bytes = await bundle();
    const fingerprint = digest([p, digest(bytes)]);
    if (cmd === "plan") {
      return {
        id: p.cfg.id,
        revision: p.cfg.revision,
        build: p.buildNumber,
        fingerprint,
        ...preview(p),
        blockSize: p.size,
        targets: p.cfg.stages.map((t) => t * p.size),
        conditions: p.cfg,
        decks: Object.values(p.decks)
          .flat()
          .map(({ snapshot: s, listHash }) => ({
            id: s.sourceDeckId,
            version: s.deckVersion,
            listHash,
          })),
      };
    }
    check(fingerprint === v.expect, "lab_preview_changed");
    check(
      digest(p) === digest(plan(JSON.parse(readFileSync(v.input, "utf8")))),
      "lab_sources_changed",
    );
    if (p.cfg.resumeAtLogon && !process.env.NETGRID_LAB_TEST_DIR) ensureLogon();
  }
  const q = queue();
  try {
    if (cmd === "sync" || cmd === "release-data") {
      check(root === primary, "lab_sync_primary_required");
      const { synchronize } = await import("./sync.mjs");
      const ids = q
        .prepare("select id from jobs order by rowid")
        .all()
        .map((row) => row.id);
      return await synchronize(q, ids, { publish: cmd === "release-data" });
    }
    if (cmd === "drain") {
      let notified = false;
      await drain(q, (dispatch) => {
        if (!notified && process.connected) {
          process.send({ dispatch });
          notified = true;
        }
      });
      return { state: "idle" };
    }
    if (cmd === "wake") return { dispatcher: await wake() };
    if (cmd === "list")
      return q
        .prepare("select id from jobs order by rowid")
        .all()
        .map((row) => {
          const j = job(q, row.id);
          try {
            return status(j);
          } finally {
            j.db.close();
          }
        });
    const j = job(
      q,
      p
        ? enqueue(
            q,
            p,
            bytes,
            root === primary && !process.env.NETGRID_LAB_TEST_DIR,
          ).id
        : id,
    );
    try {
      if (
        ["scan", "diagnose", "finding", "cleanup-plan", "cleanup"].includes(cmd)
      ) {
        const { diagnostics } = await import("./diagnostics.mjs");
        return await diagnostics(j, cmd, v);
      }
      if (cmd === "archive-plan" || cmd === "archive") {
        check(root === primary, "lab_sync_primary_required");
        const { archiveCommand } = await import("./archive.mjs");
        return archiveCommand(j, v.expect);
      }
      if (cmd === "status")
        return {
          ...tx(j.db, () => status(j)),
          dispatcherActive: dispatcherActive(),
        };
      if (cmd === "report") return tx(j.db, () => report(j));
      if (cmd === "collect") {
        if (v.limit !== undefined)
          check(
            Number.isSafeInteger(Number(v.limit)) && Number(v.limit) > 0,
            "lab_diagnostic_limit",
          );
        await inspectFailures(j);
        const result = collect(j);
        if (v.limit === undefined) return result;
        const { diagnostics } = await import("./diagnostics.mjs");
        return { ...result, diagnostics: await diagnostics(j, "diagnose", v) };
      }
      if (cmd === "compare") {
        const b = job(q, other);
        try {
          return compare(j, b);
        } finally {
          b.db.close();
        }
      }
      if (cmd === "adopt") {
        check(!process.env.NETGRID_LAB_TEST_DIR, "lab_test_no_central_access");
        check(
          ["completed", "stage", "review", "stopped"].includes(status(j).state),
          "lab_still_active",
        );
        const through = Number(v.through);
        check(
          Number.isSafeInteger(through) &&
            through >= 1 &&
            through <= status(j).nextStopAfterBlock &&
            pinned(j, through),
          "lab_adoption_range",
        );
        const target = join(primary, "data/local/ai-selfplay-evidence.sqlite");
        check(existsSync(target), "lab_registry_missing");
        const dir = workDirectories().backups.aiEvidence;
        const copy = join(
          dir,
          "deck-lab-" + j.id + "-" + Date.now() + ".sqlite",
        );
        const db = new DatabaseSync(target);
        try {
          db.exec("PRAGMA busy_timeout=15000");
          await backup(db, copy);
          return { ...adopt(j, db, Number(v.through)), backup: copy };
        } finally {
          db.close();
        }
      }
      if (cmd !== "start") control(j, cmd, v);
      const dispatcher = ["queued", "running", "pausing", "stopping"].includes(
        status(j).state,
      )
        ? await wake()
        : null;
      return { ...status(j), dispatcher };
    } finally {
      j.db.close();
    }
  } finally {
    q.close();
  }
}
try {
  output(await main());
} catch (e) {
  const error = /^(lab_|NETGRID_)[a-zA-Z0-9_-]+$/.test(e?.message)
    ? e.message
    : e?.code || "lab_command_failed";
  if (process.connected) process.send({ error });
  output({ error });
  process.exitCode = 1;
}
