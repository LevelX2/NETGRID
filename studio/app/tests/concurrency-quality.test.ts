import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import type { AgentAdapter, AgentInput, WorkerOutput } from "../src/adapter.ts";
import type { Command, Role, WorkerResult } from "../src/contracts.ts";
import { StudioController } from "../src/controller.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioStore, AUTO_SET_REVIEW_OBJECTIVE } from "../src/store.ts";
import { WorkerFailure } from "../src/adapter.ts";
import {
  StudioError,
  isRepairableSubmissionError,
  validateResult,
} from "../src/validation.ts";
import { cardReviewRoles, designerRoles } from "../src/workflow.ts";
import { resolveReviewEvidence } from "../src/review-evidence.ts";
import type { WorkPlanTask } from "../src/work-plan.ts";

const repository = fileURLToPath(new URL("../../..", import.meta.url));
const roles: Role[] = [
  ...designerRoles,
  ...cardReviewRoles,
  "coordinator",
  "set-reviewer",
  "review-acceptance",
  "studio-quality",
].map((id) => ({
  id,
  name: id,
  description: "Explizite theoretische Fachleistung.",
  instructions: "Prüfe den gebundenen Auftrag ohne Produktfreigabe.",
  skillPath: "fixture",
  revision: hash(id),
  executable: true,
}));
type Claim = NonNullable<ReturnType<StudioStore["claim"]>>;
const usage = { input: 11, cached: 3, output: 5 };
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
function fixture(t: TestContext, slotCount = 3) {
  const directory = mkdtempSync(
    path.join(tmpdir(), "netgrid-studio-concurrency-"),
  );
  const file = path.join(directory, "studio.sqlite");
  const source: SourceBundle = {
    repository,
    framework: "Nur theoretischer Setentwurf; keine produktiven Gates.",
    setBrief: {
      title: "Drei unabhängige Kartenpakete",
      body: "Drei einfache Runnerkarten mit getrennten Fachprüfungen.",
      hash: hash("concurrency-brief"),
      sourcePath: "docs/brief.md",
    },
    authoringSources: [],
    manifest: [{ path: "docs/brief.md", hash: hash("concurrency-brief") }],
    titles: [],
    cards: [],
  };
  const defaults = "Normale einfache Funktionen mit deutsch-englischen Texten.";
  const stores: StudioStore[] = [];
  const open = (
    bundle = source,
    runtimeRevision = "concurrency-test-runtime",
  ) => {
    const store = new StudioStore(file, bundle, roles, {
      runtimeRevision,
      designDefaults: {
        body: defaults,
        hash: hash(defaults),
        sourcePath: "docs/defaults.md",
      },
      projectTarget: {
        preferred: slotCount,
        min: slotCount,
        max: slotCount,
        setBriefHash: bundle.setBrief.hash,
      },
    });
    stores.push(store);
    return store;
  };
  t.after(() => {
    for (const store of stores) if (!store.closed) store.close();
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  return { store: open(), open, source };
}
function createRun(store: StudioStore, concurrency = 6) {
  command(store, "create_run", {
    name: "Parallele Arbeitsblöcke",
    limits: { concurrency, maxTasks: 100, maxMinutes: 20, tokenBudget: null },
  });
}
function enqueue(store: StudioStore, roleId = "studio-quality") {
  command(store, "enqueue", {
    roleId,
    cardId: null,
    objective: `Konkrete unabhängige Leistung: ${roleId}.`,
  });
  return store.snapshot().tasks.at(-1)!;
}
test("Studioqualität erhält den ausgeführten Quellenserver vollständig im gebundenen Environment", (t) => {
  const f = fixture(t);
  createRun(f.store);
  const task = enqueue(f.store);
  command(f.store, "start");
  const adapter: AgentAdapter = {
    async execute() {
      throw Error("Dieser Producer-Test führt keinen SDK-Turn aus.");
    },
  };
  const controller = new StudioController(f.store, adapter, repository);
  const selected = f.store.claim(controller.environment());
  assert.equal(selected?.task.id, task.id);
  const environment = selected!.input.environment as {
    sources: { path: string; body: string }[];
  };
  const serverPath = "studio/app/src/sdk-input-source-server.mjs";
  const servers = environment.sources.filter(
    (source) => source.path === serverPath,
  );
  assert.equal(
    servers.length,
    1,
    "Der Hash allein ersetzt den prüfbaren ausführbaren Quellenkörper nicht.",
  );
  assert.equal(
    servers[0]!.body,
    readFileSync(path.join(repository, serverPath), "utf8"),
  );
  assert.ok(
    environment.sources.every((source) => /\.(ts|mjs)$/.test(source.path)),
  );
  assert.ok(
    environment.sources.some((source) =>
      source.path.endsWith("/sdk-input-source.ts"),
    ),
  );
});
function claim(store: StudioStore): Claim {
  const selected = store.claim({ fixture: "concurrency" });
  assert.ok(
    selected,
    JSON.stringify({
      run: store.snapshot().run,
      tasks: store
        .snapshot()
        .tasks.map((task) => ({ role: task.roleId, status: task.status })),
    }),
  );
  return selected;
}
function result(proposal: unknown = null): WorkerResult {
  return {
    summary: "Konkrete gebundene theoretische Leistung.",
    verdict: "pass",
    findings: [],
    proposal:
      proposal === null
        ? null
        : {
            title: "Gebundenes Ergebnis",
            body: JSON.stringify(proposal),
            rationale: "Prüfbare Leistung im eigenen Auftrag.",
          },
    nextStep: "Unabhängig prüfen und am gemeinsamen Checkpoint übernehmen.",
    reviewDecisions: [],
    localizations: null,
  };
}
function fakeOutput(store: StudioStore, input: AgentInput): WorkerOutput {
  const project = input.project;
  let output = result();
  if (project?.taskKind === "reserve")
    output = result(project.reserveCandidate!.program);
  else if (project?.taskKind === "structure")
    output = result({
      kind: "set_artifact_batch",
      artifacts: [
        {
          predecessorRevisionId: null,
          content: {
            kind: "set_skeleton",
            slots: Array.from(
              { length: project.assignmentTarget.preferred },
              (_, n) => n + 1,
            ).map((n) => ({
              id: `s${n}`,
              state: "active",
              side: "runner",
              cardType: "resource",
              rarity: "common",
              function: `Einfache Funktion ${n}`,
              complexityTarget: "Einfach",
              deckIdeas: ["Wiederaufbau"],
            })),
          },
        },
      ],
    });
  else if (project?.taskKind === "planning") {
    const tasks = designerRoles.flatMap((roleId, index) => {
      const key = `design-${index}`;
      const targetIds = [`card:s${index + 1}`];
      return [
        {
          key,
          roleId,
          targetIds,
          kind: "theory",
          objective: "Entwirf die gebundene einzelne Funktionskarte.",
          acceptanceCriteria: [
            "Vollständige DE/EN-Fassung und strukturierter Header.",
          ],
          dependsOn: [],
        },
        ...cardReviewRoles.map((roleId) => ({
          key: `${key}-${roleId}`,
          roleId,
          targetIds,
          kind: "theory",
          objective:
            "Prüfe diese konkrete neue Fassung aus deiner Fachperspektive.",
          acceptanceCriteria: ["Aktuelle gebundene Fassung fachlich prüfen."],
          dependsOn: [key],
        })),
      ];
    });
    tasks.push(
      ...cardReviewRoles.map((roleId) => ({
        key: `global-${roleId}`,
        roleId,
        targetIds: [],
        kind: "theory",
        objective: "Prüfe zusätzlich globale Leitlinien und Kombinationen.",
        acceptanceCriteria: ["Keine gezielte Kartenprüfung ersetzen."],
        dependsOn: [],
      })),
    );
    output = result({
      kind: "work_plan",
      plan: { binding: project.planning.binding, tasks },
    });
  } else if (project?.taskKind === "design")
    output = result({
      kind: "set_artifact_batch",
      artifacts: project.targetIds.map((id) => ({
        predecessorRevisionId:
          project.predecessors.find((revision) => revision.artifactId === id)
            ?.id ??
          project.project.artifactHeads[id] ??
          null,
        content: {
          kind: "card",
          slotId: id.slice(5),
          side: "runner",
          cardType: "resource",
          characteristics: {
            installCost: 1,
            rezCost: null,
            playCost: null,
            trashCost: null,
            memoryCost: null,
            advancementRequirement: null,
            agendaPoints: null,
            strength: null,
            subtypes: [],
            unique: false,
          },
          texts: {
            de: {
              title: `Werkzeug ${id}`,
              subtitle: null,
              rulesText: "Erhalte 1 Credit.",
            },
            en: {
              title: `Tool ${id}`,
              subtitle: null,
              rulesText: "Gain 1 credit.",
            },
          },
          designNotes: "Einfache Funktionskarte; keine ausgeführten Partien.",
        },
      })),
    });
  if (input.role === "review-acceptance") {
    output.reviewDecisions = input.task.reviewOf.map((id) => {
      const target = store.snapshot().tasks.find((task) => task.id === id)!;
      return {
        taskId: id,
        inputHash: target.inputHash,
        decision: "accept",
        reason: "Unabhängig nachvollziehbare gebundene Prüfleistung.",
      };
    });
    if (project) {
      const revisionDecisions = project.reviewTargets.flatMap((target) =>
        target.revisionIds.map((id) => {
          const revision = project.proposals.find(
            (revision) => revision.id === id,
          )!;
          assert.ok(revision);
          return {
            taskId: target.taskId,
            inputHash: target.inputHash,
            revisionId: id,
            revisionHash: revision.hash,
            decision: "commit",
            reason:
              "Inhalt unabhängig gegen Auftrag und Elternfassung geprüft.",
          };
        }),
      );
      const planDecisions = project.reviewTargets
        .filter((target) => target.planHash)
        .map((target) => ({
          taskId: target.taskId,
          inputHash: target.inputHash,
          planHash: target.planHash,
          decision: "commit",
          reason: "Fachlicher Folgeplan ist gebunden und unabhängig geprüft.",
        }));
      if (revisionDecisions.length || planDecisions.length)
        output.proposal = result({
          kind: "design_revision_commits",
          revisionDecisions,
          planDecisions,
        }).proposal;
      const reserve = project.reviewTargets.find(
        (target) => target.reserveProgramHash,
      );
      if (reserve)
        output.proposal = result({
          kind: "design_work_reserve_decision",
          taskId: reserve.taskId,
          inputHash: reserve.inputHash,
          programHash: reserve.reserveProgramHash,
          decision: "commit",
          reason:
            "Explizite Slotpakete, Quellen und Templates unabhängig geprüft.",
        }).proposal;
    }
  }
  return { result: output, usage };
}
function finish(
  store: StudioStore,
  selected: Claim,
  output = fakeOutput(store, selected.input),
) {
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "session",
    randomUUID(),
  );
  store.finish(selected.task.id, selected.task.attemptToken!, output);
}
function completeRound(store: StudioStore) {
  for (let i = 0; i < 50 && store.snapshot().run!.status === "running"; i++) {
    const selected = store.claim({ fixture: "round" });
    if (selected) finish(store, selected);
  }
  assert.equal(store.snapshot().run!.status, "review_ready");
}
function createProject(store: StudioStore, concurrency = 6) {
  createRun(store, 3);
  const macroRunId = store.snapshot().run!.id;
  for (const roleId of designerRoles) enqueue(store, roleId);
  command(store, "start");
  completeRound(store);
  command(store, "create_project", {
    macroRunId,
    title: { de: "Paralleler Entwurf", en: "Parallel Draft" },
    goal: "Drei unabhängig geprüfte theoretische Karten.",
    concurrency,
  });
}
function prepareWork(store: StudioStore, plannedGlobal = false) {
  createProject(store);
  command(store, "start_project");
  completeRound(store);
  assert.equal(store.advanceProject(), true);
  assert.equal(store.workflow()!.action, "planning");
  if (plannedGlobal) {
    const planning = claim(store);
    assert.equal(planning.task.workflow!.kind, "planning");
    const value = fakeOutput(store, planning.input);
    const envelope = JSON.parse(value.result.proposal!.body);
    envelope.plan.tasks.push({
      key: "planned-set-review",
      roleId: "set-reviewer",
      targetIds: [],
      kind: "theory",
      objective: "Prüfe den gesamten ausdrücklich beauftragten Projektbestand.",
      acceptanceCriteria: [
        "Alle aktuellen Karten und offenen Setbefunde prüfen.",
      ],
      dependsOn: envelope.plan.tasks
        .filter((task: { roleId: string }) =>
          designerRoles.includes(task.roleId),
        )
        .map((task: { key: string }) => task.key),
    });
    value.result.proposal!.body = JSON.stringify(envelope);
    finish(store, planning, value);
  }
  completeRound(store);
  assert.equal(store.advanceProject(), true);
  assert.equal(store.workflow()!.action, "work");
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
}
function errorCode(code: string) {
  return (error: unknown) =>
    error instanceof StudioError && error.code === code;
}

for (const [code, message] of [
  [
    "AGENT_STREAM_ERROR",
    "Incomplete response returned, reason: max_output_tokens",
  ],
  [
    "AGENT_TURN_FAILED",
    "Provider konnte diesen einzelnen Turn nicht abschließen.",
  ],
  [
    "INCOMPLETE_AGENT_TURN",
    "Agentenaufruf ohne vollständiges Ergebnis und Verbrauchsnachweis.",
  ],
  ["TASK_TIMEOUT", "Zeitfenster des Agentenauftrags überschritten."],
  [
    "AGENT_INPUT_TOO_LARGE",
    "Vollständiger Prompt über der belegten SDK-Zeichengrenze.",
  ],
])
  test(`Lokaler Workerfehler ${code} hält nur seinen Zweig und keine unabhängigen Projektjobs an`, (t) => {
    const { store } = fixture(t);
    prepareWork(store);
    let failed = claim(store);
    for (
      let i = 0;
      !designerRoles.includes(failed.task.roleId) && i < 30;
      i++
    ) {
      finish(store, failed);
      failed = claim(store);
    }
    assert.ok(designerRoles.includes(failed.task.roleId));
    const beforeSdk = code === "AGENT_INPUT_TOO_LARGE";
    if (!beforeSdk)
      store.updateWorker(
        failed.task.id,
        failed.task.attemptToken!,
        "session",
        randomUUID(),
      );
    const original = store.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
      .get(failed.task.id)!.value;
    const raw = '{"summary":"Nicht abgeschlossene Antwort';
    const failure = new WorkerFailure(
      new StudioError(code!, message!, 502),
      beforeSdk
        ? null
        : { usage: { ...usage }, source: "session_counters", complete: false },
      null,
      beforeSdk ? null : { response: raw, execution: null },
    );
    store.fail(failed.task.id, failed.task.attemptToken!, failure);
    assert.equal(store.snapshot().run!.status, "running");
    assert.equal(store.snapshot().setProject!.status, "active");
    const runId = store.snapshot().run!.id;
    const finishedIndependent = new Set<string>();
    for (let i = 0; i < 100; i++) {
      store.advanceProject();
      const next = store.claim({ fixture: "task-local-failure" });
      if (!next) break;
      assert.notEqual(
        next.task.id,
        failed.task.id,
        "Keine automatische Wiederholung.",
      );
      assert.equal(
        store.dependsTransitivelyOn(
          store.snapshot().tasks,
          next.task,
          failed.task.id,
        ),
        false,
      );
      if (designerRoles.includes(next.task.roleId))
        finishedIndependent.add(next.task.id);
      finish(store, next);
    }
    assert.equal(
      finishedIndependent.size,
      2,
      "Beide unabhängigen Autorenpakete werden tatsächlich vergeben.",
    );
    const snapshot = store.snapshot();
    const retained = snapshot.tasks.find((task) => task.id === failed.task.id)!;
    assert.equal(retained.status, "failed");
    assert.equal(retained.attempt, 1);
    assert.equal(retained.result, null);
    assert.equal(retained.acceptance, null);
    assert.deepEqual(retained.error, { code, message });
    assert.deepEqual(retained.usage, beforeSdk ? null : usage);
    if (beforeSdk) assert.equal(retained.sessionId, null);
    const descendants = snapshot.tasks.filter((task) =>
      store.dependsTransitivelyOn(snapshot.tasks, task, failed.task.id),
    );
    assert.equal(descendants.length, 3);
    assert.ok(
      descendants.every(
        (task) => task.status === "queued" && task.attempt === 0,
      ),
    );
    assert.equal(snapshot.run!.id, runId);
    assert.equal(
      snapshot.run!.status,
      "running",
      "Auch der Leerlaufcheckpoint darf den lokalen Fehler nicht global hochziehen.",
    );
    assert.match(snapshot.run!.reason!, /Lokale Workerfehler/);
    assert.ok(snapshot.run!.reason!.includes(failed.task.id));
    assert.equal(snapshot.setProject!.status, "active");
    assert.equal(
      snapshot.setProject!.counts.cards,
      0,
      "Kein vorzeitiger gemeinsamer Inhaltscheckpoint.",
    );
    const persisted = store.db
      .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
      .get(failed.task.id)!.value;
    const outcome = JSON.parse(String(persisted));
    assert.equal(outcome.status, "failed");
    assert.equal(outcome.inputHash, failed.task.inputHash);
    if (beforeSdk) assert.equal(outcome.rejectedSdkSubmission, null);
    else assert.equal(outcome.rejectedSdkSubmission.response, raw);
    assert.deepEqual(outcome.error, retained.error);
    const count = snapshot.tasks.length;
    for (let i = 0; i < 3; i++) {
      assert.equal(store.claim({}), null);
      assert.equal(store.advanceProject(), false);
    }
    store.fail(failed.task.id, failed.task.attemptToken!, failure);
    assert.equal(store.snapshot().tasks.length, count);
    assert.equal(
      store.db
        .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
        .get(failed.task.id)!.value,
      persisted,
    );
    assert.equal(
      store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
        .get(failed.task.id)!.value,
      original,
    );
  });

test("Eine lokal fehlgeschlagene Abnahme reserviert ihre unveränderten Ziele bis zum ausdrücklichen Retry", (t) => {
  const { store } = fixture(t);
  prepareWork(store);
  let author = claim(store);
  for (let i = 0; !designerRoles.includes(author.task.roleId) && i < 30; i++) {
    finish(store, author);
    author = claim(store);
  }
  assert.ok(designerRoles.includes(author.task.roleId));
  finish(store, author);
  let review = claim(store);
  for (let i = 0; review.task.roleId !== "review-acceptance" && i < 30; i++) {
    finish(store, review);
    review = claim(store);
  }
  assert.equal(review.task.roleId, "review-acceptance");
  assert.deepEqual(review.task.reviewOf, [author.task.id]);
  store.fail(
    review.task.id,
    review.task.attemptToken!,
    new StudioError(
      "AGENT_STREAM_ERROR",
      "Providerabbruch dieser Abnahme.",
      502,
    ),
  );
  const original = store.db
    .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
    .get(review.task.id)!.value;
  for (let i = 0; i < 100; i++) {
    store.advanceProject();
    const next = store.claim({});
    if (!next) break;
    assert.notEqual(next.task.id, review.task.id);
    assert.ok(
      !next.task.reviewOf.includes(author.task.id),
      "Kein stiller Ersatzprüfer.",
    );
    assert.equal(
      store.dependsTransitivelyOn(
        store.snapshot().tasks,
        next.task,
        author.task.id,
      ),
      false,
    );
    finish(store, next);
  }
  assert.equal(store.snapshot().run!.status, "running");
  assert.equal(store.snapshot().setProject!.status, "active");
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)!.status,
    "submitted",
  );
  assert.equal(
    store
      .snapshot()
      .tasks.filter((task) => task.reviewOf.includes(author.task.id)).length,
    1,
  );
  assert.equal(
    store
      .snapshot()
      .tasks.filter(
        (task) =>
          designerRoles.includes(task.roleId) && task.status === "accepted",
      ).length,
    2,
  );
  command(store, "retry", { taskId: review.task.id });
  const retry = claim(store);
  assert.equal(retry.task.id, review.task.id);
  assert.equal(retry.task.attempt, 2);
  assert.notEqual(retry.task.attemptToken, review.task.attemptToken);
  store.updateWorker(
    retry.task.id,
    retry.task.attemptToken!,
    "session",
    randomUUID(),
  );
  const retryOutput = fakeOutput(store, retry.input);
  const retryBefore = store.snapshot();
  const reserveBefore = structuredClone(store.workflow());
  assert.throws(
    () => store.finish(retry.task.id, review.task.attemptToken!, retryOutput),
    { code: "STALE_ATTEMPT" },
  );
  assert.deepEqual(store.snapshot().tasks, retryBefore.tasks);
  assert.deepEqual(store.snapshot().run!.usage, retryBefore.run!.usage);
  assert.deepEqual(store.workflow(), reserveBefore);
  store.finish(retry.task.id, retry.task.attemptToken!, retryOutput);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)!.status,
    "accepted",
  );
  assert.equal(
    store.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
      .get(review.task.id)!.value,
    original,
  );
  const descendant = claim(store);
  assert.equal(
    store.dependsTransitivelyOn(
      store.snapshot().tasks,
      descendant.task,
      author.task.id,
    ),
    true,
  );
});

