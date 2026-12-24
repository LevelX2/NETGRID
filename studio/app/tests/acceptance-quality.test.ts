import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { StudioStore } from "../src/store.ts";
import type { Command, Role } from "../src/contracts.ts";
import type { SourceBundle } from "../src/sources.ts";
import type { WorkerOutput } from "../src/adapter.ts";
import { resolveReviewEvidence } from "../src/review-evidence.ts";

type Decision = {
  taskId: string;
  inputHash: string;
  decision: "accept" | "changes_requested" | "blocked";
  reason: string;
};
type Selected = NonNullable<ReturnType<StudioStore["claim"]>>;
const roleIds = [
  "designer-systems",
  "designer-experience",
  "studio-quality",
  "set-reviewer",
  "review-acceptance",
];
const roles: Role[] = roleIds.map((id) => ({
  id,
  name: id,
  description: "Begrenzte unabhängige Prüffunktion",
  instructions: "Prüfe nur gelieferte Fakten.",
  skillPath: ".agents/skills/fixture/SKILL.md",
  revision: `${id}-1`,
  executable: true,
}));
const output = (reviewDecisions: Decision[] = []): WorkerOutput => ({
  result: {
    summary: "Gebundene theoretische Prüfleistung aus dem Abnahmetest.",
    verdict: "pass",
    findings: [],
    proposal: null,
    nextStep: "Begrenzte Abnahme oder gezielte nächste Überarbeitung.",
    reviewDecisions,
    localizations: null,
  },
  usage: { input: 7, cached: 0, output: 3 },
});
function fixture(t: TestContext) {
  const temporary = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-studio-acceptance-quality-"),
  );
  const source: SourceBundle = {
    repository: "C:/acceptance-fixture",
    framework: "Ein gebundener mechanischer Prüfumfang ohne Spielabnahme.",
    setBrief: {
      title: "Maintenance Window",
      body: "Gemeinsame Setlinie; neutrale Funktionskarten sind legitim, ohne Themenquote.",
      hash: "brief-1",
      sourcePath: "docs/brief.md",
    },
    titles: [],
    authoringSources: [],
    manifest: [{ path: "docs/brief.md", hash: "brief-1" }],
    cards: [
      {
        id: "K2",
        title: "Boreas",
        side: "corp",
        group: "pilot",
        body: "Beende den Run.",
        texts: {
          de: { title: "Boreas", subtitle: null, rulesText: "Beende den Run." },
          en: null,
        },
        context: "Kosten und Regeln stammen aus dieser Fixture.",
        revision: 1,
        hash: "card-1",
        sourceHash: "document-1",
        sourcePath: "docs/pilot.md",
        sourceLine: 3,
        gates: {
          rules: "Nicht geprüft",
          names: "Nicht geprüft",
          balance: "Keine Spielevidence",
          implementation: "Nicht implementiert",
          ai: "Nicht geprüft",
          art: "Nicht beauftragt",
        },
      },
    ],
  };
  const store = new StudioStore(
    path.join(temporary, "studio.sqlite"),
    source,
    roles,
  );
  t.after(() => {
    if (!store.closed) store.close();
    const resolved = path.resolve(temporary);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    rmSync(resolved, { recursive: true });
  });
  command(store, "create_run", {
    name: "Autonome Abnahme",
    limits: { concurrency: 3, maxTasks: 40, maxMinutes: 10, tokenBudget: null },
  });
  return store;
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
function enqueue(
  store: StudioStore,
  roleId = "designer-systems",
  dependsOn: string[] = [],
) {
  command(store, "enqueue", {
    roleId,
    cardId: roleId === "studio-quality" ? null : "K2",
    objective: `Prüfe die ausdrücklich begrenzte Kartenfrage aus ${roleId}.`,
    dependsOn,
  });
  return store.snapshot().tasks.at(-1)!;
}
function claim(store: StudioStore): Selected {
  const selected = store.claim({ observed: "Unabhängiger Abnahmetest" });
  assert.ok(selected);
  return selected;
}
function session(store: StudioStore, selected: Selected, id: string): void {
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "session",
    id,
  );
}
function finish(
  store: StudioStore,
  selected: Selected,
  result = output(),
): void {
  store.finish(selected.task.id, selected.task.attemptToken!, result);
}
function decision(
  author: Selected,
  value: Decision["decision"],
  reason = "Die konkret beauftragte Prüfleistung ist nachvollziehbar.",
): Decision {
  return {
    taskId: author.task.id,
    inputHash: author.task.inputHash,
    decision: value,
    reason,
  };
}

