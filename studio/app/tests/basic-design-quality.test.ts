import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { StudioStore } from "../src/store.ts";
import {
  failedTestNames,
  ProductionMergeConflict,
  ProductionCheckFailure,
} from "../src/production-checks.ts";
import { StudioController } from "../src/controller.ts";
import {
  WorkerFailure,
  resultSchemaForInput,
  type AgentInput,
  type WorkerOutput,
} from "../src/adapter.ts";
import type { Command, Role, WorkerResult } from "../src/contracts.ts";
import {
  MAX_BASIC_DESIGN_BODY_CHARACTERS,
  MAX_PROPOSAL_BODY_CHARACTERS,
} from "../src/contracts.ts";
import {
  basicDesignRoles,
  basicSketches,
  type BasicSketch,
} from "../src/basic-design.ts";
import type { SetArtifactContent } from "../src/set-project.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioError, validateResult } from "../src/validation.ts";
import {
  loadCardReferences,
  selectCardReferences,
} from "../src/reference-cards.ts";

const repository = fileURLToPath(new URL("../../..", import.meta.url));
const roles: Role[] = [
  ...basicDesignRoles,
  "coordinator",
  "rules-editor",
  "naming-editor",
  "art-director",
  "implementation",
  "balance-reviewer",
  "set-reviewer",
  "review-acceptance",
].map((id) => ({
  id,
  name: id,
  description: id,
  instructions: "LEGACY: sofort fertige DE/EN-Karten und alle Reviews liefern.",
  skillPath: "fixture",
  revision: hash(id),
  executable: true,
}));
type Claim = NonNullable<ReturnType<StudioStore["claim"]>>;
function fixture(
  t: TestContext,
  withReferences = false,
  production = false,
  pool = false,
) {
  const directory = mkdtempSync(path.join(tmpdir(), "netgrid-basic-design-"));
  const source: SourceBundle = {
    repository,
    framework: "LEGACY: Vollentwurf",
    setBrief: {
      title: "Maintenance Window",
      body: "ALTER MW-BRIEF",
      hash: hash("old-brief"),
      sourcePath: "brief.md",
    },
    titles: [],
    cards: [],
    authoringSources: [
      {
        group: "rules",
        sourcePath: "docs/architecture/card-rules/fixture-mechanic.md",
        body: "AKTUELLE MECHANIK: Überlastung schaltet ab; Verschleiß senkt Stärke.",
        hash: hash("fixture-mechanic"),
      },
    ],
    manifest: [],
  };
  if (withReferences) {
    source.repository = path.join(directory, "source");
    const catalog = path.join(
      source.repository,
      "docs/architecture/card-rules/card-authoring-sources.json",
    );
    mkdirSync(path.dirname(catalog), { recursive: true });
    copyFileSync(
      path.join(
        repository,
        "docs/architecture/card-rules/card-authoring-sources.json",
      ),
      catalog,
    );
    const references = [
      { title: "Reference Upgrade", side: "corp", cardType: "upgrade" },
      { title: "Other Upgrade", side: "corp", cardType: "upgrade" },
      { title: "Reference Operation", side: "corp", cardType: "operation" },
      { title: "Reference Resource", side: "runner", cardType: "resource" },
      { title: "Reference Program", side: "runner", cardType: "program" },
      { title: "Literal Named ICE", side: "corp", cardType: "ice" },
    ];
    for (const [index, card] of references.entries()) {
      const sourcePath = `packages/cards/src/specs/originalset-v1/reference-${index + 1}.card-spec.ts`;
      const body = `
import { cardDefinitionId, type CardSpec } from "../../index";
throw new Error("REFERENCE FIXTURE MUST NOT EXECUTE");
export const cardSpec = {
  schemaVersion:"card-spec-v1",
  identity:{cardDefinitionId:cardDefinitionId(${index + 1}),title:${JSON.stringify(card.title)},side:${JSON.stringify(card.side)},cardType:${JSON.stringify(card.cardType)}},
  text:{schemaVersion:"canonical-card-text-v1",rulesText:"Gain 2 credits.",subtitle:"Printed subtitle",flavorText:"Printed reference flavor.",reminderText:"Printed reminder."},
  rules:{schemaVersion:"card-rules-v1",references:[{source:"card_text",reference:"reference-${index + 1}"}]},
  engine:{schemaVersion:"card-mechanical-spec-v1",characteristics:{faction:"neutral",subtypes:[],numeric:{installCost:2,memoryCost:1,rezCost:2,trashCost:3,advancementRequirement:null,agendaPoints:null},playCost:{kind:"fixed",credits:2},strength:{kind:"fixed",value:2}},unique:{kind:"not_unique"}},
  printings:[{schemaVersion:"printing-spec-v1",printingId:"reference-${index + 1}",setId:"originalset-v1",collectorNumber:"${index + 1}",rarity:"common"}],
  publication:{schemaVersion:"card-publication-v1",status:"active"}
} satisfies CardSpec;
`;
      const file = path.join(source.repository, sourcePath);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, body, "utf8");
      source.titles.push({ title: card.title, sourcePath });
      source.manifest.push({ path: sourcePath, hash: hash(body) });
    }
    const indexPath = path.join(
      source.repository,
      "packages/cards/src/generated/card-spec-import-index.ts",
    );
    mkdirSync(path.dirname(indexPath), { recursive: true });
    writeFileSync(
      indexPath,
      `export const GENERATED_CARD_SPEC_SOURCE_REFS = ${JSON.stringify(
        source.manifest.map((file, index) => ({
          cardDefinitionId: index + 1,
          sourcePath: file.path,
        })),
      )} as const;`,
    );
  }
  const stores: StudioStore[] = [];
  const open = (
    runtimeRevision = "basic-test",
    roleSet = roles,
    boundSource = source,
  ) => {
    const store = new StudioStore(
      path.join(directory, "studio.sqlite"),
      boundSource,
      roleSet,
      {
        runtimeRevision,
        ...(production
          ? {
              production: {
                runtimeRepository: repository,
                workspaceRoot: path.join(directory, "production"),
                ...(pool
                  ? { sharedWorkspace: true as const, workerRoot: directory }
                  : {}),
              },
            }
          : {}),
        ...(withReferences
          ? { cardReferences: loadCardReferences(source) }
          : {}),
        designDefaults: {
          body: "Attraktive Karten mit begründeten Stärken und Schwächen.",
          hash: hash("defaults"),
          sourcePath: "defaults.md",
        },
      },
    );
    stores.push(store);
    return store;
  };
  t.after(() => {
    for (const store of stores) if (!store.closed) store.close();
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
    rmSync(directory, { recursive: true });
  });
  return { store: open(), open };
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
function newSet(
  store: StudioStore,
  seeds = ["Ein starkes Upgrade", "Eine einfache Runnerressource"],
) {
  command(store, "start_basic_design", {
    newSet: {
      title: "Eigenes neues Set",
      brief: "NEUER SETBRIEF: offensiver Aufbau mit Gegenmöglichkeiten.",
      seeds,
    },
    directives: "Starke Karten ausdrücklich zulassen. Erst grob entwerfen.",
  });
}
function result(body: unknown): WorkerResult {
  return {
    summary: "Konkrete begrenzte Designleistung mit offenen Fragen.",
    verdict: "pass",
    findings: [],
    proposal: {
      title: "Arbeitsstand",
      body: JSON.stringify(body),
      rationale: "Begründete eigene Designentscheidung.",
    },
    nextStep: "Im beauftragten Zyklus weiterarbeiten.",
    reviewDecisions: [],
    localizations: null,
  };
}
function fullCard(sketch: BasicSketch): SetArtifactContent {
  return {
    kind: "card",
    slotId: sketch.targetId.slice(5),
    side: sketch.side,
    cardType: sketch.cardType,
    characteristics: {
      installCost: sketch.side === "runner" ? 2 : null,
      rezCost: sketch.cardType === "upgrade" ? 2 : null,
      playCost: sketch.cardType === "operation" ? 2 : null,
      trashCost: sketch.cardType === "upgrade" ? 3 : null,
      memoryCost: null,
      advancementRequirement: null,
      agendaPoints: null,
      strength: null,
      subtypes: sketch.subtypeDesign?.ids ?? [],
      unique: false,
    },
    texts: {
      de: {
        title: sketch.workingTitle,
        subtitle: null,
        rulesText: "Erhalte 2 Credits.",
      },
      en: {
        title: `Working ${sketch.workingTitle}`,
        subtitle: null,
        rulesText: "Gain 2 credits.",
      },
    },
    designNotes:
      "Genaue Textfassung des freigegebenen Konzepts; keine ausgeführten Partien.",
  };
}
function output(
  input: AgentInput,
  next: "iterate" | "ready_for_human" = "ready_for_human",
): WorkerOutput {
  const basic = input.basicDesign!;
  const cards: BasicSketch[] = basic.scope.targets
    .filter((target) => basic.targetIds.includes(target.id))
    .map((target, index) => ({
      targetId: target.id,
      side: target.side ?? (index === 0 ? "corp" : "runner"),
      cardType: target.cardType ?? (index === 0 ? "upgrade" : "resource"),
      workingTitle: `Arbeitskarte ${index + 1}`,
      ...(target.cardType === "agenda"
        ? {
            subtypeDesign: {
              ids: [],
              rationale: "Der Auftrag bleibt bewusst ohne Subtyp.",
              interactions:
                "Der Gray-Ops-Rabatt würde die 3/1-Agenda in einem Zug wertbar machen.",
            },
          }
        : {}),
      effect: `Attraktive eigene Wirkung in Iteration ${basic.iteration}.`,
      workingValues: "Arbeitskosten ungefähr 2 Credits.",
      function: "Ermöglicht einen eigenen Aufbauweg.",
      strengths: "Starker Ertrag bei Vorbereitung.",
      weaknesses: "Benötigt Zeit und ein angreifbares Ziel.",
    }));
  let body: unknown;
  if (basic.stage === "perspective")
    body = {
      kind: "basic_design_perspective",
      summary: `Eigene Sicht ${input.role}.`,
      cards,
    };
  else if (basic.stage === "integration")
    body = {
      kind: "basic_design_integration",
      summary:
        "Brauchbarer starker Entwurf mit beantwortbaren Schwächen und einer offenen Testfrage.",
      cards,
      next,
      directives:
        next === "iterate"
          ? "Den offensiven Einsatz noch klarer ausarbeiten; nicht automatisch abschwächen."
          : "",
    };
  else if (basic.stage === "elaboration")
    body = {
      kind: "basic_design_elaboration",
      approvedDraftHash: basic.approvedDraft!.hash,
      approvalHash: basic.approval?.decisionHash,
      outcome: "complete",
      reason: "Exakte Texte bewahren die freigegebene Wirkung.",
      cards: basic
        .approvedDraft!.cards.filter((card) =>
          basic.targetIds.includes(card.targetId),
        )
        .map(fullCard),
      ...(basic.newSlotTargets?.length
        ? {
            newSlots: basic
              .approvedDraft!.cards.filter((card) =>
                basic.newSlotTargets!.includes(card.targetId),
              )
              .map((card) => ({
                id: card.targetId.slice("card:".length),
                state: "active",
                side: card.side,
                cardType: card.cardType,
                rarity: "common",
                function: card.function,
                complexityTarget: "Einfacher Testentwurf",
                deckIdeas: ["Aufbau"],
              })),
          }
        : {}),
    };
  else if (basic.stage === "production")
    body = {
      kind: "basic_design_production",
      approvedDraftHash: basic.approvedDraft!.hash,
      approvalHash: basic.approval!.decisionHash,
      stage: basic.production!.stage,
      outcome: "complete",
      reason:
        "Explizite Zustandsfixture; keine tatsächliche Produktion durch diesen Test.",
      files: ["fixture.ts"],
      checks: [{ args: ["test:fixture"] }],
    };
  else
    body = {
      kind: "basic_design_specialist",
      approvedDraftHash: basic.approvedDraft!.hash,
      approvalHash: basic.approval?.decisionHash,
      outcome: "complete",
      reason:
        "Konkrete Texte entsprechen dem freigegebenen Konzept; keine mechanische Änderung.",
    };
  return {
    result: result(body),
    usage: { input: 10, cached: 2, output: 5 },
    ...(basic.stage === "production"
      ? {
          productionEvidence: {
            stage: basic.production!.stage,
            artifactHash: basic.production!.artifact.hash,
            approvalHash: basic.approval!.decisionHash!,
            files: ["fixture.ts"],
          },
        }
      : {}),
  };
}
function claim(store: StudioStore): Claim {
  const selected = store.claim({ fixture: "basic" });
  assert.ok(selected, JSON.stringify(store.snapshot().run));
  return selected;
}
function finish(
  store: StudioStore,
  selected: Claim,
  value = output(selected.input),
) {
  store.updateWorker(
    selected.task.id,
    selected.task.attemptToken!,
    "session",
    randomUUID(),
  );
  store.finish(selected.task.id, selected.task.attemptToken!, value);
}
function drain(store: StudioStore) {
  for (let count = 0; count < 100; count++) {
    store.advanceProject();
    if (
      ["awaiting_approval", "elaborated", "implemented"].includes(
        store.basicDesign()!.status,
      )
    )
      return;
    const selected = claim(store);
    finish(store, selected);
  }
  assert.fail("Basiszyklus hat keinen begrenzten Checkpoint erreicht.");
}
function approve(store: StudioStore) {
  const session = store.basicDesign()!;
  command(store, "approve_basic_design", {
    sessionId: session.id,
    draftHash: session.latestDraft!.hash,
    targetIds: session.scope.targetIds,
  });
}

test("Gebundene Sammelfreigabe toleriert fremde Revisionen und verwirft geänderte Auswahl, Fassung oder Zuständigkeit", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  const order = store.snapshot().basicDesignOrders[0]!;
  const payload = {
    sessionId: order.id,
    expectedOrderHash: order.controlHash,
    draftHash: order.latestDraft!.hash,
    targetIds: order.scope.targetIds,
  };
  const send = (changes: Record<string, unknown>) =>
    store.command({
      command: "approve_basic_design",
      payload: { ...payload, ...changes },
      idempotencyKey: randomUUID(),
      expectedRevision: store.executionState().revision - 1,
    });
  assert.throws(() => send({ expectedOrderHash: "stale" }), {
    code: "BASIC_DESIGN_CONTROL_CHANGED",
  });
  assert.throws(() => send({ targetIds: payload.targetIds.slice(1) }), {
    code: "BASIC_DESIGN_STALE_APPROVAL",
  });
  assert.throws(() => send({ draftHash: "stale" }), {
    code: "BASIC_DESIGN_STALE_APPROVAL",
  });
  const data = store.basicDesignState();
  const owner = data.cards![0]!.currentOrderId;
  data.cards![0]!.currentOrderId = "another";
  store.writeMeta("basic-design", data);
  assert.throws(() => send({}), { code: "BASIC_DESIGN_CARD_CHANGED" });
  data.cards![0]!.currentOrderId = owner;
  store.writeMeta("basic-design", data);
  send({});
  assert.deepEqual(store.basicDesign()!.approval!.targetIds, payload.targetIds);
});

function approveCard(store: StudioStore, index: number, note = "") {
  const card = store.snapshot().basicDesignCards[index]!;
  command(store, "approve_basic_design_card", {
    setId: card.setId,
    targetId: card.targetId,
    versionHash: card.current!.hash,
    note,
  });
  return store
    .snapshot()
    .basicDesignOrders.find(
      (order) =>
        order.id === store.snapshot().basicDesignCards[index]!.currentOrderId,
    )!;
}

test("Eine Empfehlung bleibt bis zur passenden Kartenfreigabe offen und wird nur einmal übergeben", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  const card = store.snapshot().basicDesignCards[0]!;
  const state = store.readMeta<import("../src/store.ts").State>("state")!;
  const runId = randomUUID();
  (state.previousRuns ??= []).push({
    ...state.run!,
    id: runId,
    status: "review_ready",
    assessment: {
      setId: "maintenance-window",
      title: "Test",
      main: "a",
      edition: "b",
      mode: "main",
      count: 1,
      objective: "Prüfen",
    },
  });
  const { basicDesign: _design, ...task } = state.tasks.find((t) => t.result)!;
  state.tasks.push({
    ...task,
    id: randomUUID(),
    runId,
    roleId: "coordinator",
    status: "accepted",
    result: {
      ...task.result!,
      findings: [
        {
          category: "Kurve",
          observation: "Preis",
          evidence: "Karte",
          recommendation: "Kosten prüfen",
          severity: "major",
        },
      ],
    },
  });
  store.writeMeta("state", state);
  const row = store.snapshot().recommendations![0]!;
  const approve = (versionHash: string) =>
    command(store, "approve_basic_design_card", {
      setId: card.setId,
      targetId: card.targetId,
      versionHash,
      recommendationId: row.id,
    });
  assert.throws(() => approve(card.current!.hash), {
    code: "RECOMMENDATION_SCOPE",
  });
  const workflow = t.mock.method(store, "workflow", () => ({
    projectId: card.setId,
    status: "paused",
  }));
  t.mock.method(store, "projectSnapshot", () => null);
  assert.throws(() => approve("stale"));
  assert.deepEqual(store.snapshot().recommendations, [row]);
  approve(card.current!.hash);
  workflow.mock.restore();
  const after = store.snapshot();
  assert.deepEqual(after.recommendations, [
    {
      ...row,
      status: "production",
      orderId: after.basicDesignCards[0]!.currentOrderId,
    },
  ]);
  assert.throws(() => approve(card.current!.hash), {
    code: "RECOMMENDATION_CHANGED",
  });
});

test("Freigabe und Befehlsquittung bleiben bei einem Schreibfehler gemeinsam wiederholbar", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  const before = store.snapshot();
  const card = before.basicDesignCards[0]!;
  const request = {
    command: "approve_basic_design_card" as const,
    idempotencyKey: randomUUID(),
    expectedRevision: before.revision,
    payload: {
      setId: card.setId,
      targetId: card.targetId,
      versionHash: card.current!.hash,
      note: "Freigabe nach erneutem Speichern",
    },
  };
  store.db.exec(`CREATE TEMP TRIGGER fail_receipt BEFORE INSERT ON commands
    BEGIN SELECT RAISE(ABORT, 'receipt unavailable'); END`);
  assert.throws(() => store.commandResult(request), /receipt unavailable/);
  const failed = store.snapshot();
  assert.equal(failed.revision, before.revision);
  assert.equal(failed.basicDesignCards[0]!.approval, null);
  assert.equal(
    failed.basicDesignOrders.length,
    before.basicDesignOrders.length,
  );
  store.db.exec("DROP TRIGGER temp.fail_receipt");
  const success = store.commandResult(request);
  assert.equal(success.cardApproval?.card.approval?.note, request.payload.note);
  const active = claim(store);
  const replay = store.commandResult(request);
  assert.equal(replay.replayed, true);
  assert.equal(replay.revision, success.revision);
  assert.equal(
    store.snapshot().basicDesignOrders.length,
    before.basicDesignOrders.length + 1,
  );
  assert.equal(store.claim({}), null);
  finish(store, active);
});

test("Fehlende Worker-Eingabe hinterlässt keinen laufenden Versuch und beschädigt parallele Arbeit nicht", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  approveCard(store, 0);
  const active = claim(store);
  const other = approveCard(store, 1);
  store.advanceProject();
  const pendingSteps = () =>
    store
      .executionState()
      .tasks.filter((task) => task.basicDesign?.sessionId === other.id)
      .map(({ id, status, attempt }) => ({ id, status, attempt }));
  const queued = pendingSteps();
  assert.ok(
    queued.length > 0 &&
      queued.every((t) => t.status === "queued" && t.attempt === 0),
  );
  const before = store.snapshot();
  store.db.exec(`CREATE TEMP TRIGGER fail_input BEFORE INSERT ON inputs
    BEGIN SELECT RAISE(ABORT, 'input unavailable'); END`);
  assert.throws(() => store.claim({}), /input unavailable/);
  const failed = store.snapshot();
  assert.equal(failed.revision, before.revision);
  assert.deepEqual(
    failed.tasks
      .filter((task) => task.status === "running")
      .map((task) => task.id),
    [active.task.id],
  );
  assert.deepEqual(pendingSteps(), queued);
  store.db.exec("DROP TRIGGER temp.fail_input");
  const recovered = claim(store);
  assert.equal(recovered.input.basicDesign!.sessionId, other.id);
  assert.equal(recovered.task.attempt, 1);
  assert.equal(store.claim({}), null);
  finish(store, active);
  finish(store, recovered);
  for (const { task } of [active, recovered]) {
    assert.equal(store.runDetail(task.runId).run.usage.input, 10);
  }
});

