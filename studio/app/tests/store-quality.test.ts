import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { StudioStore } from "../src/store.ts";
import type { Card, Command, Role } from "../src/contracts.ts";
import type { SourceBundle } from "../src/sources.ts";
import { WorkerFailure, type WorkerOutput } from "../src/adapter.ts";
import { StudioError } from "../src/validation.ts";
import { StudioController } from "../src/controller.ts";

const roles: Role[] = [
  "coordinator",
  "designer-systems",
  "designer-experience",
  "designer-world",
  "rules-editor",
  "naming-editor",
  "set-reviewer",
  "studio-quality",
  "review-acceptance",
].map((id) => ({
  id,
  name: id,
  description: "Unabhängige Prüffunktion",
  instructions: "Prüfe gelieferte Fakten.",
  skillPath: ".agents/skills/test/SKILL.md",
  revision: `role-${id}-1`,
  executable: true,
}));
const card: Card = {
  id: "K2",
  title: "Boreas",
  side: "corp",
  group: "pilot",
  body: "Beende den Run.",
  texts: {
    de: { title: "Boreas", subtitle: null, rulesText: "Beende den Run." },
    en: null,
  },
  context: "Geprüfter Testkontext.",
  revision: 1,
  hash: "card-1",
  sourcePath: "docs/pilot.md",
  sourceHash: "document-1",
  sourceLine: 8,
  gates: {
    rules: "Nicht geprüft",
    names: "Nicht geprüft",
    balance: "Keine Spielevidence",
    implementation: "Nicht implementiert",
    ai: "Nicht geprüft",
    art: "Nicht beauftragt",
  },
};
function bundle(): SourceBundle {
  return {
    cards: [structuredClone(card)],
    framework: "Rahmen 1: ein Credit als Aktivierungskosten.",
    setBrief: {
      title: "Maintenance Window",
      body: "Ein zusammenhängendes Set mit sichtbarer Wartung und geringen Gedächtnisanforderungen.",
      hash: "brief-1",
      sourcePath: "docs/set-design/sets/maintenance-window/brief.md",
    },
    titles: [{ title: "Quandary", sourcePath: "packages/cards/quandary.ts" }],
    authoringSources: [],
    manifest: [
      { path: "docs/framework.md", hash: "framework-1" },
      { path: "docs/pilot.md", hash: "document-1" },
    ],
    repository: "C:/source-fixture",
  };
}
const output = (): WorkerOutput => ({
  result: {
    summary: "Begrenzte theoretische Prüfung abgeschlossen.",
    verdict: "pass",
    findings: [],
    proposal: null,
    nextStep: "Gezielte Engine-Gegenprobe planen.",
    reviewDecisions: [],
    localizations: null,
  },
  usage: { input: 20, cached: 5, output: 10 },
});
function fixture(t: TestContext) {
  const temporary = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-studio-quality-"),
  );
  const file = path.join(temporary, "studio.sqlite");
  let now = Date.UTC(2026, 10, 28);
  const stores: StudioStore[] = [];
  const open = (
    source = bundle(),
    roleSet = roles,
    runtimeRevision?: string,
  ) => {
    const store = new StudioStore(file, source, roleSet, {
      now: () => now,
      ...(runtimeRevision ? { runtimeRevision } : {}),
    });
    stores.push(store);
    return store;
  };
  t.after(() => {
    for (const store of stores)
      if (!store.closed) {
        store.close();
      }
    const resolved = path.resolve(temporary);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    rmSync(resolved, { recursive: true });
  });
  const store = open();
  return {
    temporary,
    store,
    open,
    advance: (milliseconds: number) => {
      now += milliseconds;
    },
  };
}

test("SQLite-Auto-Rollback erhält die ursprüngliche Ursache und hinterlässt keine Teilmutation", (t) => {
  const { store } = fixture(t);
  const revision = store.executionState().revision;
  let original: unknown;
  assert.throws(
    () =>
      store.transaction((state) => {
        state.revision += 100;
        store.event("rollback-proof", null, "Darf nicht gespeichert bleiben.");
        try {
          store.db.exec(
            "INSERT OR ROLLBACK INTO meta(key,value) VALUES ('owner','duplicate')",
          );
        } catch (error) {
          original = error;
          throw error;
        }
      }),
    (error: unknown) => {
      assert.equal(error, original);
      assert.match((error as Error).message, /UNIQUE constraint failed/);
      return true;
    },
  );
  assert.equal(store.db.isTransaction, false);
  assert.equal(store.executionState().revision, revision);
  assert.equal(
    store.snapshot().events.some((event) => event.type === "rollback-proof"),
    false,
  );
  store.heartbeat();
});
function command(
  store: StudioStore,
  name: Command["command"],
  payload: Record<string, unknown> = {},
) {
  return store.command({
    command: name,
    payload,
    idempotencyKey: randomUUID(),
    expectedRevision: store.snapshot().revision,
  });
}

test("Ein automatischer SQLite-Rollback erhält die ursprüngliche Fehlerdiagnose und lässt den Zustand unverändert", (t) => {
  const { store } = fixture(t);
  store.db.exec(
    "CREATE TEMP TABLE abort_probe(id INTEGER PRIMARY KEY); INSERT INTO abort_probe VALUES(1)",
  );
  const before = store.snapshot().revision;
  assert.throws(
    () =>
      store.transaction(() => {
        store.db.exec("INSERT OR ROLLBACK INTO abort_probe VALUES(1)");
      }),
    /UNIQUE constraint failed: abort_probe.id/,
  );
  assert.equal(store.db.isTransaction, false);
  assert.equal(store.snapshot().revision, before);
  store.transaction(() =>
    store.event(
      "test.after_abort",
      null,
      "Nach dem SQLite-Abbruch bleibt ein neuer Auftrag möglich.",
    ),
  );
  assert.ok(
    store.snapshot().events.some((event) => event.type === "test.after_abort"),
  );
});

