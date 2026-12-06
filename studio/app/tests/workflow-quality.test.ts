import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import type { AgentAdapter, AgentInput, WorkerOutput } from "../src/adapter.ts";
import { WorkerFailure } from "../src/adapter.ts";
import type {
  Command,
  Role,
  SubmissionRepair,
  Task,
  WorkerResult,
} from "../src/contracts.ts";
import { StudioController } from "../src/controller.ts";
import { StudioStore } from "../src/store.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioError, isRepairableSubmissionError } from "../src/validation.ts";
import { resolveReviewEvidence } from "../src/review-evidence.ts";
import {
  assessProjectPlan,
  artifactEnvelope,
  cardReviewRoles,
  designerRoles,
  protocolFor,
} from "../src/workflow.ts";
import type {
  ArtifactRevision,
  SetArtifactContent,
} from "../src/set-project.ts";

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
  description: id,
  instructions: "Nur theoretische Designleistung.",
  skillPath: "fixture",
  revision: hash(id),
  executable: true,
}));
function result(proposal: unknown = null): WorkerResult {
  return {
    summary: "Gebundene konkrete theoretische Leistung.",
    verdict: "pass",
    findings: [],
    proposal:
      proposal === null
        ? null
        : {
            title: "Gebundenes Workflowergebnis",
            body: JSON.stringify(proposal),
            rationale: "Prüfbarer fachlicher Fortschritt im eigenen Auftrag.",
          },
    nextStep: "Unabhängig prüfen oder nächsten kleinen Arbeitsblock ausführen.",
    reviewDecisions: [],
    localizations: null,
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
    expectedRevision: store.snapshot().revision,
    idempotencyKey: randomUUID(),
  });
}
const usage = { input: 13, cached: 2, output: 7 };
function bundle(): SourceBundle {
  return {
    repository,
    framework: "Design_only ist keine Enginefreigabe.",
    setBrief: {
      title: "Kleines Testset",
      body: "Drei Karten mit normalen Funktionen. Deutsch und Englisch.",
      hash: hash("brief"),
      sourcePath: "docs/brief.md",
    },
    authoringSources: [],
    manifest: [{ path: "docs/brief.md", hash: hash("brief") }],
    titles: [{ title: "Bestehender Titel", sourcePath: "cards/fixture" }],
    cards: [],
  };
}
function options(source: SourceBundle, runtimeRevision = "runtime-one") {
  const body =
    "Führende normale Raritäten, prägende Deckideen, einfache Karten.";
  return {
    runtimeRevision,
    designDefaults: { body, hash: hash(body), sourcePath: "docs/defaults.md" },
    projectTarget: {
      preferred: 3,
      min: 3,
      max: 4,
      setBriefHash: source.setBrief.hash,
    },
  };
}
type Fixture = ReturnType<typeof fixture>;
function fixture(t: TestContext, macroRevise = false) {
  const directory = mkdtempSync(
    path.join(tmpdir(), "netgrid-studio-workflow-"),
  );
  const file = path.join(directory, "studio.sqlite");
  const source = bundle();
  const store = new StudioStore(file, source, roles, options(source));
  const openStores = [store];
  t.after(() => {
    for (const opened of openStores) if (!opened.closed) opened.close();
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  command(store, "create_run", {
    name: "Gebundenes Makrogerüst",
    limits: { concurrency: 3, maxTasks: 40, maxMinutes: 10, tokenBudget: null },
  });
  const macroRunId = store.snapshot().run!.id;
  for (const roleId of [...designerRoles, "naming-editor"])
    command(store, "enqueue", {
      roleId,
      cardId: null,
      objective: "Makrogerüst aus eigener Fachperspektive prüfen.",
    });
  command(store, "start");
  for (let i = 0; i < 30 && store.snapshot().run!.status === "running"; i++) {
    const claim = store.claim({ fixture: true });
    if (!claim) continue;
    const output = result();
    if (claim.task.roleId === "review-acceptance")
      output.reviewDecisions = claim.task.reviewOf.map((id) => {
        const target = store.snapshot().tasks.find((task) => task.id === id)!;
        return {
          taskId: id,
          inputHash: target.inputHash,
          decision: "accept",
          reason: "Unabhängig gebundene Prüfleistung ist konkret und belegt.",
        };
      });
    if (macroRevise && claim.task.roleId === "set-reviewer") {
      output.verdict = "revise";
      output.findings = [
        {
          severity: "major",
          category: "Gesamtlinie",
          observation: "Ankerdossier fehlt.",
          evidence: "Makrogerüst enthält keine vollständige Ankerbegründung.",
          recommendation:
            "Anker und ihre Kombistellungen vor dem Setabschluss ausarbeiten.",
        },
      ];
    }
    store.updateWorker(
      claim.task.id,
      claim.task.attemptToken!,
      "session",
      randomUUID(),
    );
    store.finish(claim.task.id, claim.task.attemptToken!, {
      result: output,
      usage,
    });
  }
  assert.equal(store.snapshot().run!.status, "review_ready");
  command(store, "create_project", {
    macroRunId,
    title: { de: "Autonomer Testentwurf", en: "Autonomous Test Draft" },
    goal: "Drei vollständig geprüfte theoretische Karten.",
    concurrency: 3,
  });
  return { store, source, file, directory, macroRunId, openStores };
}
function skeleton(predecessorRevisionId: string | null): unknown {
  return {
    kind: "set_artifact_batch",
    artifacts: [
      {
        predecessorRevisionId,
        content: {
          kind: "set_skeleton",
          slots: [1, 2, 3].map((n) => ({
            id: `s${n}`,
            state: "active",
            side: "runner",
            cardType: "resource",
            rarity: n === 1 ? "common" : n === 2 ? "uncommon" : "rare",
            function: `Normale Funktion ${n}`,
            complexityTarget: "Einfach",
            deckIdeas: ["Rekonstruktion"],
          })),
        },
      },
    ],
  };
}
function card(id: string): SetArtifactContent {
  return {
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
      en: { title: `Tool ${id}`, subtitle: null, rulesText: "Gain 1 credit." },
    },
    designNotes: "Normale einfache Funktionskarte mit begrenztem Deckbeitrag.",
  };
}

test("Ein ungültiges Autorenfeld erhält seinen genauen Batchpfad und nur an der Einreichungsgrenze eine Korrektur", () => {
  const invalid = card("card:s2");
  assert.equal(invalid.kind, "card");
  if (invalid.kind !== "card") throw new Error("Expected card");
  invalid.designNotes = "x".repeat(12556);
  const submitted = result({
    kind: "set_artifact_batch",
    artifacts: [
      { predecessorRevisionId: null, content: card("card:s1") },
      { predecessorRevisionId: null, content: invalid },
    ],
  });
  assert.throws(
    () => artifactEnvelope(submitted),
    (error: unknown) => {
      assert.ok(error instanceof StudioError);
      assert.equal(error.code, "PROJECT_ENVELOPE_INVALID");
      assert.match(
        error.message,
        /proposal\.body\.artifacts\[1\]\.content.*designNotes.*12000.*12556/,
      );
      assert.equal(isRepairableSubmissionError(error), true);
      return true;
    },
  );
  assert.equal(
    invalid.designNotes.length,
    12556,
    "Kein Abschneiden der Antwort.",
  );
  assert.match(protocolFor("design"), /designNotes höchstens 12000 Zeichen/);
  assert.match(protocolFor("design"), /gesamte proposal\.body.*24000 Zeichen/);
});
class FakeTeam implements AgentAdapter {
  inputs: AgentInput[] = [];
  change: ((input: AgentInput, output: WorkerResult) => WorkerResult) | null =
    null;
  async execute(
    input: AgentInput,
    _session: string | null,
    callbacks: { session: (id: string) => void },
    _signal: AbortSignal,
  ): Promise<WorkerOutput> {
    this.inputs.push(structuredClone(input));
    callbacks.session(_session ?? randomUUID());
    const project = input.project!;
    let output = result();
    if (project.taskKind === "structure")
      output = result(
        skeleton(
          project.predecessors[0]?.id ??
            project.project.artifactHeads["set-skeleton"] ??
            null,
        ),
      );
    else if (project.taskKind === "design")
      output = result({
        kind: "set_artifact_batch",
        artifacts: project.targetIds.map((id) => ({
          predecessorRevisionId:
            project.predecessors.find((revision) => revision.artifactId === id)
              ?.id ??
            project.project.artifactHeads[id] ??
            null,
          content: card(id),
        })),
      });
    else if (project.taskKind === "planning") {
      const id = project.planning.cardIds.find(
        (id) => !project.project.artifactHeads[id],
      );
      const role =
        designerRoles.find((role) => !project.designersUsed.includes(role)) ??
        designerRoles[0]!;
      const tasks: Record<string, unknown>[] = [];
      if (id) {
        tasks.push({
          key: "design",
          roleId: role,
          targetIds: [id],
          kind: "theory",
          objective: "Entwirf diese fehlende einfache Funktionskarte in DE/EN.",
          acceptanceCriteria: [
            "Vollständige gebundene Karte und Zahlenheader.",
          ],
          dependsOn: [],
        });
        for (const reviewer of cardReviewRoles)
          tasks.push({
            key: reviewer,
            roleId: reviewer,
            targetIds: [id],
            kind: "theory",
            objective:
              "Prüfe diese konkrete neue Kartenrevision aus deiner Fachperspektive.",
            acceptanceCriteria: [
              "Aktuelle Revision, DE/EN-Semantik, Namen oder theoretischer Deckbeitrag entsprechend Rolle.",
            ],
            dependsOn: ["design"],
          });
      } else {
        const missing = project.reviewCoverage.flatMap((coverage) =>
          cardReviewRoles
            .filter((role) => !coverage.passedRoles.includes(role))
            .map((role) => ({ coverage, role })),
        )[0];
        assert.ok(
          missing,
          "Der Fakeplaner darf keinen planlosen Endlosblock erzeugen.",
        );
        tasks.push({
          key: "review",
          roleId: missing.role,
          targetIds: [missing.coverage.artifactId],
          kind: "theory",
          objective: "Hole die fehlende aktuelle Fachprüfung konkret nach.",
          acceptanceCriteria: ["Aktuelle Revision erfüllt Fachkriterien."],
          dependsOn: [],
        });
      }
      output = result({
        kind: "work_plan",
        plan: { binding: project.planning.binding, tasks },
      });
    } else if (project.taskKind === "acceptance") {
      output.reviewDecisions = project.reviewTargets.map((target) => ({
        taskId: target.taskId,
        inputHash: target.inputHash,
        decision: "accept",
        reason:
          "Unabhängig geprüfter Auftrag und gebundene vollständige Leistung.",
      }));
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
              "Konkrete Inhaltsfassung passt zu aktuellem Auftrag und Elternstand.",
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
          reason:
            "Gebundener Folgeplan ist fachlich passend und unabhängig angenommen.",
        }));
      if (revisionDecisions.length || planDecisions.length)
        output.proposal = result({
          kind: "design_revision_commits",
          revisionDecisions,
          planDecisions,
        }).proposal;
    }
    if (project.taskKind === "final_review" && project.issues.length) {
      const hashes = project.artifacts.map((artifact) => artifact.hash).sort();
      output.proposal = result({
        kind: "set_issue_resolutions",
        revisionHashes: hashes,
        resolutions: project.issues.map((issue) => ({
          issueId: issue.id,
          decision: "resolved",
          evidence:
            "Aktuelle Karten s1 bis s3 und Setgerüst belegen ausgearbeitete Anker-/Funktionsbeiträge und ihre verständliche Kombination; sämtliche DE/EN-Titel sind gegen die gelieferte Registry geprüft.",
        })),
      }).proposal;
    }
    return { result: this.change?.(input, output) ?? output, usage };
  }
}

async function returnedFourTaskPlan(t: TestContext, withLead = true) {
  const setup = fixture(t);
  const { store } = setup;
  command(store, "start_project");
  const team = new FakeTeam();
  for (
    let i = 0;
    i < 30 && store.snapshot().setProject!.action !== "planning";
    i++
  ) {
    store.advanceProject();
    if (store.snapshot().setProject!.action === "planning") break;
    const claim = store.claim({ fixture: "before-returned-plan" });
    if (!claim) continue;
    const output = await team.execute(
      claim.input,
      claim.task.sessionId,
      {
        session: (id) =>
          store.updateWorker(
            claim.task.id,
            claim.task.attemptToken!,
            "session",
            id,
          ),
      },
      new AbortController().signal,
    );
    store.finish(claim.task.id, claim.task.attemptToken!, output);
  }
  let author = store.claim({ fixture: "returned-plan" })!;
  assert.equal(author.input.project!.taskKind, "planning");
  const reason =
    "Genau vier Aufgaben, volle Kriterien; den vollständigen Plan auf höchstens 8000 Zeichen verdichten.";
  if (withLead) {
    store.fail(
      author.task.id,
      author.task.attemptToken!,
      new StudioError(
        "AGENT_STREAM_ERROR",
        "Unvollständige erste SDK-Antwort.",
        502,
      ),
    );
    command(store, "retry", { taskId: author.task.id, leadReason: reason });
    author = store.claim({ fixture: "returned-plan-lead" })!;
  }
  const execute = (claim: NonNullable<ReturnType<StudioStore["claim"]>>) =>
    team.execute(
      claim.input,
      claim.task.sessionId,
      {
        session: (id) =>
          store.updateWorker(
            claim.task.id,
            claim.task.attemptToken!,
            "session",
            id,
          ),
      },
      new AbortController().signal,
    );
  const authored = await execute(author);
  assert.equal(JSON.parse(authored.result.proposal!.body).plan.tasks.length, 4);
  store.finish(author.task.id, author.task.attemptToken!, {
    ...authored,
    rawResponse: JSON.stringify(authored.result),
  });
  const reader = store.claim({ fixture: "independent-plan-return" })!;
  assert.deepEqual(reader.task.reviewOf, [author.task.id]);
  const reviewed = await execute(reader);
  reviewed.result.reviewDecisions[0]!.decision = "changes_requested";
  reviewed.result.reviewDecisions[0]!.reason = reason;
  const content = JSON.parse(reviewed.result.proposal!.body);
  content.planDecisions[0].decision = "return";
  content.planDecisions[0].reason =
    "Den vollständigen Plan auf höchstens 8000 Zeichen verdichten.";
  reviewed.result.proposal!.body = JSON.stringify(content);
  store.finish(reader.task.id, reader.task.attemptToken!, {
    ...reviewed,
    rawResponse: JSON.stringify(reviewed.result),
  });
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)!.status,
    "queued",
  );
  return { ...setup, author, authored, reader, reason };
}

