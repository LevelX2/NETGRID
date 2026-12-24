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
import { resolveReviewEvidence } from "../src/review-evidence.ts";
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
function fixture(t: TestContext, concurrency = 1) {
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
    authoringSources: [],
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
    limits: { concurrency, maxTasks: 20, maxMinutes: 10, tokenBudget: null },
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

function authorForReview(t: TestContext, concurrency = 1) {
  const f = fixture(t, concurrency);
  const author = f.enqueue();
  const child = f.enqueue("studio-quality", [author.id]);
  command(f.store, "start");
  const claim = f.store.claim({})!;
  f.store.updateWorker(
    author.id,
    claim.task.attemptToken!,
    "session",
    randomUUID(),
  );
  f.store.finish(author.id, claim.task.attemptToken!, output());
  return { ...f, author: claim, child };
}
function reviewOutput(input: AgentInput, wrongHash = false): WorkerOutput {
  const next = output();
  if (input.role === "review-acceptance")
    next.result.reviewDecisions = input.reviewEvidence!.targets.map(
      (target) => ({
        taskId: target.taskId,
        inputHash: wrongHash
          ? (target.inputHash[0] === "a" ? "b" : "a") +
            target.inputHash.slice(1)
          : target.inputHash,
        decision: "accept",
        reason:
          "Den vollständig gebundenen begrenzten Prüfumfang unabhängig bewertet.",
      }),
    );
  next.rawResponse = JSON.stringify(next.result);
  return next;
}

test("Ein Decisionhash-Tippfehler wird auf demselben unveränderten Claim korrigiert; Original und atomare Annahme bleiben erhalten", async (t) => {
  const f = authorForReview(t);
  const calls: {
    input: AgentInput;
    session: string | null;
    repair?: SubmissionRepair;
    raw: string;
  }[] = [];
  const session = randomUUID();
  const controller = new StudioController(
    f.store,
    {
      async execute(input, previous, callbacks, _signal, repair) {
        callbacks.session(session);
        const next = reviewOutput(input, calls.length === 0);
        calls.push({
          input: structuredClone(input),
          session: previous,
          ...(repair ? { repair } : {}),
          raw: next.rawResponse!,
        });
        assert.equal(
          f.store
            .snapshot()
            .tasks.find((entry) => entry.id === f.author.task.id)!.status,
          "submitted",
          "Eine abgewiesene Entscheidung nimmt noch nichts an.",
        );
        return next;
      },
    },
    repository,
  );
  try {
    controller.tick();
    await settle(controller);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0]!.input, calls[1]!.input);
    assert.equal(calls[1]!.session, session);
    assert.equal(
      calls[1]!.repair!.rejection.diagnostic.code,
      "REVIEW_DECISION_HASH_MISMATCH",
    );
    assert.equal(calls[1]!.repair!.rejection.response, calls[0]!.raw);
    const review = f.store
      .snapshot()
      .tasks.find((entry) => entry.id === calls[0]!.input.task.id)!;
    assert.equal(review.status, "submitted");
    assert.equal(review.attempt, 1);
    assert.deepEqual(review.usage, { input: 40, cached: 10, output: 16 });
    const rejections = f.store.rejectedSubmissions(review.id, 1);
    assert.equal(rejections.length, 1);
    assert.equal(rejections[0]!.response, calls[0]!.raw);
    assert.equal(
      f.store.snapshot().tasks.find((entry) => entry.id === f.author.task.id)!
        .status,
      "accepted",
    );
    assert.equal(f.store.snapshot().run!.status, "running");
  } finally {
    await controller.stop();
  }
});

