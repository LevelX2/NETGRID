import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { test, type TestContext } from "node:test";
import { StudioStore } from "../src/store.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import type { Command, Role, Task } from "../src/contracts.ts";
import type { AgentInput, WorkerOutput } from "../src/adapter.ts";
import {
  loadCardReferences,
  resolveReferenceMetadata,
} from "../src/reference-cards.ts";
import { resolveReviewEvidence } from "../src/review-evidence.ts";
import type { ProjectWorkflow } from "../src/workflow.ts";
import type { SetArtifactContent, SetSlot } from "../src/set-project.ts";

const roleIds = [
  "coordinator",
  "designer-systems",
  "designer-experience",
  "designer-world",
  "rules-editor",
  "naming-editor",
  "balance-reviewer",
  "set-reviewer",
  "review-acceptance",
];
const roles: Role[] = roleIds.map((id) => ({
  id,
  name: id,
  description: id,
  instructions: "Nur tatsächlich gelieferte fachliche Quellen prüfen.",
  skillPath: "fixture",
  revision: hash(id),
  executable: true,
}));
const output = (): WorkerOutput => ({
  result: {
    summary: "Gebundene reine Testprüfung abgeschlossen.",
    verdict: "pass",
    findings: [],
    proposal: null,
    nextStep: "Unabhängige Abnahme.",
    reviewDecisions: [],
    localizations: null,
  },
  usage: { input: 1, cached: 0, output: 1 },
});
function command(
  store: StudioStore,
  name: Command["command"],
  payload: Record<string, unknown>,
) {
  store.command({
    command: name,
    payload,
    idempotencyKey: randomUUID(),
    expectedRevision: store.snapshot().revision,
  });
}
function actor(roleId: string) {
  return {
    taskId: randomUUID(),
    roleId,
    inputHash: hash(randomUUID()),
    sessionId: randomUUID(),
  };
}
function fixture(t: TestContext, configured = true) {
  const directory = mkdtempSync(
    path.join(tmpdir(), "netgrid-reference-input-"),
  );
  const bundle: SourceBundle = {
    repository: directory,
    cards: [],
    framework:
      "Führender Fixturevertrag ohne Regel-/Typableitung aus Freitext.",
    setBrief: {
      title: "Referenzinput",
      body: "Neue normale Funktionskarten entwickeln.",
      hash: hash("brief"),
      sourcePath: "docs/brief.md",
    },
    titles: [],
    authoringSources: [],
    manifest: [],
  };
  const definitions = [
    ["Old ICE A", "corp", "ice"],
    ["Old ICE B", "corp", "ice"],
    ["Old Program", "runner", "program"],
    ["Old Agenda", "corp", "agenda"],
    ["Old Upgrade", "corp", "upgrade"],
    ["Old Event", "runner", "event"],
    ["Old Resource", "runner", "resource"],
  ] as const;
  for (const [index, [title, side, type]] of definitions.entries()) {
    const relative = `packages/cards/src/specs/originalset-v1/fixture-${index}.card-spec.ts`;
    const body = `export const cardSpec={schemaVersion:"card-spec-v1",identity:{title:${JSON.stringify(title)},side:${JSON.stringify(side)},cardType:${JSON.stringify(type)}},text:{schemaVersion:"canonical-card-text-v1",rulesText:"An exact old printed rule."},rules:{schemaVersion:"card-rules-v1",references:[]},engine:{schemaVersion:"card-mechanical-spec-v1",characteristics:{faction:"neutral",subtypes:[],numeric:{installCost:null,memoryCost:null,rezCost:1,trashCost:null,advancementRequirement:null,agendaPoints:null},playCost:null,strength:{kind:"fixed",value:1}}},printings:[]};`;
    const file = path.join(directory, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, body);
    bundle.titles.push({ title, sourcePath: relative });
    bundle.manifest.push({ path: relative, hash: hash(body) });
  }
  for (const [id, group] of [
    ["K2", "pilot"],
    ["RL-R1", "redline-override"],
  ] as const) {
    const context = `Einleitung ${id}, ohne vollständigen Kartentext.`;
    const body = `## ${id} historische Anregung\nVollständige gebundene Kombinationsstellung: Old Upgrade ist ein gedruckter Vergleich.\nQuelle bleibt Entwurf.`;
    bundle.cards.push({
      id,
      title: `Quelle ${id}`,
      side: "corp",
      group,
      sourcePath: `docs/${id}.md`,
      sourceLine: 3,
      sourceHash: hash(body),
      context,
      body,
      hash: hash(context + "\n" + body),
      revision: 1,
      texts: {
        de: {
          title: `Quelle ${id}`,
          subtitle: null,
          rulesText: "Historische Theoriequelle.",
        },
        en: null,
      },
      gates: {
        rules: "offen",
        names: "offen",
        balance: "keine Spiele",
        implementation: "offen",
        ai: "offen",
        art: "offen",
      },
    });
  }
  const corpus = loadCardReferences(bundle);
  const store = new StudioStore(
    path.join(directory, "studio.sqlite"),
    bundle,
    roles,
    { ...(configured ? { cardReferences: corpus } : {}) },
  );
  const opened = [store];
  t.after(() => {
    for (const current of opened) if (!current.closed) current.close();
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(path.resolve(directory), { recursive: true });
  });
  command(store, "create_run", {
    name: "Isolierte Referenzübergabe",
    limits: {
      concurrency: 3,
      maxTasks: 100,
      maxMinutes: 10,
      tokenBudget: null,
    },
  });
  const slots: SetSlot[] = [
    {
      id: "s1",
      state: "active",
      side: "corp",
      cardType: "ice",
      rarity: "common",
      function: "Normale neue Funktion",
      complexityTarget: "einfach",
      deckIdeas: ["Old Resource"],
    },
    {
      id: "s2",
      state: "active",
      side: "runner",
      cardType: "program",
      rarity: "uncommon",
      function: "Normale Programmfunktion",
      complexityTarget: "einfach",
      deckIdeas: [],
    },
    {
      id: "s3",
      state: "active",
      side: "corp",
      cardType: "agenda",
      rarity: "rare",
      function: "Normale Agendafunktion",
      complexityTarget: "einfach",
      deckIdeas: [],
    },
  ];
  const projectId = randomUUID();
  store.transaction((state) => {
    store.projects.createProject(projectId, {
      title: { de: "Inputprüfung", en: "Input proof" },
      goal: "Gedruckte Fakten sind keine Spielabnahme.",
      binding: {
        setBriefHash: bundle.setBrief.hash,
        defaultsHash: hash("defaults"),
        sourceRevision: store.semanticSourceRevision(),
      },
      allowedKinds: ["theory", "documentation"],
      phase: "cards",
    });
    const commit = (contents: SetArtifactContent[]) => {
      const project = store.projects.getProject(projectId);
      const proposals = contents.map((content) =>
        store.projects.proposeArtifact(projectId, {
          expectedSetRevision: project.setRevision,
          predecessorRevisionId: null,
          author: actor("designer-systems"),
          content,
        }),
      );
      store.projects.applyDesignDecisions(
        projectId,
        project.setRevision,
        proposals.map((revision) => ({
          kind: "design_revision_commit",
          revisionId: revision.id,
          revisionHash: revision.hash,
          authorInputHash: revision.author.inputHash,
          reviewer: actor("review-acceptance"),
          decision: "commit",
          reason: "Explizit übernommener isolierter Testbestand.",
        })),
      );
    };
    commit([{ kind: "set_skeleton", slots }]);
    commit(
      slots.map((slot) => ({
        kind: "card",
        slotId: slot.id,
        side: slot.side,
        cardType: slot.cardType,
        characteristics: {
          installCost: null,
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
            title: `Neuer Entwurf ${slot.id}`,
            subtitle: null,
            rulesText:
              slot.id === "s1"
                ? "Vergleiche ausdrücklich Old Program."
                : "Normale Funktion.",
          },
          en: {
            title: `New Draft ${slot.id}`,
            subtitle: null,
            rulesText:
              slot.id === "s1" ? "Compare Old Program." : "Ordinary function.",
          },
        },
        designNotes:
          "Keine Typableitung aus dem bloßen Wort program in diesem Satz.",
      })),
    );
    const workflow: ProjectWorkflow = {
      schemaVersion: 1,
      projectId,
      status: "active",
      reason: null,
      sourceRunId: randomUUID(),
      runId: state.run!.id,
      action: "work",
      concurrency: 3,
      targetSlots: 3,
      slotRange: { min: 3, max: 3 },
      macroEvidence: {
        historical: true,
        runId: randomUUID(),
        setBrief: bundle.setBrief,
        tasks: [],
      },
      pendingDecisions: [],
      acceptedPlan: null,
      issues: [],
      roundBaselineDigest: null,
    };
    store.saveWorkflow(workflow);
    state.run!.status = "running";
    state.chargedAt = store.now();
  });
  function enqueue(
    roleId = "rules-editor",
    targets = ["card:s1"],
    objective = "Prüfe nur den gebundenen Kartenstand.",
    dependsOn: string[] = [],
  ) {
    return store.transaction((state) =>
      store.enqueue(state, {
        roleId,
        cardId:
          targets.length === 1 && targets[0]!.startsWith("card:")
            ? targets[0]
            : null,
        objective,
        dependsOn,
        workflow: store.workflowTask(store.workflow()!, "review", targets),
      }),
    );
  }
  function finish(
    claim: NonNullable<ReturnType<StudioStore["claim"]>>,
    value = output(),
  ) {
    store.updateWorker(
      claim.task.id,
      claim.task.attemptToken!,
      "session",
      randomUUID(),
    );
    store.finish(claim.task.id, claim.task.attemptToken!, value);
  }
  return {
    store,
    bundle,
    corpus,
    directory,
    opened,
    projectId,
    enqueue,
    finish,
  };
}