test("Pause und Controllerneustart wiederholen einen lokalen SDK-Fehler nicht und erlauben ausdrückliche unabhängige Fortsetzung", (t) => {
  const setup = fixture(t);
  const { store } = setup;
  prepareWork(store);
  const failed = claim(store);
  store.fail(
    failed.task.id,
    failed.task.attemptToken!,
    new StudioError("AGENT_TURN_FAILED", "Einzelner Providerfehler.", 502),
  );
  command(store, "pause_project", { reason: "Kontrollierter Neustart." });
  store.close();
  const reopened = setup.open();
  assert.equal(reopened.claim({}), null, "Neustart ist kein Autostart.");
  assert.equal(reopened.snapshot().setProject!.status, "paused");
  command(reopened, "start_project");
  const next = claim(reopened);
  assert.notEqual(next.task.id, failed.task.id);
  assert.equal(
    reopened.snapshot().tasks.find((task) => task.id === failed.task.id)!
      .status,
    "failed",
  );
  assert.equal(
    reopened.snapshot().tasks.find((task) => task.id === failed.task.id)!
      .attempt,
    1,
  );
});

for (const code of [
  "SOURCE_CHANGED",
  "INPUT_CHANGED",
  "EXECUTION_MISMATCH",
  "REVIEW_ORIGINAL_RESULT_MISMATCH",
  "LOST_CONTROLLER_LEASE",
  "WORKER_FAILED",
  "SDK_INPUT_SOURCE_DRIFT",
  "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
])
  test(`Harter Fehler ${code} bleibt trotz lokaler Workerfehlerbehandlung ein globaler Stopp`, (t) => {
    const { store } = fixture(t);
    prepareWork(store);
    const failed = claim(store);
    store.fail(
      failed.task.id,
      failed.task.attemptToken!,
      new WorkerFailure(
        new StudioError(
          code,
          "Bindung oder Infrastruktur nicht vertrauenswürdig.",
          409,
        ),
        null,
      ),
    );
    assert.equal(store.snapshot().run!.status, "attention");
    assert.equal(store.snapshot().setProject!.status, "attention");
    assert.equal(store.claim({}), null);
    store.advanceProject();
    assert.equal(store.snapshot().run!.status, "attention");
    assert.ok(store.snapshot().tasks.some((task) => task.status === "queued"));
  });

test("Eine manuelle Runde vergibt sechs echte Claims und keinen siebten", (t) => {
  const { store } = fixture(t);
  for (const concurrency of [0, 7, 1.5, "6", null])
    assert.throws(
      () =>
        command(store, "create_run", {
          name: "Ungültig",
          limits: {
            concurrency,
            maxTasks: 100,
            maxMinutes: 20,
            tokenBudget: null,
          },
        }),
      errorCode("INVALID_LIMITS"),
    );
  createRun(store);
  for (let i = 0; i < 7; i++) enqueue(store);
  command(store, "start");
  const selected = Array.from({ length: 6 }, () => claim(store));
  assert.equal(new Set(selected.map((item) => item.task.id)).size, 6);
  assert.equal(store.claim({}), null);
  assert.equal(
    store.snapshot().tasks.filter((task) => task.status === "running").length,
    6,
  );
  assert.equal(store.snapshot().run!.status, "running");
  assert.throws(
    () => command(store, "set_project_concurrency", { concurrency: 2 }),
    errorCode("NO_PROJECT"),
  );
});

test("Projektparallelität ist revisionsgebunden, idempotent und verändert keine anderen Leitplanken", (t) => {
  const { store } = fixture(t);
  createProject(store);
  assert.equal(store.workflow()!.concurrency, 6);
  assert.equal(store.snapshot().run!.limits.concurrency, 6);
  const before = store.snapshot();
  const request: Command = {
    command: "set_project_concurrency",
    payload: { concurrency: 4 },
    expectedRevision: before.revision,
    idempotencyKey: randomUUID(),
  };
  const revision = store.command(request);
  const current = store.snapshot();
  assert.equal(current.revision, before.revision + 1);
  assert.equal(store.workflow()!.concurrency, 4);
  assert.deepEqual(current.run!.limits, {
    ...before.run!.limits,
    concurrency: 4,
  });
  assert.deepEqual(current.setProject!.project, before.setProject!.project);
  assert.equal(current.setProject!.status, "paused");
  assert.equal(store.command(request), revision);
  assert.equal(store.snapshot().revision, revision);
  assert.throws(
    () => store.command({ ...request, payload: { concurrency: 5 } }),
    errorCode("IDEMPOTENCY_CONFLICT"),
  );
  assert.throws(
    () => store.command({ ...request, idempotencyKey: randomUUID() }),
    errorCode("REVISION_CONFLICT"),
  );
  for (const concurrency of [0, 7, 2.5, "6", null])
    assert.throws(
      () => command(store, "set_project_concurrency", { concurrency }),
      errorCode("INVALID_LIMITS"),
    );
  assert.equal(store.snapshot().revision, revision);
  assert.equal(store.workflow()!.concurrency, 4);
});

test("Projektanlage verweigert mehr als sechs Sitzungen ohne einen halben Auftrag zu speichern", (t) => {
  const { store } = fixture(t);
  assert.throws(() => createProject(store, 7), errorCode("INVALID_LIMITS"));
  assert.equal(store.workflow(), null);
  assert.equal(store.snapshot().setProject, null);
  assert.equal(store.snapshot().run!.status, "review_ready");
});

test("Auch laufende manuelle Abnahmen reservieren höchstens acht eindeutige Ziele pro Job", (t) => {
  const { store } = fixture(t);
  createRun(store);
  const submitted: Claim[] = [];
  for (let i = 0; i < 18; i++) enqueue(store);
  command(store, "start");
  for (let i = 0; i < 18; i++) {
    const selected = claim(store);
    finish(store, selected);
    submitted.push(selected);
  }
  const reviewers = Array.from({ length: 3 }, () => claim(store));
  assert.ok(
    reviewers.every((selected) => selected.task.roleId === "review-acceptance"),
  );
  assert.deepEqual(
    reviewers.map((selected) => selected.task.reviewOf.length),
    [8, 8, 2],
  );
  const targets = reviewers.flatMap((selected) => selected.task.reviewOf);
  assert.equal(new Set(targets).size, 18);
  assert.deepEqual(
    targets,
    submitted.map((selected) => selected.task.id),
  );
  for (let i = 0; i < 5; i++) assert.equal(store.claim({}), null);
  assert.equal(
    store.snapshot().tasks.filter((task) => task.roleId === "review-acceptance")
      .length,
    3,
  );
  assert.equal(store.snapshot().run!.status, "running");
});

test("Die Projektparallelität gilt auch für automatisch erzeugte Folgerunden", (t) => {
  const { store } = fixture(t);
  createProject(store);
  command(store, "start_project");
  completeRound(store);
  command(store, "set_project_concurrency", { concurrency: 4 });
  assert.equal(store.advanceProject(), true);
  assert.equal(store.workflow()!.action, "planning");
  assert.equal(store.snapshot().run!.limits.concurrency, 4);
  completeRound(store);
  command(store, "set_project_concurrency", { concurrency: 2 });
  assert.equal(store.advanceProject(), true);
  assert.equal(store.workflow()!.action, "work");
  assert.equal(store.snapshot().run!.limits.concurrency, 2);
});

test("Ein früh vorgelegtes Paket erhält eine unabhängige Abnahme während fünf andere Jobs laufen", (t) => {
  const { store } = fixture(t);
  prepareWork(store);
  const selected = Array.from({ length: 6 }, () => claim(store));
  const author = selected.find(
    (item) => item.input.project!.taskKind === "design",
  )!;
  const initialHeads = store.snapshot().setProject!.project.artifactHeads;
  finish(store, author);
  const reviewer = claim(store);
  assert.equal(reviewer.task.roleId, "review-acceptance");
  assert.deepEqual(reviewer.task.reviewOf, [author.task.id]);
  assert.equal(
    store
      .snapshot()
      .tasks.filter(
        (task) =>
          task.status === "running" && task.roleId !== "review-acceptance",
      ).length,
    5,
  );
  assert.deepEqual(
    resolveReviewEvidence(
      reviewer.input as unknown as Record<string, unknown>,
      reviewer.input.reviewEvidence!,
      author.task.id,
    ),
    author.input,
  );
  finish(store, reviewer);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)!.status,
    "accepted",
  );
  assert.deepEqual(
    store.snapshot().setProject!.project.artifactHeads,
    initialHeads,
  );
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
  assert.equal(store.workflow()!.pendingDecisions.length, 1);
  assert.equal(store.advanceProject(), false);
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
});

test("Parallele Abnahmen reservieren disjunkte aktuelle Targets ohne Doppelvergabe", (t) => {
  const { store } = fixture(t);
  prepareWork(store);
  const selected = Array.from({ length: 6 }, () => claim(store));
  const authors = selected.filter(
    (item) => item.input.project!.taskKind === "design",
  );
  assert.equal(authors.length, 3);
  const reviewers: Claim[] = [];
  for (const author of authors) {
    finish(store, author);
    const reviewer = claim(store);
    assert.equal(reviewer.task.roleId, "review-acceptance");
    assert.deepEqual(reviewer.task.reviewOf, [author.task.id]);
    reviewers.push(reviewer);
  }
  const groups = reviewers.map((reviewer) =>
    reviewer.input.project!.reviewTargets.map(
      (target) =>
        store.snapshot().tasks.find((task) => task.id === target.taskId)!
          .workflow!.targetIds,
    ),
  );
  assert.deepEqual(groups.map((targets) => targets[0]).sort(), [
    ["card:s1"],
    ["card:s2"],
    ["card:s3"],
  ]);
  for (const [index, reviewer] of reviewers.entries()) {
    const author = authors[index]!;
    assert.deepEqual(reviewer.task.reviewOf, [author.task.id]);
    assert.deepEqual(groups[index]![0], author.task.workflow!.targetIds);
    assert.deepEqual(
      reviewer.input.reviewEvidence!.targets.map((target) => [
        target.taskId,
        target.inputHash,
      ]),
      [[author.task.id, author.task.inputHash]],
    );
  }
  const firstReviewer = reviewers[0]!;
  store.updateWorker(
    firstReviewer.task.id,
    firstReviewer.task.attemptToken!,
    "session",
    randomUUID(),
  );
  const beforeForeignCompletion = store.snapshot();
  const foreignOutput = fakeOutput(store, firstReviewer.input);
  assert.throws(
    () =>
      store.finish(
        firstReviewer.task.id,
        reviewers[1]!.task.attemptToken!,
        foreignOutput,
      ),
    { code: "STALE_ATTEMPT" },
  );
  assert.deepEqual(store.snapshot().tasks, beforeForeignCompletion.tasks);
  assert.deepEqual(
    store.snapshot().run!.usage,
    beforeForeignCompletion.run!.usage,
  );
  for (let i = 0; i < 5; i++) assert.equal(store.claim({}), null);
  const global = selected.find(
    (item) => item.input.project!.taskKind === "review",
  )!;
  finish(store, global);
  const acceptedGlobal = store
    .snapshot()
    .tasks.find((task) => task.id === global.task.id)!;
  assert.equal(acceptedGlobal.status, "accepted");
  assert.equal(acceptedGlobal.acceptance, null);
  assert.ok(
    !store
      .snapshot()
      .tasks.some((task) => task.reviewOf.includes(global.task.id)),
  );
  const reviewed = reviewers.flatMap((reviewer) => reviewer.task.reviewOf);
  assert.equal(new Set(reviewed).size, reviewed.length);
  assert.ok(reviewers.every((reviewer) => reviewer.task.reviewOf.length <= 8));
  assert.equal(
    store.snapshot().tasks.filter((task) => task.roleId === "review-acceptance")
      .length,
    reviewers.length,
  );
});