test("Autonome Annahme bindet unabhängige Rolle, Sitzung, Auftrag und Eingabefassung", (t) => {
  const store = fixture(t);
  enqueue(store);
  command(store, "start");
  const author = claim(store);
  session(store, author, "author-session");
  const delivered = output();
  delivered.rawResponse = JSON.stringify(delivered.result);
  finish(store, author, delivered);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)?.status,
    "submitted",
  );
  const reviewer = claim(store);
  assert.equal(reviewer.task.roleId, "review-acceptance");
  assert.deepEqual(reviewer.task.reviewOf, [author.task.id]);
  assert.notEqual(reviewer.task.roleId, author.task.roleId);
  assert.ok(reviewer.input.reviewEvidence);
  assert.deepEqual(resolveReviewEvidence(
    reviewer.input as unknown as Record<string, unknown>,
    reviewer.input.reviewEvidence,
    author.task.id,
  ), author.input);
  const dependent = (reviewer.input.dependencies as Array<Record<string, unknown>>)
    .find((entry) => entry.id === author.task.id)!;
  assert.equal(dependent.objective, author.task.objective);
  assert.equal(dependent.inputHash, author.task.inputHash);
  assert.deepEqual(dependent.result, delivered.result);
  const resultHash = createHash("sha256").update(delivered.rawResponse).digest("hex");
  assert.deepEqual(dependent.resultEvidence, {
    kind: "exact_stored_worker_result",
    taskId: author.task.id,
    attempt: author.task.attempt,
    inputHash: author.task.inputHash,
    resultHash,
    rawResponse: { status: "recorded_and_matches", hash: resultHash },
  });
  session(store, reviewer, "independent-reviewer-session");
  const accepted = decision(author, "accept");
  finish(store, reviewer, output([accepted]));
  const reviewed = store
    .snapshot()
    .tasks.find((task) => task.id === author.task.id)!;
  assert.equal(reviewed.status, "accepted");
  assert.deepEqual(reviewed.acceptance, {
    reviewerTaskId: reviewer.task.id,
    reviewerRoleId: "review-acceptance",
    reviewerSessionId: "independent-reviewer-session",
    decision: "accept",
    reason: accepted.reason,
  });
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === reviewer.task.id)?.status,
    "submitted",
  );
  assert.equal(
    store.snapshot().cards[0]?.gates.implementation,
    "Nicht implementiert",
  );
  assert.equal(store.snapshot().cards[0]?.gates.ai, "Nicht geprüft");
  assert.equal(store.snapshot().cards[0]?.gates.balance, "Keine Spielevidence");
});

test("Ein vorgelegter Vorgänger ermöglicht erst nach unabhängiger Annahme die Fachfortsetzung", (t) => {
  const store = fixture(t);
  const parent = enqueue(store);
  const child = enqueue(store, "designer-experience", [parent.id]);
  command(store, "start");
  const author = claim(store);
  session(store, author, "parent-author");
  finish(store, author);
  const reviewer = claim(store);
  assert.equal(reviewer.task.roleId, "review-acceptance");
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === child.id)?.status,
    "queued",
  );
  session(store, reviewer, "parent-reviewer");
  finish(store, reviewer, output([decision(author, "accept")]));
  assert.equal(claim(store).task.id, child.id);
});