test("Leere Transaktionen schreiben keinen Gesamtzustand; Metadaten, Änderungen und Ereignisrevisionen bleiben dauerhaft", (t) => {
  const { store } = fixture(t);
  store.db.exec(`
    CREATE TEMP TABLE state_write_observations(value INTEGER);
    CREATE TEMP TRIGGER observe_state_update AFTER UPDATE ON main.meta
    WHEN NEW.key = 'state'
    BEGIN INSERT INTO state_write_observations VALUES (1); END;
  `);
  const writes = () =>
    (
      store.db
        .prepare("SELECT COUNT(*) AS count FROM state_write_observations")
        .get() as { count: number }
    ).count;
  const revision = store.executionState().revision;
  store.transaction(() => {});
  assert.equal(writes(), 0);
  store.transaction(
    () => store.writeMeta("fixture_marker", { retained: true }),
    false,
  );
  assert.deepEqual(store.readMeta("fixture_marker"), { retained: true });
  assert.equal(writes(), 0);
  store.transaction((state) => {
    state.sourceRevision = "changed-source-fixture";
  }, false);
  assert.equal(writes(), 1);
  assert.equal(
    store.readMeta<{ sourceRevision: string }>("state")!.sourceRevision,
    "changed-source-fixture",
  );
  assert.equal(store.executionState().revision, revision);
  store.transaction(() =>
    store.event(
      "fixture.changed",
      null,
      "Ereignis ohne sonstige Zustandsänderung",
    ),
  );
  assert.equal(writes(), 2);
  assert.equal(store.executionState().revision, revision + 1);
});

function create(store: StudioStore, limits: Record<string, unknown> = {}) {
  command(store, "create_run", {
    name: "Qualitätsprüfung",
    limits: {
      concurrency: 1,
      maxTasks: 12,
      maxMinutes: 10,
      tokenBudget: null,
      ...limits,
    },
  });
}
function enqueue(store: StudioStore, dependencies: string[] = []) {
  command(store, "enqueue", {
    roleId: "designer-systems",
    cardId: "K2",
    objective: "Prüfe diese konkrete Kartenfassung.",
    dependsOn: dependencies,
  });
  return store.snapshot().tasks.at(-1)!;
}
function claim(store: StudioStore) {
  const selected = store.claim({ observed: "fixture" });
  assert.ok(selected);
  return selected;
}

test("Aktiver Heartbeat schreibt nur die Owner-Lease; Laufzeit und Aufgabenlease bleiben aktuell", (t) => {
  const f = fixture(t),
    { store } = f;
  create(store);
  enqueue(store);
  command(store, "start");
  const active = claim(store);
  store.db.exec(`
    CREATE TEMP TABLE heartbeat_state_writes(value INTEGER);
    CREATE TEMP TRIGGER observe_heartbeat_state_update AFTER UPDATE ON main.meta
    WHEN NEW.key = 'state'
    BEGIN INSERT INTO heartbeat_state_writes VALUES (1); END;
  `);
  const revision = store.executionState().revision;
  f.advance(20000);
  store.heartbeat();
  assert.equal(
    (
      store.db
        .prepare("SELECT COUNT(*) AS count FROM heartbeat_state_writes")
        .get() as { count: number }
    ).count,
    0,
  );
  const snapshot = store.snapshot();
  assert.equal(snapshot.revision, revision);
  assert.equal(snapshot.run!.activeMs, 20000);
  const expectedLease = new Date(
    Date.parse(snapshot.serverTime) + 30000,
  ).toISOString();
  assert.equal(
    snapshot.tasks.find((task) => task.id === active.task.id)!.leaseUntil,
    expectedLease,
  );
  assert.equal(
    store.executionState().tasks.find((task) => task.id === active.task.id)!
      .leaseUntil,
    expectedLease,
  );
  const owner = store.readMeta<{ expiresAt: number }>("owner")!;
  assert.equal(owner.expiresAt - Date.parse(snapshot.serverTime), 15000);
  command(store, "pause");
  f.advance(5000);
  store.heartbeat();
  assert.equal(store.snapshot().run!.activeMs, 20000);
  enqueue(store);
  command(store, "start");
  f.advance(7000);
  store.heartbeat();
  assert.equal(store.snapshot().run!.activeMs, 27000);
});

test("Leichter Heartbeat erhält die Laufzeitgrenze bei der nächsten Vergabe", (t) => {
  const f = fixture(t),
    { store } = f;
  create(store, { maxMinutes: 1 });
  enqueue(store);
  command(store, "start");
  f.advance(61000);
  store.heartbeat();
  assert.equal(store.claim({}), null);
  const snapshot = store.snapshot();
  assert.equal(snapshot.run!.status, "paused");
  assert.equal(snapshot.run!.activeMs, 61000);
  assert.match(snapshot.run!.reason!, /Laufzeitgrenze/);
  assert.equal(snapshot.tasks[0]!.status, "queued");
});

test("Langsame Zustandsspeicherung erneuert die unveränderte Ownerbindung erst nach dem Schreiben", (t) => {
  const f = fixture(t),
    { store } = f;
  const persistence = store as unknown as {
    writeEncodedMeta(key: string, value: string): void;
  };
  const write = persistence.writeEncodedMeta.bind(store);
  t.mock.method(
    persistence,
    "writeEncodedMeta",
    (key: string, value: string) => {
      if (key === "state") f.advance(20000);
      write(key, value);
    },
  );
  store.transaction((state) => {
    state.sourceRevision = "slow-state-fixture";
  });
  assert.equal(
    store.readMeta<{ expiresAt: number }>("owner")!.expiresAt -
      Date.parse(store.snapshot().serverTime),
    15000,
  );
  assert.doesNotThrow(() => store.transaction(() => {}));
});

test("Neustart übernimmt die letzte gemessene Heartbeatzeit ohne die Offlinezeit zu belasten", (t) => {
  const f = fixture(t),
    { store } = f;
  create(store);
  enqueue(store);
  command(store, "start");
  claim(store);
  f.advance(20000);
  store.heartbeat();
  store.db.close();
  store.closed = true;
  f.advance(3600000);
  const reopened = f.open();
  assert.equal(reopened.snapshot().run!.activeMs, 20000);
  assert.equal(reopened.snapshot().tasks[0]!.status, "stale");
});
/** Diese Nutzerannahme isoliert in den bestehenden Tests den jeweiligen
 * Persistenz-/Schedulingvertrag. Die autonome Abnahme hat eigene End-to-end-Tests. */
function accept(store: StudioStore, taskId: string) {
  command(store, "review", {
    taskId,
    decision: "accept",
    comment:
      "Der beauftragte begrenzte Prüfpfad wird im Test unabhängig angenommen.",
  });
}