test("Einzelfreigaben binden ihre Kartenfassung und werden nicht durch andere Workeraktivität entwertet", (t) => {
  const { store } = fixture(t);
  newSet(store, ["Erste Karte", "Zweite Karte", "Dritte Karte"]);
  drain(store);
  approveCard(store, 0);
  const active = claim(store);
  const before = store.snapshot();
  const card = before.basicDesignCards[1]!;
  const payload = {
    setId: card.setId,
    targetId: card.targetId,
    versionHash: card.current!.hash,
    note: "Unverändert umsetzen.",
  };
  store.updateWorker(
    active.task.id,
    active.task.attemptToken!,
    "activity",
    "Unabhängige Workeraktivität",
  );
  assert.equal(store.snapshot().revision, before.revision);
  assert.equal(store.snapshot().events[0]!.type, "task.activity");
  store.updateWorker(
    active.task.id,
    active.task.attemptToken!,
    "session",
    randomUUID(),
  );
  assert.ok(store.snapshot().revision > before.revision);
  store.command({
    command: "approve_basic_design_card",
    payload,
    idempotencyKey: randomUUID(),
    expectedRevision: before.revision,
  });
  assert.equal(
    store.snapshot().basicDesignCards[1]!.approval!.note,
    payload.note,
  );
  const third = store.snapshot().basicDesignCards[2]!;
  assert.throws(
    () =>
      store.command({
        command: "approve_basic_design_card",
        payload: {
          setId: third.setId,
          targetId: third.targetId,
          versionHash: hash("Andere Kartenfassung"),
        },
        idempotencyKey: randomUUID(),
        expectedRevision: before.revision,
      }),
    { code: "BASIC_DESIGN_STALE_APPROVAL" },
  );
  assert.equal(store.snapshot().basicDesignCards[2]!.approval, null);
  assert.throws(
    () =>
      store.command({
        command: "pause",
        payload: {},
        idempotencyKey: randomUUID(),
        expectedRevision: before.revision,
      }),
    { code: "REVISION_CONFLICT" },
  );
});

test("Gebundene Steuerbefehle starten und pausieren einen Auftrag trotz fremder Workeraktivität und wiederholen nur den genauen Arbeitsversuch", (t) => {
  const { store } = fixture(t);
  newSet(store, ["Erste Karte", "Zweite Karte", "Dritte Karte"]);
  drain(store);
  const firstOrder = approveCard(store, 0);
  command(store, "pause", { sessionId: firstOrder.id });
  const secondOrder = approveCard(store, 1);
  store.advanceProject();
  const second = claim(store);
  assert.equal(second.task.basicDesign!.sessionId, secondOrder.id);
  const paused = store.snapshot();
  const bound = paused.basicDesignOrders.find(
    (order) => order.id === firstOrder.id,
  )!;
  store.updateWorker(
    second.task.id,
    second.task.attemptToken!,
    "activity",
    "Unabhängige zweite Karte arbeitet weiter.",
  );
  store.command({
    command: "start",
    payload: { sessionId: bound.id, expectedOrderHash: bound.controlHash },
    expectedRevision: paused.revision,
    idempotencyKey: randomUUID(),
  });
  assert.equal(store.runDetail(bound.runId).run.status, "running");
  const running = store.snapshot();
  store.updateWorker(
    second.task.id,
    second.task.attemptToken!,
    "activity",
    "Weiterer fremder Fortschritt.",
  );
  assert.throws(
    () =>
      store.command({
        command: "pause",
        payload: {
          sessionId: bound.id,
          expectedOrderHash: running.basicDesignOrders.find(
            (order) => order.id === secondOrder.id,
          )!.controlHash,
        },
        expectedRevision: running.revision,
        idempotencyKey: randomUUID(),
      }),
    { code: "BASIC_DESIGN_CONTROL_CHANGED" },
  );
  store.command({
    command: "pause",
    payload: {
      sessionId: bound.id,
      expectedOrderHash: running.basicDesignOrders.find(
        (order) => order.id === bound.id,
      )!.controlHash,
    },
    expectedRevision: running.revision,
    idempotencyKey: randomUUID(),
  });
  assert.equal(store.runDetail(bound.runId).run.status, "paused");
  store.fail(
    second.task.id,
    second.task.attemptToken!,
    new Error("Technischer Fehler der zweiten Karte."),
  );
  const failure = store.snapshot();
  const failed = failure.tasks.find((task) => task.id === second.task.id)!;
  command(store, "comment", {
    cardId: null,
    text: "Unabhängige Aktivität nach dem Fehler.",
  });
  assert.throws(
    () =>
      store.command({
        command: "retry",
        payload: {
          taskId: failed.id,
          expectedInputHash: failed.inputHash,
          expectedAttempt: failed.attempt + 1,
        },
        expectedRevision: failure.revision,
        idempotencyKey: randomUUID(),
      }),
    { code: "TASK_RETRY_BINDING_CHANGED" },
  );
  store.command({
    command: "retry",
    payload: {
      taskId: failed.id,
      expectedInputHash: failed.inputHash,
      expectedAttempt: failed.attempt,
    },
    expectedRevision: failure.revision,
    idempotencyKey: randomUUID(),
  });
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === failed.id)!.status,
    "queued",
  );
});

test("Parallele neue Karten erhalten unterschiedliche gebundene Definition-IDs und erhalten gegenseitig ihre Setplätze", (t) => {
  const { store } = fixture(t, false, true);
  const project = existingProject(store, 1, 1);
  command(store, "start_basic_design", {
    setId: project.projectId,
    selection: {
      kind: "seeds",
      seeds: ["Neue Karte A", "Neue Karte B"].map((title) => ({
        title,
        side: "corp",
        cardType: "upgrade",
        seed: title,
      })),
    },
  });
  drain(store);
  const orders = [approveCard(store, 0), approveCard(store, 1)];
  const heldReviews: Claim[] = [];
  let elaborations = 0;
  for (let count = 0; count < 30 && elaborations < 2; count++) {
    store.advanceProject();
    const work = claim(store);
    assert.notEqual(work.input.basicDesign!.stage, "production");
    if (work.task.roleId === "rules-editor") heldReviews.push(work);
    else {
      finish(store, work);
      if (work.input.basicDesign!.stage === "elaboration") elaborations++;
    }
  }
  assert.equal(elaborations, 2);
  const draftsBeforeReviews = orders.map(
    (order) =>
      store.snapshot().basicDesignOrders.find((value) => value.id === order.id)!
        .production!,
  );
  assert.equal(
    draftsBeforeReviews[0]!.skeletonRevision!.baseRevisionId,
    draftsBeforeReviews[1]!.skeletonRevision!.baseRevisionId,
  );
  for (const review of heldReviews) finish(store, review);
  const code: Claim[] = [];
  for (let count = 0; count < 30 && code.length < 2; count++) {
    store.advanceProject();
    const work = store.claim({ fixture: "parallel-new-cards" });
    assert.ok(
      work,
      JSON.stringify(
        store.snapshot().basicDesignOrders.map((order) => ({
          id: order.id,
          status: order.status,
          reason: order.reason,
        })),
      ),
    );
    if (work.input.basicDesign!.stage === "production") code.push(work);
    else finish(store, work);
  }
  assert.equal(code.length, 2);
  assert.equal(
    new Set(
      code.map(
        (work) => work.input.basicDesign!.production!.printing!.printingId,
      ),
    ).size,
    2,
  );
  assert.equal(
    new Set(
      code.map(
        (work) => work.input.basicDesign!.production!.printing!.collectorNumber,
      ),
    ).size,
    2,
  );
  assert.equal(
    new Set(
      code.map((work) => work.input.basicDesign!.production!.definitionId),
    ).size,
    2,
  );
  for (const work of code) {
    assert.ok(
      Number.isSafeInteger(work.input.basicDesign!.production!.definitionId),
    );
    store.assertProductionCurrent(work.task.id, work.task.attemptToken!);
  }
  const current = store.projects.getProject(project.projectId);
  const skeleton = store.projects.getArtifactRevision(
    current.artifactHeads["set-skeleton"]!,
  ).content;
  assert.equal(skeleton.kind, "set_skeleton");
  if (skeleton.kind === "set_skeleton")
    for (const order of orders)
      assert.ok(
        skeleton.slots.some(
          (slot) => "card:" + slot.id === order.scope.targetIds[0],
        ),
      );
});

test("Drei unabhängige Kartenaufträge teilen drei Worker und behalten eigene Inputs, Ergebnisse, Verbrauch und Sperren", (t) => {
  const { store } = fixture(t);
  newSet(store, ["Erste Karte", "Zweite Karte", "Dritte Karte"]);
  drain(store);
  const firstOrder = approveCard(store, 0);
  const first = claim(store);
  const original = JSON.stringify(first.input);
  const secondOrder = approveCard(store, 1);
  store.advanceProject();
  const second = claim(store);
  assert.equal(second.input.basicDesign!.sessionId, secondOrder.id);
  const thirdOrder = approveCard(store, 2);
  store.advanceProject();
  const third = claim(store);
  assert.equal(third.input.basicDesign!.sessionId, thirdOrder.id);
  assert.equal(
    store.snapshot().tasks.filter((task) => task.status === "running").length,
    3,
  );
  assert.equal(store.claim({}), null);
  store.updateWorker(
    first.task.id,
    first.task.attemptToken!,
    "activity",
    "Weiterarbeit im ersten Auftrag",
  );
  finish(store, second);
  assert.equal(store.runDetail(second.task.runId).run.usage.input, 10);
  assert.equal(store.runDetail(third.task.runId).run.usage.input, 0);
  assert.equal(
    store.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
      .get(first.task.id)!.value,
    original,
  );
  store.fail(
    first.task.id,
    first.task.attemptToken!,
    new Error("Konkreter Fehler nur der ersten Karte"),
  );
  store.advanceProject();
  assert.equal(store.runDetail(firstOrder.runId).run.status, "attention");
  assert.equal(store.runDetail(third.task.runId).run.status, "running");
  const review = claim(store);
  assert.equal(review.input.basicDesign!.sessionId, secondOrder.id);
  assert.equal(review.task.basicDesign!.kind, "specialist");
  finish(store, third);
  assert.equal(store.runDetail(third.task.runId).run.usage.input, 10);
  assert.throws(
    () =>
      store.updateWorker(
        first.task.id,
        first.task.attemptToken!,
        "activity",
        "Verspätet",
      ),
    { code: "STALE_ATTEMPT" },
  );
});

function verifyProductionResumeAfterRuntimeChange(
  t: TestContext,
  withLeadReason: boolean,
) {
  const f = fixture(t, false, true);
  let store = f.store;
  const project = existingProject(store, 3, 3);
  command(store, "start_basic_design", {
    setId: project.projectId,
    selection: { kind: "all" },
  });
  drain(store);
  const interrupted: { orderId: string; code: Claim; approval: unknown }[] = [];
  for (const index of [0, 1]) {
    const order = approveCard(store, index);
    for (let count = 0; count < 5; count++) finish(store, claim(store));
    store.advanceProject();
    const code = claim(store);
    interrupted.push({ orderId: order.id, code, approval: order.approval });
    command(store, "pause", { sessionId: order.id });
    store.close();
    store = f.open();
    assert.equal(
      store
        .runDetail(code.task.runId)
        .tasks.find((task) => task.id === code.task.id)!.status,
      "stale",
    );
  }
  const activeOrder = approveCard(store, 2);
  for (let count = 0; count < 5; count++) finish(store, claim(store));
  store.advanceProject();
  const activeCode = claim(store);
  for (const item of interrupted) {
    assert.throws(() => command(store, "start", { sessionId: item.orderId }), {
      code: "BASIC_DESIGN_BUSY",
    });
    assert.throws(
      () =>
        command(store, "retry", {
          taskId: item.code.task.id,
          sessionId: activeOrder.id,
        }),
      { code: "UNKNOWN_TASK" },
    );
    command(store, "retry", {
      taskId: item.code.task.id,
      sessionId: item.orderId,
      ...(withLeadReason
        ? { leadReason: "Die unterbrochene freigegebene Umsetzung fortsetzen." }
        : {}),
    });
  }
  const pendingLeads = interrupted.map(
    (item) =>
      store
        .runDetail(item.code.task.runId)
        .tasks.find((task) => task.id === item.code.task.id)!.leadRetry,
  );
  command(store, "pause", { sessionId: activeOrder.id });
  finish(store, activeCode);
  store.close();
  store = f.open("runtime-after-queued-resume");
  for (const item of interrupted)
    command(store, "start", { sessionId: item.orderId });
  command(store, "start", { sessionId: activeOrder.id });
  const concurrent = [claim(store), claim(store), claim(store)];
  assert.equal(
    new Set(concurrent.map((work) => work.input.basicDesign!.sessionId)).size,
    3,
  );
  assert.equal(store.claim({}), null);
  for (const item of interrupted) {
    const code = concurrent.find((work) => work.task.id === item.code.task.id)!;
    assert.ok(code);
    assert.equal(code.task.attempt, 2);
    assert.deepEqual(
      store
        .snapshot()
        .basicDesignOrders.find((order) => order.id === item.orderId)!.approval,
      item.approval,
    );
    assert.equal(
      code.input.basicDesign!.production!.artifact.hash,
      item.code.input.basicDesign!.production!.artifact.hash,
    );
    if (withLeadReason) {
      const previous = pendingLeads[interrupted.indexOf(item)]!;
      assert.deepEqual(code.input.leadRetry, {
        ...previous,
        to: { ...previous.to, sourceRevision: code.task.sourceRevision },
      });
      assert.notEqual(code.task.sourceRevision, previous.to.sourceRevision);
    }
    assert.deepEqual(
      JSON.parse(
        store.db
          .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
          .get(code.task.id)!.value as string,
      ),
      item.code.input,
    );
    store.assertProductionCurrent(code.task.id, code.task.attemptToken!);
  }
  for (const work of concurrent) finish(store, work);
  const orderIds = [...interrupted.map((item) => item.orderId), activeOrder.id];
  for (let count = 0; count < 30; count++) {
    store.advanceProject();
    if (
      orderIds.every(
        (id) =>
          store.snapshot().basicDesignOrders.find((order) => order.id === id)!
            .status === "implemented",
      )
    )
      break;
    const work = store.claim({ fixture: "parallel-resume" });
    if (work) finish(store, work);
  }
  for (const id of orderIds)
    assert.equal(
      store.snapshot().basicDesignOrders.find((order) => order.id === id)!
        .status,
      "implemented",
    );
}

for (const withLeadReason of [false, true])
  test(`Ältere unterbrochene Kartenproduktionen werden hinter laufender Arbeit auch nach Runtimewechsel exakt fortgesetzt (Leitungsbegründung: ${withLeadReason})`, (t) => {
    verifyProductionResumeAfterRuntimeChange(t, withLeadReason);
  });

for (const mismatch of ["original_input", "authorized_source"] as const)
  test(`Wiederaufnahme korrigiert keine widersprüchliche Leitungsbindung: ${mismatch}`, (t) => {
    const { store } = fixture(t);
    newSet(store);
    drain(store);
    const order = approveCard(store, 0);
    const first = claim(store);
    store.fail(
      first.task.id,
      first.task.attemptToken!,
      new Error("Unterbrochen"),
    );
    store.advanceProject();
    command(store, "retry", {
      taskId: first.task.id,
      sessionId: order.id,
      leadReason: "Die freigegebene Karte gezielt weiter ausarbeiten.",
    });
    store.transaction((state) => {
      const task = state.tasks.find((task) => task.id === first.task.id)!;
      const lead = task.leadRetry!;
      task.leadRetry =
        mismatch === "original_input"
          ? {
              ...lead,
              from: { ...lead.from, inputHash: hash("fremder Input") },
            }
          : {
              ...lead,
              to: { ...lead.to, sourceRevision: hash("fremde Quelle") },
            };
    });
    const before = store.snapshot();
    assert.throws(() => command(store, "start", { sessionId: order.id }), {
      code: "LEAD_RETRY_BINDING_CHANGED",
    });
    assert.equal(store.snapshot().revision, before.revision);
    assert.deepEqual(store.snapshot().tasks, before.tasks);
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === first.task.id)!.attempt,
      1,
    );
  });

for (const control of ["pause", "cancel"] as const)
  test(`Vorgemerkte Wiederaufnahme lässt sich ohne Eingriff in andere aktive Arbeit zurücknehmen: ${control}`, (t) => {
    const { store } = fixture(t);
    newSet(store);
    drain(store);
    const older = approveCard(store, 0);
    const failed = claim(store);
    store.fail(
      failed.task.id,
      failed.task.attemptToken!,
      new Error("Unterbrochene Fixturearbeit"),
    );
    store.advanceProject();
    approveCard(store, 1);
    const active = claim(store);
    const activeRun = store.snapshot().run;
    command(store, "retry", { taskId: failed.task.id, sessionId: older.id });
    command(store, "start", { sessionId: older.id });
    command(store, control, { sessionId: older.id });
    const order = store
      .snapshot()
      .basicDesignOrders.find((order) => order.id === older.id)!;
    assert.equal(order.resumeRequested, undefined);
    assert.equal(order.status, "paused");
    assert.ok(store.snapshot().run!.activeMs >= activeRun!.activeMs);
    assert.deepEqual(
      { ...store.snapshot().run!, activeMs: activeRun!.activeMs },
      activeRun,
    );
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === active.task.id)!
        .attemptToken,
      active.task.attemptToken,
    );
    assert.equal(
      store
        .runDetail(older.runId)
        .tasks.find((task) => task.id === failed.task.id)!.status,
      control === "cancel" ? "cancelled" : "queued",
    );
  });

test("Produktions-Zustandsfixture: Kartenfreigabe plant nach den Fachprüfungen automatisch Regelcode, Illustration und Layout und hält Geschwister im Grunddesign", (t) => {
  const { store, open } = fixture(t, false, true);
  const original = existingProject(store, 2, 2);
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "all" },
    directives: "Expliziter Ablaufnachweis.",
  });
  drain(store);
  const sibling = store.snapshot().basicDesignCards[1]!;
  const parent = store.basicDesign()!;
  const order = approveCard(store, 0, "Rezkosten 3 statt 2");
  for (let count = 0; count < 5; count++) {
    const next = claim(store);
    finish(store, next);
  }
  const proposed = store.basicDesign()!.production!.artifact;
  assert.notEqual(
    store.projects.getProject(original.projectId).artifactHeads[
      proposed.artifactId
    ],
    proposed.id,
  );
  store.advanceProject();
  assert.equal(store.basicDesign()!.status, "producing");
  assert.equal(
    store.projects.getProject(original.projectId).artifactHeads[
      proposed.artifactId
    ],
    proposed.id,
  );
  const productionTasks = store
    .snapshot()
    .tasks.filter((task) => task.basicDesign?.kind === "production");
  assert.deepEqual(
    productionTasks.map((task) => task.basicDesign!.productionStage),
    ["implementation", "illustration", "layout"],
  );
  assert.equal(productionTasks[0]!.dependsOn.length, 5);
  assert.deepEqual(productionTasks[1]!.dependsOn, [productionTasks[0]!.id]);
  assert.deepEqual(store.snapshot().basicDesignCards[1], sibling);
  const code = claim(store);
  assert.equal(code.input.basicDesign!.production!.stage, "implementation");
  assert.equal(
    code.input.basicDesign!.production!.artifact.hash,
    proposed.hash,
  );
  assert.equal(code.input.basicDesign!.approval!.note, "Rezkosten 3 statt 2");
  store.assertProductionCurrent(code.task.id, code.task.attemptToken!);
  finish(store, code);
  command(store, "pause");
  store.advanceProject();
  assert.equal(store.basicDesign()!.status, "paused");
  command(store, "start");
  assert.equal(store.basicDesign()!.status, "producing");
  const image = claim(store);
  assert.equal(image.input.basicDesign!.production!.stage, "illustration");
  assert.match(image.input.instructions, /image_gen__imagegen/);
  finish(store, image);
  const layout = claim(store);
  assert.equal(layout.input.basicDesign!.production!.stage, "layout");
  assert.ok(
    layout.input.basicDesign!.production!.layoutCommand.includes(
      "--normal-card-images",
    ),
  );
  finish(store, layout);
  store.advanceProject();
  assert.equal(store.basicDesign()!.status, "implemented");
  assert.deepEqual(
    store
      .snapshot()
      .basicDesignCards[0]!.production!.results.map((result) => result.stage),
    ["implementation", "illustration", "layout"],
  );
  assert.deepEqual(store.snapshot().basicDesignCards[1], sibling);
  const cards = store.snapshot().basicDesignCards;
  store.close();
  const resumed = open();
  assert.deepEqual(resumed.snapshot().basicDesignCards, cards);
  assert.equal(
    resumed
      .snapshot()
      .basicDesignOrders.find((entry) => entry.id === parent.id)!.scope
      .targetIds.length,
    1,
  );
  assert.equal(resumed.basicDesign()!.id, order.id);
});