test("Planrückgabe T2 → unabhängiger Reader → T3 liefert unveränderte vier Originalaufgaben und historischen Zuschnitt", async (t) => {
  const { store, author, authored, reader, reason } =
    await returnedFourTaskPlan(t);
  const originals = store.db
    .prepare("SELECT * FROM inputs UNION ALL SELECT * FROM outputs")
    .all();
  const next = store.claim({ fixture: "plan-rework" })!;
  assert.equal(next.task.id, author.task.id);
  assert.equal(next.task.attempt, 3);
  assert.equal(next.task.sessionId, null);
  assert.equal(next.input.leadRetry, undefined);
  assert.equal(next.input.returnedPlan!.authority, "historical_context_only");
  assert.equal(
    next.input.returnedPlan!.planBody,
    authored.result.proposal!.body,
  );
  assert.equal(
    JSON.parse(next.input.returnedPlan!.planBody).plan.tasks.length,
    4,
  );
  assert.equal(next.input.returnedPlan!.historicalLeadReason, reason);
  assert.equal(next.input.returnedPlan!.source.taskId, author.task.id);
  assert.equal(next.input.returnedPlan!.source.attempt, 2);
  assert.equal(
    next.input.returnedPlan!.source.inputHash,
    author.input.task.inputHash,
  );
  assert.equal(next.input.returnedPlan!.source.reviewerTaskId, reader.task.id);
  assert.equal(
    next.input.returnedPlan!.source.reviewerInputHash,
    reader.input.task.inputHash,
  );
  assert.match(next.input.feedback!, /8000/);
  assert.equal(
    next.input.feedback,
    "Den vollständigen Plan auf höchstens 8000 Zeichen verdichten.",
  );
  assert.deepEqual(
    store.db
      .prepare(
        "SELECT * FROM inputs WHERE NOT(taskId=? AND attempt=3) UNION ALL SELECT * FROM outputs",
      )
      .all(author.task.id),
    originals,
  );
});

test("Planrückgabe ohne frühere Leitungsentscheidung erfindet keinen historischen Auftrag", async (t) => {
  const { store, author, authored } = await returnedFourTaskPlan(t, false);
  const next = store.claim({ fixture: "ordinary-plan-return" })!;
  assert.equal(next.task.attempt, 2);
  assert.equal(next.task.id, author.task.id);
  assert.equal(next.input.returnedPlan!.historicalLeadReason, null);
  assert.equal(
    next.input.returnedPlan!.planBody,
    authored.result.proposal!.body,
  );
  assert.equal(next.input.leadRetry, undefined);
});

test("Leitungsretry bindet genau einen noch ungeclaimten zurückgegebenen Plan ohne Originaländerung neu", async (t) => {
  const { store, author, authored } = await returnedFourTaskPlan(t);
  const before = store
    .snapshot()
    .tasks.find((task) => task.id === author.task.id)!;
  const originals = store.db
    .prepare("SELECT * FROM inputs UNION ALL SELECT * FROM outputs")
    .all();
  const count = store.validSubmissionCount(author.task.id);
  const request = {
    command: "retry" as const,
    payload: {
      taskId: author.task.id,
      leadReason:
        "Die zusätzliche 8000-Zeichen-Vorgabe entfällt prospektiv; vier vollständige Aufgaben und wahrheitsgemäße Zusammenfassung bleiben Pflicht.",
    },
    expectedRevision: store.snapshot().revision,
    idempotencyKey: randomUUID(),
  };
  const revision = store.command(request);
  assert.equal(
    store.command(request),
    revision,
    "Derselbe Command bleibt idempotent.",
  );
  const pending = store
    .snapshot()
    .tasks.find((task) => task.id === author.task.id)!;
  assert.equal(pending.status, "queued");
  assert.equal(pending.attempt, before.attempt);
  assert.equal(pending.inputHash, before.inputHash);
  assert.equal(pending.sessionId, null);
  assert.deepEqual(pending.acceptance, before.acceptance);
  assert.equal(pending.reviewFeedback, before.reviewFeedback);
  assert.equal(store.validSubmissionCount(author.task.id), count);
  assert.deepEqual(
    store.db
      .prepare("SELECT * FROM inputs UNION ALL SELECT * FROM outputs")
      .all(),
    originals,
  );
  assert.equal(pending.leadRetry!.from.attempt, before.attempt);
  assert.equal(pending.leadRetry!.from.inputHash, before.inputHash);
  assert.equal(pending.leadRetry!.to.attempt, before.attempt + 1);
  assert.equal(pending.leadRetry!.from.validSubmissions, count);
  assert.throws(() => command(store, "retry", request.payload), {
    code: "LEAD_RETRY_ALREADY_PENDING",
  });
  const next = store.claim({ fixture: "explicit-returned-plan-lead" })!;
  assert.equal(next.task.id, before.id);
  assert.equal(next.task.attempt, before.attempt + 1);
  assert.equal(next.task.sessionId, null);
  assert.equal(next.input.leadRetry!.reason, request.payload.leadReason);
  assert.equal(
    next.input.returnedPlan!.planBody,
    authored.result.proposal!.body,
  );
  assert.equal(next.input.feedback, before.reviewFeedback);
});

for (const invalid of [
  "ohne Leitungsbegründung",
  "laufender Plan",
  "keine unabhängige Rückgabe",
  "anderer Rollentyp",
  "bereits gespeicherter Folgeclaim",
  "verändertes Original",
] as const)
  test(`Leitungsretry sperrt queued-Plan: ${invalid}`, async (t) => {
    const { store, author } = await returnedFourTaskPlan(t);
    if (invalid === "laufender Plan")
      store.claim({ fixture: "already-running-plan" });
    if (
      invalid === "keine unabhängige Rückgabe" ||
      invalid === "anderer Rollentyp"
    ) {
      const state = store.readMeta<any>("state")!;
      const target = state.tasks.find(
        (task: { id: string }) => task.id === author.task.id,
      );
      if (invalid === "keine unabhängige Rückgabe") target.acceptance = null;
      else target.roleId = "rules-editor";
      store.writeMeta("state", state);
    }
    if (invalid === "bereits gespeicherter Folgeclaim")
      store.db
        .prepare("INSERT INTO inputs(taskId,attempt,value) VALUES(?,?,?)")
        .run(author.task.id, 3, "{}");
    if (invalid === "verändertes Original") {
      const row = store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=2")
        .get(author.task.id) as { value: string };
      const value = JSON.parse(row.value);
      value.task.id = randomUUID();
      store.db
        .prepare("UPDATE inputs SET value=? WHERE taskId=? AND attempt=2")
        .run(JSON.stringify(value), author.task.id);
    }
    const originalTask = store
      .snapshot()
      .tasks.find((task) => task.id === author.task.id)!;
    assert.throws(
      () =>
        command(store, "retry", {
          taskId: author.task.id,
          ...(invalid === "ohne Leitungsbegründung"
            ? {}
            : {
                leadReason:
                  "Bewusster neuer Planungszuschnitt, Originalrückgabe unverändert.",
              }),
        }),
      {
        code:
          invalid === "verändertes Original"
            ? "PLAN_REWORK_SOURCE_INVALID"
            : invalid === "bereits gespeicherter Folgeclaim"
              ? "RETURNED_PLAN_ALREADY_CLAIMED"
              : "TASK_STATE",
      },
    );
    assert.deepEqual(
      store.snapshot().tasks.find((task) => task.id === author.task.id),
      originalTask,
    );
  });

for (const corruption of [
  "anderer Task",
  "anderer Versuch",
  "verändertes Ergebnis",
  "fehlendes Ergebnis",
  "Reader-Sitzung",
] as const)
  test(`Planrückgabe sperrt ${corruption} vor neuer Vergabe`, async (t) => {
    const { store, author, reader } = await returnedFourTaskPlan(t);
    if (corruption === "anderer Task" || corruption === "anderer Versuch") {
      const row = store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=2")
        .get(author.task.id) as { value: string };
      const input = JSON.parse(row.value);
      if (corruption === "anderer Task") input.task.id = randomUUID();
      else input.task.attempt = 1;
      store.db
        .prepare("UPDATE inputs SET value=? WHERE taskId=? AND attempt=2")
        .run(JSON.stringify(input), author.task.id);
    } else if (corruption === "verändertes Ergebnis") {
      const row = store.db
        .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=2")
        .get(author.task.id) as { value: string };
      const output = JSON.parse(row.value);
      output.result.proposal.body += " ";
      output.rawResponse = JSON.stringify(output.result);
      store.db
        .prepare("UPDATE outputs SET value=? WHERE taskId=? AND attempt=2")
        .run(JSON.stringify(output), author.task.id);
    } else if (corruption === "fehlendes Ergebnis") {
      store.db
        .prepare("DELETE FROM outputs WHERE taskId=? AND attempt=2")
        .run(author.task.id);
    } else {
      const state = store.readMeta<any>("state")!;
      state.tasks.find(
        (task: { id: string }) => task.id === reader.task.id,
      ).sessionId = randomUUID();
      store.writeMeta("state", state);
    }
    assert.throws(() => store.claim({ fixture: "corrupted-plan-return" }), {
      code: "PLAN_REWORK_SOURCE_INVALID",
    });
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === author.task.id)!
        .attempt,
      2,
    );
    assert.equal(
      store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=3")
        .get(author.task.id),
      undefined,
    );
  });
async function settle(controller: StudioController) {
  for (let i = 0; i < 60 && controller.active.size; i++)
    await new Promise((resolve) => setTimeout(resolve, 1));
  assert.equal(controller.active.size, 0);
}
async function drive(
  store: StudioStore,
  team: FakeTeam,
  until: () => boolean,
  count = 180,
) {
  const controller = new StudioController(store, team, repository);
  for (let i = 0; i < count && !until(); i++) {
    controller.tick();
    await settle(controller);
    assert.equal(controller.fatal, null);
  }
  assert.ok(
    until(),
    `Workflow blieb hängen: ${store.snapshot().setProject!.status}/${store.snapshot().setProject!.action}, ${JSON.stringify(store.snapshot().setProject!.counts)} / ${store.snapshot().setProject!.reason ?? store.snapshot().run?.reason}`,
  );
  return controller;
}

class DesignTextRepairTeam extends FakeTeam {
  rejectedTaskId: string | null = null;
  alwaysInvalid = false;
  repairs: { input: AgentInput; repair: SubmissionRepair }[] = [];
  override async execute(
    input: AgentInput,
    session: string | null,
    callbacks: { session: (id: string) => void },
    signal: AbortSignal,
    repair?: SubmissionRepair,
  ): Promise<WorkerOutput> {
    const output = await super.execute(input, session, callbacks, signal);
    if (
      input.project!.taskKind === "design" &&
      (!this.rejectedTaskId || this.rejectedTaskId === input.task.id)
    ) {
      this.rejectedTaskId = input.task.id;
      if (repair) {
        this.repairs.push({ input: structuredClone(input), repair });
        assert.equal(
          repair.rejection.diagnostic.code,
          "PROJECT_ENVELOPE_INVALID",
        );
        assert.match(
          repair.rejection.diagnostic.message,
          /artifacts\[0\]\.content.*designNotes.*12000.*12556/,
        );
      }
      if (!repair || this.alwaysInvalid) {
        const envelope = JSON.parse(output.result.proposal!.body);
        envelope.artifacts[0].content.designNotes = "x".repeat(12556);
        output.result.proposal!.body = JSON.stringify(envelope);
      }
    }
    return { ...output, rawResponse: JSON.stringify(output.result) };
  }
}

test("Überlanger Kartentext wird im selben gebundenen Autorenversuch korrigiert und unabhängig geprüft", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new DesignTextRepairTeam();
  await drive(
    store,
    team,
    () =>
      !!team.rejectedTaskId &&
      store
        .snapshot()
        .tasks.some(
          (task) =>
            task.id === team.rejectedTaskId && task.status === "submitted",
        ),
  );
  const task = store
    .snapshot()
    .tasks.find((task) => task.id === team.rejectedTaskId)!;
  assert.equal(task.attempt, 1);
  assert.equal(task.acceptance, null);
  assert.equal(
    task.workflow!.designAttempts,
    1,
    "Nur die gültige Autorenfassung zählt.",
  );
  assert.equal(team.repairs.length, 1);
  const inputs = team.inputs.filter((input) => input.task.id === task.id);
  assert.equal(inputs.length, 2);
  assert.deepEqual(inputs[0], inputs[1]);
  const rejection = store.rejectedSubmissions(task.id, 1)[0]!;
  assert.equal(rejection.inputHash, task.inputHash);
  assert.equal(rejection.sessionId, task.sessionId);
  const original = JSON.parse(JSON.parse(rejection.response).proposal.body);
  assert.equal(original.artifacts[0].content.designNotes.length, 12556);
  assert.equal(task.workflow!.proposedRevisionIds.length, 1);
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
  assert.notEqual(store.snapshot().run!.status, "attention");
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.counts.cards === 1,
  );
  const accepted = store
    .runDetail(task.runId)
    .tasks.find((item) => item.id === task.id)!;
  assert.equal(accepted.acceptance!.decision, "accept");
  assert.notEqual(accepted.acceptance!.reviewerSessionId, task.sessionId);
});