test("Aktive und pausierte Projektänderungen behalten die Parallelität nach Neustart ohne Autostart", (t) => {
  const { store, open } = fixture(t);
  prepareWork(store);
  command(store, "set_project_concurrency", { concurrency: 2 });
  command(store, "pause_project");
  command(store, "set_project_concurrency", { concurrency: 5 });
  assert.equal(store.snapshot().setProject!.status, "paused");
  assert.equal(store.claim({}), null);
  store.close();
  const reopened = open();
  assert.equal(reopened.workflow()!.concurrency, 5);
  assert.equal(reopened.snapshot().run!.limits.concurrency, 5);
  assert.equal(reopened.snapshot().setProject!.status, "paused");
  assert.equal(reopened.claim({}), null);
  command(reopened, "start_project");
  const selected = Array.from({ length: 5 }, () => claim(reopened));
  assert.equal(new Set(selected.map((item) => item.task.id)).size, 5);
  assert.equal(reopened.claim({}), null);
  command(reopened, "cancel_project");
  assert.throws(
    () => command(reopened, "set_project_concurrency", { concurrency: 6 }),
    errorCode("PROJECT_STATE"),
  );
  assert.equal(reopened.claim({}), null);
});

test("Parallelitätsänderung startet geänderte Quellen nicht automatisch; ausdrücklicher Start bindet die aktuellen Vorgaben", (t) => {
  const { store, open, source } = fixture(t);
  createProject(store);
  store.close();
  const changed = structuredClone(source);
  changed.setBrief.body +=
    " Neue fachliche Leitlinie für den nächsten Auftrag.";
  changed.setBrief.hash = hash(changed.setBrief.body);
  const reopened = open(changed);
  assert.equal(reopened.snapshot().setProject!.status, "paused");
  command(reopened, "set_project_concurrency", { concurrency: 6 });
  assert.equal(reopened.snapshot().setProject!.status, "paused");
  assert.equal(reopened.claim({}), null);
  command(reopened, "start_project");
  assert.equal(
    reopened.snapshot().setProject!.project.binding.setBriefHash,
    source.setBrief.hash,
  );
  const selected = claim(reopened);
  assert.equal(selected.input.setBrief.body, changed.setBrief.body);
});

class DeferredTeam implements AgentAdapter {
  entries: Array<{
    input: AgentInput;
    signal: AbortSignal;
    resolve: (output: WorkerOutput) => void;
    reject: (error: unknown) => void;
  }> = [];
  execute(
    input: AgentInput,
    _session: string | null,
    callbacks: { session: (id: string) => void },
    signal: AbortSignal,
  ): Promise<WorkerOutput> {
    callbacks.session(randomUUID());
    return new Promise((resolve, reject) => {
      this.entries.push({ input, signal, resolve, reject });
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
    });
  }
}
async function until(predicate: () => boolean) {
  for (let i = 0; i < 100 && !predicate(); i++)
    await new Promise<void>((resolve) => setImmediate(resolve));
  assert.ok(predicate());
}

test("Der Controller vergibt nach einem lokalen SDK-Abbruch neue unabhängige Arbeit ohne aktive Kollegen abzubrechen", async (t) => {
  const { store } = fixture(t);
  prepareWork(store);
  command(store, "set_project_concurrency", { concurrency: 2 });
  const team = new DeferredTeam();
  const controller = new StudioController(store, team, repository);
  try {
    controller.tick();
    assert.equal(team.entries.length, 2);
    const failedId = team.entries[0]!.input.task.id;
    team.entries[0]!.reject(
      new WorkerFailure(
        new StudioError("AGENT_STREAM_ERROR", "max_output_tokens", 502),
        null,
      ),
    );
    await until(() => controller.active.size === 1);
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === failedId)!.status,
      "failed",
    );
    controller.tick();
    assert.equal(team.entries.length, 3);
    assert.equal(controller.active.size, 2);
    assert.notEqual(team.entries[2]!.input.task.id, failedId);
    assert.ok(team.entries.every((entry) => !entry.signal.aborted));
    assert.equal(controller.fatal, null);
    assert.equal(store.snapshot().setProject!.status, "active");
  } finally {
    await controller.stop();
  }
});

test("Nur der an die eigene Deadline gebundene SDK-Abort erhält TASK_TIMEOUT und bewahrt seinen Verbrauch und Rohbeleg", async (t) => {
  const { store } = fixture(t);
  prepareWork(store);
  const adapter: AgentAdapter = {
    execute(_input, _session, callbacks, signal) {
      callbacks.session(randomUUID());
      return new Promise((_resolve, reject) => {
        signal.addEventListener(
          "abort",
          () => {
            const aborted = new Error("The operation was aborted", {
              cause: signal.reason,
            });
            aborted.name = "AbortError";
            reject(
              new WorkerFailure(
                aborted,
                {
                  usage: { ...usage },
                  source: "session_counters",
                  complete: false,
                },
                null,
                { response: "Unvollständiger Timeoutbeleg", execution: null },
              ),
            );
          },
          { once: true },
        );
      });
    },
  };
  const controller = new StudioController(store, adapter, repository);
  try {
    controller.tick();
    const [id, abort] = [...controller.active.entries()][0]!;
    abort.abort(
      new StudioError(
        "TASK_TIMEOUT",
        "Zeitfenster dieses Auftrags überschritten.",
      ),
    );
    await until(() => !controller.active.has(id));
    const failed = store.snapshot().tasks.find((task) => task.id === id)!;
    assert.equal(failed.error!.code, "TASK_TIMEOUT");
    assert.equal(failed.status, "failed");
    assert.deepEqual(failed.usage, usage);
    const outcome = JSON.parse(
      String(
        store.db
          .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
          .get(id)!.value,
      ),
    );
    assert.equal(
      outcome.rejectedSdkSubmission.response,
      "Unvollständiger Timeoutbeleg",
    );
    assert.equal(store.snapshot().run!.status, "running");
    assert.equal(controller.fatal, null);
  } finally {
    await controller.stop();
  }
});

for (const kind of ["review", "final_review"] as const)
  test(`Eine setweite Projektabnahme ${kind} überlebt 15 Minuten und endet nach 45 Minuten sichtbar mit ihrem Originalclaim`, async (t) => {
    const { store } = fixture(t);
    prepareWork(store, true);
    if (kind === "final_review")
      store.transaction((state) => {
        const task = state.tasks.find(
          (task) =>
            task.runId === state.run!.id &&
            task.roleId === "set-reviewer" &&
            task.status === "queued",
        )!;
        assert.ok(task);
        task.workflow!.kind = "final_review";
      });
    const team = new DeferredTeam();
    const adapter: AgentAdapter = {
      execute(input, session, callbacks, signal) {
        if (
          input.role === "set-reviewer" &&
          input.project?.taskKind === kind &&
          input.project.targetIds.length === 0
        )
          return team.execute(input, session, callbacks, signal);
        callbacks.session(randomUUID());
        return Promise.resolve(fakeOutput(store, input));
      },
    };
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const controller = new StudioController(store, adapter, repository);
    try {
      for (let step = 0; step < 20 && team.entries.length === 0; step++) {
        controller.tick();
        await until(() => controller.active.size === team.entries.length);
      }
      assert.equal(
        team.entries.length,
        1,
        JSON.stringify({
          run: store.snapshot().run?.status,
          tasks: store
            .snapshot()
            .tasks.filter((task) => task.runId === store.snapshot().run!.id)
            .map((task) => ({
              role: task.roleId,
              status: task.status,
              error: task.error,
            })),
        }),
      );
      const entry = team.entries[0]!;
      const id = entry.input.task.id;
      const original = store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
        .get(id)!.value;
      t.mock.timers.tick(15 * 60000);
      assert.equal(entry.signal.aborted, false);
      assert.equal(
        store.snapshot().tasks.find((task) => task.id === id)!.status,
        "running",
      );
      t.mock.timers.tick(30 * 60000 - 1);
      assert.equal(entry.signal.aborted, false);
      t.mock.timers.tick(1);
      await until(() => !controller.active.has(id));
      const failed = store.snapshot().tasks.find((task) => task.id === id)!;
      assert.equal(failed.status, "failed");
      assert.equal(failed.error!.code, "TASK_TIMEOUT");
      assert.equal(failed.attempt, 1);
      assert.equal(team.entries.length, 1);
      assert.equal(
        store.db
          .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
          .get(id)!.value,
        original,
      );
      assert.equal(controller.fatal, null);
    } finally {
      t.mock.timers.reset();
      await controller.stop();
    }
  });

test("Auch ein manueller Setreview ohne Projektbindung endet nach 45 Minuten", async (t) => {
  const { store } = fixture(t);
  createRun(store, 1);
  const expected = enqueue(store, "set-reviewer");
  command(store, "start");
  const team = new DeferredTeam();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const controller = new StudioController(store, team, repository);
  try {
    controller.tick();
    assert.equal(team.entries.length, 1);
    assert.equal(team.entries[0]!.input.task.id, expected.id);
    t.mock.timers.tick(45 * 60000 - 1);
    assert.equal(team.entries[0]!.signal.aborted, false);
    t.mock.timers.tick(1);
    await until(() => controller.active.size === 0);
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === expected.id)!.error!
        .code,
      "TASK_TIMEOUT",
    );
    assert.equal(team.entries.length, 1);
  } finally {
    t.mock.timers.reset();
    await controller.stop();
  }
});

test("Ein echter Speicherkonflikt bleibt auch bei einem SDK-Abbruch für den Controller fatal", async (t) => {
  const { store } = fixture(t);
  prepareWork(store);
  command(store, "set_project_concurrency", { concurrency: 1 });
  const team = new DeferredTeam();
  const controller = new StudioController(store, team, repository);
  try {
    controller.tick();
    const id = team.entries[0]!.input.task.id;
    const original = JSON.stringify({ status: "submitted", result: result() });
    store.db
      .prepare("INSERT INTO outputs(taskId,attempt,value) VALUES(?,1,?)")
      .run(id, original);
    team.entries[0]!.reject(
      new WorkerFailure(
        new StudioError("AGENT_STREAM_ERROR", "Lokaler Providerfehler", 502),
        null,
      ),
    );
    await until(() => controller.fatal !== null);
    assert.equal(
      (controller.fatal as StudioError).code,
      "ATTEMPT_OUTCOME_CONFLICT",
    );
    assert.equal(controller.stopped, true);
    controller.tick();
    assert.equal(team.entries.length, 1);
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === id)!.status,
      "running",
      "Die fehlgeschlagene Transaktion schreibt keinen Ersatzstand.",
    );
    assert.equal(
      store.db
        .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
        .get(id)!.value,
      original,
    );
  } finally {
    await controller.stop();
  }
});
test("Der echte Controller startet sechs getrennte Sitzungen; Senken drainiert ohne Abbruch", async (t) => {
  const { store } = fixture(t);
  prepareWork(store);
  const team = new DeferredTeam();
  const controller = new StudioController(store, team, repository);
  try {
    controller.tick();
    assert.equal(controller.active.size, 6);
    assert.equal(team.entries.length, 6);
    const running = store
      .snapshot()
      .tasks.filter((task) => task.status === "running");
    assert.equal(new Set(running.map((task) => task.sessionId)).size, 6);
    command(store, "set_project_concurrency", { concurrency: 2 });
    controller.tick();
    assert.equal(controller.active.size, 6);
    assert.equal(team.entries.length, 6);
    assert.ok(team.entries.every((entry) => !entry.signal.aborted));
    assert.deepEqual(
      store
        .snapshot()
        .tasks.filter((task) => task.status === "running")
        .map((task) => [task.id, task.attemptToken]),
      running.map((task) => [task.id, task.attemptToken]),
    );
    for (const entry of team.entries.slice(0, 4))
      entry.resolve(fakeOutput(store, entry.input));
    await until(() => controller.active.size === 2);
    controller.tick();
    assert.equal(team.entries.length, 6);
    team.entries[4]!.resolve(fakeOutput(store, team.entries[4]!.input));
    await until(() => controller.active.size === 1);
    controller.tick();
    assert.equal(controller.active.size, 2);
    assert.equal(team.entries.length, 7);
    assert.ok(team.entries.every((entry) => !entry.signal.aborted));
    assert.equal(controller.fatal, null);
  } finally {
    await controller.stop();
  }
});

function prepareApprovedReserve(store: StudioStore, plannedGlobal = false) {
  prepareWork(store, plannedGlobal);
  store.advanceProject();
  assert.equal(store.workflow()!.workReserve!.status, "preparing");
  assert.equal(store.workflow()!.workReserve!.dispatches.length, 0);
  for (
    let i = 0;
    i < 50 && store.workflow()!.workReserve!.status !== "approved";
    i++
  ) {
    const selected = claim(store);
    finish(store, selected);
  }
  assert.equal(store.workflow()!.workReserve!.status, "approved");
  assert.ok(store.workflow()!.workReserve!.approval);
}

test("Ein lokaler SDK-Abbruch im echten freigegebenen Vorrat blockiert keine anderen Pakete, Abnahmen oder Nachschub", (t) => {
  const { store } = fixture(t, 24);
  prepareApprovedReserve(store);
  store.advanceProject();
  let failed = claim(store);
  for (let i = 0; !failed.task.workflow?.reservePackageKey && i < 50; i++) {
    finish(store, failed);
    store.advanceProject();
    failed = claim(store);
  }
  assert.ok(failed.task.workflow?.reservePackageKey);
  const dispatched = store.workflow()!.workReserve!.dispatches.length;
  store.fail(
    failed.task.id,
    failed.task.attemptToken!,
    new StudioError(
      "AGENT_STREAM_ERROR",
      "Incomplete response returned, reason: max_output_tokens",
      502,
    ),
  );
  let authors = 0,
    approvals = 0;
  for (let i = 0; i < 250; i++) {
    store.advanceProject();
    const next = store.claim({});
    if (!next) break;
    assert.notEqual(next.task.id, failed.task.id);
    assert.equal(
      store.dependsTransitivelyOn(
        store.snapshot().tasks,
        next.task,
        failed.task.id,
      ),
      false,
    );
    if (designerRoles.includes(next.task.roleId)) authors++;
    if (next.task.roleId === "review-acceptance") approvals++;
    finish(store, next);
  }
  assert.ok(authors >= 6, "Weitere echte Autorenpakete werden vergeben.");
  assert.ok(approvals >= 6, "Unabhängige Abnahmen bleiben ausführbar.");
  assert.ok(
    store.workflow()!.workReserve!.dispatches.length > dispatched,
    "Abgeschlossene unabhängige Pakete geben weiter Nachschub frei.",
  );
  const tasks = store.snapshot().tasks;
  assert.equal(
    tasks.find((task) => task.id === failed.task.id)!.status,
    "failed",
  );
  assert.ok(
    tasks
      .filter((task) =>
        store.dependsTransitivelyOn(tasks, task, failed.task.id),
      )
      .every((task) => task.status === "queued" && task.attempt === 0),
  );
  assert.equal(store.snapshot().run!.status, "running");
  assert.equal(store.snapshot().setProject!.status, "active");
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
  assert.equal(store.claim({}), null);
  assert.equal(store.advanceProject(), false);
});