test("Ein abgewiesenes Ergebnis behält SDK-Verbrauch und Originalfehler genau einmal", (t) => {
  const { store } = fixture(t);
  create(store, { tokenBudget: 1000 });
  enqueue(store);
  command(store, "start");
  const first = claim(store);
  const failure = new WorkerFailure(
    new StudioError("INVALID_RESULT", "Ungültige fachliche Antwort", 422),
    {
      usage: output().usage,
      source: "sdk_turn",
      complete: true,
    },
  );
  store.fail(first.task.id, first.task.attemptToken!, failure);
  store.fail(first.task.id, first.task.attemptToken!, failure);
  assert.deepEqual(store.snapshot().run!.usage, output().usage);
  assert.deepEqual(store.snapshot().tasks[0]!.error, {
    code: "INVALID_RESULT",
    message: "Ungültige fachliche Antwort",
  });
  assert.deepEqual(store.snapshot().usageCoverage, {
    complete: true,
    activeTasks: 0,
    unmeasuredAttempts: 0,
    partialAttempts: 0,
  });
  command(store, "retry", { taskId: first.task.id });
  const second = claim(store);
  assert.equal(second.task.usage, null);
  store.finish(second.task.id, second.task.attemptToken!, output());
  assert.deepEqual(store.snapshot().run!.usage, {
    input: 40,
    cached: 10,
    output: 20,
  });
  const records = store.db
    .prepare("SELECT value FROM outputs WHERE taskId=? ORDER BY attempt")
    .all(first.task.id) as { value: string }[];
  assert.equal(records.length, 2);
  assert.equal(JSON.parse(records[0]!.value).error.code, "INVALID_RESULT");
  assert.deepEqual(JSON.parse(records[0]!.value).usageEvidence, {
    source: "sdk_turn",
    complete: true,
  });
});

test("Der Controller bewahrt abgeschlossene SDK-Mengen auch bei einer Ablehnung durch den Store", async (t) => {
  const { store } = fixture(t);
  create(store);
  const task = enqueue(store);
  command(store, "start");
  const completed = output();
  completed.result.reviewDecisions = [
    {
      taskId: task.id,
      inputHash: "a".repeat(64),
      decision: "accept",
      reason: "Unzulässige Selbstannahme",
    },
  ];
  const controller = new StudioController(
    store,
    {
      async execute() {
        return completed;
      },
    },
    fileURLToPath(new URL("../../../", import.meta.url)),
  );
  controller.tick();
  for (let attempts = 0; controller.active.size && attempts < 100; attempts++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(controller.active.size, 0);
  assert.equal(controller.fatal, null);
  assert.equal(
    store.snapshot().tasks[0]!.error!.code,
    "UNAUTHORIZED_REVIEW_DECISION",
  );
  assert.deepEqual(store.snapshot().run!.usage, completed.usage);
  assert.equal(store.snapshot().usageCoverage.complete, true);
});

test("Ein verspäteter Worker eines abgebrochenen Laufs stoppt oder belastet keinen Folgelauf", async (t) => {
  const { store } = fixture(t);
  create(store);
  const oldTask = enqueue(store);
  const oldRunId = store.snapshot().run!.id;
  command(store, "start");
  let deliver: (value: WorkerOutput) => void = () =>
    assert.fail("Alter Worker wurde nicht gestartet");
  let calls = 0;
  const controller = new StudioController(
    store,
    {
      async execute() {
        calls++;
        return calls === 1
          ? await new Promise<WorkerOutput>((resolve) => {
              deliver = resolve;
            })
          : output();
      },
    },
    fileURLToPath(new URL("../../../", import.meta.url)),
  );
  controller.tick();
  command(store, "cancel");
  create(store);
  const newTask = enqueue(store);
  deliver(output());
  for (let attempts = 0; controller.active.size && attempts < 100; attempts++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(controller.active.size, 0);
  assert.equal(controller.fatal, null);
  assert.equal(controller.stopped, false);
  assert.deepEqual(store.snapshot().run!.usage, {
    input: 0,
    cached: 0,
    output: 0,
  });
  assert.equal(store.runDetail(oldRunId).usageCoverage.unmeasuredAttempts, 1);
  assert.throws(() => command(store, "retry", { taskId: oldTask.id }), {
    code: "UNKNOWN_TASK",
  });
  command(store, "start");
  controller.tick();
  for (let attempts = 0; controller.active.size && attempts < 100; attempts++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === newTask.id)!.status,
    "submitted",
  );
  assert.deepEqual(store.snapshot().run!.usage, output().usage);
});

for (const measured of [false, true])
  test(`Unvollständiger Verbrauch sperrt eine numerische Grenze auch nach Wiederholung (${measured ? "vorläufig" : "unbekannt"})`, (t) => {
    const { store } = fixture(t);
    create(store, { tokenBudget: 1000 });
    enqueue(store);
    command(store, "start");
    const first = claim(store);
    store.fail(
      first.task.id,
      first.task.attemptToken!,
      new WorkerFailure(
        new Error("max_output_tokens"),
        measured
          ? {
              usage: output().usage,
              source: "session_counters",
              complete: false,
            }
          : null,
      ),
    );
    assert.deepEqual(store.snapshot().usageCoverage, {
      complete: false,
      activeTasks: 0,
      unmeasuredAttempts: measured ? 0 : 1,
      partialAttempts: measured ? 1 : 0,
    });
    command(store, "pause");
    command(store, "retry", { taskId: first.task.id });
    assert.throws(() => command(store, "start"), {
      code: "TOKEN_USAGE_INCOMPLETE",
    });
    assert.equal(store.snapshot().tasks[0]!.status, "queued");
    assert.equal(store.snapshot().usageCoverage.complete, false);
  });

test("Ohne Tokengrenze bleibt produktive Wiederholung erlaubt und der alte Fehlversuch sichtbar", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const first = claim(store);
  store.fail(
    first.task.id,
    first.task.attemptToken!,
    new WorkerFailure(new Error("Abbruch"), null, {
      code: "SESSION_USAGE_MISSING",
      message: "Kein Zähler belegt",
    }),
  );
  command(store, "retry", { taskId: first.task.id });
  const second = claim(store);
  store.finish(second.task.id, second.task.attemptToken!, output());
  assert.deepEqual(store.snapshot().run!.usage, output().usage);
  assert.equal(store.snapshot().usageCoverage.unmeasuredAttempts, 1);
  const oldRunId = store.snapshot().run!.id;
  command(store, "cancel");
  create(store);
  assert.equal(store.snapshot().usageCoverage.complete, true);
  assert.equal(store.runDetail(oldRunId).usageCoverage.unmeasuredAttempts, 1);
});

