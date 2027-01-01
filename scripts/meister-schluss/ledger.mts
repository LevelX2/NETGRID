// Private, append-only evidence. One autocommit per verified journal and
// one per complete pair. Pair numbers in this module and the CLI start at 1.
import assert from "node:assert/strict";
import type { DatabaseSync } from "node:sqlite";
import { hash } from "../corp-paired-decks.mts";
import type { Admission, Draft } from "./admission.mts";
import { arms } from "./design.mts";
import { inspect, unpack, type Arm, type Packed } from "./evidence.mts";
import { evaluate } from "./evaluate.mts";

type Retained = { n: number; revision: string; receipt: string };
export type Plan = {
  draft: Draft;
  gate: Admission;
  previous: string | null;
  reason: string;
  repeat: number[];
  retained: Retained[];
};

export function initialize(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE versions(id TEXT PRIMARY KEY, plan TEXT NOT NULL) STRICT;
    CREATE TABLE journals(version TEXT REFERENCES versions, n INTEGER, arm TEXT CHECK (arm IN ('reference','pre_stage_2')),
      digest TEXT NOT NULL, payload BLOB NOT NULL, PRIMARY KEY(version,n,arm)) STRICT;
    CREATE TABLE receipts(version TEXT REFERENCES versions, n INTEGER,
      proof TEXT NOT NULL, PRIMARY KEY(version,n)) STRICT;
    CREATE TABLE stops(version TEXT REFERENCES versions, n INTEGER NOT NULL, failure TEXT NOT NULL) STRICT;
    CREATE TABLE final(id INTEGER PRIMARY KEY CHECK(id=1), report TEXT NOT NULL) STRICT;
  `);
}

export function store(db: DatabaseSync, p: Plan) {
  const prior = db
    .prepare("SELECT id FROM versions ORDER BY rowid DESC LIMIT 1")
    .get();
  assert.equal(prior?.id ?? null, p.previous, "meister:stale_revision");
  const id = hash(p);
  db.prepare("INSERT INTO versions VALUES(?,?)").run(id, JSON.stringify(p));
  return id;
}

function readHistory(db: DatabaseSync) {
  let previous: string | null = null;
  return db
    .prepare("SELECT id,plan FROM versions ORDER BY rowid")
    .all()
    .map((row) => {
      const plan: Plan = JSON.parse(String(row.plan));
      assert(
        plan.previous === previous && hash(plan) === row.id,
        "meister:version_chain",
      );
      previous = String(row.id);
      return { id: previous, plan };
    });
}

export class Ledger {
  readonly plan: Plan;
  readonly history: ReturnType<typeof readHistory>;
  readonly retained: Map<number, Retained>;

  constructor(
    readonly db: DatabaseSync,
    readonly id: string,
  ) {
    this.history = readHistory(db);
    const latest = this.history.at(-1);
    assert(latest && latest.id === id, "meister:unexpected_version");
    this.plan = latest.plan;
    this.retained = new Map(this.plan.retained.map((r) => [r.n, r]));
    assert.equal(this.retained.size, this.plan.retained.length);
  }

  private deal(n: number) {
    const deal = this.plan.draft.starts[n - 1];
    assert(Number.isSafeInteger(n) && deal, "meister:pair_number");
    return deal;
  }
  private version(n: number) {
    return this.retained.get(n)?.revision ?? this.id;
  }
  private open() {
    assert(
      !this.db.prepare("SELECT 1 FROM final").get(),
      "meister:already_evaluated",
    );
  }
  private ready() {
    this.open();
    assert(
      !this.db.prepare("SELECT 1 FROM stops WHERE version=?").get(this.id),
      "meister:technical_stop",
    );
  }
  stop(n: number, error: unknown) {
    this.open();
    this.deal(n);
    const message =
      error instanceof Error ? (error.stack ?? error.message) : String(error);
    this.db.prepare("INSERT INTO stops VALUES(?,?,?)").run(this.id, n, message);
  }
  private receipt(n: number) {
    return this.db
      .prepare("SELECT proof FROM receipts WHERE version=? AND n=?")
      .get(this.version(n), n)?.proof;
  }
  private record(n: number, arm: Arm) {
    return this.db
      .prepare(
        "SELECT digest,payload FROM journals WHERE version=? AND n=? AND arm=?",
      )
      .get(this.version(n), n, arm) as Packed | undefined;
  }
  private verify(n: number) {
    const a = this.record(n, arms[0]),
      b = this.record(n, arms[1]);
    assert(a && b, "meister:missing_journal:" + n);
    const result = inspect(this.version(n), this.deal(n), {
      pre_stage_2: a,
      reference: b,
    });
    return { proof: JSON.stringify(result.receipt), row: result.row };
  }
  private verified(n: number) {
    const { proof, row } = this.verify(n);
    const retained = this.retained.get(n);
    assert(
      proof === this.receipt(n) &&
        (!retained || hash(proof) === retained.receipt),
      "meister:bad_receipt:" + n,
    );
    return row;
  }

  missing(n: number) {
    const deal = this.deal(n);
    const found = deal.order.map((arm) => this.record(n, arm));
    assert(!(found[1] && !found[0]), "meister:wrong_order");
    return deal.order.filter((arm, i) => {
      const record = found[i];
      if (record) unpack(this.version(n), deal, arm, record);
      return !record;
    });
  }
  save(n: number, arm: Arm, record: Packed) {
    this.ready();
    assert(
      !this.retained.has(n) && this.missing(n)[0] === arm,
      "meister:unexpected_arm",
    );
    unpack(this.id, this.deal(n), arm, record);
    this.db
      .prepare("INSERT INTO journals VALUES(?,?,?,?,?)")
      .run(this.id, n, arm, record.digest, record.payload);
  }
  seal(n: number) {
    this.ready();
    this.publish(n);
  }
  private publish(n: number) {
    assert(
      !this.retained.has(n) && this.receipt(n) === undefined,
      "meister:duplicate_pair",
    );
    const { proof } = this.verify(n);
    this.db
      .prepare("INSERT INTO receipts VALUES(?,?,?)")
      .run(this.id, n, proof);
  }

  status() {
    const current = this.db
      .prepare("SELECT n FROM receipts WHERE version=?")
      .all(this.id);
    const arms = this.db
      .prepare("SELECT n FROM journals WHERE version=?")
      .all(this.id);
    for (const entry of [...current, ...arms]) {
      this.deal(Number(entry.n));
      assert(!this.retained.has(Number(entry.n)), "meister:duplicate_origin");
    }
    return {
      version: this.id,
      pairs: this.plan.draft.pairs,
      completed: this.retained.size + current.length,
      journals: 2 * this.retained.size + arms.length,
      retained: this.retained.size,
      stops: this.db
        .prepare("SELECT n FROM stops WHERE version=?")
        .all(this.id)
        .map((r) => Number(r.n)),
      evaluated: !!this.db.prepare("SELECT 1 FROM final").get(),
    };
  }
  queue() {
    this.ready();
    this.status();
    const pending = new Set<number>();
    for (let n = 1; n <= this.plan.draft.pairs; n++) {
      try {
        if (this.retained.has(n) || this.receipt(n) !== undefined)
          this.verified(n);
        else if (this.missing(n).length) pending.add(n);
        else this.seal(n); // interrupted between the second journal and the receipt
      } catch (error) {
        this.stop(n, error);
        throw error;
      }
    }
    const priority = this.plan.repeat.filter((n) => pending.delete(n));
    return { priority, next: [...pending] };
  }

  // A correction cannot silently mix arms from different sources. Retain the
  // verified pairs at their original revision, with the original proof digest.
  revise(gate: Admission, reason: string, affected: number[]) {
    this.open();
    const status = this.status();
    assert(
      reason.trim() && new Set(affected).size === affected.length,
      "meister:correction_reason",
    );
    const repeat = new Set(status.stops);
    for (const n of affected) {
      this.deal(n);
      assert(
        this.receipt(n) !== undefined || repeat.has(n),
        "meister:no_completed_pair:" + n,
      );
      repeat.add(n);
    }
    const retained: Retained[] = [];
    for (let n = 1; n <= status.pairs; n++) {
      if (repeat.has(n)) continue;
      // A neighbouring worker may have finished both arms immediately
      // before cancellation, without time to publish its verified receipt.
      if (
        !this.retained.has(n) &&
        this.receipt(n) === undefined &&
        arms.every((arm) => this.record(n, arm))
      )
        this.publish(n);
      const proof = this.receipt(n);
      if (this.retained.has(n) || proof !== undefined) {
        this.verified(n);
        retained.push({ n, revision: this.version(n), receipt: hash(proof) });
      } else if (arms.some((arm) => this.record(n, arm))) repeat.add(n);
    }
    assert(repeat.size < status.pairs, "meister:full_restart_forbidden");
    return store(this.db, {
      draft: this.plan.draft,
      gate,
      previous: this.id,
      reason,
      repeat: [...repeat],
      retained,
    });
  }

  finish() {
    this.ready();
    const { pairs, completed, journals } = this.status();
    assert(
      completed === pairs && journals === 2 * pairs,
      "meister:incomplete_sample",
    );
    const rows = this.plan.draft.starts.map((_, i) => {
      try {
        return this.verified(i + 1);
      } catch (error) {
        this.stop(i + 1, error);
        throw error;
      }
    });
    const report = {
      draft: this.plan.draft.digest,
      version: this.id,
      history: this.history.map(({ id, plan }) => ({
        id,
        previous: plan.previous,
        reason: plan.reason,
        repeat: plan.repeat,
        code: plan.gate.code,
        measuredAt: plan.gate.measuredAt,
        timing: plan.gate.timing,
        stops: this.db
          .prepare("SELECT n FROM stops WHERE version=?")
          .all(id)
          .map((r) => r.n),
      })),
      origins: rows.map((r, i) => ({
        n: i + 1,
        id: r.id,
        version: this.version(i + 1),
      })),
      ...evaluate(this.plan.draft, rows),
    };
    this.db
      .prepare("INSERT INTO final VALUES(1,?)")
      .run(JSON.stringify(report));
    return report;
  }
}
