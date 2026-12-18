import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import {
  closeSync,
  existsSync,
  fsyncSync,
  linkSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const schema = "corp-g2-private-storage-v1";
export const maxWorkerSeconds = 100 * 3600;
const fileLimit = 64 * 1024 * 1024;
const field = /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/u;
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type Identity = Readonly<{ origin: string; variant: string }>;
export type Reservation = Readonly<{
  identity: Identity;
  attempt: number;
  ordinal: number;
  limitSeconds: number;
}>;
export type AttemptStatus =
  | "completed"
  | "timeout"
  | "technical-error"
  | "interrupted";
export type AttemptResult<T = unknown> = Readonly<{
  identity: Identity;
  attempt: number;
  status: AttemptStatus;
  workerSeconds: number;
  data: T;
}>;
type Header = Omit<AttemptResult, "data"> & { payloadSha256: string };
type Row = { reservation: Reservation; result: Header | null };
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
function json(x: unknown): Json {
  const serialized = JSON.stringify(x, (_key, value: unknown) => {
    if (typeof value === "number")
      assert(Number.isFinite(value), "storage:nonfinite_json_number");
    return value;
  });
  assert(serialized !== undefined, "storage:not_json");
  return JSON.parse(serialized) as Json;
}
function canonical(x: Json): string {
  if (Array.isArray(x)) return "[" + x.map(canonical).join(",") + "]";
  if (typeof x === "object" && x !== null)
    return (
      "{" +
      Object.keys(x)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + canonical(x[k]!))
        .join(",") +
      "}"
    );
  return JSON.stringify(x);
}
function same(a: unknown, b: unknown) {
  return canonical(json(a)) === canonical(json(b));
}
function syncDir(p: string) {
  const d = openSync(p, "r");
  try {
    fsyncSync(d);
  } finally {
    closeSync(d);
  }
}
function outside(repo: string, dir: string) {
  const rel = relative(repo, dir);
  return rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel);
}
function privateDir(dir: string, repo: string) {
  assert(outside(repo, resolve(dir)), "storage:output_inside_checkout");
  let parent = resolve(dir);
  while (!existsSync(parent)) parent = dirname(parent);
  const knownParent = realpathSync(parent);
  assert(
    outside(repo, resolve(knownParent, relative(parent, resolve(dir)))),
    "storage:symlink_into_checkout",
  );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  assert.equal(realpathSync(dir), resolve(dir), "storage:symlink_directory");
  const st = lstatSync(dir);
  assert(
    st.isDirectory() && (st.mode & 0o077) === 0,
    "storage:directory_not_private",
  );
  return resolve(dir);
}
function validateIdentity(i: Identity) {
  assert(
    field.test(i.origin) && field.test(i.variant),
    "storage:unsafe_identity",
  );
  return { origin: i.origin, variant: i.variant };
}
function validateSeconds(n: number) {
  assert(Number.isFinite(n) && n >= 0, "storage:invalid_worker_seconds");
}
// fsync content, install without overwrite as a hard link, then fsync directory.
function install(file: string, bytes: string) {
  assert(Buffer.byteLength(bytes) <= fileLimit, "storage:checkpoint_too_large");
  const tmp = join(dirname(file), ".tmp-" + randomUUID());
  try {
    writeFileSync(tmp, bytes, { flag: "wx", mode: 0o600, flush: true });
    linkSync(tmp, file);
    syncDir(dirname(file));
  } finally {
    if (existsSync(tmp)) unlinkSync(tmp);
  }
}
function peek(file: string) {
  const st = lstatSync(file);
  assert(
    st.isFile() && (st.mode & 0o077) === 0 && st.size <= fileLimit,
    "storage:unsafe_file",
  );
  return readFileSync(file, "utf8");
}