test("Abgebrochene und beim Neustart unterbrochene Aufrufe werden nicht als null Verbrauch ausgegeben", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  claim(store);
  command(store, "cancel");
  assert.equal(store.snapshot().usageCoverage.unmeasuredAttempts, 1);
  create(store);
  enqueue(store);
  command(store, "start");
  claim(store);
  store.close();
  const reopened = open();
  assert.equal(reopened.snapshot().tasks.at(-1)!.status, "stale");
  assert.deepEqual(reopened.snapshot().usageCoverage, {
    complete: false,
    activeTasks: 0,
    unmeasuredAttempts: 1,
    partialAttempts: 0,
  });
});

test("Erstabgleich liest gebundene Sitzungszähler und lässt keine Zahlen oder Doppelbuchung einschleusen", (t) => {
  const { store, temporary } = fixture(t);
  const codexHome = path.join(temporary, "codex-home");
  mkdirSync(path.join(codexHome, "sessions"), { recursive: true });
  const previousHome = process.env.CODEX_HOME;
  process.env.CODEX_HOME = codexHome;
  t.after(() => {
    if (previousHome === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = previousHome;
  });
  create(store);
  enqueue(store);
  command(store, "start");
  const first = claim(store);
  const id = randomUUID();
  const timestamp = first.task.startedAt!;
  writeFileSync(
    path.join(codexHome, "sessions", `rollout-${id}.jsonl`),
    [
      { type: "session_meta", timestamp, payload: { id, timestamp } },
      {
        type: "turn_context",
        timestamp,
        payload: { turn_id: randomUUID(), model: "fixture", effort: "high" },
      },
      {
        type: "event_msg",
        timestamp,
        payload: {
          type: "token_count",
          info: {
            total_token_usage: {
              input_tokens: 100,
              cached_input_tokens: 40,
              output_tokens: 70,
            },
          },
        },
      },
    ]
      .map((value) => JSON.stringify(value))
      .join("\n") + "\n",
  );
  store.updateWorker(first.task.id, first.task.attemptToken!, "session", id);
  store.fail(
    first.task.id,
    first.task.attemptToken!,
    new Error("Vorheriger ungemessener Fehler"),
  );
  command(store, "reconcile_usage", {
    taskId: first.task.id,
    usage: { input: 0, cached: 0, output: 0 },
  });
  assert.deepEqual(store.snapshot().run!.usage, {
    input: 100,
    cached: 40,
    output: 70,
  });
  assert.equal(store.snapshot().usageCoverage.partialAttempts, 1);
  assert.throws(
    () => command(store, "reconcile_usage", { taskId: first.task.id }),
    { code: "USAGE_ALREADY_RECORDED" },
  );
  assert.deepEqual(store.snapshot().run!.usage, {
    input: 100,
    cached: 40,
    output: 70,
  });
  assert.equal(
    store.snapshot().tasks[0]!.error!.message,
    "Vorheriger ungemessener Fehler",
  );
});

test("Befehlswiederholung ist idempotent und ein veralteter neuer Befehl verändert nichts", (t) => {
  const { store } = fixture(t);
  const input: Command = {
    command: "create_run",
    payload: {
      name: "Idempotenz",
      limits: {
        concurrency: 1,
        maxTasks: 12,
        maxMinutes: 10,
        tokenBudget: null,
      },
    },
    idempotencyKey: randomUUID(),
    expectedRevision: store.snapshot().revision,
  };
  const revision = store.command(input);
  const before = store.snapshot();
  assert.equal(store.command(input), revision);
  assert.deepEqual(store.snapshot(), before);
  assert.throws(
    () => store.command({ ...input, idempotencyKey: randomUUID() }),
    { code: "REVISION_CONFLICT" },
  );
  assert.deepEqual(store.snapshot(), before);
  assert.throws(
    () =>
      store.command({
        ...input,
        payload: { ...input.payload, name: "anderer Inhalt" },
      }),
    { code: "IDEMPOTENCY_CONFLICT" },
  );
});

test("Ein Scheduler ohne Zustandsänderung entwertet keine UI-Befehlsrevision", (t) => {
  const { store } = fixture(t);
  create(store);
  const revision = store.snapshot().revision;
  assert.equal(store.claim({}), null);
  assert.equal(
    store.snapshot().revision,
    revision,
    "Ein Claim auf einem noch nicht gestarteten Lauf muss die Revision erhalten.",
  );
});

test("Ein Folgelauf erhält vorherigen Lauf, Ergebnisse, Verbrauch und ursprünglichen Setbrief lesbar", (t) => {
  const { store, open } = fixture(t);
  create(store);
  const author = enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  command(store, "cancel");
  const originalRun = store.snapshot().run!;
  create(store);
  assert.deepEqual(store.snapshot().previousRuns, [originalRun]);
  const detail = store.runDetail(originalRun.id);
  assert.equal(detail.tasks.length, 1);
  assert.equal(detail.tasks[0]!.id, author.id);
  assert.deepEqual(detail.run.usage, output().usage);
  assert.equal(detail.setBrief!.hash, "brief-1");
  assert.throws(() => store.runDetail(randomUUID()), { code: "UNKNOWN_RUN" });
  const revision = store.snapshot().revision;
  store.runDetail(originalRun.id);
  assert.equal(store.snapshot().revision, revision);
  store.close();
  const changed = bundle();
  changed.setBrief = {
    ...changed.setBrief,
    hash: "brief-2",
    body: "Geänderte Setgröße für neue Aufgaben.",
  };
  const reopened = open(changed);
  assert.equal(reopened.snapshot().setBrief.hash, "brief-2");
  assert.equal(reopened.runDetail(originalRun.id).setBrief!.hash, "brief-1");
  assert.equal(
    reopened.runDetail(originalRun.id).tasks[0]!.status,
    "submitted",
  );
  assert.deepEqual(reopened.snapshot().previousRuns, [originalRun]);
});

test("Die konkurrierende Controllerübernahme wird während der Lease verweigert", (t) => {
  const { store, open } = fixture(t);
  create(store);
  assert.throws(() => open(), { code: "CONTROLLER_OWNED" });
  assert.equal(store.snapshot().run?.status, "ready");
});

for (const kind of ["mutation", "heartbeat"] as const)
  test(`Die Owner-Lease bleibt bei langsamen Mutationen und leichtem Heartbeat frisch: ${kind}`, (t) => {
    const { store, open, advance } = fixture(t);
    create(store);
    enqueue(store);
    command(store, "start");
    const before = store.readMeta<{ generation: string; expiresAt: number }>(
      "owner",
    )!;
    let stateWrites = 0;
    store.db.function("slow_state_write", () => {
      stateWrites++;
      advance(16000);
      return 0;
    });
    store.db.exec(`CREATE TEMP TRIGGER slow_state AFTER UPDATE ON main.meta
      WHEN NEW.key='state' BEGIN SELECT slow_state_write(); END;`);
    advance(1000);
    if (kind === "heartbeat") store.heartbeat();
    else
      store.transaction((state) => {
        state.run!.name = "Langsame Zustandsänderung";
      });
    const after = store.readMeta<{
      generation: string;
      expiresAt: number;
      heartbeatAt: string;
    }>("owner")!;
    assert.equal(after.generation, before.generation);
    assert.equal(stateWrites, kind === "mutation" ? 1 : 0);
    if (kind === "mutation")
      assert.ok(after.expiresAt > before.expiresAt + 16000);
    else assert.equal(after.expiresAt, before.expiresAt + 1000);
    assert.equal(after.expiresAt, Date.parse(after.heartbeatAt) + 15000);
    assert.doesNotThrow(() => store.transaction(() => {}));
    assert.throws(() => open(), { code: "CONTROLLER_OWNED" });
    store.close();
    const replacement = open();
    assert.notEqual(
      replacement.readMeta<{ generation: string }>("owner")!.generation,
      after.generation,
    );
  });

test("Eine langsame Heartbeat-Commitphase entzieht dem unveränderten Owner nicht seine nächste Mutation", (t) => {
  const { store, advance } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  const exec = store.db.exec.bind(store.db);
  let slowCommit = true;
  Object.defineProperty(store.db, "exec", {
    configurable: true,
    value(sql: string) {
      exec(sql);
      if (sql === "COMMIT" && slowCommit) {
        slowCommit = false;
        advance(20_000);
      }
    },
  });
  store.heartbeat();
  assert.ok(
    store.readMeta<{ expiresAt: number }>("owner")!.expiresAt <
      Date.parse(store.snapshot().serverTime),
  );
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "activity",
    "Nach langsamem Commit weitergearbeitet",
  );
  assert.equal(
    store.readMeta<{ expiresAt: number }>("owner")!.expiresAt -
      Date.parse(store.snapshot().serverTime),
    15_000,
  );
  const active = store
    .executionState()
    .tasks.find((task) => task.id === selected.task.id)!;
  assert.equal(active.status, "running");
  assert.equal(active.attemptToken, selected.task.attemptToken);
});