test("Ein technisch gesperrter Vorratsautor lässt andere Pakete weiterarbeiten und kann nach Runtimekorrektur gebunden wiederholt werden", (t) => {
  const setup = fixture(t, 24),
    store = setup.store;
  prepareApprovedReserve(store);
  store.advanceProject();
  let first = claim(store);
  for (
    let count = 0;
    !first.task.workflow?.reservePackageKey && count < 30;
    count++
  ) {
    finish(store, first);
    store.advanceProject();
    first = claim(store);
  }
  assert.ok(first.task.workflow?.reservePackageKey);
  const sessionId = randomUUID();
  store.updateWorker(
    first.task.id,
    first.task.attemptToken!,
    "session",
    sessionId,
  );
  const originalInput = store.db
    .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
    .get(first.task.id)!.value;
  for (let submission = 1; submission <= 3; submission++) {
    const outcome = store.rejectSubmission(
      first.task.id,
      first.task.attemptToken!,
      new WorkerFailure(
        new StudioError(
          "PROJECT_ENVELOPE_MISSING",
          "Gebundene Autorenhülle fehlt.",
          422,
        ),
        { usage: { ...usage }, source: "sdk_turn", complete: true },
        null,
        { response: JSON.stringify(result()), execution: null },
      ),
      submission,
    );
    assert.equal(outcome?.kind, submission < 3 ? "repair" : "blocked");
  }
  const rejected = store.rejectedSubmissions(first.task.id, 1);
  assert.equal(rejected.length, 3);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === first.task.id)!.workflow!
      .designAttempts,
    0,
  );
  const other = claim(store);
  assert.ok(designerRoles.includes(other.task.roleId));
  assert.notEqual(
    other.task.workflow!.reservePackageKey,
    first.task.workflow!.reservePackageKey,
  );
  finish(store, other);
  command(store, "pause_project", { reason: "Geprüfte Runtimekorrektur." });
  store.close();
  const reopened = setup.open(
    setup.source,
    "corrected-author-prompt-and-limit",
  );
  command(reopened, "retry", { taskId: first.task.id });
  const queued = reopened
    .snapshot()
    .tasks.find((task) => task.id === first.task.id)!;
  assert.equal(queued.status, "queued");
  assert.equal(
    queued.sessionId,
    null,
    "Eine korrigierte Runtime beginnt eine neue Sitzung statt des alten widersprüchlichen Prompts.",
  );
  assert.equal(queued.workflow!.designAttempts, 0);
  command(reopened, "start_project");
  let retried: Claim | null = null;
  for (let count = 0; count < 20 && !retried; count++) {
    const selected = claim(reopened);
    if (selected.task.id === first.task.id) retried = selected;
    else finish(reopened, selected);
  }
  assert.ok(retried);
  assert.equal(retried.task.attempt, 2);
  assert.deepEqual(
    retried.task.workflow!.targetIds,
    first.task.workflow!.targetIds,
  );
  assert.equal(
    retried.task.workflow!.reservePackageKey,
    first.task.workflow!.reservePackageKey,
  );
  assert.equal(retried.input.project!.taskKind, "design");
  assert.equal(
    retried.input.project!.project.binding.sourceRevision,
    first.input.project!.project.binding.sourceRevision,
  );
  finish(reopened, retried);
  assert.equal(
    reopened.snapshot().tasks.find((task) => task.id === first.task.id)!.status,
    "submitted",
  );
  assert.equal(
    reopened.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
      .get(first.task.id)!.value,
    originalInput,
  );
  assert.deepEqual(reopened.rejectedSubmissions(first.task.id, 1), rejected);
  assert.equal(reopened.workflow()!.workReserve!.status, "approved");
});

test("Ein unabhängig angenommener Vorrat vergibt sechs echte disjunkte Autorenpakete trotz wartender Gesamtprüfung", (t) => {
  const { store } = fixture(t, 24);
  prepareApprovedReserve(store);
  const workflow = store.workflow()!;
  let globalId = "";
  store.transaction((state) => {
    globalId = store.enqueue(state, {
      roleId: "set-reviewer",
      cardId: null,
      objective: "Prüfe den gesamten dann verfügbaren Kandidatenstand.",
      workflow: store.workflowTask(workflow, "review"),
    }).id;
  });
  store.advanceProject();
  const selected = Array.from({ length: 6 }, () => claim(store));
  assert.ok(
    selected.every((entry) => designerRoles.includes(entry.task.roleId)),
  );
  assert.equal(new Set(selected.map((entry) => entry.task.id)).size, 6);
  const targets = selected.flatMap((entry) => entry.task.workflow!.targetIds);
  assert.equal(new Set(targets).size, targets.length);
  assert.deepEqual(
    new Set(selected.map((entry) => entry.task.roleId)),
    new Set(designerRoles),
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === globalId)!.status,
    "queued",
  );
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
  assert.equal(store.claim({}), null);
});

test("Abnahmen und konkrete Autorenrückgaben erhalten Vorrang vor weiter bereiten neuen Vorratspaketen", (t) => {
  const { store } = fixture(t, 24);
  prepareApprovedReserve(store);
  store.advanceProject();
  const first = claim(store);
  assert.ok(designerRoles.includes(first.task.roleId));
  finish(store, first);
  assert.ok(
    store
      .snapshot()
      .tasks.some(
        (task) =>
          task.status === "queued" && designerRoles.includes(task.roleId),
      ),
  );
  const review = claim(store);
  assert.equal(review.task.roleId, "review-acceptance");
  assert.ok(review.task.reviewOf.includes(first.task.id));
  const rejected = fakeOutput(store, review.input);
  const content = JSON.parse(rejected.result.proposal!.body);
  content.revisionDecisions.forEach(
    (decision: { decision: string; reason: string }) => {
      decision.decision = "return";
      decision.reason =
        "Gebundene Zahlen und Gegenmöglichkeiten konkret überarbeiten.";
    },
  );
  rejected.result.proposal!.body = JSON.stringify(content);
  finish(store, review, rejected);
  const rework = claim(store);
  assert.equal(rework.task.id, first.task.id);
  assert.equal(rework.task.attempt, 2);
  assert.ok(rework.task.workflow!.predecessorRevisionIds.length);
  assert.ok(
    store
      .snapshot()
      .tasks.some(
        (task) =>
          task.status === "queued" &&
          designerRoles.includes(task.roleId) &&
          task.id !== rework.task.id,
      ),
  );
});

test("Ein fertig unabhängig geprüftes Paket gibt den Vorratsplatz vor kanonischer Übernahme frei", (t) => {
  const { store } = fixture(t, 27);
  prepareApprovedReserve(store);
  let held: Claim | null = null;
  let workedBesideHeldReview = false;
  for (let i = 0; i < 250; i++) {
    store.advanceProject();
    if (
      store.workflow()!.workReserve!.dispatches.length ===
      store.workflow()!.workReserve!.program!.packages.length
    )
      break;
    const selected = store.claim({ fixture: "rolling-reserve" });
    assert.ok(
      selected,
      JSON.stringify({
        run: store.snapshot().run,
        reserve: store.workflow()!.workReserve,
        active: store
          .snapshot()
          .tasks.filter((task) => task.status === "running")
          .map((task) => task.roleId),
      }),
    );
    if (
      !held &&
      selected.task.roleId === "rules-editor" &&
      selected.task.workflow?.reservePackageKey
    ) {
      held = selected;
      continue;
    }
    if (
      held &&
      selected.task.workflow?.kind === "design" &&
      selected.task.workflow.reservePackageKey !==
        held.task.workflow!.reservePackageKey
    )
      workedBesideHeldReview = true;
    finish(store, selected);
  }
  assert.ok(held, "Eine lokale Fachprüfung bleibt absichtlich in Bearbeitung.");
  assert.equal(workedBesideHeldReview, true);
  assert.equal(
    store.workflow()!.workReserve!.dispatches.length,
    store.workflow()!.workReserve!.program!.packages.length,
  );
  assert.ok(store.workflow()!.workReserve!.dispatches.length > 6);
  const reserve = store.workflow()!.workReserve!;
  const dispatchKeys = reserve.dispatches.map(
    (dispatch) => dispatch.packageKey,
  );
  assert.deepEqual(
    [...dispatchKeys].sort(),
    reserve.program!.packages.map((pack) => pack.key).sort(),
  );
  assert.equal(
    new Set(reserve.dispatches.flatMap((dispatch) => dispatch.taskIds)).size,
    reserve.dispatches.reduce(
      (count, dispatch) => count + dispatch.taskIds.length,
      0,
    ),
  );
  const heldDispatch = reserve.dispatches.find((dispatch) =>
    dispatch.taskIds.includes(held!.task.id),
  );
  assert.ok(heldDispatch);
  assert.equal(
    held!.task.workflow!.reservePackageKey,
    `${reserve.programHash}:${heldDispatch.packageKey}`,
  );
  assert.equal(
    store.snapshot().setProject!.counts.cards,
    0,
    "Der Pufferabschluss setzt keine verfrühte Inhaltsübernahme voraus.",
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === held!.task.id)!.status,
    "running",
  );
});

test("Neustart übernimmt den angenommenen Vorrat und seine einmaligen Vergaben ohne doppelte Targets", (t) => {
  const { store, open } = fixture(t, 24);
  prepareApprovedReserve(store);
  store.advanceProject();
  const previous = structuredClone(store.workflow()!.workReserve!);
  store.close();
  const reopened = open();
  assert.equal(reopened.snapshot().setProject!.status, "paused");
  command(reopened, "start_project");
  reopened.advanceProject();
  reopened.advanceProject();
  assert.deepEqual(reopened.workflow()!.workReserve, previous);
  const authors = reopened
    .snapshot()
    .tasks.filter((task) => designerRoles.includes(task.roleId));
  const targets = authors.flatMap((task) => task.workflow!.targetIds);
  assert.equal(new Set(targets).size, targets.length);
  const reserve = reopened.workflow()!.workReserve!;
  const tasks = reopened.snapshot().tasks;
  for (const dispatch of reserve.dispatches) {
    const pack = reserve.program!.packages.find(
      (candidate) => candidate.key === dispatch.packageKey,
    )!;
    const dispatchTasks = dispatch.taskIds.map(
      (id) => tasks.find((task) => task.id === id)!,
    );
    assert.equal(new Set(dispatch.taskIds).size, 4);
    assert.equal(dispatchTasks.length, 4);
    const author = dispatchTasks.find((task) =>
      designerRoles.includes(task.roleId),
    )!;
    assert.equal(author.roleId, pack.roleId);
    for (const task of dispatchTasks) {
      assert.equal(task.runId, dispatch.runId);
      assert.equal(
        task.workflow!.reservePackageKey,
        `${reserve.programHash}:${pack.key}`,
      );
      assert.deepEqual(
        [...task.workflow!.targetIds].sort(),
        [...pack.targetIds].sort(),
      );
      if (task.id !== author.id) assert.ok(task.dependsOn.includes(author.id));
    }
  }
  assert.equal(
    reopened
      .snapshot()
      .tasks.filter((task) => task.workflow?.kind === "reserve").length,
    1,
  );
});

test("Ein falscher Programmhash kann trotz angenommener Prüfleistung keinen Vorrat freigeben", (t) => {
  const { store } = fixture(t, 24);
  prepareWork(store);
  store.advanceProject();
  let reviewed: Claim | null = null;
  for (let i = 0; i < 30; i++) {
    const selected = claim(store);
    if (
      selected.input.project?.reviewTargets.some(
        (target) => target.reserveProgramHash,
      )
    ) {
      reviewed = selected;
      break;
    }
    finish(store, selected);
  }
  assert.ok(reviewed);
  const forged = fakeOutput(store, reviewed.input);
  const decision = JSON.parse(forged.result.proposal!.body);
  decision.programHash = hash("fremdes Programm");
  forged.result.proposal!.body = JSON.stringify(decision);
  store.updateWorker(
    reviewed.task.id,
    reviewed.task.attemptToken!,
    "session",
    randomUUID(),
  );
  assert.throws(
    () => store.finish(reviewed!.task.id, reviewed!.task.attemptToken!, forged),
    { code: "PROJECT_PAYLOAD_INVALID" },
  );
  assert.equal(store.workflow()!.workReserve!.status, "preparing");
  assert.equal(store.workflow()!.workReserve!.dispatches.length, 0);
  assert.equal(
    store
      .snapshot()
      .tasks.find(
        (task) => task.id === store.workflow()!.workReserve!.authorTaskId,
      )!.status,
    "submitted",
  );
});

for (const runtimeReload of [false, true])
  test(`Angenommenes revise hält den Paketplatz und bindet die priorisierte Überarbeitung mit Runtimewechsel=${runtimeReload}`, (t) => {
    const setup = fixture(t, 27);
    let store = setup.store;
    let reloaded = false;
    prepareApprovedReserve(store);
    let reviewedTask: Claim | null = null;
    let authorId = "";
    let packageKey = "";
    let oldHashes: string[] = [];
    let savedInput = "";
    for (let i = 0; i < 200; i++) {
      store.advanceProject();
      if (
        runtimeReload &&
        !reloaded &&
        store
          .snapshot()
          .tasks.some(
            (task) =>
              task.workflow?.kind === "design" &&
              task.workflow.reservePackageKey &&
              task.status === "accepted",
          )
      ) {
        command(store, "pause_project", {
          reason: "Bytegleicher Runtimewechsel vor unabhängiger Fachrückgabe.",
        });
        store.close();
        store = setup.open(
          setup.source,
          "runtime-before-independent-content-return",
        );
        command(store, "start_project");
        reloaded = true;
      }
      const selected = claim(store);
      if (
        !reviewedTask &&
        selected.task.roleId === "rules-editor" &&
        selected.task.workflow?.reservePackageKey
      ) {
        reviewedTask = selected;
        packageKey = selected.task.workflow.reservePackageKey;
        const author = store
          .snapshot()
          .tasks.find(
            (task) =>
              task.workflow?.kind === "design" &&
              task.workflow.reservePackageKey === packageKey,
          )!;
        authorId = author.id;
        const revisions = author.workflow!.proposedRevisionIds.map((id) =>
          store.projects.getArtifactRevision(id),
        );
        oldHashes = revisions.map((r) => r.hash);
        savedInput = (
          store.db
            .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
            .get(author.id) as { value: string }
        ).value;
        const revised = fakeOutput(store, selected.input);
        revised.result.verdict = "revise";
        revised.result.summary =
          "Installationskosten anhand der Quellen konkret überarbeiten.";
        revised.result.proposal = result({
          kind: "design_revision_returns",
          revisions: revisions.map((r) => ({
            revisionId: r.id,
            revisionHash: r.hash,
            authorInputHash: r.author.inputHash,
          })),
          reason:
            "Die genannten Kosten der genau gebundenen Autorenfassung überarbeiten.",
        }).proposal;
        const invalid = structuredClone(revised);
        const body = JSON.parse(invalid.result.proposal!.body);
        body.revisions[0].revisionHash = hash("fremd");
        invalid.result.proposal!.body = JSON.stringify(body);
        store.updateWorker(
          selected.task.id,
          selected.task.attemptToken!,
          "session",
          randomUUID(),
        );
        assert.throws(
          () =>
            store.finish(
              selected.task.id,
              selected.task.attemptToken!,
              invalid,
            ),
          { code: "PROJECT_RESERVE_REWORK_BINDING" },
        );
        finish(store, selected, revised);
        continue;
      }
      if (
        reviewedTask &&
        selected.task.roleId === "review-acceptance" &&
        selected.task.reviewOf.includes(reviewedTask.task.id)
      ) {
        assert.equal(
          store.snapshot().tasks.find((task) => task.id === authorId)!.status,
          "accepted",
        );
        const dispatch = store
          .workflow()!
          .workReserve!.dispatches.find((d) => d.taskIds.includes(authorId))!;
        store.transaction((state) =>
          assert.equal(
            store.reservePackageComplete(state, dispatch.taskIds),
            false,
          ),
        );
      }
      finish(store, selected);
      if (
        authorId &&
        store.snapshot().tasks.find((task) => task.id === authorId)!.status ===
          "queued"
      )
        break;
    }
    assert.ok(reviewedTask);
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === authorId)!.status,
      "queued",
    );
    assert.equal(store.snapshot().setProject!.counts.cards, 0);
    assert.ok(
      !store
        .workflow()!
        .pendingDecisions.some((decision) =>
          oldHashes.includes(decision.revisionHash),
        ),
    );
    assert.ok(
      store.projects
        .designDecisions(store.workflow()!.projectId)
        .filter((decision) => decision.decision === "return").length >= 1,
    );
    const rework = claim(store);
    assert.equal(rework.task.id, authorId);
    assert.equal(rework.task.attempt, 2);
    assert.equal(reloaded, runtimeReload);
    assert.equal(rework.task.sourceRevision, reviewedTask.task.sourceRevision);
    assert.equal(rework.task.sessionId, null);
    assert.deepEqual(
      rework.task.workflow!.predecessorRevisionIds.map(
        (id) => store.projects.getArtifactRevision(id).hash,
      ),
      oldHashes,
    );
    const changed = fakeOutput(store, rework.input);
    const body = JSON.parse(changed.result.proposal!.body);
    body.artifacts.forEach(
      (item: {
        content: {
          designNotes: string;
          characteristics: { installCost: number };
        };
      }) => {
        item.content.designNotes += " Fachlich nachgearbeitete Fassung.";
        item.content.characteristics.installCost = 2;
      },
    );
    changed.result.proposal!.body = JSON.stringify(body);
    finish(store, rework, changed);
    let observedFreshReview = false;
    for (let i = 0; i < 100; i++) {
      store.advanceProject();
      const selected = claim(store);
      if (
        selected.task.workflow?.reservePackageKey === packageKey &&
        cardReviewRoles.some((role) => role === selected.task.roleId)
      ) {
        assert.ok(
          selected.task.workflow.reviewedRevisionHashes.every(
            (hash) => !oldHashes.includes(hash),
          ),
        );
        observedFreshReview = true;
      }
      finish(store, selected);
      const dispatch = store
        .workflow()!
        .workReserve!.dispatches.find((d) => d.taskIds.includes(authorId))!;
      let complete = false;
      store.transaction((state) => {
        complete = store.reservePackageComplete(state, dispatch.taskIds);
      });
      if (complete) break;
    }
    assert.equal(observedFreshReview, true);
    assert.equal(
      (
        store.db
          .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
          .get(authorId) as { value: string }
      ).value,
      savedInput,
    );
    assert.equal(store.snapshot().setProject!.counts.cards, 0);
  });