function claimCardAuthor(
  f: ReturnType<typeof fixture>,
  slotId: string,
  roleId = "designer-world",
  objective = "Überarbeite genau diese gebundene Karte in DE/EN.",
) {
  const task = f.store.transaction((state) =>
    f.store.enqueue(state, {
      roleId,
      cardId: `card:${slotId}`,
      objective,
      workflow: f.store.workflowTask(f.store.workflow()!, "design", [
        `card:${slotId}`,
      ]),
    }),
  );
  const claim = f.store.claim({})!;
  assert.equal(claim.task.id, task.id);
  return claim;
}
function finishCardAuthor(
  f: ReturnType<typeof fixture>,
  claim: NonNullable<ReturnType<StudioStore["claim"]>>,
) {
  const parent = claim.input.project!.artifacts.find(
    (revision) => revision.artifactId === claim.task.cardId,
  )!;
  const content = structuredClone(parent.content);
  if (content.kind !== "card") throw new Error("Karte fehlt.");
  content.texts.de.title = `Geänderte Karte ${content.slotId}`;
  content.texts.en.title = `Changed card ${content.slotId}`;
  const value = output();
  value.result.proposal = {
    title: "Gebundene alternative Kartenfassung",
    rationale: "Konkret im eigenen Autorenauftrag überarbeitet.",
    body: JSON.stringify({
      kind: "set_artifact_batch",
      artifacts: [{ predecessorRevisionId: parent.id, content }],
    }),
  };
  f.finish(claim, value);
}
function acceptClaim(
  f: ReturnType<typeof fixture>,
  claim: NonNullable<ReturnType<StudioStore["claim"]>>,
) {
  const value = output();
  value.result.reviewDecisions = claim.input.project!.reviewTargets.map(
    (target) => ({
      taskId: target.taskId,
      inputHash: target.inputHash!,
      decision: "accept",
      reason: "Vollständige gebundene Leistung unabhängig geprüft.",
    }),
  );
  const revisionDecisions = claim.input.project!.reviewTargets.flatMap(
    (target) =>
      target.revisionIds.map((revisionId) => {
        const revision = claim.input.project!.proposals.find(
          (candidate) => candidate.id === revisionId,
        )!;
        assert.ok(
          revision,
          "Eigene Inhaltsentscheidung benötigt die vollständige Revision.",
        );
        return {
          taskId: target.taskId,
          inputHash: target.inputHash,
          revisionId,
          revisionHash: revision.hash,
          decision: "commit",
          reason: "Diese konkrete gebundene Entwurfsfassung übernehmen.",
        };
      }),
  );
  if (revisionDecisions.length)
    value.result.proposal = {
      title: "Unabhängige Inhaltsentscheidung",
      rationale:
        "Fachlich konkret gebundene Revision zur Übernahme entschieden.",
      body: JSON.stringify({
        kind: "design_revision_commits",
        revisionDecisions,
        planDecisions: [],
      }),
    };
  f.finish(claim, value);
}