test("Verspätete Mutationen und Heartbeats erneuern nur die unverändert eigene Controllerbindung", (t) => {
  const { store, open, advance } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  const owner = store.readMeta<{ generation: string; expiresAt: number }>(
    "owner",
  )!;
  advance(16000);
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "activity",
    "Eigene abgelaufene Bindung unter Schreiblock erneuert",
  );
  assert.throws(() => open(), { code: "CONTROLLER_OWNED" });
  advance(16000);
  store.heartbeat();
  const renewed = store.readMeta<{ generation: string; expiresAt: number }>(
    "owner",
  )!;
  assert.equal(renewed.generation, owner.generation);
  assert.ok(renewed.expiresAt > owner.expiresAt);
  assert.throws(() => open(), { code: "CONTROLLER_OWNED" });
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "activity",
    "Eigene Bindung erneuert",
  );
  const active = store
    .executionState()
    .tasks.find((task) => task.id === selected.task.id)!;
  assert.equal(active.status, "running");
  assert.equal(active.attemptToken, selected.task.attemptToken);
  assert.equal(active.inputHash, selected.task.inputHash);
});

test("Nach Leaseübernahme kann der alte Controller keine Ergebnisse mehr schreiben", (t) => {
  const { store, open, advance } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  advance(16000);
  const replacement = open();
  assert.equal(replacement.snapshot().tasks[0]?.status, "stale");
  assert.throws(() => store.heartbeat(), { code: "LOST_CONTROLLER_LEASE" });
  assert.throws(
    () => store.finish(selected.task.id, selected.task.attemptToken!, output()),
    { code: "LOST_CONTROLLER_LEASE" },
  );
  assert.equal(replacement.snapshot().run?.usage.input, 0);
  store.db.close();
  store.closed = true;
});

test("Abhängige Aufträge sehen Ergebnisse erst nach Abschluss ihrer konkreten Vorgänger", (t) => {
  const { store } = fixture(t);
  create(store, { concurrency: 2 });
  const parent = enqueue(store);
  const child = enqueue(store, [parent.id]);
  command(store, "start");
  const selected = claim(store);
  assert.equal(selected.task.id, parent.id);
  assert.equal(store.claim({}), null);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  accept(store, selected.task.id);
  const dependent = claim(store);
  assert.equal(dependent.task.id, child.id);
  assert.deepEqual(
    (dependent.input.dependencies as { id: string; result: unknown }[])[0]
      ?.result,
    output().result,
  );
});

test("Nach Abbruch dürfen weder verspätete noch doppelte Ergebnisse angenommen werden", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  command(store, "cancel");
  assert.throws(
    () => store.finish(selected.task.id, selected.task.attemptToken!, output()),
    { code: "STALE_ATTEMPT" },
  );
  assert.equal(store.snapshot().tasks[0]?.status, "cancelled");
  assert.equal(store.snapshot().run?.usage.input, 0);
});

test("Ein bestätigtes Ergebnis wird nur einmal gezählt", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  assert.throws(
    () => store.finish(selected.task.id, selected.task.attemptToken!, output()),
    { code: "STALE_ATTEMPT" },
  );
  assert.deepEqual(store.snapshot().run?.usage, {
    input: 20,
    cached: 5,
    output: 10,
  });
});

test("Wiederaufnahme erhält vorgelegte Ergebnisse und markiert unterbrochene Versuche als veraltet", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  enqueue(store);
  command(store, "start");
  const first = claim(store);
  store.finish(first.task.id, first.task.attemptToken!, output());
  const submitted = structuredClone(
    store.snapshot().tasks.find((task) => task.id === first.task.id)!,
  );
  const interrupted = claim(store);
  store.updateWorker(
    interrupted.task.id,
    interrupted.task.attemptToken!,
    "session",
    "saved-session",
  );
  store.close();
  const resumed = open();
  assert.equal(resumed.snapshot().run?.status, "paused");
  assert.deepEqual(
    resumed.snapshot().tasks.find((task) => task.id === first.task.id),
    submitted,
  );
  const stale = resumed
    .snapshot()
    .tasks.find((task) => task.id === interrupted.task.id);
  assert.equal(stale?.status, "stale");
  assert.equal(stale?.sessionId, "saved-session");
  const confirmed = resumed.snapshot();
  assert.throws(
    () =>
      resumed.finish(
        interrupted.task.id,
        interrupted.task.attemptToken!,
        output(),
      ),
    { code: "STALE_ATTEMPT" },
  );
  const current = resumed.snapshot();
  assert.deepEqual(current, confirmed);
});

