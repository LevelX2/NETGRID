// Bind, inspect and correct without playing. Only the explicit "run" action
// dispatches work. No intermediate win totals or method-dependent progress.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hash } from "../corp-paired-decks.mts";
import {
  acceptSample,
  admission,
  checkDraft,
  confirmSources,
  type Draft,
} from "./admission.mts";
import { initialize, Ledger, store } from "./ledger.mts";
import { execute, verifyWorker, worker } from "./runner.mts";

const [action, folder, argument, ...rest] = process.argv.slice(2);
assert(
  action && folder && argument,
  "run.mts <bind|check|status|run|revise|evaluate|export> <private folder> <draft or version> ...",
);
const file = join(folder, "comparison.sqlite");

if (action === "bind") {
  const [measurements, commit] = rest;
  assert(
    measurements && commit && rest.length === 2,
    "bind <new folder> <draft.json> <server.jsonl> <measured commit>",
  );
  const draft: Draft = JSON.parse(readFileSync(argument, "utf8"));
  checkDraft(draft);
  const gate = admission(measurements, commit);
  mkdirSync(folder);
  const db = new DatabaseSync(file);
  try {
    initialize(db);
    const id = store(db, {
      draft,
      gate,
      previous: null,
      reason: "Etappe 6",
      repeat: [],
      retained: [],
    });
    console.log(new Ledger(db, id).status(), gate.timing.loads);
  } finally {
    db.close();
  }
} else {
  assert(
    ["check", "status", "run", "revise", "evaluate", "export"].includes(action),
    "meister:command",
  );
  const readOnly = ["check", "status", "export"].includes(action);
  const db = new DatabaseSync(realpathSync(file), { readOnly, timeout: 5000 });
  // A separate exclusive transaction owns the scheduler across processes.
  // Its lock is released by SQLite even after a crash. Journals commit
  // independently and status remains readable throughout a long run.
  const lock = readOnly
    ? undefined
    : new DatabaseSync(join(folder, "coordinator.sqlite"));
  try {
    lock?.exec("BEGIN EXCLUSIVE");
    const ledger = new Ledger(db, argument);
    const { draft, gate } = ledger.plan;
    checkDraft(draft);
    assert.equal(
      hash(acceptSample(gate.rows)),
      hash(gate.timing),
      "meister:timing_binding",
    );
    if (action === "status") {
      assert(!rest.length);
      console.log(ledger.status());
    } else if (action === "revise") {
      const [measurements, commit, reason, ...repeat] = rest;
      assert(
        measurements && commit && reason,
        "revise <folder> <version> <server.jsonl> <measured commit> <reason> [affected pair numbers]",
      );
      const id = ledger.revise(
        admission(measurements, commit),
        reason,
        repeat.map(Number),
      );
      console.log(new Ledger(db, id).status());
    } else if (action === "export") {
      assert(
        rest.length === 1 && rest[0],
        "export <folder> <version> <new report.json>",
      );
      const report = db.prepare("SELECT report FROM final").get();
      assert(report, "meister:not_evaluated");
      writeFileSync(
        rest[0],
        JSON.stringify(JSON.parse(String(report.report)), null, 2) + "\n",
        { flag: "wx" },
      );
    } else {
      confirmSources(gate.code);
      if (action === "check") {
        assert(!rest.length);
        await verifyWorker(ledger);
        console.log(ledger.status(), gate.timing.loads);
      } else if (action === "run") {
        assert(rest.length === 1, "run <folder> <version> <workers>");
        await execute(ledger, Number(rest[0]), worker, (done, n) => {
          console.log(
            "OK",
            n,
            done + "/" + draft.pairs,
            new Date().toISOString(),
          );
        });
        console.log(ledger.status());
      } else {
        assert(action === "evaluate" && !rest.length);
        const report = ledger.finish();
        console.log(report.decision, report.overall);
      }
    }
  } finally {
    lock?.close();
    db.close();
  }
}