test("Zu langer Drucktext erhält eine unabhängige Redaktion ohne Verlust der Grunddesignfreigabe", (t) => {
  const { store } = fixture(t, false, true);
  const original = existingProject(store, 2, 2);
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "all" },
    directives: "Redaktion testen",
  });
  drain(store);
  const order = approveCard(store, 0);
  for (let count = 0; count < 5; count++) finish(store, claim(store));
  store.advanceProject();
  finish(store, claim(store));
  finish(store, claim(store));
  const layout = claim(store);
  const before = store.snapshot().basicDesignCards[0]!;
  const previous = before.production!.artifact;
  const payload = {
    sessionId: order.id,
    artifactHash: previous.hash,
    rulesText: { de: "Kurzer deutscher Text.", en: "Short English text." },
    reason: "Unveränderte Wirkung druckbar formulieren.",
    editorSessionId: randomUUID(),
  };
  assert.throws(
    () => command(store, "revise_basic_design_card_text", payload),
    { code: "BASIC_DESIGN_BUSY" },
  );
  store.fail(
    layout.task.id,
    layout.task.attemptToken!,
    new Error("Regeltext zu lang"),
  );
  command(store, "retry", {
    taskId: layout.task.id,
    leadReason: "Vorheriger Layoutversuch wurde ausdrücklich wiederholt.",
  });
  const secondLayout = claim(store);
  store.fail(
    secondLayout.task.id,
    secondLayout.task.attemptToken!,
    new Error("Regeltext weiterhin zu lang"),
  );
  assert.throws(
    () =>
      command(store, "revise_basic_design_card_text", {
        ...payload,
        characteristics: { rezCost: 0 },
      }),
    { code: "INVALID_INPUT" },
  );
  command(store, "revise_basic_design_card_text", payload);
  assert.equal(store.basicDesign()!.production!.artifact.hash, previous.hash);
  assert.deepEqual(
    store.snapshot().basicDesignCards[0]!.approval,
    before.approval,
  );
  const review = claim(store);
  assert.equal(review.task.roleId, "rules-editor");
  assert.match(review.task.objective, /Kurzer deutscher Text/);
  finish(store, review);
  const revised = store.basicDesign()!.production!.artifact;
  assert.notEqual(revised.hash, previous.hash);
  assert.equal(
    store.projects.getProject(previous.projectId).artifactHeads[
      previous.artifactId
    ],
    revised.id,
  );
  assert.deepEqual(
    store.snapshot().basicDesignCards[0]!.approval,
    before.approval,
  );
  assert.deepEqual(
    store.snapshot().basicDesignCards[0]!.current,
    before.current,
  );
  if (revised.content.kind !== "card" || previous.content.kind !== "card")
    throw Error("fixture");
  assert.deepEqual(
    revised.content.characteristics,
    previous.content.characteristics,
  );
  assert.equal(revised.content.texts.de.rulesText, payload.rulesText.de);
  const retry = claim(store);
  assert.equal(retry.input.basicDesign!.production!.stage, "layout");
  assert.equal(
    retry.input.basicDesign!.production!.artifact.hash,
    revised.hash,
  );
  finish(store, retry);
  store.advanceProject();
  assert.equal(store.snapshot().basicDesignCards[0]!.status, "implemented");
});

test("Drucktext kann vor der Codevergabe präzisiert werden; die neue Fassung geht automatisch in die Umsetzung", (t) => {
  const { store } = fixture(t, false, true);
  const original = existingProject(store, 2, 2);
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "all" },
    directives: "Knappen Drucktext früh prüfen",
  });
  drain(store);
  const order = approveCard(store, 0);
  for (let n = 0; n < 5; n++) finish(store, claim(store));
  command(store, "pause");
  const before = store.snapshot().basicDesignCards[0]!;
  command(store, "revise_basic_design_card_text", {
    sessionId: order.id,
    artifactHash: before.production!.artifact.hash,
    rulesText: { de: "Knapp formulierter Text.", en: "Concise printed text." },
    reason: "Vor der Umsetzung druckbar formulieren",
    editorSessionId: randomUUID(),
  });
  const review = claim(store);
  assert.equal(review.task.roleId, "rules-editor");
  finish(store, review);
  const code = claim(store);
  assert.equal(code.input.basicDesign!.production!.stage, "implementation");
  assert.equal(
    code.input.basicDesign!.production!.artifact.content.kind,
    "card",
  );
  assert.deepEqual(
    store.snapshot().basicDesignCards[0]!.approval,
    before.approval,
  );
  assert.equal(store.basicDesign()!.production!.results.length, 0);
});

test("Gesamtfreigabe mit Produktionsanbindung gibt jede Karte separat weiter; Abbruch sperrt den alten ausführenden Versuch", (t) => {
  const { store } = fixture(t, false, true);
  const original = existingProject(store, 2, 2);
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "all" },
    directives: "Explizite Zustandsfixture.",
  });
  drain(store);
  const parent = store.basicDesign()!;
  approve(store);
  assert.equal(
    store.snapshot().basicDesignCards.filter((card) => card.approval).length,
    2,
  );
  assert.equal(
    store.snapshot().basicDesignCards.filter((card) => card.status === "queued")
      .length,
    1,
  );
  assert.equal(
    store.snapshot().basicDesignOrders.find((order) => order.id === parent.id)!
      .approvalHistory.length,
    1,
  );
  for (let count = 0; count < 5; count++) finish(store, claim(store));
  store.advanceProject();
  const code = claim(store);
  store.assertProductionCurrent(code.task.id, code.task.attemptToken!);
  command(store, "cancel");
  assert.throws(
    () => store.assertProductionCurrent(code.task.id, code.task.attemptToken!),
    { code: "PRODUCTION_TASK_STALE" },
  );
  assert.equal(store.snapshot().basicDesignCards[1]!.status, "elaborating");
});

test("Kartenfreigabe bindet nur eine Fassung samt Hinweis und bereitet Bild- und Regelumsetzung vor", (t) => {
  const { store, open } = fixture(t);
  newSet(store, ["Upgrade", "Kontakt", "Werkzeug", "Plan", "Neustart"]);
  drain(store);
  const before = store.snapshot();
  const original = before.basicDesign!;
  const card = before.basicDesignCards[0]!;
  const note = "Rezkosten 3 statt 2";
  const order = approveCard(store, 0, note);
  assert.equal(order.status, "elaborating");
  assert.equal(order.sourceOrderId, original.id);
  assert.deepEqual(order.scope.targetIds, [card.targetId]);
  assert.equal(order.approval!.note, note);
  assert.ok(order.approval!.decisionHash);
  assert.equal(order.iterations[0]!.perspectives.length, 0);
  assert.deepEqual(
    store.snapshot().tasks.map((task) => task.roleId),
    [
      "coordinator",
      "rules-editor",
      "naming-editor",
      "art-director",
      "implementation",
    ],
  );
  const changed = store.snapshot();
  assert.deepEqual(
    changed.basicDesignCards.slice(1),
    before.basicDesignCards.slice(1),
  );
  assert.equal(changed.basicDesignCards.length, 5);
  assert.deepEqual(changed.basicDesignCards[0]!.current, card.current);
  assert.deepEqual(changed.basicDesignCards[0]!.history, card.history);
  assert.equal(changed.basicDesignCards[0]!.approval!.note, note);
  assert.equal(
    changed.basicDesignOrders.find((item) => item.id === original.id)!.scope
      .targetIds.length,
    4,
  );
  const author = claim(store);
  assert.equal(author.input.basicDesign!.approval!.note, note);
  assert.equal(
    author.input.basicDesign!.approvedDraft!.cards[0]!.workingValues,
    card.current!.sketch.workingValues,
  );
  assert.match(
    author.input.instructions,
    /note ist eine verbindliche Korrektur/,
  );
  const authored = output(author.input);
  const body = JSON.parse(authored.result.proposal!.body);
  body.cards[0].characteristics.rezCost = 3;
  authored.result.proposal!.body = JSON.stringify(body);
  finish(store, author, authored);
  for (let index = 0; index < 4; index++) {
    const specialist = claim(store);
    assert.deepEqual(specialist.input.basicDesign!.approval, order.approval);
    assert.equal(
      specialist.input.basicDesign!.elaborations[0]!.cards[0]!.kind,
      "card",
    );
    const full = specialist.input.basicDesign!.elaborations[0]!.cards[0]!;
    assert.equal(full.kind === "card" && full.characteristics.rezCost, 3);
    if (specialist.task.roleId === "art-director")
      assert.match(specialist.input.instructions, /wiederverwendet/);
    if (specialist.task.roleId === "implementation")
      assert.match(specialist.input.instructions, /CardSpec/);
    finish(store, specialist);
  }
  store.advanceProject();
  const done = store.snapshot().basicDesignCards[0]!;
  assert.equal(done.status, "elaborated");
  assert.equal(
    done.elaboration?.kind === "card" &&
      done.elaboration.characteristics.rezCost,
    3,
  );
  assert.deepEqual(
    store.snapshot().basicDesignCards.slice(1),
    before.basicDesignCards.slice(1),
  );
  store.close();
  const reopened = open();
  assert.deepEqual(reopened.snapshot().basicDesignCards[0], done);
  assert.equal(reopened.basicDesign()!.specialistReports.length, 4);
});

test("Freigabe lehnt veraltete Karten, zu lange Hinweise und Ergebnisse ohne gebundenen Hinweis atomar ab", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  const card = store.snapshot().basicDesignCards[0]!;
  const payload = {
    setId: card.setId,
    targetId: card.targetId,
    versionHash: card.current!.hash,
  };
  const before = store.snapshot().basicDesignOrders;
  assert.throws(
    () =>
      command(store, "approve_basic_design_card", {
        ...payload,
        versionHash: "old",
      }),
    { code: "BASIC_DESIGN_STALE_APPROVAL" },
  );
  assert.throws(() =>
    command(store, "approve_basic_design_card", {
      ...payload,
      note: "x".repeat(501),
    }),
  );
  assert.deepEqual(store.snapshot().basicDesignOrders, before);
  approveCard(store, 0, "Rezkosten 3 statt 2");
  assert.throws(() => command(store, "approve_basic_design_card", payload), {
    code: "BASIC_DESIGN_APPROVAL_REQUIRED",
  });
  const author = claim(store);
  const invalid = output(author.input);
  const body = JSON.parse(invalid.result.proposal!.body);
  delete body.approvalHash;
  invalid.result.proposal!.body = JSON.stringify(body);
  assert.throws(() => finish(store, author, invalid), {
    code: "BASIC_DESIGN_STALE_APPROVAL",
  });
  assert.equal(store.basicDesign()!.elaborations.length, 0);
});

test("Weitere Karten werden während laufender Arbeit freigegeben und nacheinander ohne neue Designrunden ausgearbeitet", (t) => {
  const { store } = fixture(t);
  newSet(store, ["Upgrade", "Kontakt", "Werkzeug", "Plan"]);
  drain(store);
  const before = store.snapshot().basicDesignCards;
  const first = approveCard(store, 0);
  const active = claim(store);
  const second = approveCard(store, 1, "Den Namen prüfen.");
  const third = approveCard(store, 2);
  assert.equal(second.status, "queued");
  assert.equal(third.status, "queued");
  assert.equal(store.basicDesign()!.id, first.id);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === active.task.id)!.status,
    "running",
  );
  assert.equal(
    store.snapshot().basicDesignCards[1]!.approval!.note,
    "Den Namen prüfen.",
  );
  assert.deepEqual(store.snapshot().basicDesignCards[3], before[3]);
  command(store, "pause", { sessionId: first.id });
  finish(store, active);
  store.advanceProject();
  assert.equal(store.basicDesign()!.id, first.id);
  assert.equal(store.snapshot().basicDesignCards[1]!.status, "elaborating");
  command(store, "start", { sessionId: first.id });
  for (let count = 0; count < 30; count++) {
    store.advanceProject();
    if (
      store
        .snapshot()
        .basicDesignCards.slice(0, 3)
        .every((card) => card.status === "elaborated")
    )
      break;
    const next = store.claim({ fixture: "queue" });
    if (next) finish(store, next);
    assert.ok(
      count < 29,
      "Alle drei freigegebenen Karten müssen ausgearbeitet werden.",
    );
  }
  assert.deepEqual(store.snapshot().basicDesignCards[3], before[3]);
  assert.equal(store.snapshot().basicDesignCards.length, 4);
  assert.equal(store.snapshot().basicDesignCards[2]!.currentOrderId, third.id);
});

for (const paused of [false, true])
  test(`Laufende Kartenproduktion bleibt beim Auswählen, Umbenennen und Einreihen anderer Grunddesignkarten unverändert gebunden; Pause=${paused}`, (t) => {
    const { store } = fixture(t, true, true);
    const project = existingProject(store, 3, 3);
    command(store, "start_basic_design", {
      setId: project.projectId,
      selection: { kind: "all" },
    });
    drain(store);
    const producing = approveCard(store, 0);
    for (let count = 0; count < 5; count++) finish(store, claim(store));
    store.advanceProject();
    const code = claim(store);
    assert.equal(code.input.basicDesign!.stage, "production");
    if (paused) command(store, "pause");
    const activeRun = store.snapshot().run!.id;
    const unchanged = store.snapshot().basicDesignCards[0]!;
    const sibling = store.snapshot().basicDesignCards[1]!;
    const third = store.snapshot().basicDesignCards[2]!;
    command(store, "select_basic_design", {
      sessionId: sibling.currentOrderId,
    });
    assert.equal(store.snapshot().run!.id, activeRun);
    let parent = store.basicDesign()!;
    const references = store.referenceCorpus!.cards.slice(0, 2);
    command(store, "complete_basic_design_details", {
      sessionId: parent.id,
      draftHash: parent.latestDraft!.hash,
      cards: [
        {
          targetId: sibling.targetId,
          workingTitle: "Freie Werkstatt",
          workingTitleEn: "Open Workshop",
          proposedRulesText: "Erhalte 2 Credits.",
          nameRationale:
            "Eine eigenständige Werkstatt steht für die Vorbereitung ihrer Werkzeuge.",
          comparisons: references.map((ref) => ({
            refId: ref.refId,
            similarity: "Ähnliche Vorbereitung.",
            difference: "Andere Einsatzbedingung.",
          })),
        },
      ],
    });
    parent = store.basicDesign()!;
    assert.equal(
      store.snapshot().basicDesignCards[1]!.current!.sketch.workingTitle,
      "Freie Werkstatt",
    );
    assert.equal(
      store.snapshot().basicDesignCards[1]!.current!.sketch.proposedRulesText,
      "Erhalte 2 Credits.",
    );
    assert.throws(
      () =>
        command(store, "start_basic_design", {
          setId: project.projectId,
          selection: { kind: "cards", targetIds: [unchanged.targetId] },
          directives: "Laufende Karte ändern.",
        }),
      { code: "BASIC_DESIGN_CARD_BUSY" },
    );
    command(store, "iterate_basic_design", {
      sessionId: parent.id,
      draftHash: parent.latestDraft!.hash,
      directives: "Nur diese übrigen Karten einfacher und stärker machen.",
    });
    assert.equal(store.basicDesign()!.status, "design_queued");
    command(store, "start_basic_design", {
      setId: project.projectId,
      selection: { kind: "cards", targetIds: [third.targetId] },
      directives: "Für diese Karte einen eigenen neuen Ansatz entwickeln.",
    });
    const queued = store.basicDesign()!;
    assert.equal(queued.status, "design_queued");
    assert.equal(queued.needsIteration, true);
    assert.equal(store.snapshot().run!.status, paused ? "paused" : "running");
    assert.equal(store.snapshot().run!.id, activeRun);
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === code.task.id)!
        .attemptToken,
      code.task.attemptToken,
    );
    assert.equal(
      store.snapshot().tasks.find((task) => task.id === code.task.id)!
        .inputHash,
      code.task.inputHash,
    );
    assert.deepEqual(store.snapshot().basicDesignCards[0], unchanged);
    store.assertProductionCurrent(code.task.id, code.task.attemptToken!);
    finish(store, code);
    if (paused) command(store, "start", { sessionId: producing.id });
    let nextDesign: Claim | undefined;
    for (let count = 0; count < 50; count++) {
      store.advanceProject();
      const orders = store.snapshot().basicDesignOrders;
      if (
        orders.find((order) => order.id === producing.id)!.status ===
          "implemented" &&
        orders.find((order) => order.id === parent.id)!.status ===
          "awaiting_approval" &&
        orders.find((order) => order.id === queued.id)!.status ===
          "awaiting_approval"
      )
        break;
      const next = store.claim({ fixture: "parallel-design-production" });
      if (!next) continue;
      if (next.input.basicDesign!.stage === "production")
        store.assertProductionCurrent(next.task.id, next.task.attemptToken!);
      if (
        next.input.basicDesign!.stage === "perspective" &&
        next.input.basicDesign!.sessionId === parent.id
      )
        nextDesign ??= next;
      finish(store, next);
    }
    assert.equal(store.snapshot().basicDesignCards[0]!.status, "implemented");
    assert.ok(nextDesign);
    assert.deepEqual(nextDesign.input.basicDesign!.targetIds, [
      sibling.targetId,
    ]);
    assert.equal(
      nextDesign.input.basicDesign!.previousDraft!.cards[0]!.workingTitle,
      "Freie Werkstatt",
    );
    assert.equal(
      nextDesign.input.basicDesign!.directives,
      "Nur diese übrigen Karten einfacher und stärker machen.",
    );
    assert.equal(
      store
        .snapshot()
        .basicDesignOrders.find((order) => order.id === queued.id)!.status,
      "awaiting_approval",
    );
  });

test("Modellüberlastung wartet begrenzt, behält die Freigabe und meldet anschließend Stillstand", (t) => {
  const { store } = fixture(t, false, true, true);
  const project = existingProject(store, 2, 2);
  command(store, "start_basic_design", {
    setId: project.projectId,
    selection: { kind: "all" },
  });
  drain(store);
  approveCard(store, 0);
  for (let i = 0; i < 5; i++) finish(store, claim(store));
  store.advanceProject();
  const code = claim(store);
  let art = claim(store);
  finish(store, code);
  const at = store.now();
  let now = at;
  store.now = () => now;
  for (const delay of [30000, 120000, 300000]) {
    store.fail(
      art.task.id,
      art.task.attemptToken!,
      new StudioError("AGENT_STREAM_ERROR", "Selected model is at capacity."),
    );
    store.advanceProject();
    assert.equal(store.claim({}), null);
    assert.equal(store.snapshot().productionStall, undefined);
    const id = art.task.id;
    const attempt = art.task.attempt;
    now += delay;
    art = claim(store);
    assert.equal(art.task.id, id);
    assert.equal(art.task.attempt, attempt + 1);
    assert.equal(art.task.sessionId, null);
  }
  store.fail(
    art.task.id,
    art.task.attemptToken!,
    new StudioError("AGENT_STREAM_ERROR", "Selected model is at capacity."),
  );
  store.advanceProject();
  assert.equal(store.claim({}), null);
  now += 61000;
  assert.equal(store.claim({}), null);
  assert.match(store.snapshot().productionStall!, /AGENT_STREAM_ERROR/);
  assert.equal(store.claim({}), null);
  assert.equal(
    store.snapshot().events.filter((e) => e.type === "production.stalled")
      .length,
    1,
  );
});
test("Fehlerhafte Illustration lässt die parallele Umsetzung einschließlich Claim und Wiederaufnahme intakt", (t) => {
  const { store } = fixture(t, false, true, true);
  const project = existingProject(store, 2, 2);
  command(store, "start_basic_design", {
    setId: project.projectId,
    selection: { kind: "all" },
  });
  drain(store);
  const order = approveCard(store, 0);
  for (let i = 0; i < 5; i++) finish(store, claim(store));
  store.advanceProject();
  const code = claim(store);
  const art = claim(store);
  assert.match(art.input.basicDesign!.protocol, /check-art\.mjs/);
  store.fail(
    art.task.id,
    art.task.attemptToken!,
    new StudioError("ART_MANIFEST_INVALID", "Ungültiges Manifest"),
  );
  store.advanceProject();
  command(store, "retry", { sessionId: order.id, taskId: art.task.id });
  command(store, "start", { sessionId: order.id });
  const retry = claim(store);
  assert.equal(art.task.id, retry.task.id);
  assert.equal(retry.task.attempt, 2);
  store.assertProductionCurrent(code.task.id, code.task.attemptToken!);
  finish(store, code);
  assert.equal(store.claim({}), null);
  finish(store, retry);
  assert.equal(claim(store).task.basicDesign!.productionStage, "layout");
});

test("Freigabe während der Produktionspause bleibt bis zur zentralen Fortsetzung eingereiht", (t) => {
  const { store } = fixture(t, false, true, true);
  const project = existingProject(store, 2, 2);
  productionCommand(store, "pause_production");
  command(store, "start_basic_design", {
    setId: project.projectId,
    selection: { kind: "all" },
  });
  drain(store);
  const order = approveCard(store, 0);
  store.advanceProject();
  assert.equal(store.claim({}), null);
  const waiting = store
    .snapshot()
    .basicDesignOrders.find((o) => o.id === order.id)!;
  assert.equal(waiting.status, "queued");
  assert.ok(waiting.approval);
  productionCommand(store, "resume_production");
  store.advanceProject();
  assert.equal(claim(store).task.basicDesign?.sessionId, order.id);
});

