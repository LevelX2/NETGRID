import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { WorkerFailure, type WorkerOutput } from "../src/adapter.ts";
import type { Command, Role, WorkerResult } from "../src/contracts.ts";
import { StudioStore } from "../src/store.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioError } from "../src/validation.ts";

const usage = { input: 20, cached: 4, output: 8 };
const execution = {
  model: "fixture-model",
  reasoningEffort: "high",
  source: "codex-session-turn-context" as const,
};
const roles: Role[] = ["rules-editor", "review-acceptance", "set-reviewer"].map(
  (id) => ({
    id,
    name: id,
    description: id,
    instructions: "Prüfe die gebundenen Quellen vollständig.",
    skillPath: "fixture",
    revision: hash(id),
    executable: true,
    execution: {
      model: execution.model,
      reasoningEffort: execution.reasoningEffort,
      source: "fixture",
    },
  }),
);
function output(): WorkerOutput {
  const result: WorkerResult = {
    verdict: "pass",
    summary: "Gebundene Fachleistung.",
    findings: [],
    proposal: null,
    reviewDecisions: [],
    localizations: null,
    nextStep: "Unabhängig beurteilen.",
  };
  return {
    result,
    rawResponse: JSON.stringify(result),
    usage: { ...usage },
    execution,
  };
}
function command(
  store: StudioStore,
  name: Command["command"],
  payload: Record<string, unknown> = {},
  idempotencyKey = randomUUID(),
) {
  const value = {
    command: name,
    payload,
    idempotencyKey,
    expectedRevision: store.snapshot().revision,
  };
  return { command: value, revision: store.command(value) };
}
function fixture(t: TestContext, fixedNow?: number) {
  const directory = mkdtempSync(path.join(tmpdir(), "netgrid-lead-retry-"));
  const file = path.join(directory, "studio.sqlite");
  const source: SourceBundle = {
    repository: directory,
    framework: "Nur theoretische Designarbeit.",
    cards: [],
    titles: [],
    authoringSources: [],
    manifest: [{ path: "brief.md", hash: hash("brief") }],
    setBrief: {
      title: "Set",
      body: "Gebundener Auftrag.",
      hash: hash("brief"),
      sourcePath: "brief.md",
    },
  };
  const opened: StudioStore[] = [];
  const open = (runtimeRevision = "runtime-one") => {
    const store = new StudioStore(file, source, roles, { runtimeRevision, ...(fixedNow === undefined ? {} : { now: () => fixedNow }) });
    opened.push(store);
    return store;
  };
  const store = open();
  t.after(() => {
    for (const item of opened) if (!item.closed) item.close();
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  command(store, "create_run", {
    name: "Lead-Rückgabeprüfung",
    limits: {
      concurrency: 1,
      maxTasks: 40,
      maxMinutes: 10,
      tokenBudget: null,
    },
  });
  command(store, "enqueue", {
    roleId: "rules-editor",
    cardId: null,
    objective: "Prüfe die vollständige gebundene Kartenfrage.",
    dependsOn: [],
  });
  const task = store.snapshot().tasks.at(-1)!;
  command(store, "start");
  return { store, open, task };
}
function claim(store: StudioStore) {
  const selected = store.claim({});
  assert.ok(selected);
  return selected;
}
function finish(
  store: StudioStore,
  selected: ReturnType<typeof claim>,
  value = output(),
) {
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "session",
    randomUUID(),
  );
  store.finish(selected.task.id, selected.task.attemptToken!, value);
}
function rejectSubmission(store: StudioStore, targetId: string) {
  const selected = claim(store);
  assert.equal(selected.task.id, targetId);
  finish(store, selected);
  const review = claim(store);
  assert.equal(review.task.roleId, "review-acceptance");
  const value = output();
  value.result.reviewDecisions = [
    {
      taskId: targetId,
      inputHash: selected.task.inputHash,
      decision: "changes_requested",
      reason: "Vollständige Einzelprüfung fehlt; diese konkret ergänzen.",
    },
  ];
  value.rawResponse = JSON.stringify(value.result);
  finish(store, review, value);
}
function exhaust(store: StudioStore, targetId: string) {
  for (let i = 0; i < 3; i++) rejectSubmission(store, targetId);
  const task = store.snapshot().tasks.find((t) => t.id === targetId)!;
  assert.equal(task.status, "changes_requested");
  assert.equal(task.attempt, 3);
  assert.equal(store.validSubmissionCount(targetId), 3);
  return task;
}
function rows(store: StudioStore, taskId: string) {
  return {
    inputs: store.db
      .prepare(
        "SELECT taskId,attempt,value FROM inputs WHERE taskId=? ORDER BY attempt",
      )
      .all(taskId),
    outputs: store.db
      .prepare(
        "SELECT taskId,attempt,value FROM outputs WHERE taskId=? ORDER BY attempt",
      )
      .all(taskId),
  };
}

test("Drei gültige Fassungen erfordern eine bewusste Leitungsbegründung; leere oder clienterfundene Direktiven helfen nicht", (t) => {
  const f = fixture(t);
  exhaust(f.store, f.task.id);
  const before = rows(f.store, f.task.id);
  const revision = f.store.snapshot().revision;
  for (const payload of [
    { taskId: f.task.id },
    { taskId: f.task.id, leadReason: "  " },
    { taskId: f.task.id, leadRetry: { reason: "Erfundene Freigabe." } },
  ]) {
    assert.throws(() => command(f.store, "retry", payload));
    assert.equal(f.store.snapshot().revision, revision);
    assert.equal(
      f.store.snapshot().tasks.find((t) => t.id === f.task.id)!.status,
      "changes_requested",
    );
    assert.deepEqual(rows(f.store, f.task.id), before);
  }
  assert.equal(f.store.claim({}), null);
});

test("Öffentlicher Lead-Retry bindet genau den nächsten Input, bleibt idempotent und bewahrt alle Originale", (t) => {
  const f = fixture(t);
  const original = exhaust(f.store, f.task.id);
  const before = rows(f.store, f.task.id);
  command(f.store, "comment", {
    cardId: null,
    text: "Unbeteiligte andere Projektfrage.",
  });
  const reason =
    "Studioleitung: Feldallokation ursächlich korrigiert; vollständiger Bericht in summary. Genau einen neuen Versuch mit unveränderter fachlicher Abnahme beauftragt.";
  const authorization = command(f.store, "retry", {
    taskId: f.task.id,
    leadReason: reason,
  });
  const directive = f.store
    .snapshot()
    .tasks.find((t) => t.id === f.task.id)!.leadRetry!;
  assert.equal(directive.commandId, authorization.command.idempotencyKey);
  assert.equal(directive.taskId, f.task.id);
  assert.equal(directive.reason, reason);
  assert.equal(directive.from.attempt, 3);
  assert.equal(directive.from.inputHash, original.inputHash);
  assert.equal(directive.from.sourceRevision, original.sourceRevision);
  assert.equal(directive.from.validSubmissions, 3);
  assert.equal(directive.to.attempt, 4);
  assert.equal(f.store.command(authorization.command), authorization.revision);
  assert.deepEqual(
    f.store.snapshot().tasks.find((t) => t.id === f.task.id)!.leadRetry,
    directive,
  );
  command(f.store, "start");
  const next = claim(f.store);
  assert.equal(next.task.id, f.task.id);
  assert.equal(next.task.attempt, 4);
  assert.equal(next.task.sessionId, null);
  assert.deepEqual(next.input.leadRetry, directive);
  assert.ok(
    !JSON.stringify(next.input).includes("Unbeteiligte andere Projektfrage."),
  );
  assert.notEqual(next.input.task.inputHash, original.inputHash);
  const archived = JSON.parse(
    f.store.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=4")
      .get(f.task.id)!.value as string,
  );
  assert.deepEqual(archived.leadRetry, directive);
  assert.deepEqual(rows(f.store, f.task.id).inputs.slice(0, 3), before.inputs);
  assert.deepEqual(rows(f.store, f.task.id).outputs, before.outputs);
  (next.input.leadRetry as { reason: string }).reason =
    "Mutation der ausgelieferten Kopie.";
  assert.equal(
    f.store.snapshot().tasks.find((t) => t.id === f.task.id)!.leadRetry!.reason,
    reason,
  );
  assert.equal(
    JSON.parse(
      f.store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=4")
        .get(f.task.id)!.value as string,
    ).leadRetry.reason,
    reason,
  );
  finish(f.store, next);
  const review = claim(f.store);
  const returned = output();
  returned.result.reviewDecisions = [
    {
      taskId: f.task.id,
      inputHash: next.task.inputHash,
      decision: "changes_requested",
      reason: "Auch die neue Leistung ist konkret nicht vollständig.",
    },
  ];
  returned.rawResponse = JSON.stringify(returned.result);
  finish(f.store, review, returned);
  assert.equal(f.store.validSubmissionCount(f.task.id), 4);
  assert.equal(
    f.store.snapshot().tasks.find((t) => t.id === f.task.id)!.status,
    "changes_requested",
  );
  assert.throws(() => command(f.store, "retry", { taskId: f.task.id }), {
    code: "LEAD_RETRY_REASON_REQUIRED",
  });
});

test("Technische Fehlversuche zählen nicht als drei gültige Fassungen und normale Retries bleiben unverändert", (t) => {
  const f = fixture(t, Date.parse("2026-11-28T09:00:00Z"));
  rejectSubmission(f.store, f.task.id);
  rejectSubmission(f.store, f.task.id);
  const third = claim(f.store);
  assert.equal(third.task.attempt, 3);
  f.store.fail(
    third.task.id,
    third.task.attemptToken!,
    new StudioError("AGENT_STREAM_ERROR", "Technischer Ausfall."),
  );
  assert.equal(f.store.validSubmissionCount(f.task.id), 2);
  command(f.store, "retry", { taskId: f.task.id });
  const next = claim(f.store);
  assert.equal(next.task.attempt, 4);
  assert.equal(next.input.leadRetry, undefined);
  assert.equal(f.store.validSubmissionCount(f.task.id), 2);
  const before = rows(f.store, f.task.id);
  const oldUsage = f.store.snapshot().run!.usage;
  const beforeTask = f.store.snapshot().tasks.find((task) => task.id === f.task.id)!;
  assert.notEqual(third.task.attemptToken, next.task.attemptToken);
  const lateOutput = output();
  lateOutput.usage = { input: 999, cached: 99, output: 77 };
  assert.throws(() => f.store.finish(third.task.id, third.task.attemptToken!, lateOutput), {
    code: "STALE_ATTEMPT",
  });
  assert.throws(() => f.store.updateWorker(third.task.id, third.task.attemptToken!, "session", randomUUID()), {
    code: "STALE_ATTEMPT",
  });
  f.store.fail(third.task.id, third.task.attemptToken!, new WorkerFailure(
    new StudioError("AGENT_STREAM_ERROR", "Verspäteter technischer Fehler."),
    { usage: lateOutput.usage, source: "sdk_turn", complete: true },
  ));
  const after = f.store.snapshot();
  assert.deepEqual(rows(f.store, f.task.id), before);
  assert.deepEqual(after.run!.usage, oldUsage);
  assert.deepEqual(after.tasks.find((task) => task.id === f.task.id), beforeTask);
  assert.equal(f.store.validSubmissionCount(f.task.id), 2);

  finish(f.store, next);
  assert.equal(f.store.validSubmissionCount(f.task.id), 3);
  assert.deepEqual(f.store.snapshot().run!.usage, {
    input: oldUsage.input + usage.input,
    cached: oldUsage.cached + usage.cached,
    output: oldUsage.output + usage.output,
  });
  assert.equal(rows(f.store, f.task.id).outputs.at(-1)!.attempt, next.task.attempt);
});

for (const mismatch of [
  "task",
  "original_hash",
  "previous_attempt",
  "submissions",
  "next_attempt",
  "source",
  "role",
  "card",
] as const)
  test(`Eine Leitungsentscheidung mit falscher ${mismatch}-Bindung erreicht keinen Modellaufruf`, (t) => {
    const f = fixture(t);
    exhaust(f.store, f.task.id);
    command(f.store, "retry", {
      taskId: f.task.id,
      leadReason: "Konkrete geprüfte Ursachenänderung.",
    });
    command(f.store, "start");
    f.store.transaction((state) => {
      const directive = state.tasks.find((t) => t.id === f.task.id)!
        .leadRetry as unknown as {
        taskId: string;
        from: { inputHash: string; attempt: number; validSubmissions: number };
        to: {
          attempt: number;
          sourceRevision: string;
          roleRevision: string;
          inputCardHash: string | null;
        };
      };
      if (mismatch === "task") directive.taskId = randomUUID();
      if (mismatch === "original_hash")
        directive.from.inputHash = hash("anderer Input");
      if (mismatch === "previous_attempt") directive.from.attempt = 2;
      if (mismatch === "submissions") directive.from.validSubmissions = 0;
      if (mismatch === "next_attempt") directive.to.attempt = 5;
      if (mismatch === "source")
        directive.to.sourceRevision = hash("andere Runtime");
      if (mismatch === "role") directive.to.roleRevision = hash("andere Rolle");
      if (mismatch === "card")
        directive.to.inputCardHash = hash("andere Karte");
    });
    assert.equal(f.store.claim({}), null);
    const task = f.store.snapshot().tasks.find((t) => t.id === f.task.id)!;
    assert.equal(task.attempt, 3);
    assert.equal(task.status, "stale");
    assert.equal(task.error!.code, "LEAD_RETRY_BINDING_CHANGED");
    assert.equal(rows(f.store, f.task.id).inputs.length, 3);
  });

test("Runtimewechsel nach Autorisierung sperrt die alte Direktive; Neubindung erhält den ursprünglichen Autorenstand", (t) => {
  const f = fixture(t);
  const original = exhaust(f.store, f.task.id);
  const before = rows(f.store, f.task.id);
  f.store.close();
  const second = f.open("runtime-two");
  command(second, "retry", {
    taskId: f.task.id,
    leadReason: "Geprüfter neuer Produzentenvertrag.",
  });
  const firstDirective = second
    .snapshot()
    .tasks.find((t) => t.id === f.task.id)!.leadRetry!;
  assert.equal(firstDirective.from.sourceRevision, original.sourceRevision);
  assert.notEqual(firstDirective.to.sourceRevision, original.sourceRevision);
  second.close();
  const third = f.open("runtime-three");
  assert.equal(
    third.snapshot().tasks.find((t) => t.id === f.task.id)!.status,
    "stale",
  );
  assert.throws(() => command(third, "retry", { taskId: f.task.id }), {
    code: "LEAD_RETRY_REASON_REQUIRED",
  });
  command(third, "retry", {
    taskId: f.task.id,
    leadReason:
      "Erneute ausdrückliche Neubindung an genau die geprüfte Runtime drei.",
  });
  const nextDirective = third
    .snapshot()
    .tasks.find((t) => t.id === f.task.id)!.leadRetry!;
  assert.deepEqual(nextDirective.from, firstDirective.from);
  assert.notEqual(
    nextDirective.to.sourceRevision,
    firstDirective.to.sourceRevision,
  );
  command(third, "start");
  const next = claim(third);
  assert.equal(next.task.attempt, 4);
  assert.deepEqual(next.input.leadRetry, nextDirective);
  assert.deepEqual(rows(third, f.task.id).inputs.slice(0, 3), before.inputs);
  assert.deepEqual(rows(third, f.task.id).outputs, before.outputs);
});