test("Eine autonome Rückgabe erreicht denselben Autor erneut und anschließend eine neue unabhängige Abnahme", (t) => {
  const store = fixture(t);
  enqueue(store);
  command(store, "start");
  const initial = claim(store);
  session(store, initial, "author-continuation");
  finish(store, initial);
  const firstReview = claim(store);
  session(store, firstReview, "first-reviewer");
  const feedback =
    "Begründe die zweite Aktivierung einschließlich ihrer zusätzlichen Aktionskosten.";
  finish(
    store,
    firstReview,
    output([decision(initial, "changes_requested", feedback)]),
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === initial.task.id)?.status,
    "queued",
  );
  const revised = claim(store);
  assert.equal(revised.task.id, initial.task.id);
  assert.equal(revised.task.roleId, initial.task.roleId);
  assert.equal(revised.task.attempt, 2);
  assert.equal(revised.input.feedback, feedback);
  assert.notEqual(revised.task.inputHash, initial.task.inputHash);
  session(store, revised, "author-continuation");
  finish(store, revised);
  const secondReview = claim(store);
  assert.equal(secondReview.task.roleId, "review-acceptance");
  assert.notEqual(secondReview.task.id, firstReview.task.id);
  session(store, secondReview, "second-reviewer");
  const usageBefore = store.snapshot().run!.usage;
  assert.throws(
    () => finish(store, secondReview, output([decision(initial, "accept")])),
    { code: "REVIEW_DECISION_HASH_MISMATCH" },
  );
  const rejected = store.snapshot();
  const waiting = rejected.tasks.find((task) => task.id === revised.task.id)!;
  assert.equal(waiting.status, "submitted");
  assert.equal(waiting.acceptance, null);
  assert.equal(waiting.inputHash, revised.task.inputHash);
  assert.equal(rejected.tasks.find((task) => task.id === secondReview.task.id)?.status, "running");
  assert.deepEqual(rejected.run!.usage, usageBefore);
  assert.ok(secondReview.input.reviewEvidence);
  assert.deepEqual(resolveReviewEvidence(
    secondReview.input as unknown as Record<string, unknown>,
    secondReview.input.reviewEvidence,
    revised.task.id,
  ), revised.input);
  finish(store, secondReview, output([decision(revised, "accept")]));
  const finalAuthor = store
    .snapshot()
    .tasks.find((task) => task.id === initial.task.id)!;
  assert.equal(finalAuthor.status, "accepted");
  assert.equal(finalAuthor.acceptance?.reviewerTaskId, secondReview.task.id);
});

test("Die dritte erfolglose Fassung eskaliert sichtbar statt weitere Autorenversuche zu erzeugen", (t) => {
  const store = fixture(t);
  const task = enqueue(store);
  command(store, "start");
  for (let attempt = 1; attempt <= 3; attempt++) {
    const author = claim(store);
    assert.equal(author.task.id, task.id);
    assert.equal(author.task.attempt, attempt);
    session(store, author, "same-author-session");
    finish(store, author);
    const reviewer = claim(store);
    assert.equal(reviewer.task.roleId, "review-acceptance");
    session(store, reviewer, `independent-reviewer-${attempt}`);
    finish(
      store,
      reviewer,
      output([
        decision(
          author,
          "changes_requested",
          `Belegter offener Fehler in Fassung ${attempt}.`,
        ),
      ]),
    );
  }
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "attention");
  const author = store.snapshot().tasks.find((item) => item.id === task.id)!;
  assert.equal(author.status, "changes_requested");
  assert.equal(author.attempt, 3);
  assert.equal(
    store.snapshot().tasks.filter((item) => item.roleId === "designer-systems")
      .length,
    1,
  );
  assert.equal(
    store.snapshot().tasks.filter((item) => item.roleId === "review-acceptance")
      .length,
    3,
  );
});

test("Technische Fehlversuche verbrauchen keine der drei gültigen Autorenfassungen", (t) => {
  const store = fixture(t);
  const task = enqueue(store);
  command(store, "start");
  const interrupted = claim(store);
  store.fail(
    interrupted.task.id,
    interrupted.task.attemptToken!,
    new Error("Technischer Abbruch vor einer gültigen Einreichung."),
  );
  command(store, "retry", { taskId: task.id });
  for (let submission = 1; submission <= 3; submission++) {
    const author = claim(store);
    assert.equal(author.task.id, task.id);
    assert.equal(author.task.attempt, submission + 1);
    assert.equal(author.task.acceptance, null);
    session(store, author, "continued-author-session");
    finish(store, author);
    const reviewer = claim(store);
    session(store, reviewer, `submission-reviewer-${submission}`);
    finish(
      store,
      reviewer,
      output([
        decision(
          author,
          "changes_requested",
          `Konkrete offene Schwäche der gültigen Fassung ${submission}.`,
        ),
      ]),
    );
    if (submission < 3) {
      assert.equal(store.snapshot().run!.status, "running");
      assert.equal(
        store.snapshot().tasks.find((candidate) => candidate.id === task.id)!
          .status,
        "queued",
      );
    }
  }
  assert.equal(store.snapshot().run!.status, "attention");
  assert.equal(store.claim({}), null);
  assert.equal(
    store.snapshot().tasks.find((candidate) => candidate.id === task.id)!
      .status,
    "changes_requested",
  );
  const outcomes = store.db
    .prepare("SELECT value FROM outputs WHERE taskId=? ORDER BY attempt")
    .all(task.id) as { value: string }[];
  assert.equal(outcomes.length, 4);
  const failed = JSON.parse(outcomes[0]!.value);
  assert.equal(failed.status, "failed");
  assert.equal(Object.hasOwn(failed, "result"), false);
  assert.ok(outcomes.slice(1).every((row) => JSON.parse(row.value).result));
});