function queuedCards(t: TestContext, indexes: number[]) {
  const { store, open } = fixture(t, false, true, true);
  const project = existingProject(store, 6, 6);
  command(store, "start_basic_design", {
    setId: project.projectId,
    selection: { kind: "all" },
  });
  drain(store);
  const ids = indexes.map((i) => {
    const order = approveCard(store, i);
    for (let j = 0; j < 5; j++) finish(store, claim(store));
    store.advanceProject();
    command(store, "pause", { sessionId: order.id });
    return order.id;
  });
  return { store, open, ids };
}
function productionCommand(
  store: StudioStore,
  action: "pause_production" | "resume_production",
) {
  return command(store, action, {
    expectedProductionHash: store.snapshot().productionControlHash,
  });
}

test("Teilauslastung mit startbereiter Arbeit wird einmal gemeldet und nach Vergabe aufgehoben", (t) => {
  const { store } = queuedCards(t, [0, 1, 2]);
  productionCommand(store, "resume_production");
  const first = claim(store);
  const dispatch = store.claimRun;
  // Simulate a blocked dispatcher while the first worker remains active.
  store.claimRun = () => null;
  let now = store.now();
  store.now = () => now;
  assert.equal(store.claim({}), null);
  now += 61000;
  assert.equal(store.claim({}), null);
  assert.match(store.snapshot().productionStall!, /1 von 3/);
  assert.equal(store.claim({}), null);
  assert.equal(
    store.snapshot().events.filter((e) => e.type === "production.underutilized")
      .length,
    1,
  );
  store.claimRun = dispatch;
  assert.notEqual(claim(store).task.id, first.task.id);
  assert.equal(store.snapshot().productionStall, undefined);
});

test("Geparkte Umsetzung behält nach Neustart Checkout und Abgabegrenzen", (t) => {
  const { store, open } = queuedCards(t, [0]);
  productionCommand(store, "resume_production");
  const code = claim(store);
  const art = claim(store);
  finish(store, art);
  const check = new ProductionCheckFailure(
    1,
    path.join(code.input.basicDesign!.production!.jobDirectory, "test-0.log"),
    " FAIL  packages/cards/src/spec.test.ts > Validierung",
    ["exec", "vitest", "run", "packages/cards/src/spec.test.ts"],
  );
  store.fail(
    code.task.id,
    code.task.attemptToken!,
    new WorkerFailure(check, null),
  );
  const retry = claim(store);
  assert.match(
    retry.input.instructions,
    /Vitest packages\/cards\/src\/spec.test.ts/,
  );
  store.fail(
    retry.task.id,
    retry.task.attemptToken!,
    new WorkerFailure(check, null),
  );
  store.advanceProject();
  assert.equal(store.claim({}), null);
  const id = code.task.basicDesign!.sessionId;
  store.close();
  const reopened = open();
  assert.equal(reopened.claim({}), null);
  const parked = reopened
    .snapshot()
    .basicDesignOrders.find((o) => o.id === id)!;
  assert.equal(parked.production?.workerSlot, undefined);
  assert.equal(parked.production?.workerCheckout, "studio-worker-1");
  command(reopened, "retry", {
    sessionId: id,
    taskId: retry.task.id,
    expectedAttempt: retry.task.attempt,
    expectedInputHash: retry.task.inputHash,
  });
  command(reopened, "start", { sessionId: id });
  const resumed = claim(reopened);
  assert.equal(
    resumed.input.basicDesign!.production!.workspace,
    code.input.basicDesign!.production!.workspace,
  );
  assert.deepEqual(
    resumed.input.basicDesign!.production!.requiredCheck,
    check.args,
  );
  reopened.fail(resumed.task.id, resumed.task.attemptToken!, check);
  assert.equal(
    reopened.snapshot().tasks.find((t) => t.id === code.task.id)?.status,
    "failed",
  );
});

test("Zwei gescheiterte Codeaufträge geben nur Plätze frei und erhalten ihre Arbeitskopien bis zur Wiederaufnahme", (t) => {
  const { store } = queuedCards(t, [0, 1, 2, 3, 4]);
  productionCommand(store, "resume_production");
  const first = claim(store),
    second = claim(store),
    third = claim(store);
  const checkout = (c: Claim) => c.input.basicDesign!.production!.workspace;
  const slot = (c: Claim) => c.input.basicDesign!.production!.workerSlot;
  for (const c of [first, second]) {
    store.fail(
      c.task.id,
      c.task.attemptToken!,
      new StudioError("PRODUCTION_CHECK_FAILED", "Keine automatische Diagnose"),
    );
  }
  store.advanceProject();
  const replacements = [claim(store), claim(store)];
  assert.deepEqual(replacements.map(slot), [1, 2]);
  assert.equal(
    new Set([first, second, third, ...replacements].map(checkout)).size,
    5,
  );
  assert.equal(
    store.snapshot().events.filter((e) => e.type === "production.worker_parked")
      .length,
    2,
  );
  const paused = store
    .snapshot()
    .basicDesignOrders.find((o) => o.runId === first.task.runId)!;
  assert.equal(paused.status, "attention");
  assert.equal(paused.production?.workerSlot, undefined);
  assert.equal(paused.production?.workerCheckout, "studio-worker-1");
  command(store, "retry", {
    sessionId: paused.id,
    taskId: first.task.id,
    expectedAttempt: first.task.attempt,
    expectedInputHash: first.task.inputHash,
  });
  command(store, "start", { sessionId: paused.id });
  // The old checkout is still reserved. A fourth code claim is forbidden.
  const maybeArt = store.claim({});
  if (maybeArt)
    assert.equal(maybeArt.task.basicDesign?.productionStage, "illustration");
  assert.equal(store.claim({}), null);
  finish(store, third);
  const resumed = claim(store);
  assert.equal(resumed.task.id, first.task.id);
  assert.equal(slot(resumed), 3);
  assert.equal(checkout(resumed), checkout(first));
  assert.equal(
    store
      .snapshot()
      .tasks.filter(
        (c) =>
          c.status === "running" &&
          c.basicDesign?.productionStage === "implementation",
      ).length,
    3,
  );
});

test("Prüfkorrektur erhält konkrete Compilerdiagnose, keine fremden Protokolle und höchstens einen Versuch", (t) => {
  const { store } = queuedCards(t, [0]);
  productionCommand(store, "resume_production");
  const a = claim(store);
  const stage = a.input.basicDesign!.production!;
  const failure = new ProductionCheckFailure(
    2,
    path.join(stage.jobDirectory, "test-4.log"),
    "../shared/src/index.ts(1547,5): error TS2300: Duplicate identifier 'iceInstallIndex'.\nprivate output",
    ["--filter", "@netgrid/cards", "typecheck"],
  );
  assert.equal(failure.repairHint(path.dirname(stage.jobDirectory)), undefined);
  assert.equal(
    new ProductionCheckFailure(
      1,
      path.join(stage.jobDirectory, "test-4.log"),
      "Exit 1",
    ).repairHint(stage.jobDirectory),
    undefined,
  );
  assert.match(
    new ProductionCheckFailure(
      1,
      path.join(stage.jobDirectory, "test-4.log"),
      " FAIL  packages/cards/src/spec.test.ts > Validierung",
    ).repairHint(stage.jobDirectory)!,
    /Validierung/,
  );
  store.fail(a.task.id, a.task.attemptToken!, new WorkerFailure(failure, null));
  store.advanceProject();
  const b = claim(store);
  assert.equal(b.task.id, a.task.id);
  assert.equal(b.task.attempt, 2);
  assert.deepEqual(b.input.basicDesign!.production!.requiredCheck, [
    "--filter",
    "@netgrid/cards",
    "typecheck",
  ]);
  assert.equal(b.input.basicDesign!.production!.workspace, stage.workspace);
  assert.match(b.input.instructions, /index\.ts\(1547,5\) TS2300/);
  assert.doesNotMatch(b.input.instructions, /private output/);
  store.fail(b.task.id, b.task.attemptToken!, failure);
  assert.equal(
    store.snapshot().tasks.find((t) => t.id === b.task.id)?.status,
    "failed",
  );
  assert.equal(
    store.snapshot().events.filter((e) => e.type === "production.check_repair")
      .length,
    1,
  );
});

for (const repeat of [true, false])
  test(
    "Nur neue Konflikte erneut zuweisen und nach zwei Reparaturen stoppen, Wiederholung " +
      repeat,
    (t) => {
      const { store } = queuedCards(t, [0]);
      productionCommand(store, "resume_production");
      let c = claim(store);
      const original = c;
      const fail = (n: number) =>
        store.fail(
          c.task.id,
          c.task.attemptToken!,
          new ProductionMergeConflict({
            from: "a".repeat(40),
            to: "b".repeat(40),
            files: ["file-" + n + ".ts"],
          }),
        );
      for (let i = 0; i < (repeat ? 1 : 2); i++) {
        fail(i);
        store.advanceProject();
        c = claim(store);
        assert.equal(c.task.id, original.task.id);
        assert.equal(
          c.input.basicDesign!.production!.workspace,
          original.input.basicDesign!.production!.workspace,
        );
      }
      fail(repeat ? 0 : 2);
      assert.equal(
        store.snapshot().tasks.find((t) => t.id === c.task.id)?.status,
        "failed",
      );
    },
  );

test("Gemeinsamer Testfehler meldet nur identische Vitest-Fälle getrennter Worker auch neben aktiver Arbeit", (t) => {
  const { store } = queuedCards(t, [0, 1, 2]);
  productionCommand(store, "resume_production");
  const [first, second, active] = [
    claim(store),
    claim(store),
    claim(store),
  ] as [Claim, Claim, Claim];
  const output = (n: number, pkg: string, title: string) =>
    " RUN  v4.1.5 C:/Worktrees/worker-" +
    n +
    "/NETGRID/packages/" +
    pkg +
    "\r\n" +
    "\x1b[31m FAIL \x1b[0m src/card-spec-validation.test.ts > CardSpec > " +
    title +
    "\r\nAssertionError: details\r\n";
  const log = output(1, "cards", "Hand und Heap");
  assert.deepEqual(failedTestNames(log + log), [
    "packages/cards/src/card-spec-validation.test.ts > CardSpec > Hand und Heap",
  ]);
  assert.deepEqual(
    failedTestNames(
      "Exit 1\nFAIL src/card-spec-validation.test.ts > Kein Paket",
    ),
    [],
  );
  assert.notDeepEqual(
    failedTestNames(log),
    failedTestNames(output(2, "engine", "Hand und Heap")),
  );
  assert.notDeepEqual(
    failedTestNames(log),
    failedTestNames(output(2, "cards", "Anderer Test")),
  );
  const fail = (c: Claim, n: number) =>
    store.fail(
      c.task.id,
      c.task.attemptToken!,
      new WorkerFailure(
        new ProductionCheckFailure(
          1,
          "test-" + n + ".log",
          output(n, "cards", "Hand und Heap"),
        ),
        null,
      ),
    );
  fail(first, 1);
  assert.deepEqual(store.snapshot().sharedCheckFailures, []);
  fail(second, 2);
  const snapshot = store.snapshot();
  assert.equal(snapshot.sharedCheckFailures.length, 1);
  assert.equal(
    snapshot.events.filter((e) => e.type === "production.shared_test_failure")
      .length,
    1,
  );
  assert.equal(
    snapshot.tasks.find((t) => t.id === active.task.id)?.status,
    "running",
  );
  assert.deepEqual(
    snapshot.sharedCheckFailures[0]!.workers.map((w) => w.slot),
    [1, 2],
  );
  assert.equal(
    snapshot.tasks.find((t) => t.id === second.task.id)?.error?.code,
    "PRODUCTION_CHECK_FAILED",
  );
  store.advanceProject();
  command(store, "retry", {
    sessionId: first.task.basicDesign!.sessionId,
    taskId: first.task.id,
    expectedAttempt: first.task.attempt,
    expectedInputHash: first.task.inputHash,
  });
  assert.deepEqual(store.snapshot().sharedCheckFailures, []);
});

test("Zentrale Produktionspause lässt Arbeit auslaufen, sperrt Folgestufen und lässt Konflikte gesperrt", (t) => {
  const { store, open, ids } = queuedCards(t, [0, 1, 2]);
  const stale = store.snapshot().productionControlHash;
  productionCommand(store, "resume_production");
  assert.throws(
    () => command(store, "pause_production", { expectedProductionHash: stale }),
    { code: "PRODUCTION_CONTROL_CHANGED" },
  );
  const active = [claim(store), claim(store)];
  assert.ok(
    active.every(
      (c) => c.task.basicDesign?.productionStage === "implementation",
    ),
  );
  productionCommand(store, "pause_production");
  assert.equal(store.snapshot().productionPaused, true);
  assert.throws(() => productionCommand(store, "resume_production"), {
    code: "PRODUCTION_DRAINING",
  });
  assert.throws(() => command(store, "start", { sessionId: ids[2] }), {
    code: "PRODUCTION_PAUSED",
  });
  assert.equal(store.claim({}), null);
  finish(store, active[0]!);
  store.fail(
    active[1]!.task.id,
    active[1]!.task.attemptToken!,
    new StudioError("PRODUCTION_REBASE_CONFLICT", "Konflikt"),
  );
  store.advanceProject();
  assert.equal(store.claim({}), null);
  const saved = store
    .snapshot()
    .tasks.find((t) => t.id === active[0]!.task.id)!;
  assert.equal(saved.status, "accepted");
  assert.equal(
    saved.productionWorkerSlot,
    active[0]!.input.basicDesign!.production!.workerSlot,
  );
  assert.equal(
    store.snapshot().tasks.find((t) => t.id === active[1]!.task.id)!.status,
    "failed",
  );
  store.close();
  const next = open();
  assert.equal(next.snapshot().productionPaused, true);
  assert.equal(next.claim({}), null);
  productionCommand(next, "resume_production");
  assert.equal(next.snapshot().productionPaused, false);
  assert.equal(
    next.snapshot().tasks.find((t) => t.id === saved.id)!.status,
    "accepted",
  );
  assert.equal(
    next
      .snapshot()
      .basicDesignOrders.find((o) => o.runId === active[1]!.task.runId)!.status,
    "paused",
  );
  assert.notEqual(claim(next).task.runId, active[1]!.task.runId);
});
test("Modellwechsel bindet wartende Karten beim Fortsetzen an Modell und Denkintensität der neuen Rolle", (t) => {
  const { store, open, ids } = queuedCards(t, [0]);
  const old = store
    .snapshot()
    .tasks.find((t) => t.basicDesign?.productionStage === "implementation")!;
  store.transaction((state) => {
    const pending = state.tasks.find((t) => t.id === old.id)!;
    pending.execution = {
      requested: { model: "old", reasoningEffort: "high", source: "fixture" },
      observed: null,
    };
    pending.sessionId = "previous-model";
  });
  store.close();
  const next = open(
    "basic-test",
    roles.map((r) =>
      r.id !== "implementation"
        ? r
        : {
            ...r,
            revision: hash("new"),
            execution: {
              model: "new",
              reasoningEffort: "max",
              source: "fixture",
            },
          },
    ),
  );
  command(next, "start", { sessionId: ids[0] });
  const c = claim(next);
  assert.equal(c.task.id, old.id);
  assert.equal(c.task.sessionId, null);
  assert.equal(c.input.execution?.model, "new");
  assert.equal(c.input.execution?.reasoningEffort, "max");
  assert.equal(c.task.roleRevision, hash("new"));
});
test("Konfliktarme Vergabe bevorzugt andere Kartentypen und nutzt auch den letzten freien Platz", (t) => {
  const { store, ids } = queuedCards(t, [0, 1, 5]);
  productionCommand(store, "resume_production");
  const codes = [claim(store), claim(store), claim(store)];
  assert.deepEqual(
    codes.map((c) => c.task.basicDesign?.sessionId),
    [ids[0], ids[2], ids[1]],
  );
  assert.ok(
    codes.every(
      (c) => c.task.basicDesign?.productionStage === "implementation",
    ),
  );
});

test("Vorproduktion illustriert die vierte Karte ohne freien Codeplatz und gibt den ersten Platz vor Layoutabschluss frei", (t) => {
  const { store } = fixture(t, false, true, true);
  const project = existingProject(store, 4, 4);
  command(store, "start_basic_design", {
    setId: project.projectId,
    selection: { kind: "all" },
  });
  drain(store);
  const prepared = [];
  for (let i = 0; i < 4; i++) {
    const order = approveCard(store, i);
    for (let j = 0; j < 5; j++) finish(store, claim(store));
    store.advanceProject();
    command(store, "pause", { sessionId: order.id });
    prepared.push(order.id);
  }
  for (const sessionId of prepared) command(store, "start", { sessionId });
  const codes: Claim[] = [];
  const arts: Claim[] = [];
  for (let i = 0; i < 80; i++) {
    store.advanceProject();
    const c = store.claim({});
    if (!c) break;
    if (c.task.basicDesign?.productionStage === "implementation") {
      codes.push(c);
      continue;
    }
    if (c.task.basicDesign?.productionStage === "illustration") arts.push(c);
    finish(store, c);
  }
  assert.equal(codes.length, 3);
  assert.equal(arts.length, 4);
  const ahead = arts.find(
    (a) => !codes.some((c) => a.task.runId === c.task.runId),
  )!;
  assert.equal(ahead.input.basicDesign!.production!.workerSlot, undefined);
  assert.ok(ahead.input.basicDesign!.production!.parallel);
  finish(store, codes[0]!);
  const layout = claim(store);
  assert.equal(layout.task.basicDesign?.productionStage, "layout");
  assert.equal(layout.input.basicDesign!.production!.workerSlot, undefined);
  assert.equal(store.snapshot().sharedProductionOwnerTaskId, null);
  store.fail(
    layout.task.id,
    layout.task.attemptToken!,
    new StudioError("PRODUCTION_LAYOUT_INVALID", "Layout fehlerhaft"),
  );
  store.advanceProject();
  const next = claim(store);
  assert.equal(next.task.runId, ahead.task.runId);
  assert.equal(next.task.basicDesign?.productionStage, "implementation");
  assert.equal(
    next.input.basicDesign!.production!.workspace,
    codes[0]!.input.basicDesign!.production!.workspace,
  );
});
test("Drei Worker reservieren getrennte Karten, Illustration läuft vor Codeannahme und Layout wartet auf beide", (t) => {
  const { store, open } = fixture(t, false, true, true);
  const project = existingProject(store, 4, 4);
  command(store, "start_basic_design", {
    setId: project.projectId,
    selection: { kind: "all" },
  });
  drain(store);
  const codes: Claim[] = [];
  let art: Claim | undefined;
  for (let i = 0; i < 4; i++) approveCard(store, i);
  for (let i = 0; i < 60; i++) {
    store.advanceProject();
    const next = store.claim({});
    if (!next) break;
    const stage = next.task.basicDesign?.productionStage;
    if (stage === "implementation") codes.push(next);
    else if (stage === "illustration") art = next;
    else finish(store, next);
  }
  assert.equal(codes.length, 3);
  assert.equal(
    new Set(codes.map((c) => c.input.basicDesign!.production!.workspace)).size,
    3,
  );
  assert.equal(
    new Set(codes.map((c) => c.input.basicDesign!.production!.definitionId))
      .size,
    3,
  );
  assert.equal(
    new Set(
      codes.map((c) => c.input.basicDesign!.production!.printing!.printingId),
    ).size,
    3,
  );
  assert.ok(art);
  assert.equal(art.task.runId, codes[0]!.task.runId);
  assert.notEqual(
    art.input.basicDesign!.production!.workspace,
    codes[0]!.input.basicDesign!.production!.workspace,
  );
  assert.equal(store.claim({}), null);
  finish(store, art);
  const secondArt = claim(store);
  assert.equal(secondArt.task.basicDesign?.productionStage, "illustration");
  finish(store, codes[0]!);
  const layout = claim(store);
  assert.equal(layout.task.basicDesign!.productionStage, "layout");
  assert.equal(layout.task.runId, codes[0]!.task.runId);
  assert.equal(
    layout.input.basicDesign!.production!.sharedWorkspace,
    undefined,
  );
  assert.equal(layout.input.basicDesign!.production!.privateLayout, true);
  assert.notEqual(
    layout.input.basicDesign!.production!.workspace,
    codes[0]!.input.basicDesign!.production!.workspace,
  );
  assert.equal(layout.task.dependsOn.length, 2);
  store.close();
  const restarted = open();
  const resumed = claim(restarted);
  assert.ok(
    [...codes.slice(1), secondArt, layout].some(
      (c) =>
        c.task.id === resumed.task.id &&
        c.input.basicDesign!.production!.workspace ===
          resumed.input.basicDesign!.production!.workspace,
    ),
  );
});