for (const verdict of ["blocked", "not_evaluated"] as const)
  test(`Angenommenes ${verdict} hält den Vorrat sichtbar ohne eine erfundene Autorenrückgabe`, (t) => {
    const { store } = fixture(t, 24);
    prepareApprovedReserve(store);
    let changed = false;
    let authorId = "";
    for (let i = 0; i < 180; i++) {
      store.advanceProject();
      const selected = claim(store);
      const value = fakeOutput(store, selected.input);
      if (
        !changed &&
        selected.task.roleId === "rules-editor" &&
        selected.task.workflow?.reservePackageKey
      ) {
        changed = true;
        authorId = store
          .snapshot()
          .tasks.find(
            (task) =>
              task.workflow?.kind === "design" &&
              task.workflow.reservePackageKey ===
                selected.task.workflow!.reservePackageKey,
          )!.id;
        value.result.verdict = verdict;
        value.result.summary =
          "Die erforderliche Regelquelle fehlt ausdrücklich.";
      }
      finish(store, selected, value);
      if (Object.keys(store.workflow()!.workReserve!.holds ?? {}).length) break;
    }
    assert.equal(changed, true);
    assert.match(store.snapshot().run!.reason!, /fehlende Prüfgrundlage/);
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === authorId)!.attempt,
      1,
    );
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === authorId)!.status,
      "accepted",
    );
    assert.ok(
      store.claim({}),
      "Andere freigegebene Pakete arbeiten trotz begründetem lokalen Hold weiter.",
    );
  });

function heldExpertFixture(
  t: TestContext,
  verdict: "blocked" | "not_evaluated" = "blocked",
) {
  const f = fixture(t, 24);
  prepareApprovedReserve(f.store);
  let targetId = "";
  for (let i = 0; i < 180; i++) {
    f.store.advanceProject();
    const selected = claim(f.store);
    const value = fakeOutput(f.store, selected.input);
    if (
      !targetId &&
      selected.task.roleId === "rules-editor" &&
      selected.task.workflow?.reservePackageKey
    ) {
      targetId = selected.task.id;
      value.result.verdict = verdict;
      value.result.summary =
        "Die genaue Kostenreihenfolge benötigt eine zusätzliche gebundene Regelquelle.";
    }
    finish(f.store, selected, value);
    if (Object.keys(f.store.workflow()!.workReserve!.holds ?? {}).length) break;
  }
  const task = f.store.snapshot().tasks.find((entry) => entry.id === targetId)!;
  assert.equal(task.status, "accepted");
  assert.equal(task.acceptance, null);
  assert.equal(task.result?.verdict, verdict);
  return { ...f, task };
}

function heldProjectSetReview(t: TestContext, plannedGlobal = true) {
  const f = fixture(t, 24);
  prepareApprovedReserve(f.store, plannedGlobal);
  let review: Claim | undefined;
  for (let i = 0; i < 300; i++) {
    f.store.advanceProject();
    const selected = claim(f.store);
    if (selected.task.roleId === "set-reviewer") {
      review = selected;
      break;
    }
    finish(f.store, selected);
  }
  assert.ok(review);
  assert.equal(
    review.input.project!.proposals.filter((r) => r.content.kind === "card")
      .length,
    24,
  );
  f.store.updateWorker(
    review.task.id,
    review.task.attemptToken!,
    "session",
    randomUUID(),
  );
  return { ...f, review };
}

test("Ein Plan ohne Setreview erhält genau den projektgebundenen Pflichtprüfer mit vollständigen Karten und frischer Fachcoverage", (t) => {
  const { store, review } = heldProjectSetReview(t, false);
  assert.equal(
    store.snapshot().tasks.filter((task) => task.roleId === "set-reviewer")
      .length,
    1,
  );
  assert.deepEqual(review.task.dependsOn, []);
  assert.equal(review.input.project!.reviewCoverage.length, 24);
  for (const coverage of review.input.project!.reviewCoverage)
    assert.deepEqual(coverage.passedRoles, cardReviewRoles);
  assert.equal(store.claim({}), null);
  finish(store, review);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === review.task.id)!.status,
    "accepted",
  );
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run!.status, "review_ready");
  assert.equal(store.advanceProject(), true);
  assert.equal(store.snapshot().setProject!.counts.cards, 24);
});
function failedUnplannedMacro(t: TestContext) {
  const f = heldProjectSetReview(t),
    { store } = f;
  store.transaction((state) => {
    store.enqueue(state, {
      roleId: "set-reviewer",
      cardId: null,
      objective: AUTO_SET_REVIEW_OBJECTIVE,
      dependsOn: state.tasks
        .filter(
          (task) =>
            task.runId === state.run!.id &&
            task.workflow?.kind !== "reserve" &&
            !["studio-quality", "set-reviewer", "review-acceptance"].includes(
              task.roleId,
            ),
        )
        .map((task) => task.id),
      workflow: store.workflowTask(store.workflow()!, "review"),
    });
  });
  const duplicate = claim(store);
  assert.equal(duplicate.task.objective, AUTO_SET_REVIEW_OBJECTIVE);
  assert.notEqual(duplicate.task.id, f.review.task.id);
  assert.deepEqual(
    duplicate.input.project!.artifacts,
    f.review.input.project!.artifacts,
  );
  assert.deepEqual(
    duplicate.input.project!.proposals,
    f.review.input.project!.proposals,
  );
  store.fail(
    duplicate.task.id,
    duplicate.task.attemptToken!,
    new StudioError(
      "WORKER_FAILED",
      "turn/start input_too_large; no model result",
      502,
    ),
  );
  assert.equal(store.snapshot().run!.status, "attention");
  return { ...f, duplicate };
}

test("Der gebundene Projektgesamtprüfer erzeugt beim Übergang queued zu running keinen generischen zweiten Makroauftrag", (t) => {
  const { store, review } = heldProjectSetReview(t);
  const before = store
    .snapshot()
    .tasks.filter((task) => task.roleId === "set-reviewer");
  assert.equal(before.length, 1);
  for (let i = 0; i < 4; i++)
    assert.equal(store.claim({ fixture: "no-duplicate-global" }), null);
  const reviews = store
    .snapshot()
    .tasks.filter((task) => task.roleId === "set-reviewer");
  assert.equal(reviews.length, 1);
  const current = reviews[0]!;
  assert.equal(current.id, review.task.id);
  assert.equal(current.status, "running");
  assert.equal(current.attemptToken, review.task.attemptToken);
  assert.equal(current.attempt, before[0]!.attempt);
  assert.equal(current.inputHash, before[0]!.inputHash);
  assert.deepEqual(current.workflow?.targetIds, before[0]!.workflow?.targetIds);
});

test("Expliziter Resume belegt den ungeplanten gescheiterten Doppelreview und bewahrt den vollständigen gültigen Leser samt Originalen", (t) => {
  const { store, review, duplicate } = failedUnplannedMacro(t);
  const originalRows = () => ({
    inputs: store.db
      .prepare(
        "SELECT taskId,attempt,value FROM inputs WHERE taskId IN (?,?) ORDER BY taskId,attempt",
      )
      .all(review.task.id, duplicate.task.id),
    outputs: store.db
      .prepare(
        "SELECT taskId,attempt,value FROM outputs WHERE taskId=? ORDER BY attempt",
      )
      .all(duplicate.task.id),
  });
  const original = originalRows();
  finish(store, review);
  command(store, "start_project");
  const stale = store
    .snapshot()
    .tasks.find((task) => task.id === duplicate.task.id)!;
  assert.equal(stale.status, "stale");
  assert.equal(stale.error!.code, "PROJECT_REVIEW_SUPERSEDED");
  assert.equal(stale.supersededSetReview!.requiredTaskId, review.task.id);
  assert.equal(
    stale.supersededSetReview!.requiredInputHash,
    review.task.inputHash,
  );
  assert.equal(stale.supersededSetReview!.originalError.code, "WORKER_FAILED");
  assert.equal(stale.acceptance, null);
  assert.deepEqual(originalRows(), original);
  assert.throws(() => command(store, "retry", { taskId: duplicate.task.id }), {
    code: "PROJECT_REVIEW_SUPERSEDED",
  });
  assert.ok(
    !store
      .snapshot()
      .tasks.some((task) => task.reviewOf.includes(review.task.id)),
  );
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().run!.status, "review_ready");
  assert.equal(store.advanceProject(), true);
  assert.equal(store.snapshot().setProject!.counts.cards, 24);
  assert.equal(store.snapshot().setProject!.status, "design_ready");
  assert.deepEqual(originalRows(), original);
});

test("Der bezeugte Doppelreview bleibt nach geprüftem Runtimewechsel historisch ersetzt und wird niemals neu ausgeführt", (t) => {
  const { store, open, review, duplicate } = failedUnplannedMacro(t);
  finish(store, review);
  command(store, "pause_project", {
    reason: "Geprüfter Scheduler-Runtimewechsel.",
  });
  store.close();
  const reopened = open(undefined, "project-review-owner-corrected-runtime");
  const proof = reopened.readMeta<{ from: string; to: string }[]>(
    "runtime-source-equivalences",
  );
  assert.ok(
    proof?.some(
      (entry) =>
        entry.from === duplicate.task.sourceRevision &&
        entry.to ===
          reopened.readMeta<{ sourceRevision: string }>("state")!
            .sourceRevision,
    ),
  );
  command(reopened, "start_project");
  const current = reopened.snapshot().tasks;
  const old = current.find((task) => task.id === duplicate.task.id)!;
  assert.equal(old.status, "stale");
  assert.equal(old.attempt, 1);
  assert.equal(old.sourceRevision, duplicate.task.sourceRevision);
  assert.equal(old.supersededSetReview!.requiredTaskId, review.task.id);
  assert.equal(
    current.find((task) => task.id === review.task.id)!.status,
    "accepted",
  );
  assert.ok(
    !reopened
      .snapshot()
      .tasks.some((task) => task.reviewOf.includes(review.task.id)),
  );
  assert.equal(reopened.claim({}), null);
  assert.equal(reopened.snapshot().run!.status, "review_ready");
  const historicalProof = structuredClone(old.supersededSetReview);
  reopened.close();
  const restarted = open(
    undefined,
    "another-equivalent-runtime-before-checkpoint",
  );
  const stillObsolete = restarted
    .snapshot()
    .tasks.find((task) => task.id === duplicate.task.id)!;
  assert.equal(stillObsolete.status, "stale");
  assert.equal(stillObsolete.error!.code, "PROJECT_REVIEW_SUPERSEDED");
  assert.deepEqual(stillObsolete.supersededSetReview, historicalProof);
  command(restarted, "start_project");
  assert.equal(restarted.claim({}), null);
  assert.equal(restarted.snapshot().run!.status, "review_ready");
  assert.equal(restarted.advanceProject(), true);
  assert.equal(restarted.snapshot().setProject!.counts.cards, 24);
});

for (const corruption of [
  "claim",
  "scope",
  "required_scope",
  "role",
  "source",
  "required_source",
  "plan",
  "plan_missing_session",
  "plan_same_session",
  "plan_role",
  "plan_author_hash",
  "plan_reviewer_hash",
] as const)
  test(`Die Doppelreviewbereinigung scheitert bei ${corruption} geschlossen statt einen Pflichtzweig zu verwerfen`, (t) => {
    const { store, review, duplicate } = failedUnplannedMacro(t);
    if (corruption === "claim") {
      const old = store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
        .get(duplicate.task.id, duplicate.task.attempt) as { value: string };
      const data = JSON.parse(old.value);
      data.instructions += " Nicht gebunden.";
      store.db
        .prepare("UPDATE inputs SET value=? WHERE taskId=? AND attempt=?")
        .run(JSON.stringify(data), duplicate.task.id, duplicate.task.attempt);
    } else if (corruption === "plan" || corruption.startsWith("plan_")) {
      for (const row of store.db
        .prepare(
          "SELECT project_id,checkpoint_id,value FROM set_project_checkpoints",
        )
        .all() as {
        project_id: string;
        checkpoint_id: string;
        value: string;
      }[]) {
        const value = JSON.parse(row.value);
        if (value.nextRoundId !== store.snapshot().run!.id) continue;
        if (corruption === "plan") value.planHash = hash("Anderer Plan");
        else if (corruption === "plan_missing_session")
          delete value.independentlyAcceptedPlan.reviewer.sessionId;
        else if (corruption === "plan_same_session")
          value.independentlyAcceptedPlan.reviewer.sessionId =
            value.independentlyAcceptedPlan.author.sessionId;
        else if (corruption === "plan_role")
          value.independentlyAcceptedPlan.reviewer.roleId = "coordinator";
        else if (corruption === "plan_author_hash")
          value.independentlyAcceptedPlan.author.inputHash =
            hash("Anderer Autorinput");
        else
          value.independentlyAcceptedPlan.reviewer.inputHash = hash(
            "Anderer Abnahmeinput",
          );
        store.db
          .prepare(
            "UPDATE set_project_checkpoints SET value=? WHERE project_id=? AND checkpoint_id=?",
          )
          .run(JSON.stringify(value), row.project_id, row.checkpoint_id);
      }
    } else
      store.transaction((state) => {
        const task = state.tasks.find(
          (task) =>
            task.id ===
            (["required_scope", "required_source"].includes(corruption)
              ? review.task.id
              : duplicate.task.id),
        )!;
        if (corruption === "role") task.roleRevision = hash("Andere Rolle");
        else if (["source", "required_source"].includes(corruption))
          task.sourceRevision = hash("Andere fachliche Quellen");
        else
          task.workflow!.reviewedRevisionHashes = [
            hash("Andere Kartenfassung"),
          ];
      });
    assert.throws(() => command(store, "start_project"), {
      code: "PROJECT_REVIEW_SUPERSESSION_UNPROVEN",
    });
    const current = store
      .snapshot()
      .tasks.find((task) => task.id === duplicate.task.id)!;
    assert.equal(current.status, "failed");
    assert.equal(current.supersededSetReview, undefined);
  });