test("Ausgeschöpfte Kartentextkorrekturen blockieren lokal ohne neue Autoren- oder Ersatzschleife", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new DesignTextRepairTeam();
  team.alwaysInvalid = true;
  const controller = await drive(
    store,
    team,
    () =>
      !!team.rejectedTaskId &&
      store
        .snapshot()
        .tasks.some(
          (task) => task.id === team.rejectedTaskId && task.status === "failed",
        ),
  );
  const task = store
    .snapshot()
    .tasks.find((task) => task.id === team.rejectedTaskId)!;
  assert.equal(task.attempt, 1);
  assert.equal(task.workflow!.designAttempts, 0);
  assert.equal(task.workflow!.proposedRevisionIds.length, 0);
  assert.equal(task.submissionBlock!.taskId, task.id);
  assert.equal(team.repairs.length, 2);
  assert.equal(store.snapshot().run!.status, "running");
  assert.equal(store.snapshot().setProject!.status, "active");
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
  assert.deepEqual(
    store.rejectedSubmissions(task.id, 1).map((r) => r.correctionRequested),
    [true, true, false],
  );
  for (let i = 0; i < 2; i++) {
    controller.tick();
    await settle(controller);
  }
  assert.equal(
    team.inputs.filter((input) => input.task.id === task.id).length,
    3,
  );
});

test("Eine unveränderte vollständige Setfassung benötigt keine zweite Gesamtprüfung oder Prüfung ihrer Fachreviews", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "design_ready",
  );
  const snapshot = store.snapshot();
  assert.deepEqual(snapshot.setProject!.counts, {
    slots: 3,
    cards: 3,
    open: 0,
  });
  assert.equal(
    team.inputs.filter((input) => input.project!.taskKind === "final_review")
      .length,
    0,
    "Die tatsächlich identisch geprüfte Fassung ist bereits vollständig geprüft.",
  );
  const tasks = store
    .readMeta<{ tasks: Task[] }>("state")!
    .tasks.filter(
      (task) => task.workflow?.projectId === snapshot.setProject!.project.id,
    );
  const specialists = tasks.filter((task) => store.projectExpertReview(task));
  assert.ok(specialists.length > 0);
  assert.ok(
    specialists.every(
      (task) => task.status === "accepted" && task.acceptance === null,
    ),
  );
  const expertIds = new Set(specialists.map((task) => task.id));
  assert.ok(
    tasks
      .filter((task) => task.roleId === "review-acceptance")
      .every((task) => task.reviewOf.every((id) => !expertIds.has(id))),
    "Kein weiterer Modellauftrag prüft eine bereits unabhängige Fachprüfung.",
  );
  assert.ok(
    snapshot.tasks.some(
      (task) =>
        task.workflow?.kind === "design" &&
        task.acceptance?.decision === "accept",
    ),
    "Autorenrevisionen behalten ihre unabhängige Inhaltsprüfung.",
  );
  const currentReview = specialists.find(
    (task) =>
      task.roleId === "set-reviewer" &&
      store.projectSetReviewMatchesArtifacts(task, store.workflow()!),
  );
  assert.ok(currentReview);
  assert.equal(currentReview.result!.verdict, "pass");
  assert.ok(
    snapshot.events.some(
      (event) =>
        event.type === "project.design_ready" &&
        event.taskId === currentReview.id,
    ),
  );
});

for (const verdict of ["revise", "blocked", "not_evaluated"] as const)
  test(`Eine direkt übernommene Gesamtprüfung mit ${verdict} bleibt offene Facharbeit`, async (t) => {
    const { store } = fixture(t);
    command(store, "start_project");
    const team = new FakeTeam();
    team.change = (input, output) => {
      const cards = new Set(
        [...input.project!.artifacts, ...input.project!.proposals]
          .filter((artifact) => artifact.content.kind === "card")
          .map((artifact) => artifact.artifactId),
      );
      if (input.role === "set-reviewer" && cards.size === 3) {
        output.verdict = verdict;
        output.nextStep = "Die konkrete Setfrage benötigt weitere Bearbeitung.";
      }
      return output;
    };
    await drive(
      store,
      team,
      () => store.snapshot().setProject!.counts.cards === 3,
    );
    const snapshot = store.snapshot();
    assert.notEqual(snapshot.setProject!.status, "design_ready");
    assert.ok(snapshot.setProject!.counts.open > 0);
    const review = store
      .readMeta<{ tasks: Task[] }>("state")!
      .tasks.find(
        (task) =>
          task.roleId === "set-reviewer" && task.result?.verdict === verdict,
      )!;
    assert.ok(review);
    assert.equal(review.status, "accepted");
    assert.equal(review.acceptance, null);
    assert.ok(
      snapshot.setProject!.issues.some(
        (issue) => issue.open && issue.taskId === review.id,
      ),
    );
  });

test("Ein Fake-Team liefert ohne manuelle Folgerunde einen vollständigen mehrstufigen Theorieentwurf", async (t) => {
  const { store } = fixture(t, true);
  const before = store.snapshot();
  assert.equal(before.setProject!.status, "paused");
  assert.equal(
    before.setProject!.counts.open,
    1,
    "Angenommene Makro-Prüfleistung mit revise bleibt Pflichtarbeit.",
  );
  assert.equal(store.claim({}), null);
  command(store, "start_project");
  const team = new FakeTeam();
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "design_ready",
  );
  const snapshot = store.snapshot();
  assert.deepEqual(snapshot.setProject!.counts, {
    slots: 3,
    cards: 3,
    open: 0,
  });
  assert.equal(
    snapshot.cards.length,
    0,
    "Artefaktcommits dürfen keine Engine-/Poolkarten anlegen.",
  );
  assert.equal(
    snapshot.capabilities.find((capability) => capability.id === "playtests")!
      .available,
    false,
  );
  const workRuns = snapshot.previousRuns.filter((run) =>
    run.name.endsWith(" · work"),
  );
  assert.equal(workRuns.length, 3);
  assert.ok(
    team.inputs
      .filter((input) => input.role === "set-reviewer")
      .every((input) => input.titles !== null),
  );
  for (const input of team.inputs.filter(
    (input) => input.role === "set-reviewer" || input.role === "naming-editor",
  ))
    assert.deepEqual((input.titles as { candidates: unknown }).candidates, {
      field: "setOverview",
    });
  const first = team.inputs.find(
    (input) => input.project?.taskKind === "structure",
  )!;
  assert.equal(first.project!.macroEvidence!.historical, true);
  assert.equal(
    first.project!.macroEvidence!.tasks.length,
    5,
    "Alle Fachresultate einschließlich Namen und Gesamtprüfung bleiben Quelle.",
  );
  const globalInputs = team.inputs.filter(
    (input) => input.project!.targetIds.length === 0,
  );
  assert.ok(globalInputs.some((input) => input.project!.action === "planning"));
  assert.ok(
    globalInputs.some((input) => input.project!.taskKind === "final_review"),
  );
  for (const input of globalInputs)
    assert.deepEqual(
      input.project!.macroEvidence,
      first.project!.macroEvidence,
      "Globale Folgeaufträge behalten Makroresultate, Originalbrief und unabhängige Annahmen als unveränderte Quelle.",
    );
  const targetedInputs = team.inputs.filter(
    (input) =>
      input.project!.action !== "structure" &&
      input.project!.targetIds.length > 0,
  );
  assert.ok(targetedInputs.length > 0);
  assert.ok(
    targetedInputs.every((input) => input.project!.macroEvidence === null),
    "Gezielte Kartenpakete erhalten ausschließlich ihren eigenen Prüfzuschnitt.",
  );
  assert.ok(first.project!.issues[0]!.message.includes("Ankerdossier"));
  assert.equal(
    team.inputs.filter((input) => input.project?.taskKind === "final_review")
      .length,
    1,
  );
  const finalInput = team.inputs.find(
    (input) => input.project!.taskKind === "final_review",
  )!;
  assert.equal(finalInput.setOverview.length, 3);
  assert.ok(
    finalInput.setOverview.every(
      (card) =>
        card.group === "project-canonical" && card.id.startsWith("card:"),
    ),
  );
  assert.ok(
    snapshot.setProject!.issues.every(
      (issue) =>
        !issue.open &&
        issue.resolution?.taskId &&
        issue.resolution.reviewerTaskId === null &&
        issue.resolution.reviewerSessionId === null &&
        issue.resolution.revisionHashes.length === 4,
    ),
  );
  const revisions = store.projects.listArtifactRevisions(
    snapshot.setProject!.project.id,
  );
  assert.equal(
    revisions.filter((revision) => revision.content.kind === "card").length,
    3,
  );
  assert.equal(
    store.projects
      .designDecisions(snapshot.setProject!.project.id)
      .filter((decision) => decision.decision === "commit").length,
    4,
  );
  for (const revision of revisions.filter(
    (revision) => revision.content.kind === "card",
  ))
    for (const role of cardReviewRoles)
      assert.ok(
        team.inputs.some(
          (input) =>
            input.role === role &&
            input.project!.proposals.some(
              (proposal) => proposal.hash === revision.hash,
            ),
        ),
      );
});

test("Setregeln durchlaufen Plan, Autorenrevision, Fachprüfung und Inhaltsannahme vor den Karten", async (t) => {
  const { store } = fixture(t);
  const team = new FakeTeam();
  const rules: SetArtifactContent = {
    kind: "set_rules",
    texts: {
      de: {
        title: "Wartung",
        subtitle: null,
        rulesText: "Reparatur kostet eine Aktion und 2 Credits.",
      },
      en: {
        title: "Maintenance",
        subtitle: null,
        rulesText: "Repair costs one action and 2 credits.",
      },
    },
    designNotes: "Gemeinsamer Vertrag, als Theorie zu prüfen.",
  };
  team.change = (input, output) => {
    if (
      input.project!.taskKind === "planning" &&
      !input.project!.project.artifactHeads["set-rules"]
    ) {
      const tasks = [
        {
          key: "contract",
          roleId: "coordinator",
          targetIds: ["set-rules"],
          kind: "documentation",
          objective: "Formuliere den gemeinsamen Wartungsvertrag in DE/EN.",
          acceptanceCriteria: ["Vollständiger versionierter Vertrag."],
          dependsOn: [],
        },
        ...cardReviewRoles.map((roleId) => ({
          key: roleId,
          roleId,
          targetIds: ["set-rules"],
          kind: "theory",
          objective: "Prüfe den gebundenen gemeinsamen Vertrag unabhängig.",
          acceptanceCriteria: ["Regeln und Rolle sind vollständig geprüft."],
          dependsOn: ["contract"],
        })),
      ];
      for (const missing of cardReviewRoles)
        assert.throws(
          () =>
            assessProjectPlan(
              {
                kind: "work_plan",
                plan: {
                  binding: input.project!.planning.binding,
                  tasks: tasks.filter((task) => task.roleId !== missing),
                },
              } as any,
              input.project!.planning,
            ),
          { code: "PROJECT_PLAN_REVIEW_GAP" },
        );
      assert.throws(
        () =>
          assessProjectPlan(
            {
              kind: "work_plan",
              plan: {
                binding: input.project!.planning.binding,
                tasks: tasks.map((task) =>
                  task.key === "contract"
                    ? { ...task, roleId: "designer-systems" }
                    : task,
                ),
              },
            } as any,
            input.project!.planning,
          ),
        { code: "PROJECT_PLAN_TARGETS" },
      );
      assert.throws(
        () =>
          assessProjectPlan(
            {
              kind: "work_plan",
              plan: {
                binding: input.project!.planning.binding,
                tasks: [...tasks, { ...tasks[0]!, key: "contract-duplicate" }],
              },
            } as any,
            input.project!.planning,
          ),
        { code: "PROJECT_PLAN_TARGET_COLLISION" },
      );
      return result({
        kind: "work_plan",
        plan: { binding: input.project!.planning.binding, tasks },
      });
    }
    if (
      input.project!.taskKind === "structure" &&
      input.project!.targetIds.includes("set-rules")
    ) {
      assert.equal(
        input.card,
        null,
        "Ein Vertrag wird nicht als Karte oder freier Slot ausgegeben.",
      );
      assert.match(input.project!.protocol, /set_rules/);
      return result({
        kind: "set_artifact_batch",
        artifacts: [{ predecessorRevisionId: null, content: rules }],
      });
    }
    return output;
  };
  command(store, "start_project");
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "design_ready",
  );
  const snapshot = store.snapshot();
  assert.equal(snapshot.setProject!.counts.cards, 3);
  assert.equal(snapshot.setProject!.counts.slots, 3);
  const revision = store.projects.getArtifactRevision(
    snapshot.setProject!.project.artifactHeads["set-rules"]!,
  );
  assert.deepEqual(revision.content, rules);
  for (const roleId of cardReviewRoles) {
    const input = team.inputs.find(
      (entry) =>
        entry.role === roleId && entry.project!.targetIds.includes("set-rules"),
    )!;
    assert.ok(
      input,
      `Der gemeinsame Vertrag wurde tatsächlich durch ${roleId} geprüft.`,
    );
    assert.ok(
      input.project!.proposals.some((entry) => entry.hash === revision.hash),
    );
  }
  assert.ok(
    team.inputs
      .filter((entry) => entry.project!.taskKind === "design")
      .every((entry) =>
        entry.project!.artifacts.some((entry) => entry.hash === revision.hash),
      ),
  );
  const workflow = store.workflow()!;
  const currentReview = store
    .snapshot()
    .tasks.find(
      (task) =>
        task.roleId === "set-reviewer" &&
        store.projectSetReviewMatchesArtifacts(task, workflow),
    )!;
  assert.ok(currentReview);
  const originalSlots = store.currentSlotHashes(workflow);
  assert.equal(
    store.projectReadyForFinal(store.readMeta<any>("state")!, workflow),
    true,
  );
  store.transaction(() => {
    const updated = structuredClone(rules);
    assert.equal(updated.kind, "set_rules");
    if (updated.kind !== "set_rules") throw Error("Fixture shape changed");
    updated.texts.de.rulesText = "Reparatur kostet eine Aktion und 3 Credits.";
    updated.texts.en.rulesText = "Repair costs one action and 3 credits.";
    const next = store.projects.proposeArtifact(workflow.projectId, {
      expectedSetRevision: snapshot.setProject!.project.setRevision,
      predecessorRevisionId: revision.id,
      author: {
        taskId: randomUUID(),
        inputHash: hash("rules-update"),
        roleId: "coordinator",
        sessionId: randomUUID(),
      },
      content: updated,
    });
    store.projects.applyDesignDecisions(
      workflow.projectId,
      snapshot.setProject!.project.setRevision,
      [
        {
          kind: "design_revision_commit",
          revisionId: next.id,
          revisionHash: next.hash,
          authorInputHash: next.author.inputHash,
          decision: "commit",
          reason:
            "Unabhängig geprüfte Vertragsänderung als Theorie übernehmen.",
          reviewer: {
            taskId: randomUUID(),
            inputHash: hash("rules-review"),
            roleId: "review-acceptance",
            sessionId: randomUUID(),
          },
        },
      ],
    );
  });
  assert.equal(
    store.projectReadyForFinal(store.readMeta<any>("state")!, workflow),
    false,
    "Ein geänderter globaler Vertrag darf alte Fachpässe nicht weiterverwenden.",
  );
  assert.equal(
    store.projectSetReviewMatchesArtifacts(currentReview, workflow),
    false,
  );
  const nextSlots = store.currentSlotHashes(workflow);
  for (const [id, prior] of originalSlots)
    assert.notEqual(nextSlots.get(id), prior);
  assert.throws(
    () =>
      store.currentSlotHashes(workflow, [
        { ...revision, projectId: "foreign-project" },
      ]),
    { code: "PROJECT_RULES_CORRUPT" },
  );
  assert.deepEqual(
    store.projects.getArtifactRevision(revision.id).content,
    rules,
  );
});