for (const interruption of [
  "process_exit",
  "controller_stop",
  "explicit_pause",
  "rebase_conflict",
  "changed_runtime",
] as const) {
  test(`Neustart freigegebener Kartenproduktion: ${interruption}`, (t) => {
    const { store, open } = fixture(t, false, true);
    const project = existingProject(store, 2, 2);
    command(store, "start_basic_design", {
      setId: project.projectId,
      selection: { kind: "all" },
    });
    drain(store);
    const sibling = store.snapshot().basicDesignCards[1]!;
    const order = approveCard(store, 0);
    for (let count = 0; count < 5; count++) finish(store, claim(store));
    store.advanceProject();
    const code = claim(store);
    finish(store, code);
    const illustration = claim(store);
    assert.equal(
      illustration.task.basicDesign?.productionStage,
      "illustration",
    );
    const sdkSession = randomUUID();
    store.updateWorker(
      illustration.task.id,
      illustration.task.attemptToken!,
      "session",
      sdkSession,
    );
    if (interruption === "explicit_pause")
      command(store, "pause", { sessionId: order.id });
    if (
      interruption === "controller_stop" ||
      interruption === "rebase_conflict"
    )
      store.fail(
        illustration.task.id,
        illustration.task.attemptToken!,
        new StudioError(
          interruption === "controller_stop"
            ? "CONTROLLER_STOPPING"
            : "PRODUCTION_REBASE_CONFLICT",
          "Konkrete Abbruchursache",
        ),
      );
    command(store, "select_basic_design", {
      sessionId: sibling.currentOrderId,
    });
    store.close();

    const reopened = open(
      interruption === "changed_runtime" ? "changed-runtime" : undefined,
    );
    assert.equal(reopened.basicDesign()?.id, sibling.currentOrderId);
    reopened.advanceProject();
    const detail = reopened.runDetail(order.runId);
    assert.equal(
      detail.tasks.find((task) => task.id === code.task.id)?.status,
      "accepted",
    );
    const first = detail.tasks.find(
      (task) => task.id === illustration.task.id,
    )!;
    if (
      interruption === "explicit_pause" ||
      interruption === "changed_runtime"
    ) {
      assert.equal(detail.run.status, "paused");
      assert.equal(first.status, "stale");
      assert.equal(reopened.claim({}), null);
    } else if (interruption === "rebase_conflict") {
      assert.equal(detail.run.status, "attention");
      assert.equal(first.error?.code, "PRODUCTION_REBASE_CONFLICT");
      assert.equal(reopened.claim({}), null);
    } else {
      assert.equal(detail.run.status, "running");
      assert.equal(first.status, "queued");
      const resumed = claim(reopened);
      assert.equal(resumed.task.id, illustration.task.id);
      assert.equal(resumed.task.attempt, 2);
      assert.equal(resumed.task.sessionId, sdkSession);
      assert.notEqual(
        resumed.task.attemptToken,
        illustration.task.attemptToken,
      );
      assert.equal(
        resumed.input.basicDesign?.production?.artifact.hash,
        illustration.input.basicDesign?.production?.artifact.hash,
      );
      const oldOutcome = reopened.db
        .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=1")
        .get(resumed.task.id);
      assert.equal(
        JSON.parse(oldOutcome!.value as string).sessionId,
        sdkSession,
      );
      assert.throws(
        () =>
          reopened.updateWorker(
            illustration.task.id,
            illustration.task.attemptToken!,
            "activity",
            "Verspätete Meldung",
          ),
        { code: "STALE_ATTEMPT" },
      );
      assert.throws(() => finish(reopened, illustration), {
        code: "STALE_ATTEMPT",
      });
      assert.equal(reopened.claim({}), null);
      finish(reopened, resumed);
      assert.equal(claim(reopened).task.basicDesign?.productionStage, "layout");
    }
  });
}

test("Controllerneustart pausiert die aktive Ausarbeitung auch bei ausgewähltem anderem Grunddesign", (t) => {
  const { store, open } = fixture(t);
  newSet(store);
  drain(store);
  const sibling = store.snapshot().basicDesignCards[1]!;
  const active = approveCard(store, 0);
  claim(store);
  command(store, "select_basic_design", { sessionId: sibling.currentOrderId });
  assert.equal(store.basicDesign()!.id, sibling.currentOrderId);
  store.close();
  const reopened = open();
  assert.equal(reopened.basicDesign()!.id, sibling.currentOrderId);
  assert.equal(
    reopened
      .snapshot()
      .basicDesignOrders.find((order) => order.id === active.id)!.status,
    "paused",
  );
  assert.equal(
    reopened.snapshot().basicDesignCards[1]!.status,
    "awaiting_approval",
  );
});

test("Neue Grunddesignrunden und freigegebene Karten nutzen freie Worker neben einem laufenden Auftrag", (t) => {
  const { store } = fixture(t);
  newSet(store, [
    "Erste Karte",
    "Freigegebener Nachfolger",
    "Direkte Überarbeitung",
    "Unberührte Karte",
  ]);
  drain(store);
  const original = store.basicDesign()!;
  const unchanged = store.snapshot().basicDesignCards[3]!;
  const active = approveCard(store, 0),
    author = claim(store);
  const following = approveCard(store, 1);
  const revised = store.snapshot().basicDesignCards[2]!;
  command(store, "start_basic_design", {
    setId: original.set.id,
    selection: { kind: "cards", targetIds: [revised.targetId] },
    directives: "Diese Karte im Grunddesign unmittelbar überarbeiten.",
  });
  const designOrder = store.basicDesign()!;
  store.advanceProject();
  store.advanceProject();
  const other = [claim(store), claim(store)];
  assert.deepEqual(
    new Set(other.map((work) => work.input.basicDesign!.sessionId)),
    new Set([following.id, designOrder.id]),
  );
  assert.equal(
    store.snapshot().tasks.filter((task) => task.status === "running").length,
    3,
  );
  assert.equal(store.claim({}), null);
  assert.equal(
    store.snapshot().tasks.find((task) => task.id === author.task.id)!
      .attemptToken,
    author.task.attemptToken,
  );
  for (const work of [author, ...other]) finish(store, work);
  for (let count = 0; count < 50; count++) {
    store.advanceProject();
    const orders = store.snapshot().basicDesignOrders;
    if (
      orders.find((order) => order.id === active.id)!.status === "elaborated" &&
      orders.find((order) => order.id === following.id)!.status ===
        "elaborated" &&
      orders.find((order) => order.id === designOrder.id)!.status ===
        "awaiting_approval"
    )
      break;
    const work = store.claim({ fixture: "parallel-cards-design" });
    if (work) finish(store, work);
  }
  assert.equal(
    store
      .snapshot()
      .basicDesignOrders.find((order) => order.id === designOrder.id)!.status,
    "awaiting_approval",
  );
  assert.equal(store.snapshot().basicDesignCards[2]!.approval, null);
  assert.deepEqual(store.snapshot().basicDesignCards[3], unchanged);
});

test("Rückgabe einer vorgemerkten Karte ins Grunddesign entzieht nur ihre Freigabe und entfernt sie aus der Warteschlange", (t) => {
  const { store } = fixture(t);
  newSet(store, ["Upgrade", "Kontakt", "Werkzeug"]);
  drain(store);
  approveCard(store, 0);
  const queued = approveCard(store, 1);
  assert.equal(queued.status, "queued");
  command(store, "pause");
  const first = store.snapshot().basicDesignCards[0]!;
  command(store, "start_basic_design", {
    setId: queued.set.id,
    selection: { kind: "cards", targetIds: queued.scope.targetIds },
    directives: "Wirkung einfacher gestalten.",
  });
  const current = store.basicDesign()!;
  assert.equal(current.status, "designing");
  assert.equal(store.snapshot().basicDesignCards[1]!.approval, null);
  assert.deepEqual(store.snapshot().basicDesignCards[0], first);
  assert.equal(
    store.snapshot().basicDesignOrders.find((order) => order.id === queued.id)!
      .status,
    "superseded",
  );
  drain(store);
  store.advanceProject();
  assert.equal(store.basicDesign()!.id, current.id);
  assert.equal(store.basicDesign()!.status, "awaiting_approval");
});

test("Drei unabhängige Perspektiven, integrierte Iteration und explizite exakte menschliche Freigabe führen erst danach zur Ausarbeitung", (t) => {
  const { store } = fixture(t);
  newSet(store);
  assert.deepEqual(
    store.snapshot().tasks.map((task) => task.roleId),
    [...basicDesignRoles, "coordinator"],
  );
  const perspectives = [claim(store), claim(store), claim(store)];
  assert.equal(
    new Set(perspectives.map((selected) => selected.input.instructions)).size,
    3,
  );
  assert.match(
    perspectives.find(
      (selected) => selected.task.roleId === "designer-systems",
    )!.input.instructions,
    /Deckplätze/,
  );
  assert.match(
    perspectives.find(
      (selected) => selected.task.roleId === "designer-experience",
    )!.input.instructions,
    /Merklast/,
  );
  assert.match(
    perspectives.find((selected) => selected.task.roleId === "designer-world")!
      .input.instructions,
    /historischen Anschlüssen/,
  );
  assert.equal(store.claim({}), null);
  for (const perspective of perspectives) {
    assert.deepEqual(perspective.input.dependencies, []);
    assert.equal(perspective.input.basicDesign!.previousDraft, null);
    assert.equal(perspective.input.basicDesign!.approvedDraft, null);
    assert.match(perspective.input.setBrief.body, /NEUER SETBRIEF/);
    assert.doesNotMatch(
      perspective.input.instructions,
      /LEGACY|ALTER MW-BRIEF/,
    );
    finish(store, perspective);
  }
  const integration = claim(store);
  assert.equal(integration.task.roleId, "coordinator");
  assert.equal((integration.input.dependencies as unknown[]).length, 3);
  finish(store, integration, output(integration.input, "iterate"));
  store.advanceProject();
  const first = store.basicDesign()!.latestDraft!;
  assert.equal(store.basicDesign()!.iteration, 2);
  const second = claim(store);
  assert.deepEqual(second.input.basicDesign!.previousDraft, first);
  assert.match(
    second.input.basicDesign!.directives,
    /nicht automatisch abschwächen/,
  );
  finish(store, second);
  drain(store);
  const session = store.basicDesign()!;
  assert.equal(session.status, "awaiting_approval");
  assert.equal(session.iterations.length, 2);
  assert.equal(session.approval, null);
  assert.equal(store.snapshot().tasks.length, 4);
  assert.equal(store.claim({}), null);
  assert.throws(
    () =>
      command(store, "approve_basic_design", {
        sessionId: session.id,
        draftHash: first.hash,
        targetIds: session.scope.targetIds,
      }),
    { code: "BASIC_DESIGN_STALE_APPROVAL" },
  );
  assert.throws(
    () =>
      command(store, "approve_basic_design", {
        sessionId: session.id,
        draftHash: session.latestDraft!.hash,
        targetIds: session.scope.targetIds.slice(1),
      }),
    { code: "BASIC_DESIGN_STALE_APPROVAL" },
  );
  const request: Command = {
    command: "approve_basic_design",
    payload: {
      sessionId: session.id,
      draftHash: session.latestDraft!.hash,
      targetIds: session.scope.targetIds,
    },
    idempotencyKey: randomUUID(),
    expectedRevision: store.snapshot().revision,
  };
  const revision = store.command(request);
  assert.equal(store.command(request), revision);
  assert.equal(store.basicDesign()!.status, "elaborating");
  assert.deepEqual(
    store.snapshot().tasks.map((task) => task.roleId),
    ["coordinator", "rules-editor", "naming-editor"],
  );
  drain(store);
  assert.equal(store.basicDesign()!.status, "elaborated");
  assert.equal(store.basicDesign()!.elaborations[0]!.cards.length, 2);
  assert.equal(store.basicDesign()!.specialistReports.length, 2);
  assert.equal(store.basicDesign()!.approvalHistory.length, 1);
  assert.equal(store.snapshot().setProject, null);
});

test("Ohne menschliche Freigabe kann auch ein eingeplanter Ausarbeitungsauftrag nicht claimen", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  store.transaction((state) => {
    const session = store.basicDesign()!;
    state.run!.status = "running";
    store.basicTask(
      state,
      session,
      "elaboration",
      "coordinator",
      session.scope.targetIds,
    );
  });
  assert.throws(() => store.claim({}), {
    code: "BASIC_DESIGN_APPROVAL_REQUIRED",
  });
  assert.equal(store.basicDesign()!.approval, null);
});

test("Typ- und Teilkartenauswahl eines neuen Sets bleiben fixiert und entziehen nur dem wieder geöffneten Teil die Freigabe", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  approve(store);
  const original = store.basicDesign()!;
  command(store, "pause");
  command(store, "start_basic_design", {
    setId: original.set.id,
    selection: { kind: "type", cardType: "upgrade" },
    directives: "Dieses Upgrade offensiver und interessanter neu bedenken.",
  });
  const subset = store.basicDesign()!;
  assert.equal(subset.set.id, original.set.id);
  assert.equal(subset.scope.targetIds.length, 1);
  const selected = original.latestDraft!.cards.find(
    (card) => card.cardType === "upgrade",
  )!;
  assert.deepEqual(subset.scope.targetIds, [selected.targetId]);
  assert.match(subset.scope.targets[0]!.seed, /Attraktive eigene Wirkung/);
  const historical = store
    .snapshot()
    .basicDesignOrders.find((session) => session.id === original.id)!;
  assert.deepEqual(
    historical.approval!.activeTargetIds,
    original.scope.targetIds.filter((id) => id !== selected.targetId),
  );
  assert.deepEqual(historical.approvalHistory, original.approvalHistory);
  assert.deepEqual(historical.iterations, original.iterations);
  drain(store);
  const before = store.basicDesign()!;
  command(store, "iterate_basic_design", {
    sessionId: before.id,
    draftHash: before.latestDraft!.hash,
    directives: "Ertrag stärker, Voraussetzung dafür konkreter.",
  });
  assert.equal(store.basicDesign()!.approval, null);
  assert.deepEqual(store.basicDesign()!.scope, before.scope);
  drain(store);
  approve(store);
  command(store, "pause");
  command(store, "start_basic_design", {
    setId: original.set.id,
    selection: { kind: "cards", targetIds: [original.scope.targetIds[1]] },
    directives: "Nur diese Ressource prüfen.",
  });
  assert.deepEqual(store.basicDesign()!.scope.targetIds, [
    original.scope.targetIds[1],
  ]);
  assert.equal(store.basicDesign()!.scope.targets[0]!.cardType, "resource");
});

test("Eine ausgewiesene mechanische Änderung in der Ausarbeitung kehrt mit Begründung ins Basisdesign zurück", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  approve(store);
  const author = claim(store);
  const draft = store.basicDesign()!.latestDraft!;
  finish(store, author, {
    result: result({
      kind: "basic_design_elaboration",
      approvedDraftHash: draft.hash,
      outcome: "requires_basic_design",
      reason:
        "Die vorgeschlagene Abschwächung würde den freigegebenen starken Einsatzgrund ersetzen.",
      cards: [],
    }),
    usage: { input: 1, cached: 0, output: 1 },
  });
  assert.equal(
    store.claim({}),
    null,
    "Veraltete nachgelagerte Fachaufträge starten nicht.",
  );
  store.advanceProject();
  assert.equal(store.basicDesign()!.iteration, 2);
  assert.equal(store.basicDesign()!.status, "designing");
  assert.equal(store.basicDesign()!.approval, null);
  assert.match(store.basicDesign()!.directives, /Abschwächung/);
  assert.equal(store.basicDesign()!.elaborations.length, 0);
  assert.equal(store.basicDesign()!.approvalHistory.length, 1);
});

test("Ungültige Kartenideen und veraltete Studiorevision scheitern sichtbar ohne halben Basiszyklus", (t) => {
  const { store } = fixture(t);
  assert.throws(
    () =>
      command(store, "start_basic_design", {
        newSet: { title: "Leer", brief: "Leerer Test", seeds: "keine Liste" },
        directives: "Entwerfen.",
      }),
    { code: "BASIC_DESIGN_EMPTY_SELECTION" },
  );
  assert.equal(store.basicDesign(), null);
  newSet(store);
  assert.throws(
    () =>
      store.command({
        command: "pause",
        payload: {},
        idempotencyKey: randomUUID(),
        expectedRevision: -1,
      }),
    { code: "REVISION_CONFLICT" },
  );
  assert.equal(store.basicDesign()!.status, "designing");
});

test("Ein Setauftrag darf ohne Karten beginnen; erste Ideen erzeugen anschließend eigene Karteneinträge", (t) => {
  const { store } = fixture(t);
  command(store, "start_basic_design", {
    newSet: {
      title: "Noch eine Idee",
      brief: "Wartung ohne unnötige Nebenregeln.",
    },
    directives: "Einfach und spielstark.",
  });
  const order = store.basicDesign()!;
  assert.equal(order.status, "paused");
  assert.equal(store.snapshot().basicDesignCards.length, 0);
  assert.equal(store.snapshot().tasks.length, 0);
  command(store, "add_basic_design_cards", {
    sessionId: order.id,
    seeds: ["Ein nützliches Upgrade", "Ein Runnerwerkzeug"],
  });
  assert.equal(store.basicDesign()!.id, order.id);
  assert.equal(store.snapshot().basicDesignCards.length, 2);
  assert.equal(store.snapshot().tasks.length, 4);
  drain(store);
  assert.ok(
    store
      .snapshot()
      .basicDesignCards.every(
        (card) => card.current && card.orderIds.length === 1,
      ),
  );
});

test("Fünf Karten bleiben fünf Einträge: mehrere Auftragsverknüpfungen, ein Stand und direkt ansprechbare verbleibende Karten", (t) => {
  const { store, open } = fixture(t);
  newSet(store, ["Upgrade", "Werkzeug", "Kontakt", "Diagnose", "Neustart"]);
  drain(store);
  const original = store.basicDesign()!;
  const sharedId = original.scope.targetIds[4]!;
  command(store, "start_basic_design", {
    title: "Nur Neustart",
    setId: original.set.id,
    selection: { kind: "cards", targetIds: [sharedId] },
    directives: "Marker bleiben nach Entfernen des Programms liegen.",
  });
  const next = store.basicDesign()!;
  const selected = claim(store);
  assert.deepEqual(selected.input.basicDesign!.previousDraft!.cards, [
    original.latestDraft!.cards[4],
  ]);
  assert.deepEqual(
    selected.input.basicDesign!.relatedOrders!.map((order) => order.id),
    [original.id, next.id],
  );
  assert.deepEqual(
    selected.input.basicDesign!.relatedOrders!.map((order) => order.targetIds),
    [[sharedId], [sharedId]],
  );
  finish(store, selected);
  drain(store);
  const revised = store.basicDesign()!;
  const snapshot = store.snapshot();
  assert.equal(snapshot.basicDesignCards.length, 5);
  assert.equal(
    new Set(
      snapshot.basicDesignCards.map((card) => card.setId + ":" + card.targetId),
    ).size,
    5,
  );
  const shared = snapshot.basicDesignCards.find(
    (card) => card.targetId === sharedId,
  )!;
  assert.deepEqual(shared.orderIds, [original.id, revised.id]);
  assert.equal(shared.currentOrderId, revised.id);
  assert.deepEqual(shared.current!.sketch, revised.latestDraft!.cards[0]);
  assert.deepEqual(shared.history[0]!.sketch, original.latestDraft!.cards[4]);
  assert.equal(shared.status, "awaiting_approval");
  const remaining = snapshot.basicDesignOrders.find(
    (order) => order.id === original.id,
  )!;
  assert.deepEqual(
    remaining.scope.targetIds.toSorted(),
    original.scope.targetIds.filter((id) => id !== sharedId).toSorted(),
  );
  assert.deepEqual(remaining.linkedTargetIds, original.scope.targetIds);
  assert.throws(
    () =>
      command(store, "approve_basic_design", {
        sessionId: original.id,
        draftHash: original.latestDraft!.hash,
        targetIds: original.scope.targetIds,
      }),
    { code: "BASIC_DESIGN_STALE_APPROVAL" },
  );
  assert.equal(store.basicDesign()!.id, revised.id);
  command(store, "approve_basic_design", {
    sessionId: remaining.id,
    draftHash: remaining.latestDraft!.hash,
    targetIds: remaining.scope.targetIds,
  });
  assert.equal(store.basicDesign()!.id, remaining.id);
  assert.ok(
    store
      .snapshot()
      .tasks.every((task) => !task.basicDesign!.targetIds.includes(sharedId)),
  );
  drain(store);
  assert.equal(
    store
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === sharedId)!.approval,
    null,
  );
  assert.deepEqual(
    store
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === sharedId),
    shared,
  );
  command(store, "select_basic_design", { sessionId: revised.id });
  assert.deepEqual(store.basicDesign()!.latestDraft, revised.latestDraft);
  store.close();
  const reopened = open();
  assert.deepEqual(
    reopened
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === sharedId),
    shared,
  );
  approve(reopened);
  drain(reopened);
  const elaborated = reopened
    .snapshot()
    .basicDesignCards.filter((card) => card.status === "elaborated");
  assert.deepEqual(
    elaborated.map((card) => card.targetId).toSorted(),
    original.scope.targetIds.toSorted(),
  );
  for (const card of elaborated) {
    assert.equal(card.current!.sketch.targetId, card.targetId);
  }
});