test("Ein gescheiterter tatsächlich geplanter Projektgesamtprüfer bleibt ein harter Stopp", (t) => {
  const { store, review } = heldProjectSetReview(t);
  store.fail(
    review.task.id,
    review.task.attemptToken!,
    new StudioError(
      "WORKER_FAILED",
      "Echter ungeklärter Fehler des Pflichtprüfers.",
      502,
    ),
  );
  assert.throws(() => command(store, "start_project"), {
    code: "PROJECT_TASKS_UNRESOLVED",
  });
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === review.task.id)!.status,
    "failed",
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === review.task.id)!
      .supersededSetReview,
    undefined,
  );
});

for (const verdict of ["blocked", "not_evaluated"] as const)
  test(`Explizite neue Quellenprüfung eines angenommenen ${verdict} bleibt derselbe Reviewauftrag, ohne Autorenrückgabe`, (t) => {
    const { store, task } = heldExpertFixture(t, verdict);
    const author = store
      .snapshot()
      .tasks.find((entry) => entry.id === task.dependsOn[0])!;
    const originalRows = () => [
      ...store.db
        .prepare(
          "SELECT taskId,attempt,value FROM inputs WHERE taskId IN (?,?) ORDER BY taskId,attempt",
        )
        .all(task.id, author.id),
      ...store.db
        .prepare(
          "SELECT taskId,attempt,value FROM outputs WHERE taskId IN (?,?) ORDER BY taskId,attempt",
        )
        .all(task.id, author.id),
    ];
    const before = originalRows();
    assert.throws(() => command(store, "retry", { taskId: task.id }), {
      code: "EXPERT_RETRY_REASON_REQUIRED",
    });
    const reason =
      "Neue Regelquelle mit Dateihash: Der dokumentierte Kostenowner halbiert die Basis vor dem getrennten Laufzuschlag. Nur die offene Reihenfolge erneut vollständig prüfen; keine Enginefreigabe.";
    const request = {
      command: "retry" as const,
      payload: { taskId: task.id, leadReason: reason },
      idempotencyKey: randomUUID(),
      expectedRevision: store.snapshot().revision,
    };
    const revision = store.command(request);
    assert.equal(
      store.command(request),
      revision,
      "Derselbe Befehl legt keinen zweiten Folgeversuch an.",
    );
    let fresh: Claim | null = null;
    for (let i = 0; i < 80; i++) {
      const selected = claim(store);
      if (selected.task.id === task.id) {
        fresh = selected;
        break;
      }
      finish(store, selected);
    }
    assert.ok(fresh);
    assert.equal(fresh.task.attempt, task.attempt + 1);
    assert.equal(fresh.task.sessionId, null);
    assert.equal(fresh.input.leadRetry?.reason, reason);
    assert.equal(fresh.input.leadRetry?.from.inputHash, task.inputHash);
    assert.deepEqual(
      fresh.task.workflow!.reviewedRevisionHashes,
      task.workflow!.reviewedRevisionHashes,
    );
    assert.equal(
      store.snapshot().tasks.find((entry) => entry.id === author.id)!.attempt,
      author.attempt,
    );
    assert.deepEqual(
      originalRows().filter(
        (row) =>
          !(row.taskId === task.id && row.attempt === fresh!.task.attempt),
      ),
      before,
    );
    finish(store, fresh);
    assert.equal(
      store.snapshot().tasks.find((entry) => entry.id === task.id)!.status,
      "accepted",
    );
    assert.equal(
      store.snapshot().tasks.find((entry) => entry.id === task.id)!.acceptance,
      null,
    );
    assert.ok(Object.keys(store.workflow()!.workReserve!.holds ?? {}).length);
    for (
      let i = 0;
      i < 220 && Object.keys(store.workflow()!.workReserve!.holds ?? {}).length;
      i++
    ) {
      store.advanceProject();
      const selected = store.claim({ fixture: "source-recheck" });
      if (selected) finish(store, selected);
    }
    assert.equal(
      store.snapshot().tasks.find((entry) => entry.id === task.id)!.status,
      "accepted",
    );
    assert.equal(
      store.snapshot().tasks.find((entry) => entry.id === task.id)!.result!
        .verdict,
      "pass",
    );
    assert.equal(
      Object.keys(store.workflow()!.workReserve!.holds ?? {}).length,
      0,
    );
    assert.deepEqual(
      originalRows().filter(
        (row) =>
          !(row.taskId === task.id && row.attempt === fresh!.task.attempt),
      ),
      before,
    );
  });

for (const corruption of [
  "claim",
  "source",
  "role",
  "parent",
  "revision",
  "session",
  "same-author-session",
  "parent-claim",
  "parent-session",
  "parent-card",
] as const)
  test(`Angenommene offene Fachprüfung bleibt bei ${corruption}-Drift unverändert gesperrt`, (t) => {
    const { store, task } = heldExpertFixture(t);
    if (corruption === "claim" || corruption === "parent-claim") {
      const target =
        corruption === "claim"
          ? task
          : store
              .snapshot()
              .tasks.find((entry) => entry.id === task.dependsOn[0])!;
      const row = store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
        .get(target.id, target.attempt) as { value: string };
      const changed = JSON.parse(row.value);
      changed.instructions += " Fremde Änderung.";
      store.db
        .prepare("UPDATE inputs SET value=? WHERE taskId=? AND attempt=?")
        .run(JSON.stringify(changed), target.id, target.attempt);
    } else
      store.transaction((state) => {
        const current = state.tasks.find((entry) => entry.id === task.id)!;
        if (corruption === "source")
          current.sourceRevision = hash("andere Quelle");
        if (corruption === "role") current.roleRevision = hash("andere Rolle");
        if (corruption === "parent")
          state.tasks.find(
            (entry) => entry.id === current.dependsOn[0],
          )!.inputHash = hash("andere Elternfassung");
        if (corruption === "parent-session")
          state.tasks.find(
            (entry) => entry.id === current.dependsOn[0],
          )!.sessionId = randomUUID();
        if (corruption === "parent-card")
          state.tasks.find(
            (entry) => entry.id === current.dependsOn[0],
          )!.inputCardHash = hash("andere Elternkarte");
        if (corruption === "revision")
          current.workflow!.reviewedRevisionHashes = [
            hash("andere Kartenfassung"),
          ];
        if (corruption === "session") current.sessionId = null;
        if (corruption === "same-author-session")
          current.sessionId = state.tasks.find(
            (entry) => entry.id === current.dependsOn[0],
          )!.sessionId;
      });
    assert.throws(
      () =>
        command(store, "retry", {
          taskId: task.id,
          leadReason: "Explizit gelieferte neue Quelle.",
        }),
      {
        code: (
          {
            claim: "PROJECT_SUBMISSION_CLAIM_CHANGED",
            source: "PROJECT_SUBMISSION_CLAIM_CHANGED",
            role: "PROJECT_SUBMISSION_CLAIM_CHANGED",
            parent: "PROJECT_SUBMISSION_CLAIM_CHANGED",
            revision: "PROJECT_PARENT_DRIFT",
            session: "TASK_STATE",
            "same-author-session": "PROJECT_SUBMISSION_AUTHOR_NOT_INDEPENDENT",
            "parent-claim": "PROJECT_SUBMISSION_CLAIM_CHANGED",
            "parent-session": "PROJECT_SUBMISSION_AUTHOR_CHANGED",
            "parent-card": "INPUT_CHANGED",
          } as const
        )[corruption],
      },
    );
    const current = store
      .snapshot()
      .tasks.find((entry) => entry.id === task.id)!;
    assert.equal(current.status, "accepted");
    assert.equal(current.attempt, task.attempt);
    assert.equal(current.result!.verdict, "blocked");
  });

test("Leitungsbegründung macht angenommene pass-Fachprüfungen nicht wiederholbar", (t) => {
  const { store, task } = heldExpertFixture(t);
  const passed = store
    .snapshot()
    .tasks.find(
      (entry) =>
        cardReviewRoles.some((role) => role === entry.roleId) &&
        entry.status === "accepted" &&
        entry.result?.verdict === "pass",
    )!;
  assert.ok(passed);
  assert.throws(
    () =>
      command(store, "retry", {
        taskId: passed.id,
        leadReason: "Keine Wiederholung eines fertigen Fachpasses.",
      }),
    { code: "TASK_STATE" },
  );
  assert.equal(
    store.snapshot().tasks.find((entry) => entry.id === task.id)!.status,
    "accepted",
  );
});

test("Ein gefüllter Vorrat erreicht kontrollierte Inhaltsübernahme mit aktuellem vollständigem Gesamtprüfstand", (t) => {
  const { store } = fixture(t, 60);
  prepareApprovedReserve(store);
  let globalTargets = 0;
  for (
    let i = 0;
    i < 500 && store.snapshot().setProject!.status !== "design_ready";
    i++
  ) {
    store.advanceProject();
    const selected = store.claim({ fixture: "complete-reserve" });
    if (!selected) {
      assert.notEqual(
        store.snapshot().run!.status,
        "attention",
        store.snapshot().run!.reason!,
      );
      continue;
    }
    if (
      selected.task.roleId === "set-reviewer" &&
      selected.task.workflow?.kind === "review"
    )
      globalTargets = selected.input.project!.proposals.filter(
        (r) => r.content.kind === "card",
      ).length;
    finish(store, selected);
  }
  assert.equal(store.snapshot().setProject!.status, "design_ready");
  assert.equal(store.snapshot().setProject!.counts.cards, 60);
  assert.equal(globalTargets, 60);
  assert.equal(
    store.workflow()!.workReserve!.dispatches.length,
    store.workflow()!.workReserve!.program!.packages.length,
  );
});

function extendSkeleton(store: StudioStore, count: number): string[] {
  return store.transaction(() => {
    const project = store.projects.getProject(store.workflow()!.projectId);
    const skeleton = store.projects.getArtifactRevision(
      project.artifactHeads["set-skeleton"]!,
    );
    const content = structuredClone(skeleton.content);
    if (content.kind !== "set_skeleton") throw new Error("Expected skeleton");
    const newSlots = Array.from({ length: count }, (_, index) => ({
      ...content.slots[0]!,
      id: `s${content.slots.length + index + 1}`,
      function: `Neue einfache Funktion ${index + 1}`,
    }));
    content.slots.push(...newSlots);
    const revised = store.projects.proposeArtifact(project.id, {
      expectedSetRevision: project.setRevision,
      predecessorRevisionId: skeleton.id,
      content,
      author: {
        taskId: "skeleton-extension-author",
        roleId: "coordinator",
        sessionId: randomUUID(),
        inputHash: hash("skeleton-extension-author"),
      },
    });
    store.projects.applyDesignDecisions(project.id, project.setRevision, [
      {
        kind: "design_revision_commit",
        revisionId: revised.id,
        revisionHash: revised.hash,
        authorInputHash: revised.author.inputHash,
        reviewer: {
          taskId: "skeleton-extension-reviewer",
          roleId: "review-acceptance",
          sessionId: randomUUID(),
          inputHash: hash("skeleton-extension-reviewer"),
        },
        decision: "commit",
        reason:
          "Zusätzliche Slots unabhängig gegen den Ausbauauftrag angenommen.",
      },
    ]);
    return newSlots.map((slot) => `card:${slot.id}`);
  });
}

test("Ein abgeschlossener Vorrat blockiert nach Gerüstausbau keine unabhängig angenommene normale Folgerunde", (t) => {
  const { store } = fixture(t, 12);
  prepareApprovedReserve(store);
  for (
    let i = 0;
    i < 150 && store.snapshot().setProject!.status !== "design_ready";
    i++
  ) {
    store.advanceProject();
    const selected = store.claim({ fixture: "complete-old-reserve" });
    if (selected) finish(store, selected);
    assert.notEqual(store.snapshot().setProject!.status, "attention");
  }
  assert.equal(store.snapshot().setProject!.status, "design_ready");
  assert.equal(store.snapshot().setProject!.counts.cards, 12);
  const original = structuredClone(store.workflow()!.workReserve!);
  assert.equal(original.dispatches.length, original.program!.packages.length);
  const targets = extendSkeleton(store, 5);
  assert.throws(
    () => store.validateReserveSource(store.workflow()!, original.program!),
    errorCode("PROJECT_RESERVE_SOURCE_DRIFT"),
  );
  store.transaction((state) => {
    const workflow = store.workflow()!;
    workflow.status = "active";
    workflow.reason = null;
    workflow.targetSlots = 17;
    workflow.slotRange = { min: 17, max: 17 };
    store.newProjectRound(state, workflow, "planning");
    store.enqueue(state, {
      roleId: "coordinator",
      cardId: null,
      objective: "Plane ausschließlich die fünf zusätzlich beauftragten Slots.",
      workflow: store.workflowTask(workflow, "planning"),
    });
    store.saveWorkflow(workflow);
  });
  const planning = claim(store);
  assert.equal(planning.task.workflow!.kind, "planning");
  const tasks = targets.flatMap((target, index): WorkPlanTask[] => {
    const key = `extension-${index}`;
    return [
      {
        key,
        roleId: designerRoles[index % designerRoles.length]!,
        targetIds: [target],
        kind: "theory",
        objective:
          "Entwirf die zusätzlich beauftragte einfache Funktionskarte.",
        acceptanceCriteria: ["Vollständige DE/EN-Fassung mit Zahlenheadern."],
        dependsOn: [],
      },
      ...cardReviewRoles.map<WorkPlanTask>((roleId) => ({
        key: `${key}-${roleId}`,
        roleId,
        targetIds: [target],
        kind: "theory",
        objective: "Prüfe die zusätzliche Kartenfassung unabhängig.",
        acceptanceCriteria: ["Aktuelle gebundene Fassung fachlich prüfen."],
        dependsOn: [key],
      })),
    ];
  });
  tasks.push({
    key: "extension-set-review",
    roleId: "set-reviewer",
    targetIds: [],
    kind: "theory",
    objective: "Prüfe den vollständigen um fünf Karten erweiterten Setbestand.",
    acceptanceCriteria: [
      "Aktuellen Gesamtbestand und neue Interaktionen prüfen.",
    ],
    dependsOn: targets.map((_, index) => `extension-${index}`),
  });
  finish(store, planning, {
    result: result({
      kind: "work_plan",
      plan: { binding: planning.input.project!.planning.binding, tasks },
    }),
    usage,
  });
  completeRound(store);
  assert.ok(store.workflow()!.acceptedPlan);
  store.advanceProject();
  assert.equal(store.workflow()!.action, "work");
  assert.equal(store.snapshot().tasks.length, 21);
  store.advanceProject();
  assert.equal(store.workflow()!.status, "active");
  assert.equal(store.snapshot().run!.status, "running");
  let globalCards = 0;
  for (let i = 0; i < 100 && store.snapshot().run!.status === "running"; i++) {
    store.advanceProject();
    const selected = store.claim({ fixture: "normal-extension-work" });
    if (!selected) {
      assert.equal(store.snapshot().run!.status, "review_ready");
      break;
    }
    assert.equal(selected.task.workflow?.reservePackageKey, undefined);
    if (selected.task.roleId === "set-reviewer") {
      const project = selected.input.project!;
      globalCards = [...project.artifacts, ...project.proposals].filter(
        (revision) => revision.content.kind === "card",
      ).length;
    }
    finish(store, selected);
  }
  assert.equal(store.snapshot().run!.status, "review_ready");
  store.advanceProject();
  assert.equal(store.snapshot().setProject!.status, "design_ready");
  assert.equal(store.snapshot().setProject!.counts.cards, 17);
  assert.equal(globalCards, 17);
  assert.deepEqual(store.workflow()!.workReserve, original);
});