test("Auch ausgeschöpfte Decisionhash-Korrekturen sperren nur ihren Reader samt Zweig und erzeugen keine Ersatzabnahmen", async (t) => {
  const f = authorForReview(t);
  let wrongCalls = 0;
  const sessions = new Map<string, string>();
  const controller = new StudioController(
    f.store,
    {
      async execute(input, _session, callbacks) {
        const id = sessions.get(input.task.id) ?? randomUUID();
        sessions.set(input.task.id, id);
        callbacks.session(id);
        const bad =
          input.role === "review-acceptance" &&
          input.task.reviewOf.includes(f.author.task.id);
        if (bad) wrongCalls++;
        return reviewOutput(input, bad);
      },
    },
    repository,
  );
  try {
    controller.tick();
    await settle(controller);
    assert.equal(wrongCalls, 3);
    const failed = f.store
      .snapshot()
      .tasks.find((entry) => entry.roleId === "review-acceptance")!;
    assert.equal(failed.status, "failed");
    assert.equal(failed.submissionBlock!.taskId, failed.id);
    assert.equal(
      f.store.snapshot().tasks.find((entry) => entry.id === f.author.task.id)!
        .status,
      "submitted",
    );
    assert.equal(
      f.store.snapshot().tasks.find((entry) => entry.id === f.child.id)!.status,
      "queued",
    );
    const independent = f.enqueue("studio-quality");
    controller.tick();
    await settle(controller);
    assert.equal(
      f.store.snapshot().tasks.find((entry) => entry.id === independent.id)!
        .status,
      "submitted",
    );
    controller.tick();
    await settle(controller);
    assert.equal(
      f.store.snapshot().tasks.find((entry) => entry.id === independent.id)!
        .status,
      "accepted",
    );
    for (let i = 0; i < 3; i++) controller.tick();
    assert.equal(wrongCalls, 3);
    assert.equal(
      f.store
        .snapshot()
        .tasks.filter((entry) => entry.reviewOf.includes(f.author.task.id))
        .length,
      1,
    );
    assert.equal(f.store.snapshot().run!.status, "running");
    assert.notEqual(f.store.snapshot().run!.status, "review_ready");
  } finally {
    await controller.stop();
  }
});

for (const corruption of ["claim", "target", "result", "source"] as const)
  test(`Decisionhash-Korrektur übernimmt bei ${corruption}-Drift keine andere Prüfgrundlage`, (t) => {
    const f = authorForReview(t);
    const review = f.store.claim({})!;
    f.store.updateWorker(
      review.task.id,
      review.task.attemptToken!,
      "session",
      randomUUID(),
    );
    if (corruption === "claim") {
      const input = structuredClone(review.input);
      input.reviewEvidence!.targets[0]!.inputHash = hash("anderes Ziel");
      f.store.db
        .prepare("UPDATE inputs SET value=? WHERE taskId=? AND attempt=1")
        .run(JSON.stringify(input), review.task.id);
    } else
      f.store.transaction((state) => {
        if (corruption === "target")
          state.tasks.find(
            (entry) => entry.id === f.author.task.id,
          )!.inputHash = hash("anderer Originalinput");
        else if (corruption === "result")
          state.tasks.find(
            (entry) => entry.id === f.author.task.id,
          )!.result!.summary += " Unbelegte Änderung.";
        else state.sourceRevision = hash("andere fachliche Quelle");
      });
    const { serverTime: _beforeTime, ...before } = f.store.snapshot();
    assert.throws(
      () =>
        f.store.finish(
          review.task.id,
          review.task.attemptToken!,
          reviewOutput(review.input, true),
        ),
      {
        code:
          corruption === "claim"
            ? "REVIEW_CLAIM_HASH_MISMATCH"
            : corruption === "target"
              ? "REVIEW_TARGET_CHANGED"
              : corruption === "result"
                ? "REVIEW_ORIGINAL_RESULT_MISMATCH"
                : "REVIEW_HASH_MISMATCH",
      },
    );
    const { serverTime: _afterTime, ...after } = f.store.snapshot();
    assert.deepEqual(
      after,
      before,
      "Die ganze Abnahme bleibt atomar unwirksam.",
    );
    const rejectedTurn = new WorkerFailure(
      new StudioError(
        "REVIEW_DECISION_HASH_MISMATCH",
        "Falscher Decisionhash.",
        422,
      ),
      { usage: { ...usage }, source: "sdk_turn", complete: true },
      null,
      { response: reviewOutput(review.input, true).rawResponse!, execution },
    );
    assert.throws(
      () =>
        f.store.rejectSubmission(
          review.task.id,
          review.task.attemptToken!,
          rejectedTurn,
        ),
      {
        code:
          corruption === "claim"
            ? "REVIEW_CLAIM_HASH_MISMATCH"
            : corruption === "target"
              ? "REVIEW_TARGET_CHANGED"
              : corruption === "result"
                ? "REVIEW_ORIGINAL_RESULT_MISMATCH"
                : "INPUT_CHANGED",
      },
    );
    assert.equal(f.store.rejectedSubmissions(review.task.id, 1).length, 0);
    assert.equal(
      isRepairableSubmissionError(
        new StudioError("REVIEW_TARGET_CHANGED", "Anderer Reader nötig."),
      ),
      false,
    );
  });

