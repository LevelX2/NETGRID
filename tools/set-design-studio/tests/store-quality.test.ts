import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { StudioStore } from "../src/store.ts";
import type { Card, Command, Role } from "../src/contracts.ts";
import type { SourceBundle } from "../src/sources.ts";
import type { WorkerOutput } from "../src/adapter.ts";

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
    store,
    open,
    advance: (milliseconds: number) => {
      now += milliseconds;
    },
  };
}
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
  assert.equal(reopened.runDetail(originalRun.id).tasks[0]!.status, "submitted");
  assert.deepEqual(reopened.snapshot().previousRuns, [originalRun]);
});

test("Die konkurrierende Controllerübernahme wird während der Lease verweigert", (t) => {
  const { store, open } = fixture(t);
  create(store);
  assert.throws(() => open(), { code: "CONTROLLER_OWNED" });
  assert.equal(store.snapshot().run?.status, "ready");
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
  assert.equal(
    resumed.snapshot().tasks.find((task) => task.id === first.task.id)?.status,
    "submitted",
  );
  const stale = resumed
    .snapshot()
    .tasks.find((task) => task.id === interrupted.task.id);
  assert.equal(stale?.status, "stale");
  assert.equal(stale?.sessionId, "saved-session");
  assert.throws(
    () =>
      resumed.finish(
        interrupted.task.id,
        interrupted.task.attemptToken!,
        output(),
      ),
    { code: "STALE_ATTEMPT" },
  );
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

test("Eine geänderte Ausführungsumgebung entwertet vorliegende Ergebnisse auch bei gleichen Kartendokumenten", (t) => {
  const { store, open } = fixture(t);
  create(store);
  enqueue(store);
  command(store, "start");
  const selected = claim(store);
  store.finish(selected.task.id, selected.task.attemptToken!, output());
  store.close();
  const reopened = open(
    bundle(),
    roles,
    "new-controller-and-lockfile-revision",
  );
  assert.equal(reopened.snapshot().tasks[0]?.status, "stale");
  assert.ok(reopened.snapshot().tasks[0]?.result);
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