test("Ein Abnahmeagent kann weder sich selbst noch eine fremde Task-ID abnehmen", (t) => {
  const store = fixture(t);
  enqueue(store);
  command(store, "start");
  const author = claim(store);
  session(store, author, "author-session");
  finish(store, author);
  const reviewer = claim(store);
  session(store, reviewer, "review-session");
  assert.throws(() =>
    finish(
      store,
      reviewer,
      output([
        {
          taskId: reviewer.task.id,
          inputHash: reviewer.task.inputHash,
          decision: "accept",
          reason: "Unzulässige Selbstabnahme.",
        },
      ]),
    ),
  );
  assert.throws(() =>
    finish(
      store,
      reviewer,
      output([
        {
          taskId: randomUUID(),
          inputHash: author.task.inputHash,
          decision: "accept",
          reason: "Unzulässiges fremdes Ziel.",
        },
      ]),
    ),
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)?.status,
    "submitted",
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === reviewer.task.id)?.status,
    "running",
  );
});

test("Eine normale Fachrolle darf ihrem Ergebnis keine eigene Abnahmeentscheidung beifügen", (t) => {
  const store = fixture(t);
  enqueue(store);
  command(store, "start");
  const author = claim(store);
  session(store, author, "author-self-approval");
  assert.throws(() =>
    finish(
      store,
      author,
      output([decision(author, "accept", "Unzulässige eigene Annahme.")]),
    ),
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)?.status,
    "running",
  );
});

test("Eine als unabhängig ausgegebene gleiche Autorensitzung darf keine Annahme erzeugen", (t) => {
  const store = fixture(t);
  enqueue(store);
  command(store, "start");
  const author = claim(store);
  session(store, author, "same-session");
  finish(store, author);
  const reviewer = claim(store);
  session(store, reviewer, "same-session");
  assert.throws(() =>
    finish(store, reviewer, output([decision(author, "accept")])),
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)?.status,
    "submitted",
  );
});

test("Hashabweichungen machen eine ganze Abnahme atomar unwirksam", (t) => {
  const store = fixture(t);
  enqueue(store);
  enqueue(store, "designer-experience");
  command(store, "start");
  const first = claim(store);
  session(store, first, "first-author");
  finish(store, first);
  const second = claim(store);
  session(store, second, "second-author");
  finish(store, second);
  const reviewer = claim(store);
  assert.equal(reviewer.task.roleId, "review-acceptance");
  assert.equal(reviewer.task.reviewOf.length, 2);
  session(store, reviewer, "batch-reviewer");
  assert.throws(() =>
    finish(
      store,
      reviewer,
      output([
        decision(first, "accept"),
        {
          ...decision(second, "accept"),
          inputHash: "overridden-old-input-hash",
        },
      ]),
    ),
  );
  assert.throws(() =>
    finish(
      store,
      reviewer,
      output([
        decision(first, "accept"),
        decision(
          first,
          "changes_requested",
          "Widersprüchliche doppelte Entscheidung.",
        ),
      ]),
    ),
  );
  for (const task of [first.task, second.task]) {
    const state = store.snapshot().tasks.find((item) => item.id === task.id)!;
    assert.equal(state.status, "submitted");
    assert.equal(state.acceptance, null);
  }
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === reviewer.task.id)?.status,
    "running",
  );
});