test("Eine geänderte Kartenquelle entwertet vorgelegte Ergebnisse für die alte Fassung", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  store.close();
  const changed = bundle();
  changed.cards[0]!.hash = "card-2";
  changed.cards[0]!.body = "Bezahle einen Credit: Beende den Run.";
  changed.cards[0]!.sourceHash = "document-2";
  changed.manifest[1]!.hash = "document-2";
  const reopened = open(changed);
  assert.equal(reopened.snapshot().cards[0]?.revision, 2);
  assert.equal(
    reopened.snapshot().tasks[0]?.status,
    "stale",
    "Ein alter Review darf neben einer neuen Kartenfassung nicht weiter als gültig erscheinen.",
  );
});

test("Ein vorgemerkter Auftrag darf nach Quellenwechsel keinen neuen Mechanikrahmen unbemerkt übernehmen", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  store.close();
  const changed = bundle();
  changed.framework = "Rahmen 2: Aktivierung kostet jetzt zwei Aktionen.";
  changed.manifest[0]!.hash = "framework-2";
  const reopened = open(changed);
  if (reopened.snapshot().tasks[0]?.status === "stale") return;
  command(reopened, "start");
  const selected = reopened.claim({});
  assert.ok(
    selected === null || selected.input.framework === bundle().framework,
    "Der Auftrag muss seine alten Eingaben behalten oder sichtbar veralten.",
  );
});

for (const drift of ["card", "role", "semantic_source"] as const)
  test(`Die gezielte Rückgabebindung übernimmt keinen echten ${drift}-Drift`, (t) => {
    const f = fixture(t);
    create(f.store);
    const task = enqueue(f.store);
    command(f.store, "start");
    const original = claim(f.store);
    f.store.finish(task.id, original.task.attemptToken!, output());
    const originalRow = f.store.db
      .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
      .get(task.id)!.value;
    f.store.close();
    const source = bundle(),
      roleSet = structuredClone(roles);
    if (drift === "card") {
      source.cards[0]!.body += " Geänderte Kartenregel.";
      source.cards[0]!.hash = "changed-card";
      source.manifest[1]!.hash = "changed-card-source";
    }
    if (drift === "role") {
      roleSet.find((role) => role.id === task.roleId)!.revision =
        "changed-role";
      roleSet.find((role) => role.id === task.roleId)!.instructions +=
        " Neue Fachregel.";
    }
    if (drift === "semantic_source") {
      source.framework += " Geänderter mechanischer Rahmen.";
      source.manifest[0]!.hash = "changed-framework";
    }
    const reopened = f.open(source, roleSet, "different-runtime");
    assert.equal(
      reopened.snapshot().tasks.find((entry) => entry.id === task.id)!.status,
      "stale",
    );
    assert.throws(
      () =>
        reopened.transaction((state) =>
          reopened.bindReturnedAssignment(
            state,
            state.tasks.find((entry) => entry.id === task.id)!,
          ),
        ),
      { code: "INPUT_CHANGED" },
    );
    assert.equal(
      reopened.snapshot().tasks.find((entry) => entry.id === task.id)!.status,
      "stale",
    );
    assert.equal(
      reopened.db
        .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
        .get(task.id)!.value,
      originalRow,
    );
  });

test("Reiner Runtimewechsel erhält bytegleich gebundene vorgelegte Originale unverändert", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  const original = store.snapshot().tasks[0]!;
  const originalInput = (
    store.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
      .get(original.id) as { value: string }
  ).value;
  const originalOutput = (
    store.db
      .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
      .get(original.id) as { value: string }
  ).value;
  store.close();
  const reopened = open(
    bundle(),
    roles,
    "new-controller-and-lockfile-revision",
  );
  assert.deepEqual(reopened.snapshot().tasks[0], original);
  assert.equal(
    (
      reopened.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
        .get(original.id) as { value: string }
    ).value,
    originalInput,
  );
  assert.equal(
    (
      reopened.db
        .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
        .get(original.id) as { value: string }
    ).value,
    originalOutput,
  );
  assert.equal(
    reopened
      .snapshot()
      .events.filter(
        (event) => event.type === "controller.runtime_sources_retained",
      ).length,
    1,
  );
});

test("Eine alleinige Änderung des Setbriefs entwertet vorhandene Kartenreviews", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  store.close();
  const changed = bundle();
  changed.setBrief.hash = "brief-2";
  const reopened = open(changed);
  assert.equal(reopened.snapshot().tasks[0]?.status, "stale");
  assert.ok(reopened.snapshot().tasks[0]?.result);
  assert.equal(reopened.snapshot().cards[0]?.revision, 1);
});

test("Ein Regelnreview verändert nur seinen begrenzten Prüfstand und erteilt keine Spielabnahme", (t) => {
  const { store } = fixture(t);
  create(store);
  command(store, "enqueue", {
    roleId: "rules-editor",
    cardId: "K2",
    objective: "Prüfe die Präzision des deutschen Regeltexts.",
  });
  command(store, "start");
  const selected = claim(store);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  const submitted = store.snapshot().cards[0]!.gates;
  assert.match(submitted.rules, /vorgelegt/);
  assert.equal(submitted.implementation, card.gates.implementation);
  assert.equal(submitted.ai, card.gates.ai);
  assert.equal(submitted.balance, card.gates.balance);
  command(store, "review", {
    taskId: selected.task.id,
    decision: "accept",
    comment: "Die begrenzte Textprüfung ist nachvollziehbar.",
  });
  const accepted = store.snapshot().cards[0]!.gates;
  assert.match(accepted.rules, /angenommen/);
  assert.equal(accepted.implementation, card.gates.implementation);
  assert.equal(accepted.ai, card.gates.ai);
  assert.equal(accepted.balance, card.gates.balance);
});

test("Zurückgegebene Voraussetzungen können keine neu bestätigte Folgearbeit tragen", (t) => {
  const { store } = fixture(t);
  create(store, { concurrency: 2 });
  const parent = enqueue(store);
  enqueue(store, [parent.id]);
  command(store, "start");
  const initial = claim(store);
  store.finish(initial.task.id, initial.task.attemptToken!, output());
  accept(store, initial.task.id);
  const child = claim(store);
  command(store, "review", {
    taskId: parent.id,
    decision: "changes_requested",
    comment:
      "Die Voraussetzung ist fachlich falsch und muss überarbeitet werden.",
  });
  assert.throws(
    () => store.finish(child.task.id, child.task.attemptToken!, output()),
    "Ein Ergebnis auf zurückgegebener Grundlage muss bei der Annahme scheitern.",
  );
});