test("Projektabnahmen prüfen verschiedene Kartenpakete getrennt und jedes Original vollständig", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (
      input.project!.taskKind !== "planning" ||
      input.project!.project.artifactHeads["card:s1"]
    )
      return output;
    const tasks = ["card:s1", "card:s2"].flatMap((id, index) => {
      const designKey = `design-${index}`;
      return [
        {
          key: designKey,
          roleId: designerRoles[index]!,
          targetIds: [id],
          kind: "theory",
          objective: "Entwirf den ausdrücklich zugeordneten neuen Kartenplatz.",
          acceptanceCriteria: [
            "Vollständige DE/EN-Karte mit Header und Deckbeitrag.",
          ],
          dependsOn: [],
        },
        ...cardReviewRoles.map((roleId) => ({
          key: `${roleId}-${index}`,
          roleId,
          targetIds: [id],
          kind: "theory",
          objective:
            "Prüfe ausschließlich die zugeordneten aktuellen Kartenfassungen.",
          acceptanceCriteria: [
            "Gebundene Fassung erfüllt die eigenen Fachkriterien.",
          ],
          dependsOn: [designKey],
        })),
      ];
    });
    return result({
      kind: "work_plan",
      plan: { binding: input.project!.planning.binding, tasks },
    });
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.counts.cards === 2,
  );
  const packages = new Set<string>();
  for (const review of team.inputs.filter(
    (input) => input.role === "review-acceptance",
  )) {
    const originalTargets = review.project!.reviewTargets.map(
      (target) => team.inputs.find((input) => input.task.id === target.taskId)!,
    );
    const scopes = originalTargets.map((input) =>
      JSON.stringify(input.project!.targetIds),
    );
    assert.equal(
      new Set(scopes).size,
      1,
      "Unterschiedliche Pakete dürfen keine breite Sammelabnahme bilden.",
    );
    if (originalTargets[0]?.project!.targetIds.length) packages.add(scopes[0]!);
    for (const original of originalTargets)
      assert.deepEqual(
        resolveReviewEvidence(
          review as unknown as Record<string, unknown>,
          review.reviewEvidence!,
          original.task.id,
        ),
        original,
      );
  }
  assert.deepEqual([...packages].sort(), ['["card:s1"]', '["card:s2"]']);
});

for (const mixedTypes of [false, true])
  test(`Vollständige Vergleichsbestände erlauben ${mixedTypes ? "keine gemischten" : "mehrere gleichartige"} Kartenziele im Einzelauftrag`, async (t) => {
    const { store } = fixture(t);
    command(store, "start_project");
    const team = new FakeTeam();
    team.change = (input, output) => {
      if (input.project!.taskKind === "structure" && mixedTypes) {
        const envelope = JSON.parse(output.proposal!.body);
        envelope.artifacts[0].content.slots[1].cardType = "hardware";
        output.proposal!.body = JSON.stringify(envelope);
      }
      if (input.project!.taskKind !== "planning") return output;
      assert.match(input.project!.protocol, /desselben technischen Kartentyps/);
      const targetIds = ["card:s1", "card:s2"];
      const tasks = [
        {
          key: "design",
          roleId: "designer-systems",
          targetIds,
          kind: "theory",
          objective: "Zwei gebundene Funktionskarten vollständig entwerfen.",
          acceptanceCriteria: [
            "Header, DE/EN und eigener Deckbeitrag vollständig.",
          ],
          dependsOn: [],
        },
        ...cardReviewRoles.map((roleId) => ({
          key: roleId,
          roleId,
          targetIds,
          kind: "theory",
          objective: "Beide Fassungen vollständig fachlich prüfen.",
          acceptanceCriteria: [
            "Alle gebundenen Ziele und ihre Vergleichsquellen prüfen.",
          ],
          dependsOn: ["design"],
        })),
      ];
      return result({
        kind: "work_plan",
        plan: { binding: input.project!.planning.binding, tasks },
      });
    };
    await drive(
      store,
      team,
      () =>
        store.snapshot().setProject!.status === "attention" ||
        store.snapshot().setProject!.action === "work",
    );
    if (mixedTypes) {
      assert.equal(store.snapshot().setProject!.status, "attention");
      assert.ok(
        store
          .snapshot()
          .tasks.some(
            (task) =>
              task.error?.code === "PROJECT_PAYLOAD_INVALID" &&
              task.error.message.includes("Kartentyp"),
          ),
      );
      assert.equal(
        team.inputs.filter((input) => input.project!.taskKind === "design")
          .length,
        0,
      );
    } else {
      assert.equal(store.snapshot().setProject!.action, "work");
      assert.deepEqual(
        store.snapshot().tasks.find((task) => task.workflow?.kind === "design")!
          .workflow!.targetIds,
        ["card:s1", "card:s2"],
      );
    }
  });

for (const replaceLocal of [false, true])
  test(`Globale Regelprüfung ${replaceLocal ? "ersetzt keine" : "ergänzt die"} gezielte Kartenprüfung`, async (t) => {
    const { store } = fixture(t);
    command(store, "start_project");
    const team = new FakeTeam();
    team.change = (input, output) => {
      if (input.project!.taskKind !== "planning") return output;
      const envelope = JSON.parse(output.proposal!.body);
      if (replaceLocal)
        envelope.plan.tasks.find(
          (task: { roleId: string }) => task.roleId === "rules-editor",
        ).targetIds = [];
      else
        envelope.plan.tasks.push({
          key: "global-rules",
          roleId: "rules-editor",
          targetIds: [],
          kind: "theory",
          objective:
            "Prüfe die gemeinsame Lesbarkeit der aktuellen Kartenkombinationen.",
          acceptanceCriteria: [
            "Schriftliche Kombinationen bleiben theoretische Belege; keine Partie behaupten.",
          ],
          dependsOn: envelope.plan.tasks.map(
            (task: { key: string }) => task.key,
          ),
        });
      output.proposal!.body = JSON.stringify(envelope);
      return output;
    };
    await drive(store, team, () =>
      ["attention", "design_ready"].includes(
        store.snapshot().setProject!.status,
      ),
    );
    if (replaceLocal) {
      assert.equal(store.snapshot().setProject!.status, "attention");
      assert.ok(
        store
          .snapshot()
          .tasks.some(
            (task) =>
              task.error?.code === "PROJECT_PAYLOAD_INVALID" &&
              task.error.message.includes("PROJECT_PLAN_REVIEW_GAP"),
          ),
      );
      assert.equal(
        team.inputs.filter((input) => input.project!.taskKind === "design")
          .length,
        0,
      );
    } else {
      assert.equal(store.snapshot().setProject!.status, "design_ready");
      assert.ok(
        team.inputs.some(
          (input) =>
            input.role === "rules-editor" &&
            input.project!.targetIds.length === 0,
        ),
      );
      for (const id of ["card:s1", "card:s2", "card:s3"])
        assert.ok(
          team.inputs.some(
            (input) =>
              input.role === "rules-editor" &&
              input.project!.targetIds.includes(id),
          ),
        );
    }
  });

test("Ausdrückliche Inhaltsrückgabe erreicht denselben Autor mit gespeichertem Vorgänger und frischer Abnahme", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const runId = store.snapshot().run!.id;
  const team = new FakeTeam();
  let returns = 0;
  let returnedReviewId: string | null = null;
  team.change = (input, output) => {
    if (input.project!.taskKind === "structure" && input.task.attempt === 2) {
      assert.equal(
        store.snapshot().tasks.find((task) => task.id === input.task.id)!
          .acceptance,
        null,
        "Die frühere Prüfleistungsannahme gehört nicht zum neuen Autorenclaim.",
      );
    }
    if (
      input.project!.taskKind === "acceptance" &&
      input.project!.reviewTargets.some(
        (target) => target.revisionIds.length,
      ) &&
      returns++ === 0
    ) {
      returnedReviewId = input.task.id;
      const envelope = JSON.parse(output.proposal!.body);
      envelope.revisionDecisions.forEach(
        (decision: { decision: string; reason: string }) => {
          decision.decision = "return";
          decision.reason = "Gerüstfunktion s1 konkret präzisieren.";
        },
      );
      output.proposal!.body = JSON.stringify(envelope);
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.action === "planning",
  );
  const authors = team.inputs.filter(
    (input) => input.project!.taskKind === "structure",
  );
  assert.equal(authors.length, 2);
  assert.equal(authors[0]!.task.id, authors[1]!.task.id);
  assert.equal(authors[1]!.project!.predecessors.length, 1);
  assert.ok(authors[1]!.feedback!.includes("präzisieren"));
  const decisions = store.projects.designDecisions(
    store.snapshot().setProject!.project.id,
  );
  assert.deepEqual(
    decisions.map((decision) => decision.decision),
    ["return", "commit"],
  );
  assert.notEqual(
    decisions[0]!.reviewer.sessionId,
    decisions[1]!.reviewer.sessionId,
  );
  assert.ok(returnedReviewId);
  const originalReview = store
    .runDetail(runId)
    .tasks.find((task) => task.id === returnedReviewId)!;
  assert.equal(originalReview.result!.reviewDecisions[0]!.decision, "accept");
  assert.equal(
    originalReview.result!.reviewDecisions[0]!.inputHash,
    authors[0]!.task.inputHash,
  );
  const saved = store.db
    .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
    .get(returnedReviewId) as { value: string };
  assert.deepEqual(
    JSON.parse(saved.value).result.reviewDecisions,
    originalReview.result!.reviewDecisions,
    "Die ursprüngliche unabhängige Annahme bleibt als Provenienz gespeichert.",
  );
});

test("Drei inhaltlich zurückgegebene Fassungen halten konkret an und erzeugen keine vierte Vergabe", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (input.project!.taskKind === "acceptance" && output.proposal) {
      const envelope = JSON.parse(output.proposal.body);
      envelope.revisionDecisions.forEach(
        (decision: { decision: string; reason: string }) => {
          decision.decision = "return";
          decision.reason =
            "Unveränderte fachliche Schwäche konkret überarbeiten.";
        },
      );
      output.proposal.body = JSON.stringify(envelope);
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  assert.equal(
    team.inputs.filter((input) => input.project!.taskKind === "structure")
      .length,
    3,
  );
  assert.match(store.snapshot().setProject!.reason!, /drei Autorenfassungen/);
  assert.equal(store.snapshot().setProject!.artifacts.length, 0);
  const before = team.inputs.length;
  const controller = new StudioController(store, team, repository);
  for (let i = 0; i < 3; i++) {
    controller.tick();
    await settle(controller);
  }
  assert.equal(team.inputs.length, before);
});