test("Ausdrückliche Bestandsbereinigung übernimmt überlappende alte Aufträge ohne Änderung ihrer Eingaben oder Ausgaben", (t) => {
  const { store } = fixture(t);
  newSet(store, ["Upgrade", "Kontakt", "Neustart"]);
  drain(store);
  const first = store.basicDesign()!;
  const selectedId = first.scope.targetIds[2]!;
  command(store, "start_basic_design", {
    setId: first.set.id,
    selection: { kind: "cards", targetIds: [selectedId] },
    directives: "Die neuere Vorgabe.",
  });
  drain(store);
  const second = store.basicDesign()!;
  // Exact shape of the old persisted state, before a shared card registry existed.
  for (const order of [first, second])
    for (const iteration of order.iterations) delete iteration.inputDraft;
  store.writeMeta("basic-design", {
    currentId: second.id,
    sessions: [first, second],
  });
  const inputs = store.db
    .prepare("SELECT * FROM inputs ORDER BY taskId,attempt")
    .all();
  const outputs = store.db
    .prepare("SELECT * FROM outputs ORDER BY taskId,attempt")
    .all();
  assert.equal(store.snapshot().basicDesignNeedsReconciliation, true);
  assert.throws(
    () =>
      command(store, "iterate_basic_design", {
        sessionId: second.id,
        draftHash: second.latestDraft!.hash,
        directives: "Weiter.",
      }),
    { code: "BASIC_DESIGN_RECONCILIATION_REQUIRED" },
  );
  command(store, "reconcile_basic_design", {
    titles: {
      [first.id]: "Zusatzkarten",
      [second.id]: "Neustart überarbeiten",
    },
  });
  assert.equal(store.snapshot().basicDesignNeedsReconciliation, false);
  const cards = store.snapshot().basicDesignCards;
  assert.equal(cards.length, 3);
  assert.deepEqual(
    cards.find((card) => card.targetId === selectedId)!.orderIds,
    [first.id, second.id],
  );
  assert.deepEqual(
    cards.find((card) => card.targetId === selectedId)!.history[0]!.sketch,
    first.latestDraft!.cards[2],
  );
  assert.deepEqual(store.basicDesign()!.latestDraft, second.latestDraft);
  assert.equal(
    store.snapshot().basicDesignOrders.find((order) => order.id === first.id)!
      .scope.targetIds.length,
    2,
  );
  assert.deepEqual(
    store.db.prepare("SELECT * FROM inputs ORDER BY taskId,attempt").all(),
    inputs,
  );
  assert.deepEqual(
    store.db.prepare("SELECT * FROM outputs ORDER BY taskId,attempt").all(),
    outputs,
  );
  command(store, "reconcile_basic_design");
  assert.deepEqual(store.snapshot().basicDesignCards, cards);
});

test("Eine Teilüberarbeitung bewahrt die Freigabe der übrigen Karten und setzt ihre Ausarbeitung ohne neue Designrunde fort", (t) => {
  const { store } = fixture(t);
  newSet(store, ["Upgrade", "Kontakt", "Neustart"]);
  drain(store);
  approve(store);
  const original = store.basicDesign()!;
  command(store, "pause");
  command(store, "start_basic_design", {
    setId: original.set.id,
    selection: { kind: "cards", targetIds: [original.scope.targetIds[2]] },
    directives: "Nur das Programm neu bedenken.",
  });
  drain(store);
  const remaining = store
    .snapshot()
    .basicDesignOrders.find((order) => order.id === original.id)!;
  assert.equal(remaining.needsElaboration, true);
  assert.equal(remaining.needsIteration, false);
  assert.equal(remaining.approval!.sourceDraftHash, original.latestDraft!.hash);
  assert.deepEqual(remaining.approvalHistory, original.approvalHistory);
  command(store, "start", { sessionId: remaining.id });
  assert.equal(store.basicDesign()!.status, "elaborating");
  assert.equal(store.basicDesign()!.iteration, original.iteration);
  assert.ok(
    store
      .snapshot()
      .tasks.every((task) =>
        ["elaboration", "specialist"].includes(task.basicDesign!.kind),
      ),
  );
  assert.ok(
    store
      .snapshot()
      .tasks.every(
        (task) =>
          !task.basicDesign!.targetIds.includes(original.scope.targetIds[2]!),
      ),
  );
  drain(store);
  assert.equal(store.basicDesign()!.approvalHistory.length, 1);
  assert.equal(
    store
      .snapshot()
      .basicDesignCards.filter((card) => card.status === "elaborated").length,
    2,
  );
});

test("Neustart bewahrt abgeschlossene Entwürfe und pausiert aktive Basisarbeit bis zur bewussten Fortsetzung", (t) => {
  const f = fixture(t);
  newSet(f.store);
  finish(f.store, claim(f.store));
  const first = f.store.basicDesign()!.iterations[0]!.perspectives;
  f.store.close();
  const reopened = f.open("basic-tool-update");
  assert.equal(reopened.basicDesign()!.status, "paused");
  assert.deepEqual(reopened.basicDesign()!.iterations[0]!.perspectives, first);
  command(reopened, "start");
  drain(reopened);
  assert.equal(reopened.basicDesign()!.status, "awaiting_approval");
});

for (const change of ["runtime", "source", "role"] as const)
  test(`Fehlgeschlagenes Grunddesign führt eigene Vorarbeit mit aktuellen Quellen fort, Rollenwechsel bleibt getrennt: ${change}`, (t) => {
    const f = fixture(t);
    const existing = existingProject(f.store, 2, 2);
    // The basic order uses its current bound brief, independently of an older
    // project's historical elaboration binding, as in an additional-card order.
    const project = structuredClone(
      f.store.projects.getProject(existing.projectId),
    );
    project.binding.sourceRevision = hash("older-project-binding");
    f.store.db
      .prepare("UPDATE set_projects SET value=? WHERE id=?")
      .run(JSON.stringify(project), project.id);
    command(f.store, "start_basic_design", {
      setId: project.id,
      selection: { kind: "all" },
      directives: "Nur Vorschläge",
    });
    const first = claim(f.store);
    const sdkSession = randomUUID();
    f.store.updateWorker(
      first.task.id,
      first.task.attemptToken!,
      "session",
      sdkSession,
    );
    f.store.fail(
      first.task.id,
      first.task.attemptToken!,
      new Error("max_output_tokens"),
    );
    const original = f.store.db
      .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
      .get(first.task.id)!;
    f.store.close();
    const roleSet = structuredClone(roles);
    const nextSource = structuredClone(f.store.bundle);
    if (change === "source") {
      nextSource.authoringSources[0]!.body += " Geänderte Fachregeln.";
      nextSource.authoringSources[0]!.hash = hash(
        nextSource.authoringSources[0]!.body,
      );
    }
    if (change === "role")
      roleSet.find((role) => role.id === first.task.roleId)!.revision =
        hash("changed-role");
    const resumed = f.open("runtime-v2", roleSet, nextSource);
    command(resumed, "retry", { taskId: first.task.id });
    const retried = resumed
      .snapshot()
      .tasks.find((task) => task.id === first.task.id)!;
    assert.equal(retried.sessionId, change !== "role" ? sdkSession : null);
    if (change === "runtime") {
      assert.equal(
        resumed.runtimeSourceRevisionsEquivalent(
          first.task.sourceRevision,
          retried.sourceRevision,
        ),
        false,
      );
      assert.equal(
        resumed.runtimeSourceRevisionsEquivalent(
          first.task.sourceRevision,
          retried.sourceRevision,
          true,
        ),
        true,
      );
    }
    command(resumed, "start");
    const next = claim(resumed);
    assert.equal(next.task.id, first.task.id);
    assert.equal(next.task.attempt, 2);
    assert.equal(next.task.sessionId, change !== "role" ? sdkSession : null);
    assert.equal(
      next.input.sourceContexts.find(
        (source) =>
          source.sourcePath === nextSource.authoringSources[0]!.sourcePath,
      )!.body,
      nextSource.authoringSources[0]!.body,
    );
    assert.deepEqual(
      resumed.db
        .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=1")
        .get(first.task.id),
      original,
    );
  });

test("Grobe Ganzsetentwürfe verwenden in SDK-Schema und Validator dieselbe größere Phasengrenze", (t) => {
  const { store } = fixture(t);
  newSet(
    store,
    Array.from({ length: 65 }, (_, index) => `Arbeitsidee ${index + 1}`),
  );
  const selected = claim(store);
  const value = output(selected.input);
  const body = JSON.parse(value.result.proposal!.body);
  for (const card of body.cards)
    card.effect +=
      " Konkrete motivierte Wirkung mit Vorteilen und Gegenmöglichkeiten.".repeat(
        10,
      );
  value.result.proposal!.body = JSON.stringify(body);
  assert.ok(value.result.proposal!.body.length > MAX_PROPOSAL_BODY_CHARACTERS);
  assert.ok(
    value.result.proposal!.body.length < MAX_BASIC_DESIGN_BODY_CHARACTERS,
  );
  assert.throws(() => validateResult(value.result), {
    code: "INVALID_WORKER_RESULT",
  });
  assert.equal(
    resultSchemaForInput(selected.input).properties.proposal.anyOf[1]!
      .properties!.body.maxLength,
    MAX_BASIC_DESIGN_BODY_CHARACTERS,
  );
  assert.equal(validateResult(value.result, true), value.result);
  finish(store, selected, value);
  assert.equal(
    store.basicDesign()!.iterations[0]!.perspectives[0]!.cards.length,
    65,
  );
});

function existingProject(store: StudioStore, slots = 65, cards = 60) {
  return store.transaction((state) => {
    const projectId = randomUUID();
    store.projects.createProject(projectId, {
      title: { de: "Bestehendes Set", en: "Existing Set" },
      goal: "Bestehende Karten erhalten.",
      binding: {
        setBriefHash: hash("old-brief"),
        defaultsHash: hash("defaults"),
        sourceRevision: store.semanticSourceRevision(),
      },
      allowedKinds: ["theory"],
      phase: "cards",
    });
    const commit = (content: SetArtifactContent) => {
      const project = store.projects.getProject(projectId);
      const revision = store.projects.proposeArtifact(projectId, {
        expectedSetRevision: project.setRevision,
        predecessorRevisionId: null,
        content,
        author: {
          taskId: `old-author-${randomUUID()}`,
          roleId: "coordinator",
          sessionId: randomUUID(),
          inputHash: hash("old-author"),
        },
      });
      store.projects.applyDesignDecisions(projectId, project.setRevision, [
        {
          kind: "design_revision_commit",
          revisionId: revision.id,
          revisionHash: revision.hash,
          authorInputHash: revision.author.inputHash,
          reviewer: {
            taskId: `old-review-${randomUUID()}`,
            roleId: "review-acceptance",
            sessionId: randomUUID(),
            inputHash: hash("old-review"),
          },
          decision: "commit",
          reason: "Bestehender unabhängig angenommener Kartenstand.",
        },
      ]);
    };
    commit({
      kind: "set_skeleton",
      slots: Array.from({ length: slots }, (_, index) => ({
        id: `s${index + 1}`,
        state: "active",
        side: "corp",
        cardType: index < 5 ? "upgrade" : "operation",
        rarity: "common",
        function: "Bestehende Funktion",
        complexityTarget: "Einfach",
        deckIdeas: ["Aufbau"],
      })),
    });
    for (let index = 0; index < cards; index++)
      commit(
        fullCard({
          targetId: `card:s${index + 1}`,
          side: "corp",
          cardType: index < 5 ? "upgrade" : "operation",
          workingTitle: `Alte Karte ${index + 1}`,
          effect: "Bestehender Effekt",
          workingValues: "2",
          function: "Aufbau",
          strengths: "Ertrag",
          weaknesses: "Kosten",
        }),
      );
    const runId = randomUUID();
    state.run = {
      id: runId,
      name: "Alter pausierter 21-Aufgaben-Plan",
      status: "paused",
      createdAt: new Date().toISOString(),
      startedAt: null,
      activeMs: 0,
      limits: {
        concurrency: 3,
        maxTasks: 100,
        maxMinutes: null,
        tokenBudget: null,
      },
      usage: { input: 0, cached: 0, output: 0 },
      reason: "Bewusst pausiert.",
    };
    for (let index = 0; index < 21; index++)
      store.enqueue(state, {
        roleId: "coordinator",
        cardId: null,
        objective: `Alter angenommener Auftrag ${index + 1}`,
      });
    store.saveWorkflow({
      schemaVersion: 1,
      projectId,
      status: "paused",
      reason: "Bewusst pausiert.",
      sourceRunId: runId,
      runId,
      action: "work",
      concurrency: 3,
      targetSlots: slots,
      slotRange: { min: slots, max: slots },
      macroEvidence: {
        historical: true,
        runId,
        setBrief: store.bundle.setBrief,
        tasks: [],
      },
      pendingDecisions: [],
      acceptedPlan: null,
      issues: [],
      roundBaselineDigest: null,
    });
    return {
      projectId,
      runId,
      heads: store.projects.getProject(projectId).artifactHeads,
    };
  });
}

test("Ein bestehender pausierter65/60-Auftrag bleibt samt21 Aufgaben erhalten und sein alter Controllerpfad startet im Basiszyklus nicht", (t) => {
  const { store } = fixture(t);
  const original = existingProject(store);
  const oldTasks = store.runDetail(original.runId).tasks;
  command(store, "start_basic_design", {
    selection: { kind: "type", cardType: "upgrade" },
    directives: "Die fünf Upgrades als starke Basisideen neu betrachten.",
  });
  assert.deepEqual(store.basicDesign()!.scope.targetIds, [
    "card:s1",
    "card:s2",
    "card:s3",
    "card:s4",
    "card:s5",
  ]);
  const controller = new StudioController(
    store,
    {
      async execute(input) {
        return output(input);
      },
    },
    repository,
  );
  store.fillWorkReserve = () => {
    throw new Error("Alter Vorrat darf diesen Auftrag nicht steuern.");
  };
  store.ensureProjectSetReview = () => {
    throw new Error("Keine alte Pflichtgesamtprüfung im Basisdesign.");
  };
  store.advanceProject();
  assert.equal(controller.fatal, null);
  drain(store);
  assert.deepEqual(store.runDetail(original.runId).tasks, oldTasks);
  assert.deepEqual(
    store.projects.getProject(original.projectId).artifactHeads,
    original.heads,
  );
  assert.deepEqual(store.snapshot().setProject!.counts, {
    slots: 65,
    cards: 60,
    open: 0,
  });
  assert.equal(store.snapshot().setProject!.status, "paused");
  approve(store);
  command(store, "pause");
  command(store, "start");
  assert.equal(store.basicDesign()!.status, "elaborating");
  assert.equal(store.snapshot().setProject!.status, "paused");
  assert.throws(() => command(store, "start_project"), {
    code: "BASIC_DESIGN_OWNS_WORKSPACE",
  });
});

test("Zusätzliche Vorschläge bleiben im bestehenden Set und erhalten dessen Karten und Freigaben", (t) => {
  const { store, open } = fixture(t);
  const original = existingProject(store, 6, 6);
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "cards", targetIds: ["card:s1"] },
  });
  drain(store);
  approve(store);
  drain(store);
  const existingCard = structuredClone(store.snapshot().basicDesignCards[0]!);
  const canonical = store.basicTargets(original.projectId).targets;
  const seeds = Array.from({ length: 32 }, (_, index) => ({
    title: `Ergänzung ${index + 1}`,
    side: index < 16 ? "corp" : "runner",
    cardType: index < 16 ? "ice" : "program",
    seed: "Eine zusätzliche eigenständige Idee; nur Vorschlagsdesign.",
  }));
  command(store, "start_basic_design", {
    setId: original.projectId,
    title: "32 Ergänzungsvorschläge",
    selection: { kind: "seeds", seeds },
  });
  const order = store.basicDesign()!;
  assert.equal(order.set.kind, "existing");
  assert.equal(order.set.id, original.projectId);
  assert.equal(order.scope.targets.length, 32);
  assert.equal(new Set(order.scope.targetIds).size, 32);
  assert.ok(
    order.scope.targetIds.every(
      (id) => !canonical.some((card) => card.id === id),
    ),
  );
  assert.deepEqual(
    store
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === "card:s1"),
    existingCard,
  );
  assert.deepEqual(
    store.projects.getProject(original.projectId).artifactHeads,
    original.heads,
  );
  const work = claim(store);
  assert.equal(work.input.basicDesign!.scope.targets.length, 32);
  assert.equal(work.input.setOverview.length, 38);
  assert.ok(
    work.input.sourceContexts.some((source) =>
      /AKTUELLE MECHANIK/.test(source.body),
    ),
  );
  assert.equal(work.input.basicDesign!.approvedDraft, null);
  store.close();
  const reopened = open();
  assert.equal(reopened.basicTargets(original.projectId).targets.length, 38);
  assert.deepEqual(
    reopened
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === "card:s1"),
    existingCard,
  );
  command(reopened, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "cards", targetIds: [order.scope.targetIds[0]!] },
  });
  assert.equal(
    reopened.basicDesign()!.scope.targets[0]!.id,
    order.scope.targetIds[0],
  );
  assert.deepEqual(
    reopened
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === "card:s1"),
    existingCard,
  );
});

test("Ergänzungsauftrag bindet 16 neue Karten mit acht Karten je Seite und offenen Typen, ohne bestehende Freigaben zu ändern", (t) => {
  const { store, open } = fixture(t);
  const original = existingProject(store, 6, 6);
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "cards", targetIds: ["card:s1"] },
  });
  drain(store);
  approve(store);
  drain(store);
  const existingCard = structuredClone(store.snapshot().basicDesignCards[0]!);
  const selection = {
    kind: "additions",
    count: 16,
    sideCounts: { runner: 8, corp: 8 },
  };
  const directives =
    "Tagging, Schaden und Traces mit vielseitigen Karten bereichern.";
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection,
    directives,
  });
  const order = store.basicDesign()!;
  assert.equal(order.set.id, original.projectId);
  assert.deepEqual(order.scope.selector, selection);
  assert.equal(order.directives, directives);
  assert.equal(order.approval, null);
  assert.equal(new Set(order.scope.targetIds).size, 16);
  for (const side of ["runner", "corp"])
    assert.equal(
      order.scope.targets.filter((target) => target.side === side).length,
      8,
    );
  assert.ok(order.scope.targets.every((target) => target.cardType === null));
  assert.deepEqual(
    store.projects.getProject(original.projectId).artifactHeads,
    original.heads,
  );
  assert.deepEqual(
    store
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === "card:s1"),
    existingCard,
  );

  const work = claim(store);
  assert.equal(work.input.basicDesign!.scope.targets.length, 16);
  assert.equal(work.input.basicDesign!.directives, directives);
  assert.equal(work.input.setOverview.length, 22);
  const sketches = order.scope.targets.map((target, index) => ({
    targetId: target.id,
    side: target.side,
    cardType:
      target.side === "runner"
        ? index % 2
          ? "program"
          : "resource"
        : index % 2
          ? "ice"
          : "operation",
    workingTitle: `Neue Karte ${index + 1}`,
    effect: "Eine eigenständige Wirkung.",
    workingValues: "2 Credits",
    function: "Unterstützt den beauftragten Bereich.",
    strengths: "Vielseitig einsetzbar.",
    weaknesses: "Benötigt Vorbereitung.",
  }));
  assert.equal(basicSketches(sketches, order.scope.targets).length, 16);
  assert.throws(
    () =>
      basicSketches(
        [{ ...sketches[0], side: "corp" }, ...sketches.slice(1)],
        order.scope.targets,
      ),
    { code: "BASIC_DESIGN_SCOPE_MISMATCH" },
  );
  assert.throws(
    () =>
      basicSketches(
        [{ ...sketches[0], cardType: "ice" }, ...sketches.slice(1)],
        order.scope.targets,
      ),
    { code: "BASIC_DESIGN_SCOPE_MISMATCH" },
  );
  store.close();
  const reopened = open();
  assert.deepEqual(reopened.basicDesign()!.scope.selector, selection);
  assert.equal(reopened.basicTargets(original.projectId).targets.length, 22);
  assert.deepEqual(
    reopened
      .snapshot()
      .basicDesignCards.find((card) => card.targetId === "card:s1"),
    existingCard,
  );
});