for (const stage of ["in_flight", "reviewed"] as const)
  test(`Ein vollständig vergebener Vorrat erhält nach Gerüstausbau seine Paket- und Gesamtprüfgrenzen: ${stage}`, (t) => {
    const { store } = fixture(t, 12);
    prepareApprovedReserve(store);
    store.advanceProject();
    const runId = store.workflow()!.runId;
    let held: Claim | null = null;
    for (let i = 0; i < 150; i++) {
      if (
        stage === "reviewed" &&
        store
          .snapshot()
          .tasks.filter(
            (task) =>
              !["set-reviewer", "review-acceptance", "studio-quality"].includes(
                task.roleId,
              ),
          )
          .every((task) => task.status === "accepted")
      )
        break;
      const selected = claim(store);
      if (stage === "in_flight" && selected.task.workflow?.reservePackageKey) {
        held = selected;
        break;
      }
      assert.notEqual(selected.task.roleId, "set-reviewer");
      finish(store, selected);
    }
    const original = structuredClone(store.workflow()!.workReserve!);
    assert.equal(original.dispatches.length, original.program!.packages.length);
    if (stage === "in_flight") assert.ok(held);
    assert.equal(store.snapshot().setProject!.counts.cards, 0);
    extendSkeleton(store, 5);
    assert.throws(
      () => store.validateReserveSource(store.workflow()!, original.program!),
      errorCode("PROJECT_RESERVE_SOURCE_DRIFT"),
    );
    store.advanceProject();
    assert.equal(store.workflow()!.status, "active");
    assert.equal(store.workflow()!.runId, runId);
    assert.equal(store.snapshot().run!.status, "running");
    assert.deepEqual(store.workflow()!.workReserve, original);
    if (held)
      assert.equal(
        store.snapshot().tasks.find((task) => task.id === held!.task.id)!
          .status,
        "running",
      );
    store.transaction((state) => {
      const workflow = store.workflow()!;
      const global = state.tasks.find(
        (task) => task.runId === runId && task.roleId === "set-reviewer",
      )!;
      assert.equal(global.status, "queued");
      assert.equal(
        store.globalReviewReady(state, workflow, global),
        stage === "reviewed",
      );
      assert.equal(
        original.dispatches.every((dispatch) =>
          store.reservePackageComplete(state, dispatch.taskIds),
        ),
        stage === "reviewed",
      );
    });
  });

test("Eine bereits laufende Gesamtprüfung behält ihren Input und der Vorrat startet erst nach ihrem kontrollierten Checkpoint", (t) => {
  const { store } = fixture(t, 24);
  prepareWork(store);
  let global: Claim | null = null;
  for (let i = 0; i < 100; i++) {
    const selected = claim(store);
    if (selected.task.roleId === "set-reviewer") {
      global = selected;
      break;
    }
    finish(store, selected);
  }
  assert.ok(global);
  const originalHash = global.task.inputHash;
  const oldRun = global.task.runId;
  assert.equal(
    global.input.project!.proposals.filter((r) => r.content.kind === "card")
      .length,
    3,
  );
  store.advanceProject();
  for (
    let i = 0;
    i < 30 && store.workflow()!.workReserve!.status !== "approved";
    i++
  )
    finish(store, claim(store));
  store.advanceProject();
  assert.equal(store.workflow()!.workReserve!.releaseAfterRunId, oldRun);
  assert.equal(store.workflow()!.workReserve!.dispatches.length, 0);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === global!.task.id)!
      .inputHash,
    originalHash,
  );
  finish(store, global);
  for (let i = 0; i < 40 && store.workflow()!.runId === oldRun; i++) {
    const selected = store.claim({});
    if (selected) finish(store, selected);
    store.advanceProject();
  }
  assert.notEqual(store.workflow()!.runId, oldRun);
  assert.equal(store.workflow()!.action, "work");
  assert.ok(store.workflow()!.workReserve!.dispatches.length > 0);
  assert.equal(
    store.runDetail(oldRun).tasks.find((task) => task.id === global!.task.id)!
      .inputHash,
    originalHash,
  );
  assert.equal(store.snapshot().setProject!.counts.cards, 3);
});

for (const partialDispatch of [false, true])
  test(`Eine tatsächlich übernommene Slotänderung invalidiert einen noch offenen Vorrat ohne stille Neubindung: ${partialDispatch ? "teilweise vergeben" : "unvergeben"}`, (t) => {
    const { store } = fixture(t, 24);
    prepareApprovedReserve(store);
    if (partialDispatch) store.advanceProject();
    const original = structuredClone(store.workflow()!.workReserve!);
    assert.equal(original.dispatches.length > 0, partialDispatch);
    assert.ok(original.dispatches.length < original.program!.packages.length);
    store.transaction(() => {
      const project = store.projects.getProject(store.workflow()!.projectId);
      const skeleton = store.projects.getArtifactRevision(
        project.artifactHeads["set-skeleton"]!,
      );
      const content = structuredClone(skeleton.content);
      if (content.kind !== "set_skeleton") throw new Error("Expected skeleton");
      content.slots[5]!.function += " Neue verbindliche Slotfunktion.";
      const revised = store.projects.proposeArtifact(project.id, {
        expectedSetRevision: project.setRevision,
        predecessorRevisionId: skeleton.id,
        content,
        author: {
          taskId: "new-slot-author",
          roleId: "coordinator",
          sessionId: randomUUID(),
          inputHash: hash("new-slot-author"),
        },
      });
      store.projects.applyDesignDecisions(project.id, project.setRevision, [
        {
          kind: "design_revision_commit",
          revisionId: revised.id,
          revisionHash: revised.hash,
          authorInputHash: revised.author.inputHash,
          reviewer: {
            taskId: "new-slot-reviewer",
            roleId: "review-acceptance",
            sessionId: randomUUID(),
            inputHash: hash("new-slot-reviewer"),
          },
          decision: "commit",
          reason: "Geänderte Slotfunktion unabhängig angenommen.",
        },
      ]);
    });
    store.advanceProject();
    assert.equal(store.snapshot().setProject!.status, "attention");
    assert.match(
      store.snapshot().setProject!.reason!,
      /PROJECT_RESERVE_SOURCE_DRIFT/,
    );
    assert.deepEqual(store.workflow()!.workReserve, original);
  });

type PayloadCase =
  | "planning"
  | "design"
  | "content_missing"
  | "content_hash"
  | "reserve";
function payloadClaim(t: TestContext, kind: PayloadCase) {
  const f = fixture(t, kind === "reserve" ? 24 : 3);
  const { store } = f;
  if (kind === "content_missing" || kind === "content_hash") {
    createProject(store);
    command(store, "start_project");
    finish(store, claim(store));
  } else if (kind === "planning") {
    createProject(store);
    command(store, "start_project");
    completeRound(store);
    assert.equal(store.advanceProject(), true);
  } else {
    prepareWork(store);
    if (kind === "reserve") store.advanceProject();
  }
  let selected = claim(store);
  const matches = () =>
    kind.startsWith("content")
      ? selected.task.roleId === "review-acceptance" &&
        selected.input.project!.reviewTargets.some((t) => t.revisionIds.length)
      : selected.input.project!.taskKind === kind;
  for (let n = 0; !matches() && n < 80; n++) {
    finish(store, selected);
    selected = claim(store);
  }
  assert.ok(matches());
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "session",
    randomUUID(),
  );
  const good = fakeOutput(store, selected.input);
  good.rawResponse = JSON.stringify(good.result);
  const bad = structuredClone(good);
  const body = JSON.parse(bad.result.proposal!.body);
  if (kind === "planning") {
    body.plan.tasks[0].acceptanceCriteria = Array.from(
      { length: 9 },
      (_, n) => "Vollständiges Kriterium " + n,
    );
    assert.ok(selected.input.project!.protocol.includes("1..8 eindeutige"));
    assert.ok(selected.input.project!.protocol.includes("4000 Zeichen"));
    assert.ok(
      selected.input.project!.protocol.includes(
        "key-Muster ^[a-z][a-z0-9_-]*$",
      ),
    );
  } else if (kind === "design") {
    const other = selected.input.project!.planning.cardIds.find(
      (id) => !selected.task.workflow!.targetIds.includes(id),
    )!;
    body.artifacts[0].content.slotId = other.slice(5);
  } else if (kind === "content_missing") bad.result.proposal = null;
  else if (kind === "content_hash") {
    const d = body.revisionDecisions[0];
    d.revisionHash =
      (d.revisionHash[0] === "a" ? "b" : "a") + d.revisionHash.slice(1);
  } else {
    body.binding.setBriefHash =
      (body.binding.setBriefHash[0] === "a" ? "b" : "a") +
      body.binding.setBriefHash.slice(1);
  }
  if (bad.result.proposal) bad.result.proposal.body = JSON.stringify(body);
  bad.rawResponse = JSON.stringify(bad.result);
  validateResult(bad.result);
  return { ...f, selected, good, bad };
}
function capturedPayloadError(
  store: StudioStore,
  selected: Claim,
  bad: WorkerOutput,
): StudioError {
  let error: unknown;
  try {
    store.finish(selected.task.id, selected.task.attemptToken!, bad);
  } catch (caught) {
    error = caught;
  }
  assert.ok(error instanceof StudioError);
  return error;
}
function payloadFailure(error: StudioError, raw: string): WorkerFailure {
  return new WorkerFailure(
    error,
    { usage: { ...usage }, source: "sdk_turn", complete: true },
    null,
    { response: raw, execution: null },
  );
}
for (const kind of [
  "planning",
  "design",
  "content_missing",
  "content_hash",
  "reserve",
] as const)
  test(
    "Payloadgrenze korrigiert " +
      kind +
      " auf exakt demselben Originalclaim ohne fachliche Annahme",
    (t) => {
      const { store, selected, good, bad } = payloadClaim(t, kind);
      const original = store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
        .get(selected.task.id, selected.task.attempt)!.value;
      const project = store.snapshot().setProject!.project;
      const before = store.projects.listArtifactRevisions(project.id).length;
      const error = capturedPayloadError(store, selected, bad);
      assert.equal(error.code, "PROJECT_PAYLOAD_INVALID");
      assert.equal(isRepairableSubmissionError(error), true);
      assert.equal(
        store.projects.listArtifactRevisions(project.id).length,
        before,
      );
      for (const id of selected.task.reviewOf)
        assert.equal(
          store.snapshot().tasks.find((task) => task.id === id)!.status,
          "submitted",
        );
      const rejected = store.rejectSubmission(
        selected.task.id,
        selected.task.attemptToken!,
        payloadFailure(error, bad.rawResponse!),
      );
      assert.equal(rejected?.kind, "repair");
      assert.equal(
        store.rejectedSubmissions(selected.task.id, selected.task.attempt)[0]!
          .response,
        bad.rawResponse,
      );
      assert.equal(
        store.db
          .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
          .get(selected.task.id, selected.task.attempt)!.value,
        original,
      );
      store.finish(selected.task.id, selected.task.attemptToken!, good);
      const finished = store
        .snapshot()
        .tasks.find((task) => task.id === selected.task.id)!;
      assert.equal(finished.status, "submitted");
      assert.equal(finished.attempt, selected.task.attempt);
      assert.equal(finished.submissionRejections, 1);
      assert.deepEqual(finished.usage, {
        input: usage.input * 2,
        cached: usage.cached * 2,
        output: usage.output * 2,
      });
      assert.equal(
        store.db
          .prepare(
            "SELECT count(*) n FROM outputs WHERE taskId=? AND attempt=?",
          )
          .get(selected.task.id, selected.task.attempt)!.n,
        1,
      );
      assert.equal(store.snapshot().run!.status, "running");
    },
  );

for (const corruption of [
  "claim",
  "source",
  "role",
  "parent",
  "revision",
  "lease",
  "objective",
  "dependencies",
  "card_binding",
] as const)
  test(
    "Payloadgrenze repariert bei echter " +
      corruption +
      "-Änderung keine neue Grundlage",
    (t) => {
      const { store, selected, bad } = payloadClaim(t, "design");
      if (corruption === "claim") {
        const input = structuredClone(selected.input);
        input.instructions += " Nicht gebundene Änderung.";
        store.db
          .prepare("UPDATE inputs SET value=? WHERE taskId=? AND attempt=?")
          .run(JSON.stringify(input), selected.task.id, selected.task.attempt);
      } else if (corruption === "parent") {
        const project = store.snapshot().setProject!.project;
        store.transaction(() =>
          store.projects.reviseProject(project.id, project.version, {
            title: project.title,
            goal: project.goal,
            binding: project.binding,
            phase: project.phase,
            allowedKinds: project.allowedKinds,
          }),
        );
      } else if (corruption === "revision") {
        const revision = selected.input.project!.artifacts[0]!;
        const changed = structuredClone(revision);
        assert.equal(changed.content.kind, "set_skeleton");
        if (changed.content.kind === "set_skeleton")
          changed.content.slots[0]!.function += " Unbelegt.";
        store.db
          .prepare("UPDATE set_artifact_revisions SET value=? WHERE id=?")
          .run(JSON.stringify(changed), revision.id);
      } else
        store.transaction((state) => {
          if (corruption === "source")
            state.sourceRevision = hash("changed source");
          else if (corruption === "role")
            state.roles.find(
              (role) => role.id === selected.task.roleId,
            )!.revision = hash("changed role");
          else if (corruption === "objective")
            state.tasks.find(
              (task) => task.id === selected.task.id,
            )!.objective += " Nicht gebundene Aufgabenänderung.";
          else if (corruption === "dependencies")
            state.tasks
              .find((task) => task.id === selected.task.id)!
              .dependsOn.push(randomUUID());
          else if (corruption === "card_binding")
            state.tasks.find(
              (task) => task.id === selected.task.id,
            )!.inputCardHash = hash("changed card binding");
          else
            state.tasks.find(
              (task) => task.id === selected.task.id,
            )!.attemptToken = randomUUID();
        });
      const error = capturedPayloadError(store, selected, bad);
      assert.notEqual(error.code, "PROJECT_PAYLOAD_INVALID");
      assert.equal(isRepairableSubmissionError(error), false);
      assert.throws(() =>
        store.rejectSubmission(
          selected.task.id,
          selected.task.attemptToken!,
          payloadFailure(
            new StudioError(
              "PROJECT_PAYLOAD_INVALID",
              "Falsches neues Feld.",
              422,
            ),
            bad.rawResponse!,
          ),
        ),
      );
      assert.equal(
        store.rejectedSubmissions(selected.task.id, selected.task.attempt)
          .length,
        0,
      );
    },
  );

test("Payloadgrenze blockiert nach zwei Korrekturen lokal und verbraucht keinen neuen Autorenversuch", (t) => {
  const { store, selected, bad } = payloadClaim(t, "design");
  for (let submission = 1; submission <= 3; submission++) {
    const error = capturedPayloadError(store, selected, bad);
    const rejected = store.rejectSubmission(
      selected.task.id,
      selected.task.attemptToken!,
      payloadFailure(error, bad.rawResponse!),
      submission,
    );
    assert.equal(rejected?.kind, submission <= 2 ? "repair" : "blocked");
  }
  const task = store
    .snapshot()
    .tasks.find((task) => task.id === selected.task.id)!;
  assert.equal(task.attempt, 1);
  assert.equal(task.status, "failed");
  assert.equal(task.workflow!.designAttempts, 0);
  assert.equal(store.snapshot().run!.status, "running");
  assert.equal(store.rejectedSubmissions(task.id, 1).length, 3);
  assert.equal(
    store
      .snapshot()
      .tasks.filter((entry) =>
        entry.workflow?.targetIds.includes(
          selected.task.workflow!.targetIds[0]!,
        ),
      )
      .filter((entry) => designerRoles.includes(entry.roleId)).length,
    1,
  );
  const independent = claim(store);
  assert.notEqual(independent.task.id, selected.task.id);
});