test("Ein Abnahmebatch ist auf acht Fachaufträge begrenzt und nimmt keine Abnahmeagenten als Ziele auf", (t) => {
  const store = fixture(t);
  for (let index = 0; index < 9; index++) enqueue(store);
  command(store, "start");
  const authors: Selected[] = [];
  for (let index = 0; index < 9; index++) {
    const author = claim(store);
    assert.equal(author.task.roleId, "designer-systems");
    session(store, author, `author-${index}`);
    finish(store, author);
    authors.push(author);
  }
  const reviewer = claim(store);
  assert.equal(reviewer.task.roleId, "review-acceptance");
  assert.equal(reviewer.task.reviewOf.length, 8);
  assert.ok(
    reviewer.task.reviewOf.every((id) =>
      authors.some((author) => author.task.id === id),
    ),
  );
  session(store, reviewer, "batch-eight-session");
  finish(
    store,
    reviewer,
    output(
      reviewer.task.reviewOf.map((id) =>
        decision(authors.find((author) => author.task.id === id)!, "accept"),
      ),
    ),
  );
  const next = claim(store);
  assert.equal(next.task.roleId, "review-acceptance");
  assert.equal(next.task.reviewOf.length, 1);
  assert.ok(!next.task.reviewOf.includes(reviewer.task.id));
  session(store, next, "second-batch-session");
  assert.throws(() =>
    finish(
      store,
      next,
      output([
        {
          taskId: reviewer.task.id,
          inputHash: reviewer.task.inputHash,
          decision: "accept",
          reason: "Ein anderer Abnahmeagent ist kein zulässiges Ziel.",
        },
      ]),
    ),
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === next.task.reviewOf[0])
      ?.status,
    "submitted",
  );
});

test("Ein autonom angenommener Umgebungsauftrag erzeugt keine unendliche Abnahmekette", (t) => {
  const store = fixture(t);
  enqueue(store, "studio-quality");
  command(store, "start");
  const author = claim(store);
  session(store, author, "quality-author");
  finish(store, author);
  const reviewer = claim(store);
  session(store, reviewer, "quality-acceptance");
  finish(store, reviewer, output([decision(author, "accept")]));
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "review_ready");
  assert.equal(store.snapshot().tasks.length, 2);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === reviewer.task.id)?.status,
    "submitted",
  );
});

test("Zwei Rückgaben und eine erfolgreiche dritte Fassung behalten frühere Entscheidungen als abgeschlossene Herkunft", (t) => {
  const store = fixture(t);
  const task = enqueue(store, "studio-quality");
  command(store, "start");
  for (let attempt = 1; attempt <= 3; attempt++) {
    const author = claim(store);
    assert.equal(author.task.id, task.id);
    assert.equal(author.task.attempt, attempt);
    session(store, author, "quality-author-session");
    finish(store, author);
    const reviewer = claim(store);
    session(store, reviewer, `quality-acceptance-${attempt}`);
    finish(
      store,
      reviewer,
      output([
        decision(
          author,
          attempt < 3 ? "changes_requested" : "accept",
          `Begründete Entscheidung zur Fassung ${attempt}.`,
        ),
      ]),
    );
  }
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run?.status, "review_ready");
  assert.equal(
    store.snapshot().tasks.find((item) => item.id === task.id)?.status,
    "accepted",
  );
  const decisions = store
    .snapshot()
    .tasks.filter((item) => item.roleId === "review-acceptance");
  assert.equal(decisions.length, 3);
  assert.ok(decisions.every((item) => item.status === "submitted"));
});

test("Abnahme erhält den genauen ursprünglichen QA-Code und Ereignisstand über entdoppelte Quellenreferenzen", (t) => {
  const store = fixture(t);
  enqueue(store, "studio-quality");
  command(store, "start");
  const environment = {
    sources: [{ path: "src/controller.ts", body: "const original = true;" }],
    events: [{ id: 7, message: "Gebundener Beobachtungsstand" }],
  };
  const author = store.claim(environment)!;
  session(store, author, "quality-author");
  finish(store, author);
  const reviewer = store.claim({ sources: [], events: [] })!;
  assert.ok(reviewer.input.reviewEvidence);
  const original = resolveReviewEvidence(
    reviewer.input as unknown as Record<string, unknown>,
    reviewer.input.reviewEvidence,
    author.task.id,
  );
  assert.deepEqual(original, author.input);
  assert.deepEqual(original.environment, environment);
  const refs = reviewer.input.reviewEvidence.targets[0]!.sources;
  assert.deepEqual(refs.setBrief, { kind: "current_input", field: "setBrief" });
  assert.equal(refs.environment!.kind, "object");
});