export function openG2Store(
  root: string,
  repository: string,
  binding: Record<string, unknown>,
  options: { workerBudgetSeconds?: number } = {},
) {
  const repo = realpathSync(repository);
  assert(
    isAbsolute(root) && Object.keys(binding).length > 0,
    "storage:absolute_root_and_binding",
  );
  const home = privateDir(root, repo);
  const journal = privateDir(join(home, "journal"), repo);
  const payloads = privateDir(join(home, "payloads"), repo);
  const workerBudgetSeconds = options.workerBudgetSeconds ?? maxWorkerSeconds;
  assert(
    Number.isInteger(workerBudgetSeconds) &&
      workerBudgetSeconds > 0 &&
      workerBudgetSeconds <= maxWorkerSeconds,
    "storage:invalid_budget",
  );
  const bound = sha(canonical(json({ binding, workerBudgetSeconds })));
  const pack = (data: unknown) => {
    const clean = json(data);
    return (
      canonical(
        json({
          schema,
          bound,
          data: clean,
          sha256: sha(canonical(json([schema, bound, clean]))),
        }),
      ) + "\n"
    );
  };
  function decode<T>(bytes: string): T {
    const row = JSON.parse(bytes) as {
      schema: string;
      bound: string;
      data: Json;
      sha256: string;
    };
    assert.equal(row.schema, schema, "storage:schema");
    assert.equal(row.bound, bound, "storage:incompatible_binding");
    assert.equal(
      row.sha256,
      sha(canonical(json([row.schema, row.bound, row.data]))),
      "storage:checksum",
    );
    return row.data as T;
  }
  function putIfSame(file: string, bytes: string) {
    try {
      install(file, bytes);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      assert.equal(sha(peek(file)), sha(bytes), "storage:immutable_conflict");
    }
  }
  const manifest = join(home, "experiment.json");
  const manifestBytes = pack({ binding, workerBudgetSeconds });
  if (!existsSync(manifest)) putIfSame(manifest, manifestBytes);
  decode(peek(manifest));
  assert.equal(peek(manifest), manifestBytes, "storage:manifest_modified");
  const code = (i: number) => String(i).padStart(8, "0");
  const startPath = (i: number) => join(journal, code(i) + "-start.json");
  const endPath = (i: number) => join(journal, code(i) + "-end.json");
  const dataPath = (i: number) => join(payloads, code(i) + ".json");

  function attempts(): Row[] {
    const names = readdirSync(journal)
      .filter((p) => !p.startsWith(".tmp-"))
      .sort();
    assert(
      names.every((p) => /^\d{8}-(?:start|end)\.json$/.test(p)),
      "storage:unexpected_journal_file",
    );
    const starts = names.filter((p) => p.endsWith("-start.json"));
    const ends = new Set(names.filter((p) => p.endsWith("-end.json")));
    const attemptsByIdentity = new Map<string, number>();
    const open = new Set<string>();
    const final = new Set<string>();
    const rows = starts.map((name, i) => {
      const expected = i + 1;
      assert.equal(name, code(expected) + "-start.json", "storage:journal_gap");
      const reservation = decode<Reservation>(peek(startPath(expected)));
      const key = canonical(json(validateIdentity(reservation.identity)));
      assert(!open.has(key) && !final.has(key), "storage:duplicate_identity");
      assert.equal(reservation.ordinal, expected, "storage:mismatched_ordinal");
      assert.equal(
        reservation.attempt,
        (attemptsByIdentity.get(key) ?? 0) + 1,
        "storage:mismatched_attempt",
      );
      assert(
        Number.isInteger(reservation.limitSeconds) &&
          reservation.limitSeconds > 0 &&
          reservation.limitSeconds <= 420,
        "storage:invalid_limit",
      );
      attemptsByIdentity.set(key, reservation.attempt);
      const result = ends.delete(code(expected) + "-end.json")
        ? decode<Header>(peek(endPath(expected)))
        : null;
      if (result) {
        assert(
          same(result.identity, reservation.identity),
          "storage:mismatched_result_identity",
        );
        assert.equal(
          result.attempt,
          reservation.attempt,
          "storage:mismatched_result_attempt",
        );
        validateSeconds(result.workerSeconds);
        assert(
          /^[a-f0-9]{64}$/.test(result.payloadSha256),
          "storage:bad_payload_sha",
        );
        assert(
          ["completed", "timeout", "technical-error", "interrupted"].includes(
            result.status,
          ),
          "storage:bad_result_status",
        );
        if (result.status !== "interrupted") final.add(key);
      } else open.add(key);
      return { reservation, result };
    });
    assert(ends.size === 0, "storage:orphan_result_header");
    return rows;
  }
  function rowData<T>(r: Row): AttemptResult<T> | null {
    if (!r.result) return null;
    const body = peek(dataPath(r.reservation.ordinal));
    assert.equal(sha(body), r.result.payloadSha256, "storage:payload_hash");
    const value = decode<AttemptResult<T>>(body);
    const { data: _data, ...header } = value;
    const { payloadSha256: _sha, ...expected } = r.result;
    assert(same(header, expected), "storage:payload_header");
    return value;
  }
  function workerSeconds(rows = attempts()) {
    return rows.reduce(
      (s, r) => s + (r.result?.workerSeconds ?? r.reservation.limitSeconds),
      0,
    );
  }
  function reserve(raw: Identity, limitSeconds: number): Reservation {
    const identity = validateIdentity(raw);
    assert(
      Number.isInteger(limitSeconds) && limitSeconds > 0 && limitSeconds <= 420,
      "storage:invalid_limit",
    );
    for (;;) {
      const rows = attempts();
      const last = rows
        .slice()
        .reverse()
        .find((r) => same(r.reservation.identity, identity));
      assert(
        !last || last.result?.status === "interrupted",
        "storage:work_already_reserved_or_done",
      );
      assert(
        workerSeconds(rows) + limitSeconds <= workerBudgetSeconds,
        "storage:budget_exhausted",
      );
      const r = {
        identity,
        attempt: (last?.reservation.attempt ?? 0) + 1,
        ordinal: rows.length + 1,
        limitSeconds,
      };
      try {
        install(startPath(r.ordinal), pack(r));
        return r;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      }
    }
  }
  function finish<T>(
    reservation: Reservation,
    result: { status: AttemptStatus; workerSeconds: number; data: T },
  ): AttemptResult<T> {
    const r = decode<Reservation>(peek(startPath(reservation.ordinal)));
    assert(same(r, reservation), "storage:wrong_reservation");
    validateSeconds(result.workerSeconds);
    assert(
      ["completed", "timeout", "technical-error", "interrupted"].includes(
        result.status,
      ),
      "storage:bad_result_status",
    );
    assert(
      result.status !== "interrupted" || result.workerSeconds >= r.limitSeconds,
      "storage:interrupted_charged_at_limit",
    );
    const row = {
      identity: r.identity,
      attempt: r.attempt,
      status: result.status,
      workerSeconds: result.workerSeconds,
      data: result.data,
    };
    const bytes = pack(row);
    const { data: _data, ...header } = row;
    putIfSame(dataPath(r.ordinal), bytes);
    putIfSame(
      endPath(r.ordinal),
      pack({ ...header, payloadSha256: sha(bytes) }),
    );
    return row;
  }
  function interrupt(r: Reservation) {
    // Controller must confirm no live worker can write this reservation.
    if (existsSync(dataPath(r.ordinal))) {
      // The immutable payload may have survived a crash before its header.
      const body = peek(dataPath(r.ordinal));
      const row = decode<AttemptResult>(body);
      assert(
        same(row.identity, r.identity) && row.attempt === r.attempt,
        "storage:orphan_payload_binding",
      );
      return finish(r, row);
    }
    return finish(r, {
      status: "interrupted",
      workerSeconds: r.limitSeconds,
      data: null,
    });
  }
  function load<T = unknown>(raw: Identity) {
    const identity = validateIdentity(raw);
    const r = attempts()
      .reverse()
      .find((a) => same(a.reservation.identity, identity));
    return r?.result && r.result.status !== "interrupted"
      ? rowData<T>(r)
      : null;
  }
  function restore<T = unknown>() {
    const rows = attempts();
    return {
      workerSeconds: workerSeconds(rows),
      attempts: rows.map((r) => ({
        reservation: r.reservation,
        result: rowData<T>(r),
      })),
    };
  }
  return {
    home,
    fingerprint: bound,
    attempts,
    workerSeconds,
    reserve,
    finish,
    interrupt,
    load,
    restore,
  };
}

