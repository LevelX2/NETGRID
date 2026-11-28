import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import {
  WorkerFailure,
  type AgentAdapter,
  type AgentInput,
  type WorkerOutput,
} from "../src/adapter.ts";
import type {
  Command,
  Role,
  SubmissionRepair,
  WorkerResult,
} from "../src/contracts.ts";
import { StudioController } from "../src/controller.ts";
import { StudioStore } from "../src/store.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioError, isRepairableSubmissionError } from "../src/validation.ts";

const repository = fileURLToPath(new URL("../../..", import.meta.url));
const execution = {
  model: "fixture-model",
  reasoningEffort: "high",
  source: "codex-session-turn-context" as const,
};
const usage = { input: 20, cached: 5, output: 8 };
const roles: Role[] = [
  "naming-editor",
  "studio-quality",
  "review-acceptance",
  "set-reviewer",
].map((id) => ({
  id,
  name: id,
  description: "Begrenzte unabhängige Fachleistung",
  instructions: "Prüfe nur die gebundenen Quellen.",
  skillPath: "fixture",
  revision: hash(id),
  executable: true,
  execution: {
    model: execution.model,
    reasoningEffort: execution.reasoningEffort,
    source: "fixture",
  },
}));
function result(): WorkerResult {
  return {
    summary: "Begrenzte Namensprüfung.",
    verdict: "pass",
    findings: [],
    proposal: null,
    nextStep: "Unabhängig prüfen.",
    reviewDecisions: [],
    localizations: null,
  };
}
function output(valid = true): WorkerOutput {
  const value = result();
  if (!valid) value.summary = "";
  return {
    result: value,
    rawResponse: JSON.stringify(value),
    usage: { ...usage },
    execution,
  };
}
function command(
  store: StudioStore,
  name: Command["command"],
  payload: Record<string, unknown> = {},
) {
  store.command({
    command: name,
    payload,
    idempotencyKey: randomUUID(),
    expectedRevision: store.snapshot().revision,
  });
}
function fixture(t: TestContext) {
  const directory = mkdtempSync(
    path.join(tmpdir(), "netgrid-submission-repair-"),
  );
  const file = path.join(directory, "studio.sqlite");
  const source: SourceBundle = {
    repository,
    framework: "Nur gebundene theoretische Leistung.",
    cards: [],
    titles: [],
    setBrief: {
      title: "Testset",
      body: "Ein verständliches Set.",
      hash: hash("brief"),
      sourcePath: "brief.md",
    },
    manifest: [{ path: "brief.md", hash: hash("brief") }],
  };
  const opened: StudioStore[] = [];
  const open = (
    runtimeRevision = "runtime-one",
    changedSource = source,
    changedRoles = roles,
  ) => {
    const store = new StudioStore(file, changedSource, changedRoles, {
      runtimeRevision,
    });
    opened.push(store);
    return store;
  };
  const store = open();
  t.after(() => {
    for (const current of opened) if (!current.closed) current.close();
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  command(store, "create_run", {
    name: "Einreichungsprüfung",
    limits: { concurrency: 1, maxTasks: 20, maxMinutes: 10, tokenBudget: null },
  });
  const enqueue = (roleId = "naming-editor", dependsOn: string[] = []) => {
    command(store, "enqueue", {
      roleId,
      cardId: null,
      objective: "Prüfe die Namenspaare im begrenzten Auftrag.",
      dependsOn,
    });
    return store.snapshot().tasks.at(-1)!;
  };
  return { store, open, enqueue };
}
async function settle(controller: StudioController) {
  for (let i = 0; controller.active.size && i < 200; i++)
    await new Promise((resolve) => setTimeout(resolve, 1));
  assert.equal(controller.active.size, 0);
  assert.equal(controller.fatal, null);
}
function rejected(errorCode = "INVALID_WORKER_RESULT", complete = true) {
  return new WorkerFailure(
    new StudioError(
      errorCode,
      "Konkreter Fehler der eingereichten Antwort.",
      422,
    ),
    { usage: { ...usage }, source: "sdk_turn", complete },
    null,
    { response: output(false).rawResponse!, execution },
  );
}

test("Ein originales 4000-Zeichen-Fragment bleibt exakt belegt und eine blockierte Abnahme kann öffentlich neu beurteilt werden", (t) => {
  const f = fixture(t);
  const task = f.enqueue();
  command(f.store, "start");
  const first = f.store.claim({})!;
  f.store.updateWorker(
    task.id,
    first.task.attemptToken!,
    "session",
    randomUUID(),
  );
  const original = output();
  original.result.proposal = {
    title: "Originale Prüfbegründung",
    body: "Konkrete Teilprüfung.",
    rationale: "Prüfung ".repeat(600).slice(0, 3991) + "abschließ",
  };
  assert.equal(original.result.proposal.rationale.length, 4000);
  original.rawResponse = JSON.stringify(original.result);
  f.store.finish(task.id, first.task.attemptToken!, original);
  const originalRow = f.store.db
    .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
    .get(task.id)!.value;
  const review = f.store.claim({})!;
  const dependency = (
    review.input.dependencies as {
      id: string;
      result: WorkerResult;
      resultEvidence: {
        kind: string;
        resultHash: string;
        rawResponse: { status: string; hash: string };
      };
    }[]
  )[0]!;
  assert.equal(dependency.id, task.id);
  assert.deepEqual(dependency.result, original.result);
  assert.equal(dependency.resultEvidence.kind, "exact_stored_worker_result");
  assert.equal(
    dependency.resultEvidence.resultHash,
    hash(JSON.stringify(original.result)),
  );
  assert.equal(
    dependency.resultEvidence.rawResponse.status,
    "recorded_and_matches",
  );
  assert.equal(
    dependency.resultEvidence.rawResponse.hash,
    hash(original.rawResponse),
  );
  const blocked = output();
  blocked.result.verdict = "blocked";
  blocked.result.reviewDecisions = [
    {
      taskId: task.id,
      inputHash: first.task.inputHash,
      decision: "blocked",
      reason: "Ursprüngliche vollständige Ergebnisbereitstellung klären.",
    },
  ];
  blocked.rawResponse = JSON.stringify(blocked.result);
  f.store.updateWorker(
    review.task.id,
    review.task.attemptToken!,
    "session",
    randomUUID(),
  );
  f.store.finish(review.task.id, review.task.attemptToken!, blocked);
  const blockedRow = f.store.db
    .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
    .get(review.task.id)!.value;
  f.store.close();
  const reopened = f.open("verified-result-provenance-runtime");
  command(reopened, "retry", { taskId: review.task.id });
  command(reopened, "start");
  const second = reopened.claim({})!;
  assert.equal(second.task.id, review.task.id);
  assert.equal(second.task.attempt, 2);
  assert.equal(second.task.sessionId, null);
  assert.deepEqual(
    second.input.dependencies as typeof review.input.dependencies,
    review.input.dependencies,
  );
  const returned = output();
  returned.result.reviewDecisions = [
    {
      taskId: task.id,
      inputHash: first.task.inputHash,
      decision: "changes_requested",
      reason:
        "Das belegte Original endet selbst unvollständig. Ergänze die fehlende Kartenprüfung konkret.",
    },
  ];
  returned.rawResponse = JSON.stringify(returned.result);
  reopened.updateWorker(
    second.task.id,
    second.task.attemptToken!,
    "session",
    randomUUID(),
  );
  reopened.finish(second.task.id, second.task.attemptToken!, returned);
  assert.throws(() => command(reopened, "retry", { taskId: second.task.id }), {
    code: "TASK_STATE",
  });
  const rework = reopened.claim({})!;
  assert.equal(rework.task.id, task.id);
  assert.equal(rework.task.attempt, 2);
  assert.equal(rework.task.sourceRevision, second.task.sourceRevision);
  assert.notEqual(rework.task.sourceRevision, first.task.sourceRevision);
  assert.equal(rework.task.sessionId, null);
  assert.equal(
    reopened.db
      .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
      .get(task.id)!.value,
    originalRow,
  );
  assert.equal(
    reopened.db
      .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
      .get(review.task.id)!.value,
    blockedRow,
  );
});

for (const corruption of [
  "missing_output",
  "different_task_result",
  "different_raw_result",
] as const)
  test(`Ergebnisprovenienz sperrt ${corruption} vor einem Abnahmeaufruf`, (t) => {
    const f = fixture(t),
      task = f.enqueue();
    command(f.store, "start");
    const selected = f.store.claim({})!;
    f.store.updateWorker(
      task.id,
      selected.task.attemptToken!,
      "session",
      randomUUID(),
    );
    const value = output();
    if (corruption === "different_raw_result")
      value.rawResponse = JSON.stringify({
        ...value.result,
        summary: "Anderes Original.",
      });
    f.store.finish(task.id, selected.task.attemptToken!, value);
    if (corruption === "missing_output")
      f.store.db.prepare("DELETE FROM outputs WHERE taskId=?").run(task.id);
    if (corruption === "different_task_result")
      f.store.transaction((state) => {
        state.tasks.find((entry) => entry.id === task.id)!.result!.summary =
          "Veränderte Auslieferung.";
      });
    assert.equal(f.store.claim({}), null);
    const blocked = f.store
      .snapshot()
      .tasks.find((entry) => entry.roleId === "review-acceptance")!;
    assert.equal(blocked.status, "failed");
    assert.equal(
      blocked.error!.code,
      {
        missing_output: "REVIEW_ORIGINAL_RESULT_MISSING",
        different_task_result: "REVIEW_ORIGINAL_RESULT_MISMATCH",
        different_raw_result: "REVIEW_ORIGINAL_RAW_MISMATCH",
      }[corruption],
    );
    assert.equal(blocked.attempt, 0);
  });

test("Korrektur bleibt auf demselben Input/Versuch/Sitzung und erhält alle Turns für die unabhängige Abnahme", async (t) => {
  const { store, enqueue } = fixture(t);
  const task = enqueue();
  command(store, "start");
  const calls: {
    input: AgentInput;
    session: string | null;
    repair?: SubmissionRepair;
  }[] = [];
  const session = randomUUID();
  const adapter: AgentAdapter = {
    async execute(input, sessionId, callbacks, _signal, repair) {
      calls.push({
        input: structuredClone(input),
        session: sessionId,
        ...(repair ? { repair } : {}),
      });
      callbacks.session(session);
      return output(calls.length > 1);
    },
  };
  const controller = new StudioController(store, adapter, repository);
  controller.tick();
  await settle(controller);
  assert.equal(calls.length, 2);
  assert.equal(calls[0]!.session, null);
  assert.equal(calls[1]!.session, session);
  assert.deepEqual(calls[0]!.input, calls[1]!.input);
  assert.equal(
    calls[1]!.repair!.rejection.diagnostic.code,
    "INVALID_WORKER_RESULT",
  );
  assert.equal(calls[1]!.repair!.rejection.response, output(false).rawResponse);
  const stored = store.snapshot().tasks.find((entry) => entry.id === task.id)!;
  assert.equal(stored.attempt, 1);
  assert.equal(stored.status, "submitted");
  assert.equal(stored.acceptance, null);
  assert.deepEqual(stored.usage, { input: 40, cached: 10, output: 16 });
  assert.deepEqual(store.snapshot().run!.usage, stored.usage);
  assert.equal(store.rejectedSubmissions(task.id, 1).length, 1);
  assert.equal(store.snapshot().usageCoverage.complete, true);
  const acceptance = store.claim({});
  assert.equal(acceptance?.task.roleId, "review-acceptance");
  const dependency = (
    acceptance!.input.dependencies as {
      id: string;
      submissionRejections: unknown[];
    }[]
  ).find((entry) => entry.id === task.id)!;
  assert.equal(dependency.submissionRejections.length, 1);
  assert.equal(
    acceptance!.input.reviewEvidence!.targets[0]!.inputHash,
    stored.inputHash,
  );
});

test("Nach zwei Korrekturen blockiert nur der fehlerhafte Auftrag samt abhängiger Queue", async (t) => {
  const { store, enqueue } = fixture(t);
  const task = enqueue();
  const child = enqueue("studio-quality", [task.id]);
  const unrelated = enqueue("studio-quality");
  command(store, "start");
  let calls = 0;
  const sessions = new Map<string, string>();
  const controller = new StudioController(
    store,
    {
      async execute(input, _session, callbacks, _signal, repair) {
        const session = sessions.get(input.task.id) ?? randomUUID();
        sessions.set(input.task.id, session);
        callbacks.session(session);
        if (input.task.id === task.id) {
          calls++;
          assert.equal(repair?.correction ?? 0, calls - 1);
          return output(false);
        }
        return output();
      },
    },
    repository,
  );
  controller.tick();
  await settle(controller);
  assert.equal(calls, 3);
  let failed = store.snapshot().tasks.find((entry) => entry.id === task.id)!;
  assert.equal(failed.status, "failed");
  assert.equal(failed.attempt, 1);
  assert.equal(failed.submissionBlock!.taskId, task.id);
  assert.equal(store.snapshot().run!.status, "running");
  controller.tick();
  await settle(controller);
  assert.equal(
    store.snapshot().tasks.find((entry) => entry.id === unrelated.id)!.status,
    "submitted",
  );
  assert.equal(
    store.snapshot().tasks.find((entry) => entry.id === child.id)!.status,
    "queued",
  );
  assert.equal(
    store.snapshot().tasks.find((entry) => entry.id === child.id)!
      .submissionBlock!.taskId,
    task.id,
  );
  assert.deepEqual(store.snapshot().run!.usage, {
    input: 80,
    cached: 20,
    output: 32,
  });
  const rejected = store.rejectedSubmissions(task.id, 1);
  assert.deepEqual(
    rejected.map((entry) => entry.correctionRequested),
    [true, true, false],
  );
  assert.equal(rejected.length, 3);
  assert.ok(
    rejected.every(
      (entry) =>
        entry.inputHash === failed.inputHash &&
        entry.response === output(false).rawResponse,
    ),
  );
});

test("Abbruch nach gespeichertem Rejection belastet denselben Versuch nur mit belegten Folgetokens", async (t) => {
  const { store, enqueue } = fixture(t);
  const task = enqueue();
  command(store, "start");
  let calls = 0;
  const session = randomUUID();
  const controller = new StudioController(
    store,
    {
      async execute(_input, _session, callbacks) {
        callbacks.session(session);
        calls++;
        if (calls === 1) throw rejected();
        throw new WorkerFailure(
          new StudioError("AGENT_STREAM_ERROR", "Turn abgebrochen", 502),
          {
            usage: { input: 3, cached: 0, output: 1 },
            source: "session_counters",
            complete: false,
          },
        );
      },
    },
    repository,
  );
  controller.tick();
  await settle(controller);
  assert.equal(calls, 2);
  assert.deepEqual(store.snapshot().run!.usage, {
    input: 23,
    cached: 5,
    output: 9,
  });
  assert.equal(
    store.snapshot().tasks.find((entry) => entry.id === task.id)!.error!.code,
    "AGENT_STREAM_ERROR",
  );
  assert.equal(store.snapshot().usageCoverage.partialAttempts, 1);
  assert.equal(store.rejectedSubmissions(task.id, 1).length, 1);
});

test("Fehlender Verbrauch des Korrekturturns wird neben bereits gebuchtem Verbrauch sichtbar unvollständig", async (t) => {
  const { store, enqueue } = fixture(t);
  enqueue();
  command(store, "start");
  let calls = 0;
  const session = randomUUID();
  const controller = new StudioController(
    store,
    {
      async execute(_input, _session, callbacks) {
        callbacks.session(session);
        if (++calls === 1) throw rejected();
        throw new WorkerFailure(
          new StudioError("AGENT_STREAM_ERROR", "Turn ohne Zähler", 502),
          null,
          { code: "SESSION_USAGE_MISSING", message: "Keine Folgezähler." },
        );
      },
    },
    repository,
  );
  controller.tick();
  await settle(controller);
  assert.deepEqual(store.snapshot().run!.usage, usage);
  assert.equal(store.snapshot().usageCoverage.complete, false);
  assert.equal(store.snapshot().usageCoverage.partialAttempts, 1);
});

test("Neustart bewahrt abgewiesene Originale und gebuchte Turns ohne eine automatische Wiederaufnahme", (t) => {
  const { store, open, enqueue } = fixture(t);
  const task = enqueue();
  command(store, "start");
  const selected = store.claim({})!;
  store.updateWorker(
    task.id,
    selected.task.attemptToken!,
    "session",
    randomUUID(),
  );
  assert.equal(
    store.rejectSubmission(task.id, selected.task.attemptToken!, rejected())!
      .kind,
    "repair",
  );
  store.close();
  const reopened = open();
  assert.equal(
    reopened.snapshot().tasks.find((entry) => entry.id === task.id)!.status,
    "stale",
  );
  assert.deepEqual(reopened.snapshot().run!.usage, usage);
  assert.equal(
    reopened.rejectedSubmissions(task.id, 1)[0]!.response,
    output(false).rawResponse,
  );
  assert.equal(reopened.snapshot().usageCoverage.partialAttempts, 1);
  assert.equal(reopened.claim({}), null);
});

test("Doppelte/verspätete Einreichungen können weder Reparaturen anlegen noch fremde Turns buchen", (t) => {
  const { store, enqueue } = fixture(t);
  const task = enqueue();
  command(store, "start");
  const selected = store.claim({})!;
  store.updateWorker(
    task.id,
    selected.task.attemptToken!,
    "session",
    randomUUID(),
  );
  command(store, "cancel");
  assert.throws(
    () =>
      store.rejectSubmission(task.id, selected.task.attemptToken!, rejected()),
    { code: "STALE_ATTEMPT" },
  );
  assert.equal(store.rejectedSubmissions(task.id, 1).length, 0);
  assert.deepEqual(store.snapshot().run!.usage, {
    input: 0,
    cached: 0,
    output: 0,
  });
});

test("Source-, Fencing-, Unabhängigkeits- und Ausführungsfehler werden niemals zu Outputreparaturen", () => {
  for (const code of [
    "INPUT_CHANGED",
    "SOURCE_CHANGED",
    "PROJECT_PARENT_DRIFT",
    "PROJECT_TASK_UNBOUND",
    "SELF_REVIEW",
    "REVIEW_SESSION_NOT_INDEPENDENT",
    "REVIEW_HASH_MISMATCH",
    "EXECUTION_MISMATCH",
    "INVALID_USAGE",
    "UNEXPECTED_TOOL_USE",
    "STALE_ATTEMPT",
    "LOST_CONTROLLER_LEASE",
  ])
    assert.equal(
      isRepairableSubmissionError(new StudioError(code, "Sperrgrund")),
      false,
      code,
    );
});

test("Ein Sitzungswechsel im Korrekturversuch bleibt ein harter Fehler", async (t) => {
  const { store, enqueue } = fixture(t);
  enqueue();
  command(store, "start");
  let calls = 0;
  const controller = new StudioController(
    store,
    {
      async execute(_input, _session, callbacks) {
        callbacks.session(randomUUID());
        return output(++calls > 1);
      },
    },
    repository,
  );
  controller.tick();
  await settle(controller);
  assert.equal(
    store.snapshot().tasks[0]!.error!.code,
    "AGENT_SESSION_MISMATCH",
  );
  assert.equal(
    store.rejectedSubmissions(store.snapshot().tasks[0]!.id, 1).length,
    1,
  );
});

test("Runtimeupdate erhält accepted/submitted Originale und bindet ausschließlich ungestartete Queuejobs neu", (t) => {
  const { store, open, enqueue } = fixture(t);
  const acceptedTask = enqueue();
  const submittedTask = enqueue();
  const queuedTask = enqueue();
  command(store, "start");
  const first = store.claim({})!;
  store.updateWorker(
    first.task.id,
    first.task.attemptToken!,
    "session",
    randomUUID(),
  );
  store.finish(first.task.id, first.task.attemptToken!, output());
  command(store, "review", {
    taskId: acceptedTask.id,
    decision: "accept",
    comment: "Explizite Testannahme der begrenzten Fachleistung.",
  });
  const second = store.claim({})!;
  store.updateWorker(
    second.task.id,
    second.task.attemptToken!,
    "session",
    randomUUID(),
  );
  store.finish(second.task.id, second.task.attemptToken!, output());
  const originals = store
    .snapshot()
    .tasks.filter((task) =>
      [acceptedTask.id, submittedTask.id].includes(task.id),
    );
  const sourceRevision = second.task.sourceRevision;
  store.close();
  const reopened = open("runtime-two");
  assert.deepEqual(
    reopened
      .snapshot()
      .tasks.filter((task) =>
        [acceptedTask.id, submittedTask.id].includes(task.id),
      ),
    originals,
  );
  assert.equal(
    reopened.snapshot().tasks.find((task) => task.id === queuedTask.id)!.status,
    "queued",
  );
  command(reopened, "start");
  const next = reopened.claim({})!;
  assert.equal(next.task.id, queuedTask.id);
  assert.equal(next.task.attempt, 1);
  assert.notEqual(next.task.sourceRevision, sourceRevision);
  reopened.updateWorker(
    next.task.id,
    next.task.attemptToken!,
    "session",
    randomUUID(),
  );
  reopened.finish(next.task.id, next.task.attemptToken!, output());
  const review = reopened.claim({})!;
  assert.equal(review.task.roleId, "review-acceptance");
  const reviewResult = result();
  reviewResult.reviewDecisions = review.task.reviewOf.map((id) => ({
    taskId: id,
    inputHash: reopened.snapshot().tasks.find((task) => task.id === id)!
      .inputHash,
    decision: "accept",
    reason: "Originalinput und begrenzte Fachleistung unabhängig geprüft.",
  }));
  reopened.updateWorker(
    review.task.id,
    review.task.attemptToken!,
    "session",
    randomUUID(),
  );
  reopened.finish(review.task.id, review.task.attemptToken!, {
    ...output(),
    result: reviewResult,
    rawResponse: JSON.stringify(reviewResult),
  });
  assert.equal(
    reopened.snapshot().tasks.find((task) => task.id === submittedTask.id)!
      .status,
    "accepted",
  );
  assert.equal(
    reopened.snapshot().tasks.find((task) => task.id === submittedTask.id)!
      .sourceRevision,
    sourceRevision,
  );
});

test("Dieselbe technische Submissionnummer kann einen abgeschlossenen SDK-Turn nicht doppelt buchen", (t) => {
  const { store, enqueue } = fixture(t);
  const task = enqueue();
  command(store, "start");
  const selected = store.claim({})!;
  store.updateWorker(
    task.id,
    selected.task.attemptToken!,
    "session",
    randomUUID(),
  );
  assert.equal(
    store.rejectSubmission(task.id, selected.task.attemptToken!, rejected(), 1)!
      .kind,
    "repair",
  );
  assert.throws(
    () =>
      store.rejectSubmission(
        task.id,
        selected.task.attemptToken!,
        rejected(),
        1,
      ),
    { code: "STALE_SUBMISSION" },
  );
  assert.equal(store.rejectedSubmissions(task.id, 1).length, 1);
  assert.deepEqual(store.snapshot().run!.usage, usage);
});

test("Runtimeabhängiger Studioqualitätsbericht bleibt beim Runtimewechsel ausdrücklich veraltet", (t) => {
  const { store, open, enqueue } = fixture(t);
  const task = enqueue("studio-quality");
  command(store, "start");
  const selected = store.claim({})!;
  store.finish(task.id, selected.task.attemptToken!, output());
  store.close();
  const reopened = open("runtime-two");
  assert.equal(
    reopened.snapshot().tasks.find((entry) => entry.id === task.id)!.status,
    "stale",
  );
  assert.deepEqual(
    reopened.snapshot().tasks.find((entry) => entry.id === task.id)!.result,
    output().result,
  );
});