for (const failure of ["changed", "missing", "invalid_json"] as const)
  test(`Originalinput ${failure} hält nur den Abnahmepfad mit dauerhafter Diagnose an`, (t) => {
    const store = fixture(t);
    enqueue(store, "studio-quality");
    command(store, "start");
    const author = claim(store);
    session(store, author, "original-author");
    finish(store, author);
    if (failure === "changed")
      store.db
        .prepare("UPDATE inputs SET value=? WHERE taskId=? AND attempt=?")
        .run(
          JSON.stringify({ ...author.input, environment: { erased: true } }),
          author.task.id,
          author.task.attempt,
        );
    else if (failure === "missing")
      store.db.prepare("DELETE FROM inputs WHERE taskId=?").run(author.task.id);
    else
      store.db
        .prepare("UPDATE inputs SET value=? WHERE taskId=?")
        .run("invalid PRIVATE_INPUT_VALUE", author.task.id);
    assert.equal(store.claim({}), null);
    const state = store.snapshot();
    const reviewer = state.tasks[1]!;
    assert.equal(state.run!.status, "attention");
    assert.equal(state.tasks.length, 2);
    assert.equal(state.tasks[0]!.status, "submitted");
    assert.equal(state.tasks[0]!.attempt, 1);
    assert.equal(reviewer.status, "failed");
    assert.equal(reviewer.attempt, 0);
    assert.equal(reviewer.startedAt, null);
    assert.deepEqual(reviewer.reviewOf, [author.task.id]);
    assert.equal(
      reviewer.error!.code,
      failure === "changed"
        ? "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH"
        : failure === "missing"
          ? "REVIEW_ORIGINAL_INPUT_MISSING"
          : "REVIEW_ORIGINAL_INPUT_INVALID_JSON",
    );
    assert.ok(!reviewer.error!.message.includes("PRIVATE_INPUT_VALUE"));
    assert.equal(store.claim({}), null);
    assert.equal(store.snapshot().tasks.length, 2);
  });

test("Eine fehlgeschlagene gestartete Abnahme erzeugt bis zur bewussten Wiederaufnahme keinen weiteren Aufruf", (t) => {
  const store = fixture(t);
  enqueue(store, "studio-quality");
  command(store, "start");
  const author = claim(store);
  session(store, author, "quality-author");
  finish(store, author);
  const reviewer = claim(store);
  store.fail(
    reviewer.task.id,
    reviewer.task.attemptToken!,
    new Error("Sitzungsmetadaten fehlen."),
  );
  assert.equal(store.snapshot().run!.status, "attention");
  assert.equal(store.snapshot().tasks[0]!.attempt, 1);
  for (let count = 0; count < 3; count++) assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().tasks.length, 2);
  command(store, "start");
  assert.equal(claim(store).task.roleId, "review-acceptance");
});

test("Unzureichende Prüfgrundlage sperrt die Abnahme ohne Autorenversuch oder Rückgabe an den Autor", (t) => {
  const store = fixture(t);
  enqueue(store, "studio-quality");
  command(store, "start");
  const author = claim(store);
  session(store, author, "quality-original");
  finish(store, author);
  const reviewer = claim(store);
  session(store, reviewer, "quality-independent");
  finish(
    store,
    reviewer,
    output([
      decision(
        author,
        "blocked",
        "Originale Laufzeitbeobachtung ist im Prüfauftrag nicht belegt; Controller muss sie bereitstellen.",
      ),
    ]),
  );
  const state = store.snapshot();
  const original = state.tasks.find((item) => item.id === author.task.id)!;
  assert.equal(original.status, "submitted");
  assert.equal(original.attempt, 1);
  assert.equal(original.reviewFeedback, null);
  assert.deepEqual(original.result, output().result);
  assert.equal(original.acceptance?.decision, "blocked");
  assert.equal(state.run!.status, "attention");
  assert.equal(store.claim({}), null);
  command(store, "start");
  const retriedReview = claim(store);
  assert.equal(retriedReview.task.roleId, "review-acceptance");
  assert.notEqual(retriedReview.task.id, reviewer.task.id);
});

test("Abgeschlossene Abnahme ist Herkunft und verhindert eine ausdrücklich verlangte neue Autorenfassung nicht", (t) => {
  const store = fixture(t);
  enqueue(store, "studio-quality");
  command(store, "start");
  const author = claim(store);
  session(store, author, "quality-author");
  finish(store, author);
  const reviewer = claim(store);
  session(store, reviewer, "quality-reviewer");
  finish(store, reviewer, output([decision(author, "accept")]));
  command(store, "review", {
    taskId: author.task.id,
    decision: "changes_requested",
    comment:
      "Neu belegte konkrete Schwäche verlangt eine weitere gebundene Autorenfassung.",
  });
  command(store, "retry", { taskId: author.task.id });
  assert.equal(
    store.snapshot().tasks.find((item) => item.id === author.task.id)!.status,
    "queued",
  );
  assert.equal(
    store.snapshot().tasks.find((item) => item.id === reviewer.task.id)!.status,
    "submitted",
  );
});