test("Ergänzungsaufträge erlauben einseitige und ungerade Aufteilungen und weisen ungültige Vorgaben atomar ab", (t) => {
  const { store } = fixture(t);
  const original = existingProject(store, 6, 6);
  const selection = {
    kind: "additions",
    count: 16,
    sideCounts: { runner: 8, corp: 8 },
  };
  const invalid = [
    ...[0, 81, 1.5, "16", undefined].map((count) => ({
      selection: { ...selection, count },
      code: "BASIC_DESIGN_ADDITION_COUNT_INVALID",
    })),
    ...[
      null,
      undefined,
      { runner: 8, corp: 7 },
      { runner: -1, corp: 17 },
      { runner: 7.5, corp: 8.5 },
      { runner: "8", corp: 8 },
    ].map((sideCounts) => ({
      selection: { ...selection, sideCounts },
      code: "BASIC_DESIGN_ADDITION_SPLIT_INVALID",
    })),
    ...[undefined, "   ", "x".repeat(12001)].map((directives) => ({
      selection,
      directives,
      code: "INVALID_INPUT",
    })),
  ];
  for (const entry of invalid) {
    const { serverTime: beforeTime, ...before } = store.snapshot();
    const { code, ...payload } = entry;
    assert.throws(
      () =>
        command(store, "start_basic_design", {
          setId: original.projectId,
          directives: "Neue vielseitige Karten entwickeln.",
          ...payload,
        }),
      { code },
    );
    const { serverTime: afterTime, ...after } = store.snapshot();
    assert.deepEqual(after, before);
  }
  for (const sideCounts of [
    { runner: 1, corp: 0 },
    { runner: 0, corp: 1 },
    { runner: 7, corp: 8 },
    { runner: 40, corp: 40 },
  ]) {
    command(store, "start_basic_design", {
      setId: original.projectId,
      selection: {
        kind: "additions",
        count: sideCounts.runner + sideCounts.corp,
        sideCounts,
      },
      directives: "Neue vielseitige Karten entwickeln.",
    });
    const order = store.basicDesign()!;
    for (const side of ["runner", "corp"] as const)
      assert.equal(
        order.scope.targets.filter((target) => target.side === side).length,
        sideCounts[side],
      );
    assert.equal(order.approval, null);
  }
});

test("Zusätzliche Einzelfreigabe bindet nur ihren neuen Slot und startet nach Fachprüfung die Produktion", (t) => {
  const { store } = fixture(t, false, true);
  const original = existingProject(store, 2, 2);
  const skeletonBefore = store.projects.getArtifactRevision(
    original.heads["set-skeleton"]!,
  ).content;
  assert.equal(skeletonBefore.kind, "set_skeleton");
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: {
      kind: "seeds",
      seeds: [
        {
          title: "Neue Agenda",
          side: "corp",
          cardType: "agenda",
          seed: "Common: Auszahlung je eigenem Agendapunkt.",
        },
        {
          title: "Anderes ICE",
          side: "corp",
          cardType: "ice",
          seed: "Ein anderer, noch nicht freigegebener Entwurf.",
        },
      ],
    },
  });
  drain(store);
  const sibling = structuredClone(store.snapshot().basicDesignCards[1]!);
  assert.deepEqual(
    store.basicDesign()!.latestDraft!.cards[0]!.subtypeDesign?.ids,
    [],
  );
  const note =
    "Entwicklung 3, 1 Agendapunkt; bei Wertung 2 Credits je eigenem Agendapunkt einschließlich des eigenen Punkts.";
  const order = approveCard(store, 0, note);
  const author = claim(store);
  assert.deepEqual(
    author.input.basicDesign!.newSlotTargets,
    order.scope.targetIds,
  );
  assert.equal(author.input.basicDesign!.approval!.note, note);
  const valid = output(author.input);
  const validBody = JSON.parse(valid.result.proposal!.body);
  const headsBefore = store.projects.getProject(
    original.projectId,
  ).artifactHeads;
  for (const slots of [
    undefined,
    [
      ...validBody.newSlots,
      { ...validBody.newSlots[0], id: sibling.targetId.slice(5) },
    ],
    [{ ...validBody.newSlots[0], cardType: "upgrade" }],
  ]) {
    const invalid = structuredClone(valid);
    invalid.result.proposal!.body = JSON.stringify({
      ...validBody,
      newSlots: slots,
    });
    assert.throws(() => finish(store, author, invalid), {
      code: "BASIC_DESIGN_OUTPUT_INVALID",
    });
    assert.equal(store.basicDesign()!.elaborations.length, 0);
    assert.deepEqual(
      store.projects.getProject(original.projectId).artifactHeads,
      headsBefore,
    );
  }
  validBody.cards[0].characteristics.advancementRequirement = 3;
  validBody.cards[0].characteristics.agendaPoints = 1;
  validBody.cards[0].texts.de.rulesText =
    "Wenn du diese Agenda wertest, erhalte 2 Credits je Agendapunkt in deinem Punktebereich.";
  validBody.cards[0].texts.en.rulesText =
    "When you score this agenda, gain 2 credits per agenda point in your score area.";
  valid.result.proposal!.body = JSON.stringify(validBody);
  finish(store, author, valid);
  const proposed = store.basicDesign()!.production!;
  assert.ok(proposed.skeletonRevision);
  store.transaction(() => {
    assert.throws(
      () =>
        store.projects.proposeArtifact(
          original.projectId,
          {
            expectedSetRevision: store.projects.getProject(original.projectId)
              .setRevision,
            predecessorRevisionId: null,
            author: { ...proposed.artifact.author, sessionId: randomUUID() },
            content: proposed.artifact.content,
          },
          proposed.skeletonRevision!.id,
        ),
      { code: "SET_PROJECT_SLOT_PROPOSAL_MISMATCH" },
    );
  });
  assert.deepEqual(
    store.projects.getProject(original.projectId).artifactHeads,
    headsBefore,
  );
  for (let count = 0; count < 4; count++) {
    const specialist = claim(store);
    assert.deepEqual(
      specialist.input.basicDesign!.newSlotProposal,
      proposed.skeletonRevision,
    );
    finish(store, specialist);
  }
  store.advanceProject();
  assert.equal(store.basicDesign()!.status, "producing");
  const committed = store.projects.getProject(original.projectId);
  const skeletonAfter = store.projects.getArtifactRevision(
    committed.artifactHeads["set-skeleton"]!,
  ).content;
  assert.equal(skeletonAfter.kind, "set_skeleton");
  if (
    skeletonBefore.kind !== "set_skeleton" ||
    skeletonAfter.kind !== "set_skeleton"
  )
    assert.fail("Setgerüst fehlt.");
  assert.deepEqual(skeletonAfter.slots.slice(0, 2), skeletonBefore.slots);
  assert.deepEqual(
    skeletonAfter.slots.slice(2).map((slot) => `card:${slot.id}`),
    order.scope.targetIds,
  );
  assert.equal(
    committed.artifactHeads[proposed.artifact.artifactId],
    proposed.artifact.id,
  );
  assert.deepEqual(store.snapshot().basicDesignCards[1], sibling);
  const production = claim(store);
  assert.equal(production.task.basicDesign!.productionStage, "implementation");
  assert.equal(production.input.basicDesign!.approval!.note, note);
  store.assertProductionCurrent(
    production.task.id,
    production.task.attemptToken!,
  );
});

test("Zusätzliche Kartenideen scheitern bei leerer Auswahl und unpassender Typseite atomar", (t) => {
  const { store } = fixture(t);
  const original = existingProject(store, 6, 6);
  for (const [seeds, code] of [
    [[], "BASIC_DESIGN_EMPTY_SELECTION"],
    [
      [
        {
          title: "Falscher Typ",
          side: "runner",
          cardType: "ice",
          seed: "Ungültig",
        },
      ],
      "BASIC_DESIGN_SCOPE_MISMATCH",
    ],
  ] as const) {
    const revision = store.snapshot().revision;
    assert.throws(
      () =>
        command(store, "start_basic_design", {
          setId: original.projectId,
          selection: { kind: "seeds", seeds },
        }),
      { code },
    );
    assert.equal(store.snapshot().revision, revision);
    assert.equal(store.basicTargets(original.projectId).targets.length, 6);
  }
});

test("Eine ausdrücklich neue Grunddesignrunde erhält den aktuellen gemeinsamen Setbrief und bewahrt frühere Originalinputs", (t) => {
  const f = fixture(t);
  const project = existingProject(f.store, 6, 6);
  command(f.store, "start_basic_design", {
    setId: project.projectId,
    selection: { kind: "cards", targetIds: ["card:s1"] },
  });
  drain(f.store);
  const original = f.store.basicDesign()!;
  const inputs = f.store.db
    .prepare("SELECT taskId,attempt,value FROM inputs ORDER BY taskId,attempt")
    .all() as { taskId: string; attempt: number; value: string }[];
  f.store.close();
  f.store.bundle.setBrief.body =
    "AKTUELLER SETBRIEF: Finanzierung und gemeinsamer Rahmenvertrag.";
  f.store.bundle.setBrief.hash = hash(f.store.bundle.setBrief.body);
  const restarted = f.open();
  command(restarted, "iterate_basic_design", {
    sessionId: original.id,
    draftHash: original.latestDraft!.hash,
    directives: "Neue gemeinsame Vorgaben verwenden; nur Vorschlagsdesign.",
  });
  const work = claim(restarted);
  assert.equal(work.input.setBrief.body, f.store.bundle.setBrief.body);
  assert.equal(
    work.input.setBrief.sourcePath,
    f.store.bundle.setBrief.sourcePath,
  );
  assert.ok(work.input.basicDesign!.set.brief.includes("AKTUELLER SETBRIEF"));
  for (const input of inputs)
    assert.deepEqual(
      restarted.db
        .prepare(
          "SELECT taskId,attempt,value FROM inputs WHERE taskId=? AND attempt=?",
        )
        .get(input.taskId, input.attempt),
      input,
    );
});

test("Wiederöffnen bestehender Karten verwendet die jüngste Skizze und Ausarbeitung und erhält unberührte kanonische Karten", (t) => {
  const { store } = fixture(t);
  const original = existingProject(store, 6, 6);
  const originalTargets = store.basicTargets(original.projectId).targets;
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "type", cardType: "upgrade" },
    directives: "Starke Upgradebasis entwerfen.",
  });
  drain(store);
  approve(store);
  drain(store);
  const previous = store.basicDesign()!;
  const catalog = store.basicTargets(original.projectId).targets;
  assert.equal(
    catalog.find((target) => target.id === "card:s6")!.seed,
    originalTargets.find((target) => target.id === "card:s6")!.seed,
  );
  command(store, "start_basic_design", {
    setId: original.projectId,
    selection: { kind: "cards", targetIds: ["card:s1"] },
    directives: "Die ausgearbeitete erste Karte weiter verbessern.",
  });
  const target = store.basicDesign()!.scope.targets[0]!;
  const seed = JSON.parse(target.seed);
  assert.deepEqual(seed.sketch, previous.latestDraft!.cards[0]);
  assert.deepEqual(seed.elaboration, previous.elaborations[0]!.cards[0]);
  assert.notEqual(target.sourceHash, originalTargets[0]!.sourceHash);
  assert.deepEqual(
    store.projects.getProject(original.projectId).artifactHeads,
    original.heads,
  );
  const selected = claim(store);
  assert.deepEqual(selected.input.basicDesign!.targetIds, ["card:s1"]);
  assert.equal(selected.input.setOverview.length, 6);
  const unrelated = selected.input.setOverview.find(
    (card) => card.id === "card:s6",
  )!;
  assert.equal(
    unrelated.body,
    originalTargets.find((entry) => entry.id === "card:s6")!.seed,
  );
  assert.match(unrelated.body, /Alte Karte 6/);
  assert.match(unrelated.body, /Gain 2 credits/);
});

test("Ausarbeitung bindet Hash und genaue Kartenmenge, und eine mechanische Fachrückgabe startet einen neuen Basiszyklus", (t) => {
  const { store } = fixture(t);
  newSet(store);
  drain(store);
  approve(store);
  const author = claim(store);
  store.updateWorker(
    author.task.id,
    author.task.attemptToken!,
    "session",
    randomUUID(),
  );
  const wrongHash = output(author.input);
  const hashBody = JSON.parse(wrongHash.result.proposal!.body);
  hashBody.approvedDraftHash = hash("a different draft");
  wrongHash.result.proposal!.body = JSON.stringify(hashBody);
  assert.throws(
    () => store.finish(author.task.id, author.task.attemptToken!, wrongHash),
    { code: "BASIC_DESIGN_APPROVAL_REQUIRED" },
  );
  const wrongScope = output(author.input);
  const scopeBody = JSON.parse(wrongScope.result.proposal!.body);
  scopeBody.cards[0].slotId = "unapproved-card";
  wrongScope.result.proposal!.body = JSON.stringify(scopeBody);
  assert.throws(
    () => store.finish(author.task.id, author.task.attemptToken!, wrongScope),
    { code: "BASIC_DESIGN_SCOPE_MISMATCH" },
  );
  store.finish(author.task.id, author.task.attemptToken!, output(author.input));
  const specialist = claim(store);
  assert.equal(specialist.input.basicDesign!.elaborations.length, 1);
  finish(store, specialist, {
    result: result({
      kind: "basic_design_specialist",
      approvedDraftHash: specialist.input.basicDesign!.approvedDraft!.hash,
      outcome: "requires_basic_design",
      reason:
        "Die genaue Textfassung verliert den freigegebenen starken Effekt und benötigt eine bewusste Designentscheidung.",
    }),
    usage: { input: 1, cached: 0, output: 1 },
  });
  store.advanceProject();
  assert.equal(store.basicDesign()!.status, "designing");
  assert.equal(store.basicDesign()!.approval, null);
  assert.equal(store.basicDesign()!.specialistReports.length, 1);
  assert.equal(store.snapshot().run!.id, store.basicDesign()!.runId);
  assert.equal(
    store.snapshot().previousRuns.filter((run) => run.status === "running")
      .length,
    0,
    "Die ersetzte Ausarbeitungsrunde darf nicht als laufender Block zurückbleiben.",
  );
  assert.equal(
    store.basicDesign()!.elaborations.length,
    1,
    "Die tatsächlich vorgelegte alte Fassung bleibt historisch erhalten.",
  );
});