test("Unvollständige Verbrauchsdaten dürfen keine gültigen Laufzähler erzeugen", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  assert.throws(
    () =>
      store.finish(selected.task.id, selected.task.attemptToken!, {
        ...output(),
        usage: {} as WorkerOutput["usage"],
      }),
    { code: "INVALID_USAGE" },
  );
  assert.deepEqual(store.snapshot().run?.usage, {
    input: 0,
    cached: 0,
    output: 0,
  });
  assert.equal(store.snapshot().tasks[0]?.status, "running");
});

test("Widersprüchliche Cachemengen werden vor einer Ergebnisübernahme abgewiesen", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  assert.throws(
    () =>
      store.finish(selected.task.id, selected.task.attemptToken!, {
        ...output(),
        usage: { input: 20, cached: 21, output: 5 },
      }),
    { code: "INVALID_USAGE" },
  );
  assert.equal(store.snapshot().tasks[0]?.status, "running");
  assert.deepEqual(store.snapshot().run?.usage, {
    input: 0,
    cached: 0,
    output: 0,
  });
});

test("Rollenmodell wird am Auftrag gebunden und ohne passenden Ausführungsnachweis kein Ergebnis übernommen", (t) => {
  const { store: initial, open } = fixture(t);
  initial.close();
  const execution = {
    model: "fixture-model",
    reasoningEffort: "high",
    source: "fixture role profile",
  };
  const store = open(
    bundle(),
    roles.map((role) => ({ ...role, execution: structuredClone(execution) })),
  );
  create(store);
  const task = enqueue(store);
  assert.deepEqual(task.execution, { requested: execution, observed: null });
  command(store, "start");
  const selected = claim(store);
  assert.deepEqual(selected.input.execution, execution);
  assert.throws(
    () => store.finish(selected.task.id, selected.task.attemptToken!, output()),
    { code: "EXECUTION_MISMATCH" },
  );
  const observed = {
    model: "wrong-model",
    reasoningEffort: "high",
    source: "codex-session-turn-context" as const,
  };
  assert.throws(
    () =>
      store.finish(selected.task.id, selected.task.attemptToken!, {
        ...output(),
        execution: observed,
      }),
    { code: "EXECUTION_MISMATCH" },
  );
  assert.equal(store.snapshot().tasks[0]!.status, "running");
  assert.deepEqual(store.snapshot().run!.usage, {
    input: 0,
    cached: 0,
    output: 0,
  });
  observed.model = execution.model;
  store.finish(selected.task.id, selected.task.attemptToken!, {
    ...output(),
    execution: observed,
  });
  assert.deepEqual(store.snapshot().tasks[0]!.execution?.observed, observed);
});

test("Gemessene Tokengrenzen sperren weitere Aufträge bei erhaltenem Ergebnis", (t) => {
  const { store } = fixture(t);
  create(store, { tokenBudget: 25 });
  enqueue(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "paused");
  assert.equal(store.snapshot().tasks[0]?.status, "submitted");
  assert.equal(store.snapshot().tasks[1]?.status, "queued");
});

test("Ein letzter weicher Tokenüberhang verhindert keinen fertigen Prüfcheckpoint und erlaubt keine Neuvergabe", (t) => {
  const { store } = fixture(t);
  create(store, { tokenBudget: 35 });
  enqueue(store);
  command(store, "start");
  const design = claim(store);
  store.finish(design.task.id, design.task.attemptToken!, output());
  accept(store, design.task.id);
  assert.equal(
    store.snapshot().run!.usage.input + store.snapshot().run!.usage.output,
    30,
  );
  const setReview = claim(store);
  assert.equal(setReview.task.roleId, "set-reviewer");
  store.finish(setReview.task.id, setReview.task.attemptToken!, output());
  accept(store, setReview.task.id);
  assert.equal(
    store.snapshot().run!.usage.input + store.snapshot().run!.usage.output,
    60,
  );

  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "review_ready");
  assert.equal(store.snapshot().tasks.length, 2);
  assert.ok(store.snapshot().tasks.every((task) => task.status === "accepted"));

  command(store, "enqueue", {
    roleId: "designer-experience",
    cardId: "K2",
    objective:
      "Eine weitere Entwurfsalternative würde einen neuen Agentenaufruf benötigen.",
  });
  assert.throws(() => command(store, "start"), { code: "TOKEN_LIMIT" });
  assert.equal(store.snapshot().tasks.at(-1)?.status, "queued");
  assert.equal(store.claim({}), null);
  assert.equal(
    store.snapshot().tasks.filter((task) => task.status === "running").length,
    0,
  );
});

test("Eine Pause beendet nur die Neuvergabe und erhält bereits laufende Arbeit", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  command(store, "pause");
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "paused");
  assert.equal(store.snapshot().tasks[0]?.status, "submitted");
  assert.equal(store.snapshot().tasks[1]?.status, "queued");
});

test("Eine Wiederholung erhält die Sitzung nur bei unverändertem Quellenstand", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "session",
    "same-input-session",
  );
  store.fail(
    selected.task.id,
    selected.task.attemptToken!,
    new Error("Nachweisbarer Verbindungsabbruch"),
  );
  command(store, "retry", { taskId: selected.task.id });
  assert.equal(store.snapshot().tasks[0]?.sessionId, "same-input-session");
  const retried = claim(store);
  assert.equal(retried.task.attempt, 2);
  assert.equal(retried.task.sessionId, "same-input-session");
  assert.notEqual(retried.task.attemptToken, selected.task.attemptToken);
  assert.throws(
    () => store.finish(selected.task.id, selected.task.attemptToken!, output()),
    { code: "STALE_ATTEMPT" },
  );
});

test("Eine geänderte Kartenquelle darf bei Wiederholung keine alte Agentensitzung wiederverwenden", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "session",
    "old-card-session",
  );
  store.fail(
    selected.task.id,
    selected.task.attemptToken!,
    new Error("Verbindungsabbruch"),
  );
  store.close();
  const changed = bundle();
  changed.cards[0]!.hash = "card-2";
  changed.cards[0]!.sourceHash = "document-2";
  changed.manifest[1]!.hash = "document-2";
  const reopened = open(changed);
  command(reopened, "retry", { taskId: selected.task.id });
  assert.equal(reopened.snapshot().tasks[0]?.sessionId, null);
  command(reopened, "start");
  assert.equal(claim(reopened).task.sessionId, null);
});