test("Ein technischer Projektabbruch lässt drei gültige Inhaltsfassungen mit frischer Abnahme zu", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const interrupted = store.claim({ fixture: "technical-project-failure" });
  assert.ok(interrupted);
  store.fail(
    interrupted.task.id,
    interrupted.task.attemptToken!,
    new Error("Technischer Abbruch ohne gültiges Gerüst."),
  );
  assert.equal(store.snapshot().setProject!.status, "attention");
  command(store, "retry", { taskId: interrupted.task.id });
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (input.project!.taskKind === "structure")
      assert.equal(
        store.snapshot().tasks.find((task) => task.id === input.task.id)!
          .acceptance,
        null,
      );
    if (input.project!.taskKind === "acceptance" && output.proposal) {
      const envelope = JSON.parse(output.proposal.body);
      envelope.revisionDecisions.forEach(
        (decision: { decision: string; reason: string }) => {
          decision.decision = "return";
          decision.reason = "Konkrete Gerüstschwäche bleibt inhaltlich offen.";
        },
      );
      output.proposal.body = JSON.stringify(envelope);
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  const authors = team.inputs.filter(
    (input) => input.project!.taskKind === "structure",
  );
  assert.deepEqual(
    authors.map((input) => input.task.attempt),
    [2, 3, 4],
  );
  assert.ok(authors.every((input) => input.task.id === interrupted.task.id));
  assert.match(store.snapshot().setProject!.reason!, /drei Autorenfassungen/);
  assert.equal(store.snapshot().setProject!.artifacts.length, 0);
  assert.equal(
    store.projects
      .designDecisions(store.snapshot().setProject!.project.id)
      .filter((decision) => decision.decision === "return").length,
    3,
  );
  assert.equal(store.claim({}), null);
});

test("Reviewleistungsannahme ohne explizite Inhaltsübernahme scheitert sichtbar und schreibt keine Heads", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (input.project!.taskKind === "acceptance") output.proposal = null;
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  assert.equal(store.snapshot().setProject!.artifacts.length, 0);
  assert.ok(
    store
      .snapshot()
      .tasks.some(
        (task) =>
          task.error?.code === "PROJECT_PAYLOAD_INVALID" &&
          task.error.message.includes("Prüfleistungsannahme allein"),
      ),
  );
  assert.ok(
    store.snapshot().tasks.find((task) => task.error)?.usage,
    "Abgewiesenes Modellresultat behält seinen echten abgeschlossenen Verbrauch.",
  );
  const failed = store.snapshot().tasks.find((task) => task.error)!;
  assert.equal(
    store.rejectedSubmissions(failed.id, failed.attempt).length,
    0,
    "Diese Fakefixture liefert keine Rohantwort; ohne Beleg ist keine technische Korrektur erlaubt.",
  );
});

test("Pause und Neustart bleiben klebrig; Checkpoint und Folgeaufträge werden genau einmal angelegt", async (t) => {
  const setup = fixture(t);
  command(setup.store, "start_project");
  const team = new FakeTeam();
  await drive(
    setup.store,
    team,
    () => setup.store.snapshot().setProject!.action === "work",
  );
  command(setup.store, "pause_project", { reason: "Bewusster Reviewstopp" });
  const runId = setup.store.snapshot().run!.id;
  const taskIds = setup.store.snapshot().tasks.map((task) => task.id);
  const heads = setup.store.snapshot().setProject!.project.artifactHeads;
  setup.store.close();
  const reopened = new StudioStore(
    setup.file,
    setup.source,
    roles,
    options(setup.source),
  );
  setup.openStores.push(reopened);
  t.after(() => {
    if (!reopened.closed) reopened.close();
  });
  assert.equal(reopened.snapshot().setProject!.status, "paused");
  assert.equal(reopened.snapshot().run!.id, runId);
  assert.deepEqual(
    reopened.snapshot().tasks.map((task) => task.id),
    taskIds,
  );
  assert.deepEqual(
    reopened.snapshot().setProject!.project.artifactHeads,
    heads,
  );
  for (let i = 0; i < 3; i++) {
    reopened.heartbeat();
    reopened.advanceProject();
    assert.equal(reopened.claim({}), null);
  }
  command(reopened, "start_project");
  await drive(
    reopened,
    team,
    () => reopened.snapshot().setProject!.status === "design_ready",
  );
  const rows = reopened.db
    .prepare(
      "SELECT nextRoundId FROM (SELECT json_extract(value,'$.nextRoundId') AS nextRoundId FROM set_project_checkpoints)",
    )
    .all() as { nextRoundId: string }[];
  assert.equal(rows.length, 3);
  assert.equal(new Set(rows.map((row) => row.nextRoundId)).size, 3);
  assert.equal(
    reopened.snapshot().previousRuns.filter((run) => run.id === runId).length,
    1,
  );
});

test("Ausdrückliches Fortsetzen übernimmt aktuelle Quellen und erhält kanonische Fassungen", async (t) => {
  const setup = fixture(t);
  command(setup.store, "start_project");
  const team = new FakeTeam();
  await drive(
    setup.store,
    team,
    () => setup.store.snapshot().setProject!.action === "planning",
  );
  const before = setup.store.snapshot().setProject!;
  setup.store.close();
  const runtime = new StudioStore(
    setup.file,
    setup.source,
    roles,
    options(setup.source, "runtime-two"),
  );
  setup.openStores.push(runtime);
  assert.equal(runtime.snapshot().setProject!.status, "paused");
  assert.deepEqual(runtime.snapshot().setProject!.artifacts, before.artifacts);
  assert.equal(
    runtime.snapshot().setProject!.project.binding.sourceRevision,
    before.project.binding.sourceRevision,
  );
  runtime.close();
  const changed = structuredClone(setup.source);
  changed.setBrief.hash = hash("new brief");
  changed.manifest[0]!.hash = changed.setBrief.hash;
  const semantic = new StudioStore(
    setup.file,
    changed,
    roles,
    options(changed, "runtime-three"),
  );
  setup.openStores.push(semantic);
  t.after(() => {
    if (!semantic.closed) semantic.close();
  });
  assert.equal(semantic.snapshot().setProject!.status, "paused");
  assert.deepEqual(semantic.snapshot().setProject!.artifacts, before.artifacts);
  command(semantic, "start_project");
  assert.equal(semantic.snapshot().setProject!.status, "active");
  assert.deepEqual(semantic.snapshot().setProject!.artifacts, before.artifacts);
  assert.equal(
    semantic.snapshot().setProject!.project.binding.sourceRevision,
    before.project.binding.sourceRevision,
  );
  assert.equal(
    semantic.snapshot().setProject!.project.binding.setBriefHash,
    before.project.binding.setBriefHash,
  );
  const claim = semantic.claim({})!;
  assert.ok(claim);
  assert.equal(claim.input.setBrief.hash, changed.setBrief.hash);
  assert.equal(
    claim.task.sourceRevision,
    semantic.readMeta<{ sourceRevision: string }>("state")!.sourceRevision,
  );
});

async function submittedExpert(
  store: StudioStore,
  team: FakeTeam,
): Promise<Task> {
  command(store, "start_project");
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.action === "work",
  );
  for (let step = 0; step < 10; step++) {
    const claim = store.claim({ fixture: "already-submitted-expert" });
    assert.ok(claim);
    const output = await team.execute(
      claim.input,
      claim.task.sessionId,
      {
        session: (id) =>
          store.updateWorker(
            claim.task.id,
            claim.task.attemptToken!,
            "session",
            id,
          ),
      },
      new AbortController().signal,
    );
    const expert = store.projectExpertReview(claim.task);
    // Deliver a real validated report in the pre-change submitted state. The
    // original claim, session, artifact references and output are all real.
    const direct = store.projectExpertReview;
    if (expert) store.projectExpertReview = () => false;
    try {
      store.finish(claim.task.id, claim.task.attemptToken!, output);
    } finally {
      store.projectExpertReview = direct;
    }
    if (expert) {
      const task = store
        .snapshot()
        .tasks.find((task) => task.id === claim.task.id)!;
      assert.equal(task.status, "submitted");
      store.transaction((state) =>
        store.enqueue(
          state,
          {
            roleId: "review-acceptance",
            cardId: null,
            objective:
              "Vor dem Update eingeplante zusätzliche Abnahme eines Fachreviews.",
            reviewOf: [task.id],
            dependsOn: [task.id],
            workflow: store.workflowTask(
              store.workflow()!,
              "review",
              task.workflow!.targetIds,
            ),
          },
          true,
        ),
      );
      command(store, "pause_project");
      return task;
    }
  }
  throw new Error("Expected real specialist submission");
}

test("Ausdrückliches Fortsetzen übernimmt bereits eingereichte aktuelle Fachreviews und beendet ihren wartenden Metaauftrag", async (t) => {
  const { store } = fixture(t);
  const team = new FakeTeam();
  const original = await submittedExpert(store, team);
  command(store, "start_project");
  const retained = store
    .snapshot()
    .tasks.find((task) => task.id === original.id)!;
  assert.equal(retained.status, "accepted");
  assert.equal(retained.acceptance, null);
  assert.equal(retained.inputHash, original.inputHash);
  assert.equal(retained.sessionId, original.sessionId);
  assert.deepEqual(retained.result, original.result);
  const meta = store
    .snapshot()
    .tasks.find(
      (task) =>
        task.roleId === "review-acceptance" &&
        task.reviewOf.includes(original.id),
    )!;
  assert.equal(meta.status, "cancelled");
  assert.equal(meta.attempt, 0);
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "design_ready",
  );
  assert.ok(
    !team.inputs.some(
      (input) =>
        input.role === "review-acceptance" &&
        input.task.reviewOf.includes(original.id),
    ),
  );
});

test("Neue Leitlinien erhalten Originalberichte, kanonische Quellen und Befunde; neue Arbeit verwendet aktuelle Vorgaben", async (t) => {
  const setup = fixture(t, true);
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (cardReviewRoles.some((role) => role === input.role)) {
      output.verdict = "not_evaluated";
      output.nextStep =
        "Die konkrete Interaktion benötigt noch einen Mechaniknachweis.";
    }
    return output;
  };
  const original = await submittedExpert(setup.store, team);
  const before = setup.store.snapshot().setProject!;
  const row = setup.store.db
    .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=?")
    .get(original.id, original.attempt);
  const drafts = setup.store
    .snapshot()
    .tasks.flatMap((task) => task.workflow?.proposedRevisionIds ?? []);
  const previousInputs = team.inputs.length;
  setup.store.close();
  const revised = structuredClone(roles).map((role) => ({
    ...role,
    instructions: `${role.instructions}\nPraktische Arbeit statt wiederholter Meta-Abnahmen.`,
    revision: hash(`${role.revision}:new-guidelines`),
  }));
  const source = structuredClone(setup.source);
  source.framework +=
    "\nKarten aus dem normalen zusätzlichen Set sind direkt spielbar.";
  const settings = options(source, "current-normal-source");
  settings.designDefaults.body +=
    "\nMechanik kurz prüfen, normal implementieren, dann spielen.";
  settings.designDefaults.hash = hash(settings.designDefaults.body);
  const reopened = new StudioStore(setup.file, source, revised, settings);
  setup.openStores.push(reopened);
  assert.equal(
    reopened.snapshot().tasks.find((task) => task.id === original.id)!.status,
    "submitted",
  );
  command(reopened, "start_project");
  const snapshot = reopened.snapshot();
  assert.equal(snapshot.setProject!.status, "active");
  assert.equal(
    snapshot.setProject!.runId,
    before.runId,
    "Ein Leitlinienwechsel erzeugt keine neue Planungs-/Abnahmerunde.",
  );
  assert.deepEqual(snapshot.setProject!.artifacts, before.artifacts);
  assert.deepEqual(
    snapshot.setProject!.project.artifactHeads,
    before.project.artifactHeads,
  );
  assert.deepEqual(
    snapshot.setProject!.project.binding,
    before.project.binding,
  );
  const retained = reopened
    .runDetail(original.runId)
    .tasks.find((task) => task.id === original.id)!;
  assert.equal(retained.status, "accepted");
  assert.equal(retained.acceptance, null);
  assert.equal(retained.result!.verdict, "not_evaluated");
  assert.equal(retained.sourceRevision, original.sourceRevision);
  assert.equal(retained.roleRevision, original.roleRevision);
  assert.equal(retained.inputHash, original.inputHash);
  assert.deepEqual(retained.result, original.result);
  assert.deepEqual(
    reopened.db
      .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=?")
      .get(original.id, original.attempt),
    row,
  );
  assert.ok(
    snapshot.setProject!.issues.some(
      (issue) => issue.open && issue.message.includes("Ankerdossier"),
    ),
  );
  const claim = reopened.claim({})!;
  assert.ok(claim);
  assert.equal(
    claim.task.roleRevision,
    revised.find((role) => role.id === claim.task.roleId)!.revision,
  );
  assert.equal(
    claim.input.instructions,
    revised.find((role) => role.id === claim.task.roleId)!.instructions,
  );
  assert.equal(
    claim.input.project!.designDefaults.hash,
    settings.designDefaults.hash,
  );
  assert.notEqual(claim.input.project!.taskKind, "planning");
  assert.ok(
    !team.inputs
      .slice(previousInputs)
      .some((input) => input.project!.taskKind === "planning"),
  );
  assert.ok(
    drafts.every((id) =>
      claim.input.project!.proposals.some((revision) => revision.id === id),
    ),
  );
  const output = await team.execute(
    claim.input,
    claim.task.sessionId,
    {
      session: (id) =>
        reopened.updateWorker(
          claim.task.id,
          claim.task.attemptToken!,
          "session",
          id,
        ),
    },
    new AbortController().signal,
  );
  reopened.finish(claim.task.id, claim.task.attemptToken!, output);
  await drive(
    reopened,
    team,
    () => reopened.snapshot().setProject!.counts.cards === 1,
  );
  assert.ok(
    reopened
      .snapshot()
      .setProject!.issues.some(
        (issue) => issue.open && issue.taskId === original.id,
      ),
  );
});