for (const corruption of [
  "target_result",
  "target_input",
  "same_session",
  "missing_session",
  "same_role",
  "target_role",
] as const)
  test(
    "Payloadgrenze lässt eine falsche neue Inhaltsangabe keine " +
      corruption +
      "-Verletzung bei anderem Reviewziel verdecken",
    (t) => {
      const { store } = fixture(t);
      prepareWork(store);
      const authors = store.transaction((state) => {
        for (const task of state.tasks.filter(
          (task) => task.runId === state.run!.id && task.status === "queued",
        ))
          task.status = "cancelled";
        return ["designer-world", "designer-systems"].map((roleId) =>
          store.enqueue(state, {
            roleId,
            cardId: "card:s1",
            objective:
              "Eigene alternative Kartenfassung für denselben gebundenen Platz.",
            workflow: store.workflowTask(store.workflow()!, "design", [
              "card:s1",
            ]),
          }),
        );
      });
      const held = [claim(store), claim(store)];
      assert.deepEqual(
        new Set(held.map((entry) => entry.task.id)),
        new Set(authors.map((entry) => entry.id)),
      );
      for (const selected of held) finish(store, selected);
      const reader = claim(store);
      assert.equal(reader.task.roleId, "review-acceptance");
      assert.ok(reader.task.reviewOf.length >= 2);
      const session = randomUUID();
      store.updateWorker(
        reader.task.id,
        reader.task.attemptToken!,
        "session",
        session,
      );
      const bad = fakeOutput(store, reader.input);
      bad.result.proposal = result({
        kind: "design_revision_commits",
        revisionDecisions: [
          {
            taskId: reader.task.reviewOf[0],
            inputHash: "f".repeat(64),
            revisionId: "wrong-new-reference",
            revisionHash: "f".repeat(64),
            decision: "commit",
            reason: "Diese neue Bodyreferenz ist nicht erlaubt.",
          },
        ],
        planDecisions: [],
      }).proposal;
      bad.rawResponse = JSON.stringify(bad.result);
      assert.equal(
        capturedPayloadError(store, reader, bad).code,
        "PROJECT_PAYLOAD_INVALID",
      );
      const otherId = reader.task.reviewOf[1]!;
      store.transaction((state) => {
        const target = state.tasks.find((task) => task.id === otherId)!;
        if (corruption === "target_result")
          target.result!.summary += " Unbelegte Änderung.";
        else if (corruption === "target_input")
          target.inputHash = hash("neuer tatsächlicher Zielinput");
        else if (corruption === "same_session") target.sessionId = session;
        else if (corruption === "missing_session") target.sessionId = null;
        else if (corruption === "same_role")
          target.roleId = "review-acceptance";
        else target.roleRevision = hash("andere tatsächliche Zielrolle");
      });
      const error = capturedPayloadError(store, reader, bad);
      assert.notEqual(error.code, "PROJECT_PAYLOAD_INVALID");
      assert.equal(isRepairableSubmissionError(error), false);
      assert.throws(() =>
        store.rejectSubmission(
          reader.task.id,
          reader.task.attemptToken!,
          payloadFailure(
            new StudioError(
              "PROJECT_PAYLOAD_INVALID",
              "Falsche neue Bodyreferenz.",
              422,
            ),
            bad.rawResponse!,
          ),
        ),
      );
      assert.equal(
        store.rejectedSubmissions(reader.task.id, reader.task.attempt).length,
        0,
      );
      for (const id of reader.task.reviewOf) {
        const target = store.snapshot().tasks.find((task) => task.id === id)!;
        assert.equal(target.status, "submitted");
        assert.equal(target.acceptance, null);
      }
    },
  );

for (const corruption of ["parent_session", "review_session"] as const)
  test(`Payloadgrenze beweist vor Fachreviewkorrektur auch ${corruption} anhand der tatsächlichen Autorenrevision`, (t) => {
    const { store } = fixture(t);
    prepareWork(store);
    let selected = claim(store);
    for (
      let n = 0;
      n < 80 &&
      !(
        selected.task.roleId === "rules-editor" &&
        selected.task.workflow!.targetIds.length
      );
      n++
    ) {
      finish(store, selected);
      selected = claim(store);
    }
    assert.equal(selected.task.roleId, "rules-editor");
    const revision = selected.input.project!.proposals.find((entry) =>
      selected.task.workflow!.targetIds.includes(entry.artifactId),
    )!;
    assert.ok(revision);
    assert.ok(selected.task.dependsOn.includes(revision.author.taskId));
    store.updateWorker(
      selected.task.id,
      selected.task.attemptToken!,
      "session",
      randomUUID(),
    );
    const bad = fakeOutput(store, selected.input);
    bad.result.proposal = result({
      kind: "falsch_verfasster_review_body",
    }).proposal;
    bad.rawResponse = JSON.stringify(bad.result);
    const baseline = capturedPayloadError(store, selected, bad);
    assert.equal(isRepairableSubmissionError(baseline), true);
    store.transaction((state) => {
      const author = state.tasks.find(
        (entry) => entry.id === revision.author.taskId,
      )!;
      if (corruption === "parent_session") author.sessionId = randomUUID();
      else
        state.tasks.find((entry) => entry.id === selected.task.id)!.sessionId =
          author.sessionId;
    });
    const error = capturedPayloadError(store, selected, bad);
    assert.equal(isRepairableSubmissionError(error), false);
    assert.throws(() =>
      store.rejectSubmission(
        selected.task.id,
        selected.task.attemptToken!,
        payloadFailure(baseline, bad.rawResponse!),
      ),
    );
    assert.equal(
      store.rejectedSubmissions(selected.task.id, selected.task.attempt).length,
      0,
    );
  });

test("Payloadgrenze bewahrt den aktuellen Controller-Planungskontext und ursprünglichen Vorratscandidate", (t) => {
  for (const kind of ["planning", "reserve"] as const) {
    const { store, selected, bad } = payloadClaim(t, kind);
    store.transaction((state) => {
      if (kind === "planning")
        state.roles.find((role) => role.id === "designer-world")!.executable =
          false;
      else
        state.tasks.find(
          (task) => task.id === selected.task.id,
        )!.workflow!.reserveCandidate!.packages[0]!.key += "_changed";
    });
    const error = capturedPayloadError(store, selected, bad);
    assert.notEqual(error.code, "PROJECT_PAYLOAD_INVALID");
    assert.equal(isRepairableSubmissionError(error), false);
    assert.throws(() =>
      store.rejectSubmission(
        selected.task.id,
        selected.task.attemptToken!,
        payloadFailure(
          new StudioError("PROJECT_PAYLOAD_INVALID", "Nur neue Payload.", 422),
          bad.rawResponse!,
        ),
      ),
    );
    assert.equal(
      store.rejectedSubmissions(selected.task.id, selected.task.attempt).length,
      0,
    );
  }
});

for (const kind of ["plan_hash", "reserve_approval_hash"] as const)
  test(
    "Payloadgrenze korrigiert explizite " +
      kind +
      "-Inhaltsbindung ohne neue Referenzen",
    (t) => {
      const prepared = payloadClaim(
        t,
        kind === "plan_hash" ? "planning" : "reserve",
      );
      const { store } = prepared;
      store.finish(
        prepared.selected.task.id,
        prepared.selected.task.attemptToken!,
        prepared.good,
      );
      const reader = claim(store);
      assert.equal(reader.task.roleId, "review-acceptance");
      store.updateWorker(
        reader.task.id,
        reader.task.attemptToken!,
        "session",
        randomUUID(),
      );
      const good = fakeOutput(store, reader.input);
      good.rawResponse = JSON.stringify(good.result);
      const bad = structuredClone(good);
      const body = JSON.parse(bad.result.proposal!.body);
      const ref = kind === "plan_hash" ? body.planDecisions[0] : body;
      const field = kind === "plan_hash" ? "planHash" : "programHash";
      ref[field] = (ref[field][0] === "a" ? "b" : "a") + ref[field].slice(1);
      bad.result.proposal!.body = JSON.stringify(body);
      bad.rawResponse = JSON.stringify(bad.result);
      const error = capturedPayloadError(store, reader, bad);
      assert.equal(error.code, "PROJECT_PAYLOAD_INVALID");
      assert.equal(
        store.rejectSubmission(
          reader.task.id,
          reader.task.attemptToken!,
          payloadFailure(error, bad.rawResponse!),
        )?.kind,
        "repair",
      );
      store.finish(reader.task.id, reader.task.attemptToken!, good);
      assert.equal(
        store
          .snapshot()
          .tasks.find((task) => task.id === prepared.selected.task.id)!.status,
        "accepted",
      );
      assert.equal(
        store.rejectedSubmissions(reader.task.id, reader.task.attempt).length,
        1,
      );
    },
  );

test("Payloadgrenze verwechselt einen geänderten gespeicherten Plan nicht mit einem neuen Bodyfehler", (t) => {
  const { store, selected, good } = payloadClaim(t, "planning");
  store.finish(selected.task.id, selected.task.attemptToken!, good);
  const reader = claim(store);
  store.updateWorker(
    reader.task.id,
    reader.task.attemptToken!,
    "session",
    randomUUID(),
  );
  const bad = fakeOutput(store, reader.input);
  bad.result.proposal = null;
  bad.rawResponse = JSON.stringify(bad.result);
  store.transaction((state) => {
    const target = state.tasks.find((task) => task.id === selected.task.id)!;
    Object.assign(target.workflow!.plan!.plan.tasks[0]!, {
      objective: "Nicht gebundene neue Planleistung.",
    });
  });
  const error = capturedPayloadError(store, reader, bad);
  assert.equal(error.code, "PROJECT_SUBMISSION_SOURCE_INVALID");
  assert.equal(isRepairableSubmissionError(error), false);
  assert.throws(() =>
    store.rejectSubmission(
      reader.task.id,
      reader.task.attemptToken!,
      payloadFailure(
        new StudioError("PROJECT_PAYLOAD_INVALID", "Neues Bodyfeld.", 422),
        bad.rawResponse!,
      ),
    ),
  );
  assert.equal(
    store.rejectedSubmissions(reader.task.id, reader.task.attempt).length,
    0,
  );
});

test("Payloadgrenze korrigiert den verfassten Slottype und Elternverweis ohne den echten Slot zu ändern", (t) => {
  for (const field of ["cardType", "predecessorRevisionId"] as const) {
    const { store, selected, good } = payloadClaim(t, "design");
    const bad = structuredClone(good);
    const body = JSON.parse(bad.result.proposal!.body);
    if (field === "cardType") body.artifacts[0].content.cardType = "hardware";
    else body.artifacts[0].predecessorRevisionId = "unbound-authored-parent";
    bad.result.proposal!.body = JSON.stringify(body);
    bad.rawResponse = JSON.stringify(bad.result);
    validateResult(bad.result);
    const error = capturedPayloadError(store, selected, bad);
    assert.equal(error.code, "PROJECT_PAYLOAD_INVALID");
    assert.equal(
      store.rejectSubmission(
        selected.task.id,
        selected.task.attemptToken!,
        payloadFailure(error, bad.rawResponse!),
      )?.kind,
      "repair",
    );
    store.finish(selected.task.id, selected.task.attemptToken!, good);
    const revision = store.projects.getArtifactRevision(
      store.snapshot().tasks.find((task) => task.id === selected.task.id)!
        .workflow!.proposedRevisionIds[0]!,
    );
    assert.equal(revision.content.kind, "card");
    if (revision.content.kind === "card")
      assert.equal(revision.content.cardType, "resource");
  }
});

test("Payloadgrenze gibt widersprüchliche Inhaltsübernahme zurück und lässt eine echte fachliche Rückgabe bestehen", (t) => {
  const { store, selected, good } = payloadClaim(t, "content_hash");
  const bad = structuredClone(good);
  for (const decision of bad.result.reviewDecisions)
    decision.decision = "changes_requested";
  bad.rawResponse = JSON.stringify(bad.result);
  const error = capturedPayloadError(store, selected, bad);
  assert.equal(error.code, "PROJECT_PAYLOAD_INVALID");
  assert.equal(
    store.rejectSubmission(
      selected.task.id,
      selected.task.attemptToken!,
      payloadFailure(error, bad.rawResponse!),
    )?.kind,
    "repair",
  );
  const returned = structuredClone(bad);
  const body = JSON.parse(returned.result.proposal!.body);
  for (const decision of body.revisionDecisions) decision.decision = "return";
  returned.result.proposal!.body = JSON.stringify(body);
  returned.rawResponse = JSON.stringify(returned.result);
  store.finish(selected.task.id, selected.task.attemptToken!, returned);
  const author = store
    .snapshot()
    .tasks.find((task) => task.id === selected.task.reviewOf[0])!;
  assert.equal(author.status, "queued");
  assert.equal(author.result, null);
  assert.equal(store.snapshot().setProject!.counts.slots, 0);
});

test("Payloadgrenze führt den echten Controller vom falschen Slot durch dieselbe Sitzung zur unabhängigen Annahme", async (t) => {
  const { store } = fixture(t);
  prepareWork(store);
  let rejectedId: string | null = null;
  let original: AgentInput | null = null;
  let rejectedRaw: string | null = null;
  const repairs: { input: AgentInput; session: string | null }[] = [];
  const controller = new StudioController(
    store,
    {
      async execute(input, session, callbacks, _signal, repair) {
        callbacks.session(session ?? randomUUID());
        const output = fakeOutput(store, input);
        if (repair) {
          repairs.push({ input: structuredClone(input), session });
          assert.equal(input.task.id, rejectedId);
          assert.equal(repair.rejection.response, rejectedRaw);
        } else if (
          rejectedId === null &&
          input.project!.taskKind === "design"
        ) {
          rejectedId = input.task.id;
          original = structuredClone(input);
          const body = JSON.parse(output.result.proposal!.body);
          body.artifacts[0].content.slotId = input
            .project!.planning.cardIds.find(
              (id) => !input.project!.targetIds.includes(id),
            )!
            .slice(5);
          output.result.proposal!.body = JSON.stringify(body);
          rejectedRaw = JSON.stringify(output.result);
        }
        return { ...output, rawResponse: JSON.stringify(output.result) };
      },
    },
    repository,
  );
  try {
    for (
      let n = 0;
      n < 60 &&
      !store
        .snapshot()
        .tasks.some(
          (task) => task.id === rejectedId && task.status === "accepted",
        );
      n++
    ) {
      controller.tick();
      await until(() => controller.active.size === 0);
      assert.equal(controller.fatal, null);
    }
    assert.ok(rejectedId);
    const author = store
      .snapshot()
      .tasks.find((task) => task.id === rejectedId)!;
    assert.equal(author.status, "accepted");
    assert.equal(author.attempt, 1);
    assert.equal(author.workflow!.designAttempts, 1);
    assert.equal(repairs.length, 1);
    assert.deepEqual(repairs[0]!.input, original);
    assert.ok(repairs[0]!.session);
    assert.equal(author.acceptance!.decision, "accept");
    assert.notEqual(author.acceptance!.reviewerSessionId, author.sessionId);
    assert.equal(
      store.rejectedSubmissions(author.id, 1)[0]!.response,
      rejectedRaw,
    );
    assert.deepEqual(author.usage, {
      input: usage.input * 2,
      cached: usage.cached * 2,
      output: usage.output * 2,
    });
  } finally {
    await controller.stop();
  }
});