export type PilotRow = Readonly<{
  origin: string;
  group: 1 | 2;
  hasPair: boolean;
  informative: boolean;
  technicalBlocked: boolean;
  integrityFailure: boolean;
  secondExecuted: boolean;
  workerSeconds: number;
  noFreeAlternative?: boolean;
}>;
export function assessPilot(
  rows: readonly PilotRow[],
  workerSeconds = rows.reduce((s, r) => s + r.workerSeconds, 0),
) {
  validateSeconds(workerSeconds);
  const unique = new Set<string>();
  for (const r of rows) {
    assert(
      field.test(r.origin) && !unique.has(r.origin),
      "pilot:duplicate_or_invalid_origin",
    );
    unique.add(r.origin);
    assert(r.group === 1 || r.group === 2, "pilot:group");
    assert(!r.informative || r.hasPair, "pilot:informative_without_pair");
    assert(!r.secondExecuted || r.group === 2, "pilot:second_outside_group");
    assert(
      !r.noFreeAlternative || !r.hasPair,
      "pilot:pair_without_alternative",
    );
    validateSeconds(r.workerSeconds);
  }
  assert(
    workerSeconds >= rows.reduce((s, r) => s + r.workerSeconds, 0) - 1e-8,
    "pilot:undercharged_worker_seconds",
  );
  const group = (g: 1 | 2) => {
    const rr = rows.filter((r) => r.group === g);
    const seconds = rr.reduce((s, r) => s + r.workerSeconds, 0);
    const informative = rr.filter((r) => r.informative).length;
    const secondExecuted = rr.filter((r) => r.secondExecuted).length;
    return {
      n: rr.length,
      informative,
      seconds,
      perHour: seconds > 0 ? (3600 * informative) / seconds : null,
      secondExecuted,
    };
  };
  const one = group(1),
    two = group(2);
  const n = rows.length;
  assert(
    n <= 120 && one.n <= 60 && two.n <= 60,
    "pilot:over_preregistered_cap",
  );
  const valid = rows.filter((r) => r.hasPair).length,
    informative = one.informative + two.informative;
  const technical = rows.filter((r) => r.technicalBlocked).length;
  const integrity = rows.filter((r) => r.integrityFailure).length;
  const reasons = [
    ...(one.n !== two.n || n < 80 ? ["pilot_incomplete"] : []),
    ...(valid * 10 < n * 7 || n === 0 ? ["valid_pairs_below_70_percent"] : []),
    ...(informative < 8 ? ["fewer_than_eight_informative_origins"] : []),
    ...(workerSeconds <= 0 || informative * 3600 < 2 * workerSeconds
      ? ["fewer_than_two_informative_per_hour"]
      : []),
    ...(technical * 20 > n ? ["technical_exclusions_above_five_percent"] : []),
    ...(integrity ? ["integrity_failure"] : []),
  ];
  const ready = reasons.length === 0;
  // Undefined/zero group baseline cannot establish a relative percentage advantage.
  const secondPath =
    one.perHour !== null &&
    one.perHour > 0 &&
    two.perHour !== null &&
    two.secondExecuted * 5 >= two.n * 2 &&
    two.perHour >= 1.15 * one.perHour;
  return {
    ready,
    paths: ready ? (secondPath ? 2 : 1) : null,
    reasons,
    n,
    valid,
    informative,
    technical,
    integrity,
    noFreeAlternative: rows.filter((r) => r.noFreeAlternative).length,
    workerSeconds,
    perHour: workerSeconds > 0 ? (3600 * informative) / workerSeconds : null,
    one,
    two,
  } as const;
}