test("Autorenabnahme rekonstruiert mehrere Originalinputs und ihre unterschiedlichen gedruckten Vergleiche exakt", (t) => {
  const f = fixture(t);
  const first = claimCardAuthor(
    f,
    "s1",
    "designer-world",
    "Überarbeite die Karte mit Old ICE A als Vergleich.",
  );
  const second = claimCardAuthor(f, "s1", "designer-systems");
  assert.notDeepEqual(
    first.input.referenceCardSelection,
    second.input.referenceCardSelection,
  );
  const originals = [first, second].map((claim) => ({
    claim,
    bytes: (
      f.store.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
        .get(claim.task.id) as { value: string }
    ).value,
  }));
  finishCardAuthor(f, first);
  finishCardAuthor(f, second);
  const acceptance = f.store.claim({})!;
  assert.deepEqual(
    new Set(acceptance.task.reviewOf),
    new Set([first.task.id, second.task.id]),
  );
  const swapped = structuredClone(acceptance.input.reviewEvidence!);
  const a = swapped.targets.find((target) => target.taskId === first.task.id)!;
  const b = swapped.targets.find((target) => target.taskId === second.task.id)!;
  assert.notDeepEqual(a.sources.referenceCardSelection, b.sources.referenceCardSelection);
  [a.sources.referenceCardSelection, b.sources.referenceCardSelection] =
    [b.sources.referenceCardSelection!, a.sources.referenceCardSelection!];
  for (const { claim } of originals)
    assert.throws(() => resolveReviewEvidence(
      acceptance.input as unknown as Record<string, unknown>, swapped, claim.task.id,
    ), { code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH" });
  for (const { claim, bytes } of originals) {
    assert.equal(
      JSON.stringify(
        resolveReviewEvidence(
          acceptance.input as unknown as Record<string, unknown>,
          acceptance.input.reviewEvidence!,
          claim.task.id,
        ),
      ),
      bytes,
    );
    assert.equal(
      (
        f.store.db
          .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
          .get(claim.task.id) as { value: string }
      ).value,
      bytes,
    );
  }
});

test("Direkte Gesamtfachprüfung behält ihren Originalbestand; parallele Autorenarbeit erhält eine eigene Abnahme", (t) => {
  const f = fixture(t);
  const task = f.enqueue(
    "rules-editor",
    [],
    "Prüfe den exakt vorliegenden Gesamtbestand.",
  );
  const original = f.store.claim({})!;
  assert.equal(original.task.id, task.id);
  const parallel = claimCardAuthor(f, "s1");
  f.finish(original);
  finishCardAuthor(f, parallel);
  const acceptance = f.store.claim({})!;
  assert.deepEqual(acceptance.task.reviewOf, [parallel.task.id]);
  const saved = f.store.db
    .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
    .get(original.task.id, original.task.attempt) as { value: string };
  assert.deepStrictEqual(JSON.parse(saved.value), original.input);
  assert.deepEqual(original.input.project!.proposals, []);
  const current = f.store
    .snapshot()
    .tasks.find((candidate) => candidate.id === original.task.id)!;
  assert.equal(current.status, "accepted");
  assert.equal(current.acceptance, null);
  assert.ok(
    !f.store
      .snapshot()
      .tasks.some((candidate) => candidate.reviewOf.includes(original.task.id)),
  );
  assert.deepEqual(
    acceptance.input.reviewEvidence!.targets.map((target) => target.taskId),
    [parallel.task.id],
  );
});

test("Autorenabnahme behält vollständige eigene Revisionen und kann deren explizite Inhaltsübernahme entscheiden", (t) => {
  const f = fixture(t);
  const author = claimCardAuthor(f, "s1");
  finishCardAuthor(f, author);
  const acceptance = f.store.claim({})!;
  assert.deepEqual(acceptance.task.reviewOf, [author.task.id]);
  const proposed = acceptance.input.project!.proposals;
  assert.equal(proposed.length, 1);
  assert.equal(proposed[0]!.artifactId, "card:s1");
  assert.equal(proposed[0]!.content.kind, "card");
  assert.ok(
    acceptance.input.setOverview
      .find((card) => card.id === "card:s1")!
      .title.includes("Geänderte Karte"),
  );
  acceptClaim(f, acceptance);
  assert.equal(
    f.store
      .snapshot()
      .tasks.find((candidate) => candidate.id === author.task.id)!.status,
    "accepted",
  );
  assert.ok(
    f.store
      .workflow()!
      .pendingDecisions.some(
        (decision) =>
          decision.revisionId === proposed[0]!.id &&
          decision.decision === "commit",
      ),
  );
});

test("Direkte Fachprüfung bewahrt die geprüfte Alternative und erhält keine Metaabnahme für fremde spätere Vorschläge", (t) => {
  const f = fixture(t);
  const author = claimCardAuthor(f, "s1");
  finishCardAuthor(f, author);
  acceptClaim(f, f.store.claim({})!);
  const reviewedTask = f.enqueue(
    "rules-editor",
    ["card:s1"],
    "Prüfe diese aktuelle Alternative.",
    [author.task.id],
  );
  const reviewed = f.store.claim({})!;
  assert.equal(reviewed.task.id, reviewedTask.id);
  assert.equal(reviewed.input.project!.proposals.length, 1);
  const parallel = claimCardAuthor(f, "s2");
  f.finish(reviewed);
  finishCardAuthor(f, parallel);
  const acceptance = f.store.claim({})!;
  assert.deepEqual(acceptance.task.reviewOf, [parallel.task.id]);
  const saved = f.store.db
    .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
    .get(reviewed.task.id, reviewed.task.attempt) as { value: string };
  assert.deepStrictEqual(JSON.parse(saved.value), reviewed.input);
  assert.ok(
    !reviewed.input.project!.proposals.some(
      (revision) => revision.artifactId === "card:s2",
    ),
  );
  const current = f.store
    .snapshot()
    .tasks.find((candidate) => candidate.id === reviewed.task.id)!;
  assert.equal(current.status, "accepted");
  assert.equal(current.acceptance, null);
  assert.ok(
    !f.store
      .snapshot()
      .tasks.some((candidate) => candidate.reviewOf.includes(reviewed.task.id)),
  );
});

for (const bindingCase of [
  "original",
  "slot_binding_drift",
  "slot_binding_empty",
  "slot_binding_missing",
  "revision_binding_drift",
  "later_unreviewed_rules",
] as const) {
  test(`Direkte Kartenfachprüfung bindet ihre ursprüngliche Karten- und Regelfassung (${bindingCase})`, (t) => {
    const f = fixture(t);
    const author = f.store.transaction((state) =>
      f.store.enqueue(state, {
        roleId: "coordinator",
        cardId: null,
        objective:
          "Entwirf den ausdrücklich gebundenen gemeinsamen Regelvertrag.",
        workflow: f.store.workflowTask(f.store.workflow()!, "structure", [
          "set-rules",
        ]),
      }),
    );
    const source = f.store.claim({})!;
    assert.equal(source.task.id, author.id);
    const value = output();
    value.result.proposal = {
      title: "Gemeinsamer Regelentwurf",
      rationale: "Versionierter gemeinsamer Tatbestand.",
      body: JSON.stringify({
        kind: "set_artifact_batch",
        artifacts: [
          {
            predecessorRevisionId: null,
            content: {
              kind: "set_rules",
              texts: {
                de: {
                  title: "Gemeinsame Regeln",
                  subtitle: null,
                  rulesText:
                    "Wartung ist ein ausdrücklich definierter Zustand.",
                },
                en: {
                  title: "Shared rules",
                  subtitle: null,
                  rulesText: "Maintenance is an expressly defined state.",
                },
              },
              designNotes:
                "Dieser gemeinsame Regelentwurf ist Teil der Fachprüfgrundlage.",
            },
          },
        ],
      }),
    };
    f.finish(source, value);
    acceptClaim(f, f.store.claim({})!);
    f.enqueue(
      "rules-editor",
      ["card:s1"],
      "Prüfe diese Karte unter dem vorgelegten gemeinsamen Regelvertrag.",
    );
    const reviewed = f.store.claim({})!;
    const rules = reviewed.input.project!.proposals.find(
      (revision) => revision.content.kind === "set_rules",
    )!;
    assert.ok(rules);
    let newerRulesId: string | null = null;
    if (bindingCase === "later_unreviewed_rules") {
      const later = f.store.transaction((state) =>
        f.store.enqueue(state, {
          roleId: "coordinator",
          cardId: null,
          objective:
            "Verfasse einen separat zu prüfenden neueren Vertragsentwurf.",
          workflow: f.store.workflowTask(f.store.workflow()!, "structure", [
            "set-rules",
          ]),
        }),
      );
      const laterClaim = f.store.claim({})!;
      assert.equal(laterClaim.task.id, later.id);
      const newer = structuredClone(value);
      const envelope = JSON.parse(newer.result.proposal!.body);
      envelope.artifacts[0].content.texts.de.rulesText =
        "Dies ist ein anderer, im älteren Kartenreview nicht geprüfter Vertragsentwurf.";
      envelope.artifacts[0].content.texts.en.rulesText =
        "This is a different rules draft not examined in the older card review.";
      newer.result.proposal!.body = JSON.stringify(envelope);
      f.finish(laterClaim, newer);
      newerRulesId = f.store
        .snapshot()
        .tasks.find((task) => task.id === later.id)!.workflow!
        .proposedRevisionIds[0]!;
      assert.notEqual(newerRulesId, rules.id);
    }
    if (
      bindingCase.startsWith("slot_binding_") ||
      bindingCase === "revision_binding_drift"
    ) {
      f.store.transaction((state) => {
        const meta = state.tasks.find(
          (task) => task.id === reviewed.task.id,
        )!.workflow!;
        if (bindingCase === "revision_binding_drift")
          meta.reviewedRevisionHashes = [];
        else if (bindingCase === "slot_binding_empty")
          meta.reviewedSlotHashes = {};
        else if (bindingCase === "slot_binding_missing")
          (meta as unknown as Record<string, unknown>).reviewedSlotHashes =
            undefined;
        else
          meta.reviewedSlotHashes["card:s1"] = hash(
            "Geänderte ursprüngliche Slotbindung",
          );
      });
      assert.throws(() => f.finish(reviewed), {
        code: "PROJECT_SUBMISSION_REVIEW_BINDING_CHANGED",
      });
      assert.equal(
        f.store.snapshot().tasks.find((task) => task.id === reviewed.task.id)!
          .status,
        "running",
      );
      return;
    }
    f.finish(reviewed);
    const current = f.store
      .snapshot()
      .tasks.find((task) => task.id === reviewed.task.id)!;
    assert.equal(current.status, "accepted");
    assert.equal(current.acceptance, null);
    assert.ok(
      reviewed.input.project!.proposals.some(
        (revision) => revision.id === rules.id,
      ),
    );
    assert.ok(
      !newerRulesId ||
        !reviewed.input.project!.proposals.some(
          (revision) => revision.id === newerRulesId,
        ),
    );
    const saved = f.store.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
      .get(reviewed.task.id, reviewed.task.attempt) as { value: string };
    assert.deepStrictEqual(JSON.parse(saved.value), reviewed.input);
    assert.ok(
      !f.store
        .snapshot()
        .tasks.some((task) => task.reviewOf.includes(reviewed.task.id)),
    );
  });
}

for (const drift of ["target_scope", "original_input"] as const) {
  test(`Direkte Fachprüfung weist einen veränderten Originalauftrag vor Übernahme zurück (${drift})`, (t) => {
    const f = fixture(t);
    const task = f.enqueue(
      "rules-editor",
      [],
      "Prüfe den gebundenen Gesamtbestand.",
    );
    const claim = f.store.claim({})!;
    assert.equal(claim.task.id, task.id);
    if (drift === "target_scope")
      f.store.transaction((state) => {
        state.tasks.find(
          (candidate) => candidate.id === task.id,
        )!.workflow!.targetIds = ["card:s1"];
      });
    else {
      const changed = structuredClone(claim.input);
      changed.project!.issues.push({
        id: "injected",
        roleId: "rules-editor",
        taskId: task.id,
        targets: [],
        severity: "major",
        message: "Veränderte gespeicherte Originalquelle.",
        open: true,
      } as never);
      f.store.db
        .prepare("UPDATE inputs SET value=? WHERE taskId=? AND attempt=?")
        .run(JSON.stringify(changed), task.id, claim.task.attempt);
    }
    assert.throws(() => f.finish(claim), {
      code: "PROJECT_SUBMISSION_CLAIM_CHANGED",
    });
    const unchanged = f.store
      .snapshot()
      .tasks.find((candidate) => candidate.id === task.id)!;
    assert.equal(unchanged.status, "running");
    assert.equal(unchanged.acceptance, null);
    assert.equal(unchanged.submissionRejections, 0);
  });
}

test("Echte Storeclaims erhalten getrennten gemeinsamen Index, vollständige Zieltypfacts und belegte Auswahl", (t) => {
  const f = fixture(t);
  f.enqueue();
  const claim = f.store.claim({})!;
  assert.equal(claim.input.referenceCardSelection.status, "selected");
  const metadata = claim.input.referenceCardSelection;
  assert.equal(metadata.status, "selected");
  if (metadata.status !== "selected") throw new Error("Auswahlstatus fehlt.");
  assert.deepEqual(metadata.coverage.types, [
    { side: "corp", cardType: "ice", total: 2, selected: 2, complete: true },
  ]);
  assert.deepEqual(
    claim.input.referenceCardFacts!.map((card) => card.title).sort(),
    ["Old ICE A", "Old ICE B", "Old Program", "Old Resource", "Old Upgrade"],
  );
  assert.equal(claim.input.referenceCardIndex!.index.rows.length, 7);
  assert.equal(
    JSON.stringify(claim.input.referenceCardIndex).includes(
      "An exact old printed rule.",
    ),
    false,
  );
  assert.ok(
    metadata.criteria.literalTitleMatches.some(
      (match) =>
        match.title === "Old Upgrade" &&
        match.sourceIndices.some((index) =>
          metadata.criteria.textSources[index]!.startsWith("inspirationCards:"),
        ),
    ),
  );
  assert.equal(Object.hasOwn(metadata, "cards"), false);
  assert.equal(Object.hasOwn(metadata, "index"), false);
});

test("Setregel-Review bindet Dokument und gedruckte Vergleiche ohne einen Kartenslot zu erfinden", (t) => {
  const f = fixture(t);
  f.store.transaction(() => {
    const project = f.store.projects.getProject(f.projectId);
    const revision = f.store.projects.proposeArtifact(f.projectId, {
      expectedSetRevision: project.setRevision,
      predecessorRevisionId: null,
      author: actor("coordinator"),
      content: {
        kind: "set_rules",
        texts: {
          de: {
            title: "Gemeinsame Regeln",
            subtitle: null,
            rulesText: "Prüfe den Regelanschluss an Old Event.",
          },
          en: {
            title: "Shared rules",
            subtitle: null,
            rulesText: "Check the rules interaction with Old Event.",
          },
        },
        designNotes: "Versionierter gemeinsamer Entwurf ohne Kartentyp.",
      },
    });
    f.store.projects.applyDesignDecisions(f.projectId, project.setRevision, [
      {
        kind: "design_revision_commit",
        revisionId: revision.id,
        revisionHash: revision.hash,
        authorInputHash: revision.author.inputHash,
        reviewer: actor("review-acceptance"),
        decision: "commit",
        reason: "Unabhängig gebundener isolierter Regelentwurf.",
      },
    ]);
  });
  f.enqueue(
    "rules-editor",
    ["set-rules"],
    "Prüfe ausschließlich den gemeinsamen Regelvertrag.",
  );
  const claim = f.store.claim({})!;
  assert.ok(claim);
  assert.equal(claim.input.card, null);
  assert.ok(
    claim.input.project!.artifacts.some(
      (entry) => entry.artifactId === "set-rules",
    ),
  );
  const selection = claim.input.referenceCardSelection;
  assert.equal(selection.status, "selected");
  if (selection.status !== "selected") throw Error("Keine gebundene Auswahl");
  assert.deepEqual(selection.coverage.types, []);
  assert.deepEqual(
    claim.input.referenceCardFacts!.map((card) => card.title).sort(),
    ["Old Event", "Old Program", "Old Resource", "Old Upgrade"],
  );
  assert.deepEqual(
    claim.input.project!.macroEvidence,
    f.store.workflow()!.macroEvidence,
  );
});

test("Setgerüst-Aufträge behalten Makrogrundlage und die benannten aktuellen Setvergleiche", (t) => {
  const f = fixture(t);
  f.enqueue(
    "coordinator",
    ["set-skeleton"],
    "Prüfe den gesamten Gerüstzusammenhang.",
  );
  const claim = f.store.claim({})!;
  assert.ok(claim);
  assert.equal(claim.input.card, null);
  assert.deepEqual(
    claim.input.project!.macroEvidence,
    f.store.workflow()!.macroEvidence,
  );
  assert.equal(claim.input.referenceCardSelection.status, "selected");
  if (claim.input.referenceCardSelection.status !== "selected")
    throw Error("Keine gebundene Auswahl");
  assert.deepEqual(claim.input.referenceCardSelection.coverage.types, []);
  assert.deepEqual(
    claim.input.referenceCardFacts!.map((card) => card.title).sort(),
    ["Old Program", "Old Resource", "Old Upgrade"],
  );
});

test("Namensprüfung erhält vollständige Kartennamen über die vorhandenen Revisionsquellen", (t) => {
  const f = fixture(t);
  f.enqueue(
    "naming-editor",
    ["card:s1"],
    "Prüfe die gebundenen deutschen und englischen Namen.",
  );
  const claim = f.store.claim({})!;
  const titles = claim.input.titles as {
    projectCandidates: { fields: string[]; kind: string; precedence: string };
    candidates: { field: string };
  };
  assert.deepEqual(titles.projectCandidates, {
    fields: ["project.artifacts", "project.proposals"],
    kind: "card",
    precedence: "proposal_per_artifactId",
  });
  assert.deepEqual(titles.candidates, { field: "setOverview" });
  const names = [
    ...claim.input.project!.artifacts,
    ...claim.input.project!.proposals,
  ]
    .filter((revision) => revision.content.kind === "card")
    .map((revision) =>
      revision.content.kind === "card" ? revision.content.texts : null,
    );
  assert.equal(names.length, 3);
  assert.equal(names[0]!.de.subtitle, null);
  assert.ok(names.every((text) => text!.de.title && text!.en.title));
});

test("Ohne explizite Corpusoption bleiben fehlende gedruckte Altset-Belege im tatsächlichen Input sichtbar", (t) => {
  const f = fixture(t, false);
  f.enqueue();
  const claim = f.store.claim({})!;
  assert.equal(claim.input.referenceCardIndex, null);
  assert.equal(claim.input.referenceCardFacts, null);
  assert.equal(claim.input.referenceCardSelection.status, "not_configured");
});

test("Globale Jobs erfinden keine Zieltypen und berücksichtigen tatsächliche Karten-/Deck-/Abhängigkeitsnamen", (t) => {
  const f = fixture(t);
  f.enqueue("coordinator", [], "Beurteile Old Event im globalen Kontext.");
  const claim = f.store.claim({})!;
  assert.equal(claim.input.referenceCardSelection.status, "selected");
  if (claim.input.referenceCardSelection.status !== "selected")
    throw new Error("Auswahlstatus fehlt.");
  assert.deepEqual(claim.input.referenceCardSelection.coverage.types, []);
  assert.deepEqual(
    claim.input.referenceCardFacts!.map((card) => card.title).sort(),
    ["Old Event", "Old Program", "Old Resource", "Old Upgrade"],
  );
});

test("Vorgelegte Fassungen, Vorgänger und Feedback liefern neue konkrete Fremdtypvergleiche vor der Übernahme", (t) => {
  const f = fixture(t);
  const task = f.enqueue();
  f.store.transaction((state) => {
    const workflow = f.store.workflow()!;
    const project = f.store.projects.getProject(f.projectId);
    const parent = f.store.projects.getArtifactRevision(
      project.artifactHeads["card:s1"]!,
    );
    assert.equal(parent.content.kind, "card");
    const predecessor = structuredClone(parent.content);
    if (predecessor.kind !== "card") throw new Error("Karte fehlt.");
    predecessor.designNotes = "Alter Vergleich Old Agenda.";
    const previous = f.store.projects.proposeArtifact(f.projectId, {
      expectedSetRevision: project.setRevision,
      predecessorRevisionId: parent.id,
      author: actor("designer-world"),
      content: predecessor,
    });
    const proposal = structuredClone(parent.content);
    if (proposal.kind !== "card") throw new Error("Karte fehlt.");
    proposal.designNotes = "Neu ausdrücklich mit Old Event vergleichen.";
    const next = f.store.projects.proposeArtifact(f.projectId, {
      expectedSetRevision: project.setRevision,
      predecessorRevisionId: parent.id,
      author: actor("designer-world"),
      content: proposal,
    });
    const source = f.store.enqueue(state, {
      roleId: "designer-world",
      cardId: "card:s1",
      objective: "Bereits vorgelegter Entwurf.",
      workflow: f.store.workflowTask(workflow, "design", ["card:s1"]),
    });
    source.status = "accepted";
    source.workflow!.proposedRevisionIds = [next.id];
    const current = state.tasks.find((current) => current.id === task.id)!;
    current.workflow!.predecessorRevisionIds = [previous.id];
    current.reviewFeedback =
      "Beziehe Old Program ausdrücklich in die Überarbeitung ein.";
  });
  const claim = f.store.claim({})!;
  assert.equal(claim.task.id, task.id);
  const titles = claim.input.referenceCardFacts!.map((card) => card.title);
  assert.ok(titles.includes("Old Agenda"));
  assert.ok(titles.includes("Old Event"));
  assert.ok(titles.includes("Old Program"));
  if (claim.input.referenceCardSelection.status !== "selected")
    throw new Error("Auswahl fehlt.");
  assert.ok(
    resolveReferenceMetadata(
      claim.input.referenceCardSelection,
      claim.input.referenceCardFacts!,
    ).criteria.literalTitleMatches.some(
      (match) =>
        match.title === "Old Event" &&
        match.labels.some((label) => label.startsWith("project.proposals:")),
    ),
  );
  assert.ok(
    resolveReferenceMetadata(
      claim.input.referenceCardSelection,
      claim.input.referenceCardFacts!,
    ).criteria.literalTitleMatches.some(
      (match) =>
        match.title === "Old Agenda" &&
        match.labels.some((label) => label.startsWith("project.predecessors:")),
    ),
  );
});

test("Autorenabnahme rekonstruiert exakte ursprüngliche Faktenpakete und Inspirationskörper; gleiche Factarrays liegen nur einmal vor", (t) => {
  const f = fixture(t);
  const first = claimCardAuthor(f, "s1", "designer-world");
  const second = claimCardAuthor(f, "s1", "designer-systems");
  finishCardAuthor(f, first);
  finishCardAuthor(f, second);
  const review = f.store.claim({})!;
  assert.equal(review.task.roleId, "review-acceptance");
  assert.equal(review.input.referenceCardFacts, null);
  assert.equal(
    review.input.referenceCardSelection.status,
    "original_review_evidence",
  );
  assert.deepEqual(
    first.input.referenceCardFacts,
    second.input.referenceCardFacts,
  );
  const targets = review.input.reviewEvidence!.targets;
  const refs = targets.map((target) => target.sources.referenceCardFacts!);
  assert.ok(refs.every((ref) => ref.kind === "table"));
  if (refs[0]!.kind !== "table" || refs[1]!.kind !== "table")
    throw new Error("Factreferenz fehlt.");
  assert.equal(refs[0]!.hash, refs[1]!.hash);
  const exactFacts = JSON.stringify(first.input.referenceCardFacts);
  const table = review.input.reviewEvidence!.objects[refs[0]!.hash] as {
    arrayHash: string;
    rows: unknown[][];
  };
  assert.equal(table.arrayHash, hash(exactFacts));
  assert.equal(table.rows.length, first.input.referenceCardFacts!.length);
  assert.ok(
    Buffer.byteLength(JSON.stringify(table)) < Buffer.byteLength(exactFacts),
  );
  assert.equal(
    Object.values(review.input.reviewEvidence!.objects).filter(
      (value) =>
        (value as { arrayHash?: string })?.arrayHash === hash(exactFacts),
    ).length,
    1,
  );
  assert.ok(
    targets.every(
      (target) => target.sources.referenceCardIndex!.kind === "current_input",
    ),
  );
  assert.ok(
    targets.every(
      (target) => target.sources.inspirationCards!.kind === "current_input",
    ),
  );
  for (const original of [first, second]) {
    const restored = resolveReviewEvidence(
      review.input as unknown as Record<string, unknown>,
      review.input.reviewEvidence!,
      original.task.id,
    );
    assert.deepEqual(
      restored.referenceCardIndex,
      original.input.referenceCardIndex,
    );
    assert.deepEqual(
      restored.referenceCardFacts,
      original.input.referenceCardFacts,
    );
    assert.deepEqual(
      restored.referenceCardSelection,
      original.input.referenceCardSelection,
    );
    assert.deepEqual(
      restored.inspirationCards,
      original.input.inspirationCards,
    );
    for (const source of f.bundle.cards)
      assert.ok(
        (restored.inspirationCards as AgentInput["inspirationCards"])!.some(
          (card) =>
            card.id === source.id &&
            card.body === source.body &&
            card.hash === source.hash,
        ),
      );
  }
});

test("Corpus aus anderer Manifest-/Titelbindung wird vor einer Arbeitssitzung strukturiert abgewiesen", (t) => {
  const f = fixture(t);
  const drift = structuredClone(f.bundle);
  drift.manifest[0]!.hash = hash("andere Datei");
  assert.throws(
    () =>
      new StudioStore(path.join(f.directory, "wrong.sqlite"), drift, roles, {
        cardReferences: f.corpus,
      }),
    { code: "REFERENCE_CARDS_BINDING_MISMATCH" },
  );
});

test("Ein unbekanntes Workflowziel kann keinen Typ aus dem Freitext erraten und bleibt vor dem SDKaufruf sichtbar blockiert", (t) => {
  const f = fixture(t);
  const task = f.enqueue(
    "rules-editor",
    ["card:s1"],
    "ICE im Freitext ist keine Slotbindung.",
  );
  f.store.transaction((state) => {
    state.tasks.find((current) => current.id === task.id)!.workflow!.targetIds =
      ["card:missing"];
  });
  assert.equal(f.store.claim({}), null);
  const current = f.store
    .snapshot()
    .tasks.find((current) => current.id === task.id)!;
  assert.equal(current.error!.code, "REFERENCE_CARDS_SLOT_UNBOUND");
  assert.equal(current.startedAt, null);
  assert.equal(current.attempt, 0);
  assert.equal(f.store.snapshot().setProject!.status, "attention");
});

test("Ausdrücklich benannte Vergleiche aus gebundenen Abhängigkeitsergebnissen ergänzen Fremdtypfacts", (t) => {
  const f = fixture(t);
  const prerequisite = f.enqueue(
    "coordinator",
    [],
    "Prüfe die Altsetgrundlage Old Agenda.",
  );
  const dependent = f.enqueue(
    "rules-editor",
    ["card:s1"],
    "Verwende die konkrete Vorprüfung.",
    [prerequisite.id],
  );
  const first = f.store.claim({})!;
  assert.equal(first.task.id, prerequisite.id);
  const value = output();
  value.result.summary =
    "Old Event ist zusätzlich eine ausdrücklich benötigte Vergleichskarte.";
  f.finish(first, value);
  const review = f.store.claim({})!;
  assert.equal(review.task.roleId, "review-acceptance");
  const accepted = output();
  accepted.result.reviewDecisions = [
    {
      taskId: first.task.id,
      inputHash: first.task.inputHash,
      decision: "accept",
      reason: "Konkrete Quellenprüfung ist vollständig und prüfbar.",
    },
  ];
  f.finish(review, accepted);
  const next = f.store.claim({})!;
  assert.equal(next.task.id, dependent.id);
  const titles = next.input.referenceCardFacts!.map((card) => card.title);
  assert.ok(titles.includes("Old Event"));
  assert.ok(titles.includes("Old Agenda"));
  if (next.input.referenceCardSelection.status !== "selected")
    throw new Error("Auswahl fehlt.");
  assert.ok(
    resolveReferenceMetadata(
      next.input.referenceCardSelection,
      next.input.referenceCardFacts!,
    ).criteria.literalTitleMatches.some(
      (match) =>
        match.title === "Old Event" &&
        match.labels.includes("dependencies[0].result.summary"),
    ),
  );
});