test("Der Controller hält drei unabhängige Kartenworker bei versetzten Ergebnissen aktiv", async (t) => {
  const { store } = fixture(t);
  newSet(store, ["Erste Karte", "Zweite Karte", "Dritte Karte"]);
  drain(store);
  const orders = [
    approveCard(store, 0),
    approveCard(store, 1),
    approveCard(store, 2),
  ];
  const pending: {
    input: AgentInput;
    resolve: (value: WorkerOutput) => void;
    signal: AbortSignal;
  }[] = [];
  const controller = new StudioController(
    store,
    {
      execute(input, _session, callbacks, signal) {
        callbacks.session(randomUUID());
        return new Promise<WorkerOutput>((resolve) =>
          pending.push({ input, resolve, signal }),
        );
      },
    },
    repository,
  );
  try {
    for (let count = 0; count < 4 && pending.length < 3; count++) {
      controller.tick();
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    assert.equal(controller.active.size, 3);
    assert.deepEqual(
      new Set(pending.map((work) => work.input.basicDesign!.sessionId)),
      new Set(orders.map((order) => order.id)),
    );
    assert.equal(
      store.snapshot().tasks.filter((task) => task.status === "running").length,
      3,
    );
    controller.tick();
    assert.ok(pending.every((work) => !work.signal.aborted));
    const finished = pending[1]!;
    finished.resolve(output(finished.input));
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(controller.active.size, 2);
    controller.tick();
    assert.equal(controller.active.size, 3);
    assert.ok(pending.every((work) => !work.signal.aborted));
    assert.equal(controller.fatal, null);
    for (const work of pending) work.resolve(output(work.input));
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(controller.active.size, 0);
    for (const order of orders) {
      const tasks = store
        .snapshot()
        .tasks.filter((task) => task.basicDesign?.sessionId === order.id);
      assert.ok(tasks.some((task) => task.status === "accepted"));
      assert.ok(
        tasks.every((task) => !["failed", "stale"].includes(task.status)),
      );
    }
  } finally {
    for (const work of pending) work.resolve(output(work.input));
    await controller.stop();
  }
});

test("Der bestehende Controller führt den Basiszyklus tatsächlich mit vier Sitzungen ohne alte Abnahmekette aus", async (t) => {
  const { store } = fixture(t);
  newSet(store);
  const sessions: string[] = [];
  const controller = new StudioController(
    store,
    {
      async execute(input, _session, callbacks) {
        const id = randomUUID();
        sessions.push(id);
        callbacks.session(id);
        return output(input);
      },
    },
    repository,
  );
  try {
    for (
      let count = 0;
      count < 20 && store.basicDesign()!.status !== "awaiting_approval";
      count++
    ) {
      controller.tick();
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
    assert.equal(controller.fatal, null);
    assert.equal(store.basicDesign()!.status, "awaiting_approval");
    assert.equal(new Set(sessions).size, 4);
    assert.equal(store.snapshot().tasks.length, 4);
    assert.equal(store.basicDesign()!.approval, null);
  } finally {
    await controller.stop();
  }
});

for (const targetCount of [5, 65])
  test(`Basisdesign bindet mit echtem CardSpec-Referenzkorpus sämtliche ${targetCount} Ziele, alle Zieltypen und genannte andere Kartentitel`, (t) => {
    const { store } = fixture(t, true);
    const directives =
      "Starke Karten entwerfen; vergleiche Literal Named ICE und Reference Program.";
    if (targetCount === 5) {
      existingProject(store);
      command(store, "start_basic_design", {
        selection: { kind: "type", cardType: "upgrade" },
        directives,
      });
    } else {
      newSet(
        store,
        Array.from({ length: 65 }, (_, index) => `Arbeitsidee ${index + 1}`),
      );
      drain(store);
      const session = store.basicDesign()!;
      command(store, "iterate_basic_design", {
        sessionId: session.id,
        draftHash: session.latestDraft!.hash,
        directives,
      });
    }
    const selected = claim(store);
    const metadata = selected.input.referenceCardSelection;
    if (metadata.status !== "selected")
      throw new Error("Expected real selected CardSpec references");
    assert.equal(metadata.criteria.targetScope, "basic_design");
    assert.deepEqual(
      metadata.criteria.targetSlots.map((slot) => slot.id),
      store.basicDesign()!.scope.targetIds.map((id) => id.slice(5)),
    );
    assert.equal(metadata.criteria.targetSlots.length, targetCount);
    assert.equal(selected.input.referenceCardIndex!.index.rows.length, 6);
    const expectedTypes =
      targetCount === 5
        ? ["corp:upgrade"]
        : ["corp:upgrade", "runner:resource"];
    assert.deepEqual(
      metadata.coverage.types
        .map((type) => `${type.side}:${type.cardType}`)
        .sort(),
      expectedTypes,
    );
    assert.ok(
      metadata.coverage.types.every(
        (type) => type.complete && type.selected === type.total,
      ),
    );
    const facts = selected.input.referenceCardFacts!;
    for (const title of [
      "Reference Upgrade",
      "Other Upgrade",
      "Literal Named ICE",
      "Reference Program",
    ])
      assert.ok(
        facts.some((card) => card.title === title),
        title,
      );
    assert.ok(
      facts.every(
        (card) =>
          card.english.rulesText.kind === "literal" &&
          card.english.rulesText.value === "Gain 2 credits.",
      ),
    );
    if (targetCount === 65)
      assert.ok(facts.some((card) => card.title === "Reference Resource"));
    finish(store, selected);
    drain(store);
    assert.equal(store.basicDesign()!.latestDraft!.cards.length, targetCount);
    assert.equal(store.basicDesign()!.approval, null);
    if (targetCount === 5) {
      approve(store);
      const author = claim(store);
      const elaborationReferences = author.input.referenceCardSelection;
      if (elaborationReferences.status !== "selected")
        throw new Error("Expected elaboration references");
      assert.equal(elaborationReferences.criteria.targetScope, "focused");
      assert.equal(elaborationReferences.criteria.targetSlots.length, 3);
    }
  });

for (const pauseBeforeRetry of [false, true])
  test(`Ein echter Referenzauswahlblock setzt Basisstatus und Diagnose atomar und erlaubt reguläres Retry/Start: Pause=${pauseBeforeRetry}`, (t) => {
    const { store } = fixture(t, true);
    existingProject(store);
    command(store, "start_basic_design", {
      selection: { kind: "type", cardType: "upgrade" },
      directives: "Fünf grobe Upgradeideen.",
    });
    const referenceInput = store.referenceInput;
    store.referenceInput = (task, input) => {
      selectCardReferences(store.referenceCorpus!, {
        targetSlots: input.basicDesign!.scope.targets.map((target) => ({
          id: target.id.slice(5),
          side: target.side!,
          cardType: target.cardType!,
        })),
        textSources: [],
      });
      return referenceInput.call(store, task, input);
    };
    assert.equal(store.claim({}), null);
    const blocked = store.snapshot();
    assert.equal(blocked.run!.status, "attention");
    assert.equal(blocked.basicDesign!.status, "attention");
    assert.equal(blocked.basicDesign!.reason, blocked.run!.reason);
    assert.match(
      blocked.basicDesign!.reason!,
      /REFERENCE_CARDS_TARGETS_INVALID/,
    );
    const failed = blocked.tasks.find((task) => task.status === "failed")!;
    assert.equal(
      failed.attempt,
      0,
      "Der Inputblock hat keinen SDK-Versuch verbraucht.",
    );
    store.referenceInput = referenceInput;
    if (pauseBeforeRetry) command(store, "pause");
    command(store, "retry", { taskId: failed.id });
    command(store, "start");
    assert.equal(store.basicDesign()!.status, "designing");
    assert.equal(store.basicDesign()!.reason, null);
    const resumed = claim(store);
    assert.equal(resumed.task.id, failed.id);
    assert.equal(resumed.input.referenceCardSelection.status, "selected");
    finish(store, resumed);
    drain(store);
    assert.equal(store.basicDesign()!.status, "awaiting_approval");
  });

test("Planungsdetails ergänzen Namen, Motiv, Kartentext und echte Vergleiche, binden eine neue Fassung und bewahren die ursprüngliche Designrunde", (t) => {
  const { store, open } = fixture(t, true);
  newSet(store);
  drain(store);
  const before = store.basicDesign()!;
  const references = store.referenceCorpus!.cards.slice(0, 3);
  const notes = before.latestDraft!.cards.map((card, index) => ({
    targetId: card.targetId,
    workingTitle: index === 0 ? "Wartungsmaske" : card.workingTitle,
    workingTitleEn: "Workshop Draft",
    proposedRulesText: "Erhalte 2 Credits.",
    nameRationale:
      "Die Werkstatt bereitet ein Werkzeug vor. Der Regelgewinn stellt die nutzbare Vorbereitung dar.",
    comparisons: references.map((ref) => ({
      refId: ref.refId,
      similarity: `Gleicher Grundeffekt wie ${card.workingTitle}; Arbeitskarte 10 ist eine andere Karte.`,
      difference: "Andere Einsatzbedingung.",
    })),
  }));
  const payload = {
    sessionId: before.id,
    draftHash: before.latestDraft!.hash,
    cards: notes,
  };
  assert.throws(
    () =>
      command(store, "complete_basic_design_details", {
        ...payload,
        cards: [
          {
            ...notes[0],
            comparisons: [
              { refId: "invented" },
              ...notes[0]!.comparisons.slice(1),
            ],
          },
        ],
      }),
    { code: "BASIC_DESIGN_COMPARISON_UNBOUND" },
  );
  assert.equal(
    store.basicDesign()!.latestDraft!.hash,
    before.latestDraft!.hash,
  );
  for (const proposedRulesText of ["", null, 2]) {
    assert.throws(
      () =>
        command(store, "complete_basic_design_details", {
          ...payload,
          cards: [{ ...notes[0], proposedRulesText }],
        }),
      { code: "INVALID_INPUT" },
    );
    assert.equal(
      store.basicDesign()!.latestDraft!.hash,
      before.latestDraft!.hash,
    );
  }
  assert.throws(
    () =>
      command(store, "complete_basic_design_details", {
        ...payload,
        cards: [{ ...notes[0], effect: "Eine andere Mechanik." }],
      }),
    { code: "INVALID_INPUT" },
  );
  command(store, "complete_basic_design_details", payload);
  const after = store.basicDesign()!;
  assert.notEqual(after.latestDraft!.hash, before.latestDraft!.hash);
  assert.equal(after.iteration, before.iteration);
  assert.equal(after.status, "awaiting_approval");
  assert.equal(after.approval, null);
  assert.equal(store.snapshot().tasks.length, 4);
  for (const [index, card] of after.latestDraft!.cards.entries()) {
    assert.equal(card.effect, before.latestDraft!.cards[index]!.effect);
    assert.equal(
      card.workingValues,
      before.latestDraft!.cards[index]!.workingValues,
    );
    assert.equal(card.workingTitleEn, "Workshop Draft");
    assert.equal(card.workingTitle, notes[index]!.workingTitle);
    assert.equal(
      card.comparisons![0]!.similarity,
      `Gleicher Grundeffekt wie ${card.workingTitle}; Arbeitskarte 10 ist eine andere Karte.`,
    );
    assert.equal(card.nameRationale, notes[index]!.nameRationale);
    assert.equal(card.proposedRulesText, notes[index]!.proposedRulesText);
    assert.equal(card.comparisons!.length, 3);
    assert.deepEqual(card.comparisons![0]!.source, references[0]!.source);
    assert.deepEqual(
      card.comparisons![0]!.rulesText,
      references[0]!.english.rulesText,
    );
  }
  assert.deepEqual(after.iterations.at(-1)!.draft, before.latestDraft);
  assert.deepEqual(
    store.snapshot().basicDesignCards[0]!.history.at(-1)!.sketch,
    before.latestDraft!.cards[0],
  );
  assert.throws(
    () =>
      command(store, "approve_basic_design", {
        sessionId: before.id,
        draftHash: before.latestDraft!.hash,
        targetIds: before.scope.targetIds,
      }),
    { code: "BASIC_DESIGN_STALE_APPROVAL" },
  );
  store.close();
  const reopened = open();
  assert.deepEqual(reopened.basicDesign()!.latestDraft, after.latestDraft);
  assert.equal(reopened.basicDesign()!.approval, null);
});

test("Namensrevision aktualisiert Querverweise und Übersicht einmalig und erhält Werte, Quellen und die ursprüngliche Fassung", (t) => {
  const { store } = fixture(t, true);
  newSet(store);
  for (let i = 0; i < 3; i++) finish(store, claim(store));
  const integration = claim(store);
  const value = output(integration.input);
  const body = JSON.parse(value.result.proposal!.body);
  body.cards[0].workingTitle = "Fächerzugriff";
  body.cards[0].workingTitleEn = "Airlock";
  body.cards[1].function =
    "Fächerzugriff und Airlock unterstützen Arbeitskarte 10.";
  body.cards[1].proposedRulesText =
    "Nutze Fächerzugriff oder Airlock für diese Vorbereitung.";
  body.summary = "Fächerzugriffs Prüfung und Airlock.";
  body.next = "ready_for_human";
  body.directives = "";
  value.result.proposal!.body = JSON.stringify(body);
  finish(store, integration, value);
  store.advanceProject();
  const before = store.basicDesign()!;
  const references = store.referenceCorpus!.cards.slice(0, 2);
  const payload = {
    sessionId: before.id,
    draftHash: before.latestDraft!.hash,
    cards: [
      {
        targetId: before.latestDraft!.cards[0]!.targetId,
        workingTitle: "Alles auf einmal",
        workingTitleEn: "Inner Airlock",
        nameRationale:
          "Alles auf einmal und Inner Airlock erläutern den neuen Namen. Arbeitskarte 10 ist ein anderer Titel.",
        comparisons: references.map((ref) => ({
          refId: ref.refId,
          similarity: "Airlock hat einen ähnlichen Grundeffekt.",
          difference: "Andere Bedingungen.",
        })),
      },
    ],
    nameReferenceEdits: [
      {
        targetId: before.latestDraft!.cards[0]!.targetId,
        from: "Fächerzugriffs Prüfung",
        to: "Die Prüfung von „Alles auf einmal“",
      },
    ],
  };
  assert.throws(
    () =>
      command(store, "complete_basic_design_details", {
        ...payload,
        nameReferenceEdits: [
          { ...payload.nameReferenceEdits[0], from: "Fehlender Namensverweis" },
        ],
      }),
    { code: "BASIC_DESIGN_NAME_REFERENCE_INVALID" },
  );
  assert.equal(
    store.basicDesign()!.latestDraft!.hash,
    before.latestDraft!.hash,
  );
  command(store, "complete_basic_design_details", payload);
  const after = store.basicDesign()!;
  assert.equal(
    after.latestDraft!.summary,
    "Die Prüfung von „Alles auf einmal“ und Inner Airlock.",
  );
  assert.equal(
    after.latestDraft!.cards[1]!.function,
    "Alles auf einmal und Inner Airlock unterstützen Arbeitskarte 10.",
  );
  assert.equal(
    after.latestDraft!.cards[1]!.proposedRulesText,
    "Nutze Alles auf einmal oder Inner Airlock für diese Vorbereitung.",
  );
  assert.equal(
    after.latestDraft!.cards[0]!.nameRationale,
    payload.cards[0]!.nameRationale,
  );
  assert.equal(
    after.latestDraft!.cards[0]!.comparisons![0]!.similarity,
    "Inner Airlock hat einen ähnlichen Grundeffekt.",
  );
  for (const [i, card] of after.latestDraft!.cards.entries())
    assert.equal(
      card.workingValues,
      before.latestDraft!.cards[i]!.workingValues,
    );
  assert.deepEqual(
    after.latestDraft!.cards[0]!.comparisons![0]!.source,
    references[0]!.source,
  );
  assert.deepEqual(after.iterations.at(-1)!.draft, before.latestDraft);
  assert.equal(after.approval, null);
  assert.equal(after.status, "awaiting_approval");
});

test("Agentenvergleich übernimmt gedruckte Quellen und lehnt doppelte oder erfundene Verweise ab", (t) => {
  const { store } = fixture(t, true);
  newSet(store);
  drain(store);
  const card = store.basicDesign()!.latestDraft!.cards[0]!;
  const target = store.basicDesign()!.scope.targets[0]!;
  const refs = store.referenceCorpus!.cards.slice(0, 2);
  const raw = {
    ...card,
    workingTitleEn: "Working Name",
    nameRationale:
      "Der Arbeitstitel steht für eine vorbereitete Aktion, die den beschriebenen Vorteil ermöglicht.",
    comparisons: refs.map((ref) => ({
      refId: ref.refId,
      title: "Untrusted replacement",
      similarity: "Gemeinsamer Effekt.",
      difference: "Konkreter Unterschied.",
    })),
  };
  const parsed = basicSketches([raw], [target], refs)[0]!;
  assert.equal(parsed.comparisons![0]!.title, refs[0]!.title);
  assert.equal(parsed.nameRationale, raw.nameRationale);
  assert.throws(
    () =>
      basicSketches(
        [{ ...raw, comparisons: [raw.comparisons[0], raw.comparisons[0]] }],
        [target],
        refs,
      ),
    { code: "BASIC_DESIGN_COMPARISONS_INVALID" },
  );
  assert.throws(() => basicSketches([raw], [target], []), {
    code: "BASIC_DESIGN_COMPARISON_UNBOUND",
  });
});

function originalCardFixture(store: StudioStore) {
  const repository = store.snapshot().sourceRepository;
  const spec = path.join(
    repository,
    "packages/cards/src/sets/chrysalid-matrix.set-spec.ts",
  );
  mkdirSync(path.dirname(spec), { recursive: true });
  writeFileSync(spec, 'export const setSpec = { setId: "chrysalid-matrix" };');
  const image = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6wS8AAAAASUVORK5CYII=",
    "base64",
  );
  writeFileSync(path.join(repository, "original.png"), image);
  const original = {
    setId: "chrysalid-matrix",
    cards: [
      {
        targetId: "card:cm-c015",
        title: "Mother Hen",
        side: "corp",
        cardType: "upgrade",
        definitionId: 1015,
        printing: {
          printingId: "chrysalid_matrix_cm-c015",
          collectorNumber: "CM-C015",
        },
        personalImage: {
          sourcePath: "original.png",
          sha256: createHash("sha256").update(image).digest("hex"),
        },
      },
    ],
  };
  return original;
}

test("Originalkarten gehen nach Quellenabgleich direkt zur Freigabe und in die gebundene Produktion", (t) => {
  const { store, open } = fixture(t, true, true);
  const production = originalCardFixture(store);
  const repository = store.snapshot().sourceRepository;
  const sourcePath = "kartenquelle.txt";
  const originalRules = "Additional trash cost: 2 credits.";
  writeFileSync(path.join(repository, sourcePath), originalRules);
  const card = {
    ...production.cards[0]!,
    source: {
      sourcePath,
      sha256: hash(originalRules),
      location: "Seite 2, Karte 15",
    },
    rarity: "uncommon",
    rulesText: originalRules,
    characteristics: {
      installCost: null,
      rezCost: 1,
      playCost: null,
      trashCost: 2,
      memoryCost: null,
      advancementRequirement: null,
      agendaPoints: null,
      strength: null,
      subtypes: [],
      unique: false,
    },
  };
  const manifest = {
    setId: production.setId,
    title: "Originalkarten · Chrysalid Matrix",
    brief: "Technische Übernahme des geprüften Originals.",
    cards: [card],
  };
  const revision = store.snapshot().revision;
  assert.throws(
    () =>
      command(store, "import_original_cards", {
        ...manifest,
        cards: [
          card,
          {
            ...card,
            targetId: "card:cm-c020",
            definitionId: 1020,
            printing: {
              printingId: "chrysalid_matrix_cm-c020",
              collectorNumber: "CM-C020",
            },
            source: { ...card.source, sha256: hash("Andere Quelle") },
          },
        ],
      }),
    { code: "ORIGINAL_SOURCE_CHANGED" },
  );
  assert.equal(store.snapshot().revision, revision);
  assert.deepEqual(store.projects.catalog(), []);
  command(store, "import_original_cards", manifest);
  assert.equal(store.snapshot().run, null);
  assert.deepEqual(store.snapshot().tasks, []);
  const waiting = store.basicDesign()!;
  assert.equal(waiting.status, "awaiting_approval");
  assert.deepEqual(waiting.iterations, []);
  assert.equal(waiting.latestDraft?.cards[0]?.proposedRulesText, originalRules);
  assert.deepEqual(
    waiting.latestDraft?.cards[0]?.originalSource?.characteristics,
    card.characteristics,
  );
  assert.throws(() => command(store, "import_original_cards", manifest), {
    code: "PRODUCTION_DEFINITION_CONFLICT",
  });
  assert.throws(
    () =>
      command(store, "iterate_basic_design", {
        sessionId: waiting.id,
        draftHash: waiting.latestDraft!.hash,
        directives: "Neue Kartenwirkung entwerfen.",
      }),
    { code: "ORIGINAL_CARD_DESIGN_UNAVAILABLE" },
  );
  assert.throws(() => approveCard(store, 0, "Rez kostet 4."), {
    code: "ORIGINAL_CARD_NOTE_INVALID",
  });

  store.close();
  const reopened = open();
  writeFileSync(path.join(repository, sourcePath), "Geänderte Quelle");
  assert.throws(() => approveCard(reopened, 0), {
    code: "ORIGINAL_SOURCE_CHANGED",
  });
  assert.equal(reopened.basicDesign()?.status, "awaiting_approval");
  assert.deepEqual(reopened.snapshot().tasks, []);
  writeFileSync(path.join(repository, sourcePath), originalRules);

  const released = approveCard(reopened, 0);
  assert.equal(released.status, "elaborating");
  assert.deepEqual(released.iterations, []);
  assert.deepEqual(
    reopened.snapshot().tasks.map((task) => task.basicDesign?.kind),
    ["elaboration", "specialist", "specialist", "specialist"],
  );
  const author = claim(reopened);
  assert.equal(
    author.input.basicDesign?.previousDraft?.cards[0]?.originalSource
      ?.bindingHash,
    waiting.latestDraft?.cards[0]?.originalSource?.bindingHash,
  );
  const correct = output(author.input);
  const body = JSON.parse(correct.result.proposal!.body);
  body.cards[0].texts.en.title = card.title;
  body.cards[0].characteristics = card.characteristics;
  body.newSlots[0].rarity = card.rarity;
  body.newSlots[0].function = "Schützt Karten gegen Trashen.";
  const drift = structuredClone(body);
  drift.cards[0].characteristics.rezCost = 8;
  const token = author.task.attemptToken!;
  reopened.updateWorker(author.task.id, token, "session", randomUUID());
  assert.throws(
    () =>
      reopened.finish(author.task.id, token, {
        ...correct,
        result: result(drift),
      }),
    { code: "ORIGINAL_CARD_CONTENT_CHANGED" },
  );
  reopened.finish(author.task.id, token, { ...correct, result: result(body) });
  for (let count = 0; count < 3; count++) finish(reopened, claim(reopened));
  reopened.advanceProject();
  assert.equal(reopened.basicDesign()!.status, "producing");
  const task = reopened
    .snapshot()
    .tasks.filter((task) => task.basicDesign?.kind === "production");
  assert.deepEqual(
    task.map((entry) => entry.basicDesign?.productionStage),
    ["implementation"],
  );
  const bound = claim(reopened).input.basicDesign!.production!;
  assert.equal(bound.setId, production.setId);
  assert.equal(bound.definitionId, card.definitionId);
  assert.deepEqual(bound.printing, card.printing);
  assert.deepEqual(bound.personalImage, card.personalImage);
});

test("Originalset importiert echte Projektbindung, reservierte CM-Identität und ausschließlich persönliche Bilder", (t) => {
  const { store } = fixture(t, true, true);
  const original = originalCardFixture(store);
  const start = (production: unknown) =>
    command(store, "start_basic_design", {
      newSet: {
        title: "Chrysalid Matrix",
        brief:
          "Die freigegebenen Originalkarten einschließlich KI umsetzen; Regeln beibehalten.",
        seeds: ["Mother Hen: Originaltext und Werte beibehalten."],
        production,
      },
    });
  const revision = store.snapshot().revision;
  assert.throws(() => start({ ...original, setId: "unknown-set" }), {
    code: "SOURCE_SET_BINDING_INVALID",
  });
  assert.throws(
    () =>
      start({
        ...original,
        cards: [
          {
            ...original.cards[0],
            personalImage: {
              sourcePath: "original.png",
              sha256: "0".repeat(64),
            },
          },
        ],
      }),
    { code: "SOURCE_IMAGE_CHANGED" },
  );
  assert.equal(store.snapshot().revision, revision);
  assert.equal(store.projects.catalog().length, 0);
  start(original);
  const projectId = store.basicDesign()!.set.id;
  assert.deepEqual(store.basicDesign()!.scope.targetIds, ["card:cm-c015"]);
  assert.equal(
    store.projects.getProject(projectId).title.en,
    "Chrysalid Matrix",
  );
  drain(store);
  const approved = approveCard(store, 0, "Originalwerte und KI verbindlich.");
  const author = claim(store);
  assert.deepEqual(author.input.basicDesign!.newSlotTargets, ["card:cm-c015"]);
  finish(store, author);
  assert.deepEqual(store.projects.getProject(projectId).artifactHeads, {});
  for (let count = 0; count < 4; count++) finish(store, claim(store));
  store.advanceProject();
  assert.equal(store.basicDesign()!.status, "producing");
  const productionTasks = store
    .snapshot()
    .tasks.filter(
      (task) =>
        task.runId === approved.runId &&
        task.basicDesign?.kind === "production",
    );
  assert.deepEqual(
    productionTasks.map((task) => task.basicDesign!.productionStage),
    ["implementation"],
  );
  const production = claim(store);
  const bound = production.input.basicDesign!.production!;
  assert.equal(bound.setId, "chrysalid-matrix");
  assert.equal(bound.definitionId, 1015);
  assert.deepEqual(bound.printing, original.cards[0]!.printing);
  assert.deepEqual(bound.personalImage, original.cards[0]!.personalImage);
  const project = store.projects.getProject(projectId);
  assert.ok(project.artifactHeads["set-skeleton"]);
  assert.ok(project.artifactHeads["card:cm-c015"]);
});

test("Produktionspause und Neustart übernehmen keine alte Stillstandsfrist", (t) => {
  const { store, open } = queuedCards(t, [0]);
  productionCommand(store, "resume_production");
  let now = store.now();
  store.now = () => now;
  store.claimRun = () => null;
  assert.equal(store.claim({}), null);
  productionCommand(store, "pause_production");
  now += 90000;
  productionCommand(store, "resume_production");
  assert.equal(store.claim({}), null);
  assert.equal(store.snapshot().productionStall, undefined);
  now += 61000;
  assert.equal(store.claim({}), null);
  assert.ok(store.snapshot().productionStall);
  store.close();
  const reopened = open();
  assert.equal(reopened.snapshot().productionStall, undefined);
  const resumed = claim(reopened);
  assert.equal(resumed.task.status, "running");
});
test("Separate Modellwartezeit verdeckt keinen zweiten startbereiten Codeauftrag", (t) => {
  const { store, ids } = queuedCards(t, [0, 1, 2]);
  productionCommand(store, "resume_production");
  const first = claim(store);
  let now = store.now();
  store.now = () => now;
  const waiting = ids.find((id) => id !== first.task.basicDesign!.sessionId)!;
  store.transaction((state) => {
    const delayed = state.tasks.find(
      (t) =>
        t.basicDesign?.sessionId === waiting &&
        t.basicDesign.productionStage === "implementation",
    )!;
    delayed.retryAt = now + 120000;
  });
  store.claimRun = () => null;
  assert.equal(store.claim({}), null);
  now += 61000;
  assert.equal(store.claim({}), null);
  assert.match(store.snapshot().productionStall ?? "", /1 von 3/);
});