for (const changed of ["card", "rules"] as const)
  test(`Tatsächlicher ${changed}-Drift verhindert die Direktübernahme eines alten eingereichten Fachreviews`, async (t) => {
    const { store } = fixture(t);
    const original = await submittedExpert(store, new FakeTeam());
    const workflow = store.workflow()!;
    const project = store.projects.getProject(workflow.projectId);
    store.transaction(() => {
      const content: SetArtifactContent =
        changed === "card"
          ? card(original.workflow!.targetIds[0]!)
          : {
              kind: "set_rules",
              texts: {
                de: {
                  title: "Neue Reparatur",
                  subtitle: null,
                  rulesText: "Reparatur kostet 9 Credits.",
                },
                en: {
                  title: "New Repair",
                  subtitle: null,
                  rulesText: "Repair costs 9 credits.",
                },
              },
              designNotes: "Eine tatsächlich neue gemeinsame Regel.",
            };
      if (content.kind === "card") {
        content.texts.de.rulesText = "Erhalte 9 Credits.";
        content.texts.en.rulesText = "Gain 9 credits.";
      }
      const next = store.projects.proposeArtifact(project.id, {
        expectedSetRevision: project.setRevision,
        predecessorRevisionId: null,
        author: {
          taskId: randomUUID(),
          inputHash: hash("changed-card"),
          roleId: "designer-world",
          sessionId: randomUUID(),
        },
        content,
      });
      store.projects.applyDesignDecisions(project.id, project.setRevision, [
        {
          kind: "design_revision_commit",
          revisionId: next.id,
          revisionHash: next.hash,
          authorInputHash: next.author.inputHash,
          decision: "commit",
          reason: "Eine tatsächlich andere Kartenfassung.",
          reviewer: {
            taskId: randomUUID(),
            inputHash: hash("changed-review"),
            roleId: "review-acceptance",
            sessionId: randomUUID(),
          },
        },
      ]);
    });
    assert.throws(() => command(store, "start_project"), {
      code: changed === "card" ? "INPUT_CHANGED" : "PROJECT_PARENT_DRIFT",
    });
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === original.id)!.status,
      "submitted",
    );
  });

test("Neuer Brief mit formalem Umfangsblock übernimmt historische Makrobelege samt Originalbrief", (t) => {
  const setup = fixture(t, true);
  // A fresh second project uses the original accepted macro after a controlled
  // source reload; no migration, fabrication or same-hash assumption.
  command(setup.store, "cancel_project");
  setup.store.close();
  const source = structuredClone(setup.source);
  source.setBrief.body += "\nExplizite aktuelle Umfangsannahme.";
  source.setBrief.hash = hash(source.setBrief.body);
  source.manifest[0]!.hash = source.setBrief.hash;
  const reopened = new StudioStore(
    setup.file,
    source,
    roles,
    options(source, "new-runtime"),
  );
  setup.openStores.push(reopened);
  t.after(() => {
    if (!reopened.closed) reopened.close();
  });
  command(reopened, "create_project", {
    macroRunId: setup.macroRunId,
    title: { de: "Neu gebunden", en: "New binding" },
    goal: "Historische Vorlage aktuell abgleichen.",
  });
  assert.equal(
    reopened.workflow()!.macroEvidence.setBrief.hash,
    setup.source.setBrief.hash,
  );
  assert.equal(
    reopened.snapshot().setProject!.project.binding.setBriefHash,
    source.setBrief.hash,
  );
  assert.ok(reopened.snapshot().setProject!.counts.open > 0);
});

test("Ein fehlender Spieladapter ist im Projektplan ein konkreter Blocker, kein theoretisch erfülltes Gate", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (input.project!.taskKind === "planning") {
      const envelope = JSON.parse(output.proposal!.body);
      envelope.plan.tasks[0].kind = "playtest";
      output.proposal!.body = JSON.stringify(envelope);
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  assert.ok(
    store
      .snapshot()
      .tasks.some((task) => task.error?.code === "PROJECT_PLAN_BLOCKED"),
  );
  assert.equal(store.snapshot().setProject!.counts.cards, 0);
});

test("Nachträglicher Parentdrift verhindert die atomare Inhaltsübernahme und jede Folgerunde", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  await drive(
    store,
    team,
    () => store.snapshot().run!.status === "review_ready",
  );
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
  const previous = store.snapshot().previousRuns.length;
  store.advanceProject();
  assert.equal(store.snapshot().setProject!.status, "attention");
  assert.match(store.snapshot().setProject!.reason!, /PARENT_DRIFT/);
  assert.equal(store.snapshot().setProject!.artifacts.length, 0);
  assert.equal(store.snapshot().previousRuns.length, previous);
});

test("Kein aktueller theoretischer Balancepass bedeutet kein design_ready trotz angenommener Prüfleistung", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (input.role === "balance-reviewer") {
      output.verdict = "not_evaluated";
      output.nextStep = "Konkrete Theoriegrundlage fehlt.";
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.counts.cards === 3,
  );
  assert.notEqual(store.snapshot().setProject!.status, "design_ready");
  assert.ok(store.snapshot().setProject!.counts.open > 0);
  assert.equal(
    team.inputs.filter((input) => input.project!.taskKind === "final_review")
      .length,
    0,
  );
});

test("Batchtargets sind Bestandteil des gebundenen Planhashs und konkurrierende Autoren werden abgewiesen", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.action === "planning",
  );
  const state = store.readMeta<any>("state")!;
  const context = store.projectPlanContext(state, store.workflow()!);
  function envelope(id: string) {
    return {
      kind: "work_plan" as const,
      plan: {
        binding: context.binding,
        tasks: [
          {
            key: "d",
            roleId: designerRoles[0]!,
            targetIds: [id],
            kind: "theory" as const,
            objective: "Entwirf ein gebundenes Paket.",
            acceptanceCriteria: ["Header und DE/EN vollständig."],
            dependsOn: [],
          },
          ...cardReviewRoles.map((role) => ({
            key: role,
            roleId: role,
            targetIds: [id],
            kind: "theory" as const,
            objective: "Prüfe das gebundene Paket.",
            acceptanceCriteria: ["Aktuelle Revision fachlich passend."],
            dependsOn: ["d"],
          })),
        ],
      },
    };
  }
  const first = assessProjectPlan(envelope("card:s1"), context);
  const second = assessProjectPlan(envelope("card:s2"), context);
  assert.notEqual(first.planHash, second.planHash);
  assert.equal(
    assessProjectPlan({ ...envelope("card:s1"), plan: first.plan }, context)
      .planHash,
    first.planHash,
  );
  const collision = envelope("card:s1");
  collision.plan.tasks.push({
    ...collision.plan.tasks[0]!,
    key: "other",
    targetIds: ["card:s1"],
  } as never);
  assert.throws(
    () => assessProjectPlan(collision, context),
    (error: unknown) =>
      error instanceof StudioError &&
      error.code === "PROJECT_PLAN_TARGET_COLLISION",
  );
});

test("Blockierte Inhaltsgrundlage hält ohne Autorenstrafe an und erlaubt eine ausdrücklich neue unabhängige Prüfung", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  let blocked = false;
  team.change = (input, output) => {
    if (
      !blocked &&
      input.project!.taskKind === "acceptance" &&
      output.proposal
    ) {
      blocked = true;
      const envelope = JSON.parse(output.proposal.body);
      envelope.revisionDecisions.forEach(
        (decision: { decision: string; reason: string }) => {
          decision.decision = "block";
          decision.reason =
            "Fachlicher Originalnachweis muss vor Inhaltsübernahme geklärt werden.";
        },
      );
      output.proposal.body = JSON.stringify(envelope);
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  assert.equal(
    store.snapshot().tasks.find((task) => task.roleId === "coordinator")!
      .attempt,
    1,
  );
  assert.equal(store.snapshot().setProject!.artifacts.length, 0);
  const calls = team.inputs.length;
  const held = new StudioController(store, team, repository);
  held.tick();
  await settle(held);
  assert.equal(team.inputs.length, calls);
  command(store, "start_project");
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.action === "planning",
  );
  assert.equal(
    team.inputs.filter((input) => input.project!.taskKind === "structure")
      .length,
    1,
  );
  assert.deepEqual(
    store.projects
      .designDecisions(store.snapshot().setProject!.project.id)
      .map((decision) => decision.decision),
    ["block", "commit"],
  );
});

test("Ein ausdrücklich blocked Originalreview benötigt keine erfundene Inhaltsentscheidung", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (input.project!.taskKind === "acceptance") {
      output.proposal = null;
      output.reviewDecisions.forEach((decision) => {
        decision.decision = "blocked";
        decision.reason = "Originalbeleg ist fachlich nicht eindeutig lesbar.";
      });
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  const author = store
    .snapshot()
    .tasks.find((task) => task.roleId === "coordinator")!;
  assert.equal(author.attempt, 1);
  assert.equal(author.acceptance!.decision, "blocked");
  assert.equal(store.snapshot().tasks.filter((task) => task.error).length, 0);
  assert.equal(store.snapshot().setProject!.artifacts.length, 0);
});

test("Cancel überlebt Neustart und weder generischer Start noch Tick belebt den Setauftrag wieder", async (t) => {
  const setup = fixture(t);
  command(setup.store, "start_project");
  const team = new FakeTeam();
  await drive(
    setup.store,
    team,
    () => setup.store.snapshot().setProject!.action === "work",
  );
  command(setup.store, "cancel_project");
  setup.store.close();
  const reopened = new StudioStore(
    setup.file,
    setup.source,
    roles,
    options(setup.source),
  );
  setup.openStores.push(reopened);
  assert.equal(reopened.snapshot().setProject!.status, "cancelled");
  assert.equal(reopened.snapshot().run!.status, "cancelled");
  assert.throws(
    () => command(reopened, "start_project"),
    (error: unknown) =>
      error instanceof StudioError && error.code === "PROJECT_STATE",
  );
  assert.throws(
    () => command(reopened, "start"),
    (error: unknown) =>
      error instanceof StudioError && error.code === "RUN_STATE",
  );
  const controller = new StudioController(reopened, team, repository);
  const before = team.inputs.length;
  controller.tick();
  await settle(controller);
  assert.equal(team.inputs.length, before);
  assert.equal(reopened.snapshot().setProject!.counts.cards, 0);
});

test("Teilnamenspass und globaler pass schließen keine offenen Makrobefunde ohne konkrete Lösungsentscheidung", async (t) => {
  const { store } = fixture(t, true);
  command(store, "start_project");
  const team = new FakeTeam();
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.counts.cards === 1,
  );
  assert.equal(store.snapshot().setProject!.counts.open, 1);
  assert.equal(store.snapshot().setProject!.issues[0]!.resolution, null);
  team.change = (input, output) => {
    if (input.project!.taskKind === "final_review") output.proposal = null;
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  assert.match(
    store.snapshot().setProject!.reason!,
    /PROJECT_GLOBAL_ISSUES_OPEN/,
  );
  assert.equal(store.snapshot().setProject!.counts.cards, 3);
  assert.equal(store.snapshot().setProject!.counts.open, 1);
  assert.equal(
    team.inputs.filter((input) => input.project!.taskKind === "final_review")
      .length,
    1,
    "Kein Deadlock vor der vollständigen Schlussprüfung und keine automatische Folgeprüfschleife.",
  );
});