test("Eine geänderte Rollenregel darf bei Wiederholung keine alte Agentensitzung wiederverwenden", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "session",
    "old-role-session",
  );
  store.fail(
    selected.task.id,
    selected.task.attemptToken!,
    new Error("Verbindungsabbruch"),
  );
  store.close();
  const changedRoles = structuredClone(roles);
  changedRoles.find((role) => role.id === "designer-systems")!.revision =
    "role-2";
  const reopened = open(bundle(), changedRoles);
  command(reopened, "retry", { taskId: selected.task.id });
  assert.equal(reopened.snapshot().tasks[0]?.sessionId, null);
});

test("Eine nachträglich zurückgegebene Voraussetzung entwertet auch schon abgeschlossene Nachfolger", (t) => {
  const { store } = fixture(t);
  create(store);
  const parent = enqueue(store);
  const child = enqueue(store, [parent.id]);
  const grandchild = enqueue(store, [child.id]);
  command(store, "start");
  for (let i = 0; i < 3; i++) {
    const selected = claim(store);
    store.finish(selected.task.id, selected.task.attemptToken!, output());
    accept(store, selected.task.id);
  }
  command(store, "review", {
    taskId: parent.id,
    decision: "changes_requested",
    comment: "Die Kostengrundlage muss korrigiert werden.",
  });
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === child.id)?.status,
    "stale",
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === grandchild.id)?.status,
    "stale",
  );
  assert.ok(
    store.snapshot().tasks.find((task) => task.id === child.id)?.result,
    "Das alte Ergebnis bleibt als ausdrücklich veralteter Nachweis erhalten.",
  );
});

test("Eine zurückgegebene Prüfung kann mit ihrer konkreten Begründung erneut bearbeitet werden", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const initial = claim(store);
  store.finish(initial.task.id, initial.task.attemptToken!, output());
  const feedback =
    "Prüfe die Reparaturkosten erneut; du hast die zusätzliche Aktion übersehen.";
  command(store, "review", {
    taskId: initial.task.id,
    decision: "changes_requested",
    comment: feedback,
  });
  command(store, "retry", { taskId: initial.task.id });
  const repeated = claim(store);
  assert.equal(repeated.task.id, initial.task.id);
  assert.equal(repeated.input.feedback, feedback);
  assert.equal(repeated.task.attempt, 2);
  assert.notEqual(repeated.task.inputHash, initial.task.inputHash);
});

test("Ein Designlauf legt vor seinem Abschluss einen gemeinsamen Setreview mit Setbrief vor", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const individual = claim(store);
  store.finish(individual.task.id, individual.task.attemptToken!, output());
  accept(store, individual.task.id);
  const overview = claim(store);
  assert.equal(overview.task.roleId, "set-reviewer");
  assert.equal(overview.task.cardId, null);
  assert.deepEqual(overview.input.setBrief, bundle().setBrief);
  assert.equal(overview.input.setOverview.length, 1);
  assert.equal(overview.input.setOverview[0]?.id, "K2");
  assert.notEqual(store.snapshot().run?.status, "review_ready");
  store.finish(overview.task.id, overview.task.attemptToken!, output());
  accept(store, overview.task.id);
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "review_ready");
});

test("Neue Designarbeit nach einem Setreview benötigt eine aktuelle Gesamtprüfung dieser Folgearbeit", (t) => {
  const { store } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const first = claim(store);
  store.finish(first.task.id, first.task.attemptToken!, output());
  accept(store, first.task.id);
  const initialSetReview = claim(store);
  store.finish(
    initialSetReview.task.id,
    initialSetReview.task.attemptToken!,
    output(),
  );
  accept(store, initialSetReview.task.id);
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "review_ready");

  command(store, "enqueue", {
    roleId: "designer-experience",
    cardId: "K2",
    objective:
      "Erarbeite nach dem ersten Setreview eine alternative Kartenfunktion.",
  });
  command(store, "start");
  const followup = claim(store);
  store.finish(followup.task.id, followup.task.attemptToken!, {
    ...output(),
    result: {
      ...output().result,
      verdict: "revise",
      proposal: {
        title: "Boreas",
        body: "Beende den Run oder erhalte zwei Credits.",
        rationale: "Neue Alternative aus der Folgearbeit.",
      },
    },
  });
  accept(store, followup.task.id);
  const renewed = store.claim({});
  assert.ok(
    renewed,
    "Die alte Gesamtprüfung enthält die neue Entwurfsalternative noch nicht.",
  );
  assert.equal(renewed.task.roleId, "set-reviewer");
  assert.ok(
    renewed.task.id !== initialSetReview.task.id ||
      renewed.task.attempt > initialSetReview.task.attempt,
  );
  assert.ok(renewed.task.dependsOn.includes(followup.task.id));
});

test("Fehlender Spielraum für die Gesamtprüfung wird als offener Prüfbedarf sichtbar", (t) => {
  const { store } = fixture(t);
  create(store, { maxTasks: 1 });
  enqueue(store);
  command(store, "start");
  const individual = claim(store);
  store.finish(individual.task.id, individual.task.attemptToken!, output());
  accept(store, individual.task.id);
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "attention");
  assert.match(store.snapshot().run?.reason ?? "", /Set|Gesamt/i);
});

test("Ein reiner Umgebungsprüflauf erfindet keinen fachfremden Kartenreview", (t) => {
  const { store } = fixture(t);
  create(store, { maxTasks: 1 });
  command(store, "enqueue", {
    roleId: "studio-quality",
    cardId: null,
    objective: "Prüfe den gespeicherten Studioprozess.",
  });
  command(store, "start");
  const quality = claim(store);
  store.finish(quality.task.id, quality.task.attemptToken!, output());
  accept(store, quality.task.id);
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "review_ready");
  assert.equal(store.snapshot().tasks.length, 1);
});

test("Die Auftragsgrenze verhindert atomar eine unvollständige vorbereitete Prüfrunde", (t) => {
  const { store } = fixture(t);
  assert.throws(
    () =>
      command(store, "create_run", {
        name: "Zu eng",
        limits: {
          concurrency: 1,
          maxTasks: 2,
          maxMinutes: 10,
          tokenBudget: null,
        },
        seedCardId: "K2",
      }),
    { code: "TASK_LIMIT" },
  );
  assert.equal(store.snapshot().run, null);
  assert.equal(store.snapshot().tasks.length, 0);
});
