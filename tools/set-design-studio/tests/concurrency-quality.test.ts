import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import type { AgentAdapter, AgentInput, WorkerOutput } from "../src/adapter.ts";
import type { Command, Role, WorkerResult } from "../src/contracts.ts";
import { StudioController } from "../src/controller.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioStore } from "../src/store.ts";
import { StudioError } from "../src/validation.ts";
import { cardReviewRoles, designerRoles } from "../src/workflow.ts";
import { resolveReviewEvidence } from "../src/review-evidence.ts";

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
function fixture(t: TestContext) {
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
    manifest: [{ path: "docs/brief.md", hash: hash("concurrency-brief") }],
    titles: [],
    cards: [],
  };
  const defaults = "Normale einfache Funktionen mit deutsch-englischen Texten.";
  const stores: StudioStore[] = [];
  const open = (bundle = source) => {
    const store = new StudioStore(file, bundle, roles, {
      runtimeRevision: "concurrency-test-runtime",
      designDefaults: {
        body: defaults,
        hash: hash(defaults),
        sourcePath: "docs/defaults.md",
      },
      projectTarget: {
        preferred: 3,
        min: 3,
        max: 3,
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
  if (project?.taskKind === "structure")
    output = result({
      kind: "set_artifact_batch",
      artifacts: [
        {
          predecessorRevisionId: null,
          content: {
            kind: "set_skeleton",
            slots: [1, 2, 3].map((n) => ({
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
        predecessorRevisionId: null,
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
function prepareWork(store: StudioStore) {
  createProject(store);
  command(store, "start_project");
  completeRound(store);
  assert.equal(store.advanceProject(), true);
  assert.equal(store.workflow()!.action, "planning");
  completeRound(store);
  assert.equal(store.advanceProject(), true);
  assert.equal(store.workflow()!.action, "work");
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
}
function errorCode(code: string) {
  return (error: unknown) =>
    error instanceof StudioError && error.code === code;
}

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
  for (let i = 0; i < 5; i++) assert.equal(store.claim({}), null);
  const global = selected.find(
    (item) => item.input.project!.taskKind === "review",
  )!;
  finish(store, global);
  const globalReviewer = claim(store);
  assert.deepEqual(globalReviewer.task.reviewOf, [global.task.id]);
  reviewers.push(globalReviewer);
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

test("Parallelitätsänderung hebt eine fachliche Quelldrift nach Neustart nicht auf", (t) => {
  const { store, open, source } = fixture(t);
  createProject(store);
  store.close();
  const changed = structuredClone(source);
  changed.setBrief.hash = hash("changed-semantic-brief");
  const reopened = open(changed);
  assert.equal(reopened.snapshot().setProject!.status, "attention");
  command(reopened, "set_project_concurrency", { concurrency: 6 });
  assert.equal(reopened.snapshot().setProject!.status, "attention");
  assert.equal(reopened.claim({}), null);
  assert.throws(
    () => command(reopened, "start_project"),
    errorCode("PROJECT_SOURCE_DRIFT"),
  );
});

class DeferredTeam implements AgentAdapter {
  entries: Array<{
    input: AgentInput;
    signal: AbortSignal;
    resolve: (output: WorkerOutput) => void;
  }> = [];
  execute(
    input: AgentInput,
    _session: string | null,
    callbacks: { session: (id: string) => void },
    signal: AbortSignal,
  ): Promise<WorkerOutput> {
    callbacks.session(randomUUID());
    return new Promise((resolve, reject) => {
      this.entries.push({ input, signal, resolve });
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