for (const sessionFault of ["same_session", "missing_session"] as const)
  test(`Falscher Decisionhash bei Ziel 1 verdeckt keine ${sessionFault}-Verletzung bei Ziel 2`, (t) => {
    const f = fixture(t, 3);
    const one = f.enqueue(),
      two = f.enqueue();
    command(f.store, "start");
    for (const id of [one.id, two.id]) {
      const author = f.store.claim({})!;
      assert.equal(author.task.id, id);
      f.store.updateWorker(id, author.task.attemptToken!, "session", id);
      f.store.finish(id, author.task.attemptToken!, output());
    }
    const review = f.store.claim({})!;
    assert.equal(review.task.reviewOf.length, 2);
    if (sessionFault === "same_session")
      f.store.updateWorker(
        review.task.id,
        review.task.attemptToken!,
        "session",
        two.id,
      );
    const wrong = reviewOutput(review.input, true);
    assert.throws(
      () => f.store.finish(review.task.id, review.task.attemptToken!, wrong),
      { code: "REVIEW_SESSION_NOT_INDEPENDENT" },
    );
    const failedTurn = new WorkerFailure(
      new StudioError(
        "REVIEW_DECISION_HASH_MISMATCH",
        "Korrektur ist nicht autorisiert.",
        422,
      ),
      { usage: { ...usage }, source: "sdk_turn", complete: true },
      null,
      { response: wrong.rawResponse!, execution },
    );
    assert.throws(
      () =>
        f.store.rejectSubmission(
          review.task.id,
          review.task.attemptToken!,
          failedTurn,
        ),
      { code: "REVIEW_SESSION_NOT_INDEPENDENT" },
    );
    assert.equal(f.store.rejectedSubmissions(review.task.id, 1).length, 0);
    for (const id of [one.id, two.id]) {
      const target = f.store.snapshot().tasks.find((entry) => entry.id === id)!;
      assert.equal(target.status, "submitted");
      assert.equal(target.acceptance, null);
    }
  });