test("Globale Issueauflösung durch einen Teilkartenreview wird trotz eigenem pass atomar abgewiesen", async (t) => {
  const { store } = fixture(t, true);
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (input.role === "naming-editor" && input.project!.issues.length) {
      const hashes = input
        .project!.proposals.filter((revision) =>
          input.project!.targetIds.includes(revision.artifactId),
        )
        .map((revision) => revision.hash)
        .sort();
      output.proposal = result({
        kind: "set_issue_resolutions",
        revisionHashes: hashes,
        resolutions: [
          {
            issueId: input.project!.issues[0]!.id,
            decision: "resolved",
            evidence:
              "Ein einzelner Name ist aus Sicht dieser Teilprüfung passend.",
          },
        ],
      }).proposal;
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  assert.ok(
    store
      .snapshot()
      .tasks.some((task) => task.error?.code === "PROJECT_ISSUE_SCOPE"),
  );
  assert.equal(store.snapshot().setProject!.counts.open, 1);
  assert.equal(
    store.snapshot().setProject!.counts.cards,
    0,
    "Unvollständiger Checkpoint übernimmt keine Teilfassung.",
  );
});

test("Lösungsentscheidung mit falschen CurrentHead-Hashes wird nicht als Erledigung verbucht", async (t) => {
  const { store } = fixture(t, true);
  command(store, "start_project");
  const team = new FakeTeam();
  team.change = (input, output) => {
    if (input.project!.taskKind === "final_review") {
      const envelope = JSON.parse(output.proposal!.body);
      envelope.revisionHashes = [hash("alter fachfremder Head")];
      output.proposal!.body = JSON.stringify(envelope);
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  assert.ok(
    store
      .snapshot()
      .tasks.some((task) => task.error?.code === "PROJECT_ISSUE_HASH_MISMATCH"),
  );
  assert.equal(store.snapshot().setProject!.counts.open, 1);
  assert.equal(store.snapshot().setProject!.issues[0]!.resolution, null);
});

test("Fachliche Rollentexte gehören zur semantischen Quelle, reine Modellauswahl bleibt Laufzeitbindung", async (t) => {
  const setup = fixture(t);
  command(setup.store, "start_project");
  await drive(
    setup.store,
    new FakeTeam(),
    () => setup.store.snapshot().setProject!.action === "planning",
  );
  const original = setup.store.snapshot().setProject!;
  setup.store.close();
  const modelRoles = structuredClone(roles);
  modelRoles[0]!.revision = hash("anderes Modell bei gleichem Fachtext");
  const modelOnly = new StudioStore(
    setup.file,
    setup.source,
    modelRoles,
    options(setup.source, "newmodel"),
  );
  setup.openStores.push(modelOnly);
  assert.equal(modelOnly.snapshot().setProject!.status, "paused");
  assert.equal(
    modelOnly.snapshot().setProject!.project.binding.sourceRevision,
    original.project.binding.sourceRevision,
  );
  modelOnly.close();
  const revised = structuredClone(roles);
  revised.find((role) => role.id === "naming-editor")!.instructions +=
    "\nNeue fachliche Namensregel mit konkretem Geltungsbereich.";
  const semantic = new StudioStore(
    setup.file,
    setup.source,
    revised,
    options(setup.source, "newrule"),
  );
  setup.openStores.push(semantic);
  assert.equal(semantic.snapshot().setProject!.status, "paused");
  assert.deepEqual(
    semantic.snapshot().setProject!.artifacts,
    original.artifacts,
  );
  command(semantic, "start_project");
  assert.equal(semantic.snapshot().setProject!.status, "active");
  assert.equal(
    semantic.snapshot().setProject!.project.binding.sourceRevision,
    original.project.binding.sourceRevision,
  );
  assert.deepEqual(
    semantic.snapshot().setProject!.artifacts,
    original.artifacts,
  );
  const next = semantic.claim({})!;
  assert.ok(next);
  assert.deepEqual(
    next.input.project!.project.binding,
    semantic.snapshot().setProject!.project.binding,
  );
});

test("Projektanlage ersetzt keine noch laufende bisherige Arbeit im attention-Zustand", (t) => {
  const setup = fixture(t);
  command(setup.store, "cancel_project");
  command(setup.store, "create_run", {
    name: "Noch aktive bisherige Runde",
    limits: { concurrency: 3, maxTasks: 20, maxMinutes: 10, tokenBudget: null },
  });
  command(setup.store, "enqueue", {
    roleId: "designer-systems",
    cardId: null,
    objective:
      "Laufender Altauftrag darf durch Projektanlage nicht verschwinden.",
  });
  command(setup.store, "start");
  const active = setup.store.claim({});
  assert.ok(active);
  setup.store.transaction((state) => {
    state.run!.status = "attention";
    state.run!.reason = "Andere unabhängige Prüfung benötigt Klärung.";
  });
  assert.throws(
    () =>
      command(setup.store, "create_project", {
        macroRunId: setup.macroRunId,
        title: { de: "Nicht verdrängen", en: "Do not supersede" },
        goal: "Vorherigen Auftrag erst sauber beenden.",
      }),
    (error: unknown) =>
      error instanceof StudioError &&
      error.code === "PROJECT_PREVIOUS_WORK_ACTIVE",
  );
  assert.equal(
    setup.store.snapshot().tasks.find((task) => task.id === active.task.id)!
      .status,
    "running",
  );
  assert.equal(setup.store.snapshot().run!.name, "Noch aktive bisherige Runde");
});

test("Gleiche frische Fachreviews werden durch anders formulierte Folgepläne kein endloser Arbeitsfortschritt", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  let planningCalls = 0;
  team.change = (input, output) => {
    if (input.project!.taskKind === "planning") {
      planningCalls++;
      const covered = input.project!.reviewCoverage.find((coverage) =>
        coverage.passedRoles.includes("rules-editor"),
      );
      if (covered)
        output.proposal = result({
          kind: "work_plan",
          plan: {
            binding: input.project!.planning.binding,
            tasks: [
              {
                key: "same-review",
                roleId: "rules-editor",
                targetIds: [covered.artifactId],
                kind: "theory",
                objective: `Wiederhole dieselbe bereits erfüllte Fachprüfung, neue Formulierung ${planningCalls}.`,
                acceptanceCriteria: [
                  "Der unveränderte Regeltext bleibt präzise.",
                ],
                dependsOn: [],
              },
            ],
          },
        }).proposal;
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.status === "attention",
  );
  assert.match(
    store.snapshot().setProject!.reason!,
    /PROJECT_NO_SUBSTANTIVE_PROGRESS/,
  );
  assert.equal(store.snapshot().setProject!.counts.cards, 1);
  assert.equal(
    planningCalls,
    2,
    "Kein dritter bezahlter Folgeplan bei semantisch leerer Arbeit.",
  );
  const cardHash = store
    .snapshot()
    .setProject!.artifacts.find(
      (artifact) => artifact.artifactId === "card:s1",
    )!.hash;
  assert.equal(
    team.inputs.filter(
      (input) =>
        (input.role === "rules-editor" &&
          input.project!.artifacts.some(
            (artifact) => artifact.hash === cardHash,
          )) ||
        (input.role === "rules-editor" &&
          input.project!.proposals.some(
            (artifact) => artifact.hash === cardHash,
          )),
    ).length,
    2,
  );
});

test("Reiner Runtimewechsel erhält wartende Inhaltsentscheide und übernimmt ihre Originalrevision genau einmal", async (t) => {
  const setup = fixture(t);
  command(setup.store, "start_project");
  const team = new FakeTeam();
  await drive(
    setup.store,
    team,
    () =>
      setup.store.snapshot().setProject!.action === "work" &&
      setup.store
        .snapshot()
        .tasks.some(
          (task) =>
            task.workflow?.kind === "design" && task.status === "accepted",
        ),
  );
  const pending = setup.store.workflow()!.pendingDecisions;
  assert.equal(pending.length, 1);
  const oldRevision = pending[0]!.revisionId;
  const originalAuthor =
    setup.store.projects.getArtifactRevision(oldRevision).author.taskId;
  setup.store.close();
  const reopened = new StudioStore(
    setup.file,
    setup.source,
    roles,
    options(setup.source, "runtime-retry"),
  );
  setup.openStores.push(reopened);
  assert.equal(reopened.snapshot().setProject!.status, "paused");
  const stale = reopened
    .snapshot()
    .tasks.filter((task) => task.status === "stale");
  assert.equal(stale.length, 0);
  assert.deepEqual(reopened.workflow()!.pendingDecisions, pending);
  command(reopened, "start_project");
  await drive(
    reopened,
    team,
    () => reopened.snapshot().setProject!.status === "design_ready",
  );
  assert.equal(
    team.inputs.filter((input) => input.task.id === originalAuthor).length,
    1,
    "Eine angenommene Designfassung wird beim Runtimeupdate nicht neu verfasst.",
  );
  const decisions = reopened.projects.designDecisions(
    reopened.snapshot().setProject!.project.id,
  );
  assert.equal(
    decisions.filter(
      (decision) =>
        decision.revisionId === oldRevision && decision.decision === "commit",
    ).length,
    1,
  );
  assert.equal(
    decisions.filter((decision) => decision.decision === "commit").length,
    4,
  );
});

test("Prüfleistungsrückgabe mit expliziter Inhaltsrückgabe liefert neuen Autoreninput statt eines Protokollfehlers", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  const team = new FakeTeam();
  let returned = false;
  team.change = (input, output) => {
    if (
      !returned &&
      input.project!.taskKind === "acceptance" &&
      output.proposal
    ) {
      returned = true;
      output.reviewDecisions.forEach((decision) => {
        decision.decision = "changes_requested";
        decision.reason = "Konkrete erste Fassung ist unzureichend begründet.";
      });
      const envelope = JSON.parse(output.proposal.body);
      envelope.revisionDecisions.forEach(
        (decision: { decision: string; reason: string }) => {
          decision.decision = "return";
          decision.reason = "Funktionsbegründung s1 ausdrücklich präzisieren.";
        },
      );
      output.proposal.body = JSON.stringify(envelope);
    }
    return output;
  };
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.action === "planning",
  );
  assert.equal(
    team.inputs.filter((input) => input.project!.taskKind === "structure")
      .length,
    2,
  );
  assert.equal(store.snapshot().previousRuns.at(-1)!.status, "review_ready");
  assert.ok(
    team.inputs.some((input) =>
      input.feedback?.includes("Funktionsbegründung"),
    ),
  );
});

for (const change of ["card", "slot"] as const)
  test(`Eine nachträgliche ${change}-Änderung benötigt aktuelle Fachpässe und verhindert die alte Schlussfreigabe`, async (t) => {
    const { store } = fixture(t);
    command(store, "start_project");
    const team = new FakeTeam();
    await drive(
      store,
      team,
      () => store.snapshot().setProject!.status === "design_ready",
    );
    const workflow = store.workflow()!;
    const currentReview = store
      .snapshot()
      .tasks.find(
        (task) =>
          task.roleId === "set-reviewer" &&
          store.projectSetReviewMatchesArtifacts(task, workflow),
      )!;
    assert.ok(currentReview);
    const project = store.projects.getProject(workflow.projectId);
    const original = store.projects.getArtifactRevision(
      project.artifactHeads[change === "card" ? "card:s1" : "set-skeleton"]!,
    );
    assert.equal(
      store.projectReadyForFinal(store.readMeta<any>("state")!, workflow),
      true,
    );
    const content = structuredClone(original.content);
    if (content.kind === "card")
      content.designNotes += " Geänderter theoretischer Deckbeitrag.";
    else if (content.kind === "set_skeleton")
      content.slots.find((slot) => slot.id === "s1")!.function =
        "Neue Funktion im Ankerdeck, die erneut fachlich geprüft werden muss.";
    store.transaction(() => {
      const revision = store.projects.proposeArtifact(workflow.projectId, {
        expectedSetRevision: project.setRevision,
        predecessorRevisionId: original.id,
        author: {
          taskId: randomUUID(),
          inputHash: hash(`author-${change}`),
          roleId: "designer-systems",
          sessionId: randomUUID(),
        },
        content,
      });
      store.projects.applyDesignDecisions(
        workflow.projectId,
        project.setRevision,
        [
          {
            kind: "design_revision_commit",
            revisionId: revision.id,
            revisionHash: revision.hash,
            authorInputHash: revision.author.inputHash,
            reviewer: {
              taskId: randomUUID(),
              inputHash: hash(`reviewer-${change}`),
              roleId: "review-acceptance",
              sessionId: randomUUID(),
            },
            decision: "commit",
            reason:
              "Neue theoretische Entwurfsfassung; Fachpässe müssen ihren genauen aktuellen Scope bezeugen.",
          },
        ],
      );
    });
    assert.equal(
      store.projectReadyForFinal(store.readMeta<any>("state")!, workflow),
      false,
    );
    assert.equal(
      store.projectSetReviewMatchesArtifacts(currentReview, workflow),
      false,
    );
  });

class ScopeRepairTeam extends FakeTeam {
  repairs: { input: AgentInput; repair: SubmissionRepair }[] = [];
  rejectedTaskId: string | null = null;
  alwaysInvalid = false;
  override async execute(
    input: AgentInput,
    session: string | null,
    callbacks: { session: (id: string) => void },
    signal: AbortSignal,
    repair?: SubmissionRepair,
  ): Promise<WorkerOutput> {
    const output = await super.execute(
      input,
      session,
      {
        session: (id) => callbacks.session(session ?? id),
      },
      signal,
    );
    if (
      input.role === "naming-editor" &&
      input.project!.targetIds.length &&
      input.project!.issues.some((issue) => issue.targets.length === 0)
    ) {
      this.rejectedTaskId ??= input.task.id;
      const issue = input.project!.issues.find(
        (issue) => issue.targets.length === 0,
      )!;
      assert.ok(
        input.project!.issueResolutionScope.contextualIssueIds.includes(
          issue.id,
        ),
      );
      assert.ok(
        !input.project!.issueResolutionScope.resolvableIssueIds.includes(
          issue.id,
        ),
      );
      if (repair) {
        this.repairs.push({ input: structuredClone(input), repair });
        assert.equal(repair.rejection.diagnostic.code, "PROJECT_ISSUE_SCOPE");
        assert.match(repair.rejection.diagnostic.message, /targets=\[\]/);
      }
      if (!repair || this.alwaysInvalid)
        output.result.proposal = result({
          kind: "set_issue_resolutions",
          revisionHashes: input
            .project!.proposals.filter((revision) =>
              input.project!.targetIds.includes(revision.artifactId),
            )
            .map((revision) => revision.hash)
            .sort(),
          resolutions: [
            {
              issueId: issue.id,
              decision: "resolved",
              evidence:
                "Der neue einzelne Name behebt angeblich den globalen Befund.",
            },
          ],
        }).proposal;
      else {
        output.result.proposal = null;
        output.result.summary =
          "Der lokale Name besteht die begrenzte Prüfung; globale Befunde bleiben offen.";
      }
    }
    return { ...output, rawResponse: JSON.stringify(output.result) };
  }
}

test("Globaler Naming-Befund wird nach echter Scope-Ablehnung vom selben Agenten korrigiert und bleibt bis globaler Prüfung offen", async (t) => {
  const { store } = fixture(t, true);
  command(store, "start_project");
  const team = new ScopeRepairTeam();
  await drive(
    store,
    team,
    () =>
      !!team.rejectedTaskId &&
      store
        .readMeta<{ tasks: Task[] }>("state")!
        .tasks.some(
          (task) =>
            task.id === team.rejectedTaskId && task.status === "accepted",
        ),
  );
  const corrected = store
    .readMeta<{ tasks: Task[] }>("state")!
    .tasks.find((task) => task.id === team.rejectedTaskId)!;
  assert.equal(corrected.attempt, 1);
  assert.equal(
    corrected.acceptance,
    null,
    "Die korrigierte unabhängige Fachprüfung benötigt keinen Review ihres Reviews.",
  );
  assert.equal(corrected.result!.proposal, null);
  assert.equal(team.repairs.length, 1);
  assert.equal(store.snapshot().setProject!.counts.open, 1);
  const original = team.inputs.filter(
    (input) => input.task.id === corrected.id,
  );
  assert.equal(original.length, 2);
  assert.deepEqual(original[0], original[1]);
  assert.equal(corrected.workflow!.designAttempts, 0);
  const rejection = store.rejectedSubmissions(corrected.id, 1)[0]!;
  assert.ok(
    JSON.parse(rejection.response).proposal.body.includes(
      store.snapshot().setProject!.issues[0]!.id,
    ),
  );
  assert.equal(rejection.inputHash, corrected.inputHash);
  await drive(
    store,
    team,
    () => store.snapshot().setProject!.counts.cards === 1,
  );
  assert.ok(
    store.acceptedProjectTask(
      store
        .runDetail(corrected.runId)
        .tasks.find((task) => task.id === corrected.id)!,
    ),
  );
  assert.equal(store.snapshot().setProject!.issues[0]!.open, true);
});

test("Erschöpfte Scopekorrektur hält unabhängige Fachprüfungen derselben Projektrunde nicht an", async (t) => {
  const { store } = fixture(t, true);
  command(store, "start_project");
  const team = new ScopeRepairTeam();
  team.alwaysInvalid = true;
  await drive(
    store,
    team,
    () =>
      !!team.rejectedTaskId &&
      store
        .snapshot()
        .tasks.some(
          (task) => task.id === team.rejectedTaskId && task.status === "failed",
        ),
  );
  assert.equal(team.repairs.length, 2);
  assert.equal(store.snapshot().setProject!.status, "active");
  assert.equal(store.snapshot().run!.status, "running");
  await drive(store, team, () =>
    store
      .snapshot()
      .tasks.some(
        (task) =>
          task.runId === store.snapshot().run!.id &&
          task.roleId === "rules-editor" &&
          task.status === "accepted",
      ),
  );
  assert.equal(
    store.snapshot().setProject!.counts.cards,
    0,
    "Der gemeinsame Inhaltscheckpoint bleibt blockiert.",
  );
  assert.equal(store.snapshot().setProject!.counts.open, 1);
  assert.equal(store.snapshot().setProject!.status, "active");
});

test("Reiner Projekt-Runtimewechsel erhält die echte vorgelegte Designrevision und führt gezielt mit ihrer unabhängigen Abnahme fort", async (t) => {
  const setup = fixture(t);
  command(setup.store, "start_project");
  await drive(setup.store, new FakeTeam(), () =>
    setup.store
      .snapshot()
      .tasks.some(
        (task) =>
          task.workflow?.kind === "design" && task.status === "submitted",
      ),
  );
  const original = setup.store
    .snapshot()
    .tasks.find(
      (task) => task.workflow?.kind === "design" && task.status === "submitted",
    )!;
  const proposalIds = [...original.workflow!.proposedRevisionIds];
  setup.store.close();
  const reopened = new StudioStore(
    setup.file,
    setup.source,
    roles,
    options(setup.source, "runtime-two-repair-release"),
  );
  setup.openStores.push(reopened);
  assert.deepEqual(
    reopened.snapshot().tasks.find((task) => task.id === original.id),
    original,
  );
  assert.ok(reopened.snapshot().tasks.every((task) => task.status !== "stale"));
  assert.equal(reopened.snapshot().setProject!.status, "paused");
  command(reopened, "start_project");
  const team = new FakeTeam();
  await drive(
    reopened,
    team,
    () => reopened.snapshot().setProject!.status === "design_ready",
  );
  assert.ok(
    !team.inputs.some((input) => input.task.id === original.id),
    "Bereits gelieferte Karte wird nicht erneut entworfen.",
  );
  const archived = reopened
    .runDetail(original.runId)
    .tasks.find((task) => task.id === original.id)!;
  assert.equal(archived.attempt, 1);
  assert.equal(archived.acceptance!.decision, "accept");
  assert.equal(archived.sourceRevision, original.sourceRevision);
  assert.deepEqual(archived.workflow!.proposedRevisionIds, proposalIds);
  assert.ok(
    proposalIds.every(
      (id) =>
        reopened.projects.getArtifactRevision(id).author.inputHash ===
        original.inputHash,
    ),
  );
});

test("Kartenreview-Leseprojektion erhält unabhängige Regelpässe über den normalen Rundenwechsel", async (t) => {
  const { store } = fixture(t);
  command(store, "start_project");
  await drive(
    store,
    new FakeTeam(),
    () => store.snapshot().setProject!.counts.cards === 1,
  );
  const snapshot = store.snapshot();
  const project = snapshot.setProject!;
  const card = project.artifacts.find(
    (revision) => revision.content.kind === "card",
  )!;
  assert.equal(project.action, "planning");
  assert.ok(!snapshot.tasks.some((task) => task.roleId === "rules-editor"));
  const reviewed = store
    .projectCardReviews(project.project.id)
    .filter((task) => task.workflow!.targetIds.includes(card.artifactId));
  assert.equal(reviewed.length, 1);
  assert.equal(reviewed[0]!.result!.verdict, "pass");
  assert.ok(reviewed[0]!.workflow!.reviewedRevisionHashes.includes(card.hash));
  const skeleton = project.artifacts.find(
    (revision) => revision.content.kind === "set_skeleton",
  )!.content;
  assert.equal(skeleton.kind, "set_skeleton");
  if (skeleton.kind !== "set_skeleton") throw new Error("Expected skeleton");
  const slot = skeleton.slots.find(
    (slot) => `card:${slot.id}` === card.artifactId,
  )!;
  assert.equal(
    reviewed[0]!.workflow!.reviewedSlotHashes[card.artifactId],
    hash(JSON.stringify(slot)),
  );
  assert.ok(store.acceptedProjectTask(reviewed[0]!));
  assert.equal(reviewed[0]!.acceptance, null);
  assert.notEqual(card.author.sessionId, reviewed[0]!.sessionId);
  assert.notEqual(card.author.roleId, reviewed[0]!.roleId);
  reviewed[0]!.result!.summary = "Darstellung darf die Quelle nicht ändern.";
  assert.notEqual(
    store.projectCardReviews(project.project.id)[0]!.result!.summary,
    reviewed[0]!.result!.summary,
  );
});

for (const [reviewRole, targetKind] of [
  ["balance-reviewer", "set-rules"],
  ["balance-reviewer", "card"],
  ["rules-editor", "set-rules"],
  ["rules-editor", "card"],
] as const)
  test(
    targetKind === "set-rules"
      ? `Der echte gemeinsame Vertragsreview ${reviewRole} überlebt 15 Minuten und endet nach 45 mit Originalbeleg`
      : `Der normale Kartenreview ${reviewRole} behält mit seinen Kollegen die 15-Minuten-Grenze`,
    async (t) => {
      const { store } = fixture(t);
      const team = new FakeTeam();
      const rules: SetArtifactContent = {
        kind: "set_rules",
        texts: {
          de: {
            title: "Wartung",
            subtitle: null,
            rulesText: "Reparatur kostet eine Aktion und 2 Credits.",
          },
          en: {
            title: "Maintenance",
            subtitle: null,
            rulesText: "Repair costs one action and 2 credits.",
          },
        },
        designNotes:
          "Der gemeinsame Vertrag benötigt drei unabhängige Fachprüfungen.",
      };
      team.change = (input, output) => {
        if (targetKind === "card") return output;
        if (
          input.project!.taskKind === "planning" &&
          !input.project!.project.artifactHeads["set-rules"]
        )
          return result({
            kind: "work_plan",
            plan: {
              binding: input.project!.planning.binding,
              tasks: [
                {
                  key: "contract",
                  roleId: "coordinator",
                  targetIds: ["set-rules"],
                  kind: "documentation",
                  objective:
                    "Formuliere den vollständigen gemeinsamen DE/EN-Vertrag.",
                  acceptanceCriteria: ["Vollständiger versionierter Vertrag."],
                  dependsOn: [],
                },
                ...cardReviewRoles.map((roleId) => ({
                  key: roleId,
                  roleId,
                  targetIds: ["set-rules"],
                  kind: "theory",
                  objective:
                    "Prüfe den gemeinsamen Vertrag in deiner unabhängigen Fachrolle.",
                  acceptanceCriteria: ["Vollständige gebundene Fachprüfung."],
                  dependsOn: ["contract"],
                })),
              ],
            },
          });
        if (
          input.project!.taskKind === "structure" &&
          input.project!.targetIds.includes("set-rules")
        )
          return result({
            kind: "set_artifact_batch",
            artifacts: [{ predecessorRevisionId: null, content: rules }],
          });
        return output;
      };
      command(store, "start_project");
      const ready = () => {
        const state = store.snapshot();
        return state.tasks.find(
          (task) =>
            task.roleId === reviewRole &&
            task.status === "queued" &&
            task.workflow?.targetIds.some((id) =>
              targetKind === "set-rules"
                ? id === "set-rules"
                : id.startsWith("card:"),
            ) &&
            task.dependsOn.every(
              (id) =>
                state.tasks.find((parent) => parent.id === id)?.status ===
                "accepted",
            ),
        );
      };
      await drive(store, team, () => Boolean(ready()));
      const expectedTargets = ready()!.workflow!.targetIds;
      const rolesBefore = JSON.stringify(store.snapshot().roles);
      const author = store
        .snapshot()
        .tasks.find((task) => task.id === ready()!.dependsOn[0])!;
      assert.equal(author.status, "accepted");
      assert.equal(
        author.workflow!.kind,
        targetKind === "set-rules" ? "structure" : "design",
      );
      const entries: { input: AgentInput; signal: AbortSignal }[] = [];
      const adapter: AgentAdapter = {
        execute(input, _session, callbacks, signal) {
          callbacks.session(randomUUID());
          return new Promise((_resolve, reject) => {
            entries.push({ input, signal });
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
                    {
                      response: `Gelieferter Teilbeleg ${input.role}`,
                      execution: null,
                    },
                  ),
                );
              },
              { once: true },
            );
          });
        },
      };
      t.mock.timers.enable({ apis: ["setTimeout"] });
      const controller = new StudioController(store, adapter, repository);
      const flush = async (predicate: () => boolean) => {
        for (let i = 0; i < 100 && !predicate(); i++)
          await new Promise<void>((resolve) => setImmediate(resolve));
        assert.ok(predicate());
      };
      try {
        controller.tick();
        assert.equal(entries.length, 3);
        const originals = new Map(
          entries.map((entry) => [
            entry.input.task.id,
            store.db
              .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
              .get(entry.input.task.id)!.value,
          ]),
        );
        for (const entry of entries) {
          assert.deepEqual(entry.input.project!.targetIds, expectedTargets);
          assert.equal(entry.input.project!.taskKind, "review");
        }
        const balance = entries.find(
          (entry) => entry.input.role === reviewRole,
        )!;
        t.mock.timers.tick(15 * 60000);
        await flush(
          () => controller.active.size === (targetKind === "set-rules" ? 2 : 0),
        );
        assert.equal(balance.signal.aborted, targetKind === "card");
        assert.equal(
          store
            .snapshot()
            .tasks.find((task) => task.id === balance.input.task.id)!.status,
          targetKind === "set-rules" ? "running" : "failed",
        );
        for (const entry of entries) {
          const longContractReview =
            targetKind === "set-rules" &&
            ["balance-reviewer", "rules-editor"].includes(entry.input.role);
          assert.equal(entry.signal.aborted, !longContractReview);
          if (!longContractReview)
            assert.equal(
              store
                .snapshot()
                .tasks.find((task) => task.id === entry.input.task.id)!.error!
                .code,
              "TASK_TIMEOUT",
            );
        }
        if (targetKind === "set-rules") {
          t.mock.timers.tick(30 * 60000 - 1);
          assert.equal(balance.signal.aborted, false);
          t.mock.timers.tick(1);
        }
        await flush(() => controller.active.size === 0);
        const failed = store
          .snapshot()
          .tasks.find((task) => task.id === balance.input.task.id)!;
        assert.equal(failed.status, "failed");
        assert.equal(failed.error!.code, "TASK_TIMEOUT");
        assert.equal(failed.attempt, 1);
        for (const entry of entries) {
          const id = entry.input.task.id;
          assert.equal(
            store.db
              .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
              .get(id)!.value,
            originals.get(id),
          );
          const output = JSON.parse(
            String(
              store.db
                .prepare(
                  "SELECT value FROM outputs WHERE taskId=? AND attempt=1",
                )
                .get(id)!.value,
            ),
          );
          assert.equal(
            output.rejectedSdkSubmission.response,
            `Gelieferter Teilbeleg ${entry.input.role}`,
          );
          assert.deepEqual(output.usage, usage);
        }
        assert.equal(entries.length, 3);
        assert.equal(JSON.stringify(store.snapshot().roles), rolesBefore);
        assert.equal(
          store.snapshot().tasks.find((task) => task.id === author.id)!.status,
          "accepted",
        );
        assert.equal(controller.fatal, null);
      } finally {
        t.mock.timers.reset();
        await controller.stop();
      }
    },
  );