test("Eine tatsächlich neu gebundene Zielfassung macht nur den alten Reader stale; neue Abnahme bleibt unabhängig", (t) => {
  const f = authorForReview(t, 2);
  const old = f.store.claim({})!;
  f.store.updateWorker(
    old.task.id,
    old.task.attemptToken!,
    "session",
    randomUUID(),
  );
  const original = f.store.db
    .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
    .get(old.task.id)!.value;
  command(f.store, "review", {
    taskId: f.author.task.id,
    decision: "changes_requested",
    comment: "Konkrete neue Fassung erforderlich.",
  });
  command(f.store, "retry", { taskId: f.author.task.id });
  const nextAuthor = f.store.claim({})!;
  assert.equal(nextAuthor.task.id, f.author.task.id);
  f.store.updateWorker(
    nextAuthor.task.id,
    nextAuthor.task.attemptToken!,
    "session",
    randomUUID(),
  );
  f.store.finish(nextAuthor.task.id, nextAuthor.task.attemptToken!, output());
  const previousDecision = reviewOutput(old.input);
  const before = f.store.snapshot().run!.usage;
  let rejection: unknown;
  try {
    f.store.finish(old.task.id, old.task.attemptToken!, previousDecision);
  } catch (error) {
    rejection = error;
  }
  assert.equal((rejection as StudioError).code, "REVIEW_TARGET_CHANGED");
  assert.deepEqual(f.store.snapshot().run!.usage, before);
  f.store.fail(
    old.task.id,
    old.task.attemptToken!,
    new WorkerFailure(
      rejection,
      { usage: { ...usage }, source: "sdk_turn", complete: true },
      null,
      { response: previousDecision.rawResponse!, execution },
    ),
  );
  assert.equal(
    f.store.snapshot().tasks.find((entry) => entry.id === old.task.id)!.status,
    "stale",
  );
  const afterOld = f.store.snapshot();
  assert.equal(afterOld.run!.status, "running");
  const waiting = afterOld.tasks.find((entry) => entry.id === nextAuthor.task.id)!;
  assert.equal(waiting.status, "submitted");
  assert.equal(waiting.inputHash, nextAuthor.task.inputHash);
  assert.equal(waiting.acceptance, null);
  assert.deepEqual(afterOld.run!.usage, {
    input: before.input + usage.input,
    cached: before.cached + usage.cached,
    output: before.output + usage.output,
  });
  const newReview = f.store.claim({})!;
  assert.equal(newReview.task.roleId, "review-acceptance");
  assert.notEqual(newReview.task.id, old.task.id);
  assert.equal(
    newReview.input.reviewEvidence!.targets[0]!.inputHash,
    nextAuthor.task.inputHash,
  );
  assert.notEqual(nextAuthor.task.inputHash, f.author.task.inputHash);
  assert.deepEqual(resolveReviewEvidence(
    newReview.input as unknown as Record<string, unknown>,
    newReview.input.reviewEvidence!,
    nextAuthor.task.id,
  ), nextAuthor.input);
  const reviewerSession = randomUUID();
  f.store.updateWorker(
    newReview.task.id,
    newReview.task.attemptToken!,
    "session",
    reviewerSession,
  );
  f.store.finish(
    newReview.task.id,
    newReview.task.attemptToken!,
    reviewOutput(newReview.input),
  );
  const accepted = f.store.snapshot().tasks.find((entry) => entry.id === nextAuthor.task.id)!;
  assert.equal(accepted.status, "accepted");
  assert.equal(accepted.acceptance?.reviewerTaskId, newReview.task.id);
  assert.equal(accepted.acceptance?.reviewerRoleId, newReview.task.roleId);
  assert.equal(accepted.acceptance?.reviewerSessionId, reviewerSession);
  assert.equal(accepted.inputHash, nextAuthor.task.inputHash);
  assert.deepEqual(f.store.snapshot().run!.usage, {
    input: before.input + 2 * usage.input,
    cached: before.cached + 2 * usage.cached,
    output: before.output + 2 * usage.output,
  });
  assert.equal(
    f.store.snapshot().tasks.find((entry) => entry.id === old.task.id)!.result,
    null,
  );
  assert.equal(
    f.store.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
      .get(old.task.id)!.value,
    original,
  );
  assert.equal(
    f.store.snapshot().tasks.find((entry) => entry.id === f.child.id)!.error!
      .code,
    "DEPENDENCY_REJECTED",
  );
  command(f.store, "retry", { taskId: f.child.id });
  for (let i = 0; i < 20 && f.store.snapshot().run!.status === "running"; i++) {
    const next = f.store.claim({});
    if (!next) break;
    f.store.updateWorker(
      next.task.id,
      next.task.attemptToken!,
      "session",
      randomUUID(),
    );
    f.store.finish(
      next.task.id,
      next.task.attemptToken!,
      reviewOutput(next.input),
    );
  }
  assert.equal(
    f.store.snapshot().run!.status,
    "review_ready",
    JSON.stringify({
      reason: f.store.snapshot().run!.reason,
      tasks: f.store.snapshot().tasks.map((entry) => ({
        role: entry.roleId,
        status: entry.status,
        error: entry.error?.code,
      })),
    }),
  );
  assert.equal(
    f.store.snapshot().tasks.find((entry) => entry.id === old.task.id)!.status,
    "stale",
  );
});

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

for (const rejectionCode of [
  "INVALID_WORKER_RESULT",
  "PRODUCTION_STUDIO_REFERENCE_INVALID",
])
  test(`Korrektur bleibt auf demselben Input/Versuch/Sitzung und erhält alle Turns für die unabhängige Abnahme: ${rejectionCode}`, async (t) => {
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
        if (
          calls.length === 1 &&
          rejectionCode === "PRODUCTION_STUDIO_REFERENCE_INVALID"
        )
          throw rejected(rejectionCode);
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
    assert.equal(calls[1]!.repair!.rejection.diagnostic.code, rejectionCode);
    assert.equal(
      calls[1]!.repair!.rejection.response,
      output(false).rawResponse,
    );
    const stored = store
      .snapshot()
      .tasks.find((entry) => entry.id === task.id)!;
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
