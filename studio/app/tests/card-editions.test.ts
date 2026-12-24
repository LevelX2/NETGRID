import { execFileSync } from "node:child_process";
import { resultSchemaForInput } from "../src/adapter.ts";
import { validateResult } from "../src/validation.ts";
import { reviewNumbers } from "../src/review-numbers.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  mergeProduction,
  reviewSourceCommit,
  withDrafts,
  type CatalogCard,
} from "../src/card-editions.ts";
import { StudioStore } from "../src/store.ts";
import { StudioController } from "../src/controller.ts";
import {
  basicDesignRoles,
  type BasicDesignState,
  type BasicDesignSession,
} from "../src/basic-design.ts";
import { hash } from "../src/sources.ts";
import { productionPaths } from "../src/production-orders.ts";
import { needsArtBrief } from "../src/basic-design-orders.ts";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const roles = [...basicDesignRoles, "coordinator"].map((id) => ({
  id,
  name: id,
  description: id,
  revision: hash(id),
  instructions: id,
  skillPath: id,
  executable: true,
}));
function fixture() {
  const store = new StudioStore(
    ":memory:",
    {
      repository: root,
      cards: [],
      manifest: [],
      authoringSources: [],
      titles: [],
      framework: "früher",
      setBrief: {
        title: "Alt",
        sourcePath: "alt",
        body: "alt",
        hash: hash("alt"),
      },
    },
    roles,
    { editionRepository: root },
  );
  return store;
}
const base: CatalogCard = {
  id: "card:mw-c16",
  setId: "maintenance-window",
  title: "A",
  definitionId: 657,
  origin: "main",
  digest: "one",
  side: "corp",
  cardType: "asset",
  facts: {},
};
const pool = (...cards: CatalogCard[]) => ({
  sets: [{ id: base.setId, title: "Test" }],
  cards,
});
test("Dreifachvergleich erhält main, übernimmt nur Produktionsänderungen und erkennt Kollisionen", () => {
  const main = { ...base, title: "Aktuell", digest: "two" };
  const prod = { ...base, title: "Vorab", digest: "three" };
  const added = { ...base, id: "card:neu", definitionId: 9999, digest: "four" };
  assert.deepEqual(
    mergeProduction(pool(main), pool(base), pool(base, added)).cards,
    [main, { ...added, origin: "production" }],
  );
  assert.deepEqual(mergeProduction(pool(main), pool(base), pool(main)).cards, [
    main,
  ]);
  assert.equal(
    mergeProduction(pool(base), pool(base), pool(prod)).cards[0]!.title,
    "Vorab",
  );
  assert.throws(() => mergeProduction(pool(main), pool(base), pool(prod)), {
    code: "CARD_EDITION_CONFLICT",
  });
});
test("Entwicklung enthält offene und neue Entwürfe genau einmal, abgeschlossene Fassungen bleiben Historie", () => {
  const sketch = {
    targetId: base.id,
    workingTitle: "Entwurf",
    side: "corp",
    cardType: "asset",
  };
  const entry = {
    targetId: base.id,
    setId: "p",
    current: { sketch },
    status: "implemented",
  };
  const data = { sessions: [], cards: [entry] } as unknown as BasicDesignState;
  assert.deepEqual(withDrafts(pool(base), data, "p").cards, [base]);
  entry.status = "awaiting_approval";
  assert.deepEqual(
    withDrafts(pool(base), data, "p").cards.map((c) => c.title),
    ["Entwurf"],
  );
  entry.targetId = "card:neue-idee";
  entry.current = {
    sketch: { ...sketch, targetId: entry.targetId, workingTitle: "Neue Idee" },
  };
  const cards = withDrafts(pool(base), data, "p").cards;
  assert.equal(cards.length, 2);
  assert.deepEqual(cards.find((card) => card.id === base.id), base);
  const added = cards.find((card) => card.id === entry.targetId)!;
  assert.equal(added.id, entry.targetId);
  assert.equal(added.setId, base.setId);
  assert.equal(added.origin, "draft");
  assert.equal(added.title, entry.current.sketch.workingTitle);
  assert.deepEqual(added.facts.sketch, entry.current.sketch);
});
test("Prüfauftrag verwendet die vollständige registrierte Fassung, drei getrennte Perspektiven und eine Zusammenführung", (t) => {
  const store = fixture();
  t.after(() => store.close());
  const edition = store.catalog("main");
  const registered = edition.cards.filter((c) => c.setId === base.setId);
  assert.ok(registered.length > 0 && registered.some((c) => !c.studioId));
  assert.ok(!edition.sets.some((s) => s.id === "testset" || s.id === "system"));
  const start = (mode: string, digest = edition.digest) =>
    store.command({
      command: "start_set_review",
      idempotencyKey: randomUUID(),
      expectedRevision: store.executionState().revision,
      payload: { setId: base.setId, mode, edition: digest },
    });
  assert.throws(() => start("main", "wrong"), { code: "CARD_EDITION_CHANGED" });
  const controller = new StudioController(store, {} as never, root);
  controller.tick();
  const previous = t.mock.method(store, "advanceProject");
  controller.tick();
  assert.equal(previous.mock.callCount(), 0);
  const unavailable = t.mock.method(store.editions!, "reviewSources", () => {
    throw new Error("Fehlende registrierte Quelle");
  });
  assert.throws(() => start("main"), /Fehlende registrierte Quelle/);
  assert.throws(() => store.catalog(edition.digest), {
    code: "CARD_EDITION_UNKNOWN",
  });
  assert.equal(store.executionState().tasks.length, 0);
  unavailable.mock.restore();
  const sources = t.mock.method(store.editions!, "reviewSources");
  start("main");
  assert.equal(sources.mock.callCount(), 1);
  assert.throws(() => start("main"), { code: "SET_REVIEW_BUSY" });
  const designers = basicDesignRoles.map(() => store.claim({})!);
  assert.equal(store.claim({}), null);
  assert.deepEqual(
    new Set(designers.map((c) => c.task.roleId)),
    new Set(basicDesignRoles),
  );
  const current = t.mock.method(store.editions!, "current", () => {
    throw Error("Kein Nachlesen aus einem neueren Stand");
  });
  const primary = designers[0]!.input;
  const stats = primary.reviewStats!.sets[base.setId]!;
  assert.equal(stats.total.count, registered.length);
  assert.equal(
    stats.total.fixed + stats.total.agenda + stats.total.variable,
    registered.length,
  );
  assert.equal(stats.corp.count + stats.runner.count, registered.length);
  for (const [number, index] of Object.entries(primary.reviewIndex!.byNumber)) {
    assert.equal(registered[index]!.number, number);
  }
  assert.ok(primary.sourceContexts.length > 1);
  const manifest = primary.sourceContexts.map((doc) => {
    assert.equal(doc.commit, edition.main);
    assert.equal(
      doc.body,
      execFileSync("git", ["show", edition.main + ":" + doc.sourcePath], {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 4 * 1024 * 1024,
      }),
    );
    return { path: doc.sourcePath, commit: doc.commit, hash: hash(doc.body) };
  });
  assert.deepEqual(primary.environment, { sourceManifest: manifest });
  const finish = (claim: (typeof designers)[number]) => {
    const { task, input } = claim;
    assert.equal(input.assessment?.edition, edition.digest);
    assert.deepEqual(input.reviewStats, primary.reviewStats);
    assert.deepEqual(input.reviewIndex, primary.reviewIndex);
    assert.deepEqual(input.sourceContexts, primary.sourceContexts);
    assert.deepEqual(
      input.setOverview.map((c) => c.id),
      registered.map((c) => c.id),
    );
    assert.equal(
      input.comparisons?.length,
      edition.cards.length - registered.length,
    );
    const token = task.attemptToken!;
    store.updateWorker(task.id, token, "session", randomUUID());
    const rev = store.executionState().revision;
    store.updateWorker(task.id, token, "activity", "Bearbeitung");
    assert.equal(store.executionState().revision, rev);
    store.finish(task.id, token, {
      usage: { input: 1, cached: 0, output: 1 },
      result: {
        verdict: "revise",
        reviewDecisions: [],
        summary: "Testbefund zum Kartenstand.",
        findings: [
          {
            severity: "major",
            category: "Wirtschaft",
            affectedCards: "Altes Serverrack (MW-C16)",
            comparison: "Die Alternative kostet einen Credit mehr.",
            options: ["Preis erhöhen", "Ertrag senken", "Werte beibehalten"],
            observation: "Sehr billig",
            evidence: "MW-C16",
            recommendation: "Preis prüfen",
          },
        ],
        nextStep: "Offene Fragen prüfen.",
        proposal: null,
        localizations: null,
      },
    });
  };
  designers.forEach(finish);
  const lead = store.claim({})!;
  assert.equal(lead.task.roleId, "coordinator");
  assert.equal((lead.input.dependencies as unknown[]).length, 3);
  assert.ok(
    resultSchemaForInput(
      lead.input,
    ).properties.findings.items.required.includes("affectedCards"),
  );
  finish(lead);
  const original = store
    .snapshot()
    .tasks.find((t) => t.id === lead.task.id)!.result!;
  const missing = structuredClone(original);
  delete missing.findings[0]!.affectedCards;
  assert.throws(() => validateResult(missing, false, true), {
    code: "INVALID_WORKER_RESULT",
  });
  delete missing.findings[0]!.options;
  delete missing.findings[0]!.comparison;
  assert.doesNotThrow(() => validateResult(missing));
  const alternative = structuredClone(original);
  const item = alternative.findings[0]!;
  for (const options of [
    undefined,
    ["Einzeln"],
    ["A", "B"],
    ["A", "B", " "],
    ["A", "B", "A "],
    ["A", "B", "C", "D"],
  ]) {
    Object.assign(item, { options });
    assert.throws(() => validateResult(alternative, false, true), {
      code: "INVALID_WORKER_RESULT",
    });
  }
  item.options = [];
  assert.doesNotThrow(() => validateResult(alternative, false, true));
  item.comparison = " ";
  assert.throws(() => validateResult(alternative, false, true), {
    code: "INVALID_WORKER_RESULT",
  });
  assert.throws(() => validateResult(original), {
    code: "INVALID_WORKER_RESULT",
  });
  assert.equal(store.claim({}), null);
  assert.equal(store.executionState().run!.status, "review_ready");
  assert.equal(store.executionState().tasks.length, 4);
  assert.equal(store.basicDesignState().sessions.length, 0);
  const [row] = store.snapshot().recommendations!;
  assert.equal(store.snapshot().recommendations!.length, 1);
  assert.equal(row!.taskId, lead.task.id);
  const edit = {
    category: "Kosten vergleichen",
    affectedCards: "Altes Serverrack (MW-C16)",
    observation: "Die Karte ist günstig.",
    comparison: "Der Regeltext nennt eine Aktion.",
    options: [],
    evidence: "Eine Aktion genügt.",
    recommendation: "Preis prüfen.",
  };
  store.reviewEdits[row!.id] = edit;
  assert.deepEqual(store.workspace().recommendations, [
    { ...row, edited: edit },
  ]);
  assert.deepEqual(
    store.runDetail(row!.runId).tasks.find((t) => t.id === row!.taskId)!.result,
    original,
  );
  assert.deepEqual(store.snapshot().recommendations, [row]);
  const decide = (status: string, id = row!.id) =>
    store.command({
      command: "decide_recommendation",
      idempotencyKey: randomUUID(),
      expectedRevision: store.executionState().revision,
      payload: { recommendationId: id, status },
    });
  assert.throws(() => decide("production"), {
    code: "INVALID_RECOMMENDATION_DECISION",
  });
  assert.throws(() => decide("deferred", "missing"), {
    code: "RECOMMENDATION_CHANGED",
  });
  for (const status of ["deferred", "open", "dismissed", "open"]) {
    decide(status);
    assert.equal(store.snapshot().recommendations![0]!.status, status);
    assert.equal(store.basicDesignState().sessions.length, 0);
  }
  start(edition.digest);
  assert.equal(sources.mock.callCount(), 1);
  assert.deepEqual(store.snapshot().recommendations, [row]);
  assert.deepEqual(store.claim({})!.input.setOverview, lead.input.setOverview);
  current.mock.restore();
});
test("Klare Einzelmotive brauchen keinen separaten Bildbrief, die Konfliktprognose nutzt genannte gemeinsame Quelldateien", () => {
  const session = {
    set: {},
    latestDraft: {
      cards: [{ workingTitleEn: "English", nameRationale: "Konkretes Motiv" }],
    },
    specialistReports: [
      {
        roleId: "implementation",
        result: {
          summary:
            "Ändere packages/shared/src/index.ts und packages/cards/src/generated/register.ts.",
        },
      },
    ],
  } as unknown as BasicDesignSession;
  assert.equal(needsArtBrief(session), false);
  session.latestDraft!.cards[0]!.nameRationale = "";
  assert.equal(needsArtBrief(session), true);
  assert.deepEqual(
    [...productionPaths(session)],
    ["packages/shared/src/index.ts"],
  );
});

test("Neuer Auftrag bindet auch externe Karten, alte Skizzen bleiben nur im Verlauf", (t) => {
  const store = fixture();
  t.after(() => store.close());
  const projectId = "catalog-test";
  const main = store.catalog("main");
  const title = main.sets.find((s) => s.id === base.setId)!.title;
  const chosen = main.cards.filter((c) => c.setId === base.setId);
  const old = chosen.find((c) => c.studioId)!;
  const external = chosen.find((c) => !c.studioId)!;
  const record = {
    setId: projectId,
    setTitle: title,
    targetId: old.id,
    orderIds: ["prior"],
    currentOrderId: "prior",
    target: { id: old.id, title: "Früher" },
    status: "implemented",
    history: [],
    current: {
      number: 3,
      sketch: { targetId: old.id, workingTitle: "Früher" },
      hash: hash("Früher"),
    },
  };
  store.writeMeta("basic-design", {
    currentId: null,
    sessions: [],
    cards: [record],
  });
  t.mock.method(store, "workflow", () => ({ projectId, status: "paused" }));
  const options = store.designOptions().find((s) => s.id === projectId)!;
  assert.equal(options.targets.find((c) => c.id === old.id)!.title, old.title);
  assert.ok(
    options.targets.some(
      (c) => c.id === external.id && c.number === external.number,
    ),
  );
  const state = store.readMeta<import("../src/store.ts").State>("state")!;
  const runId = randomUUID();
  state.run = {
    id: runId,
    name: "Test",
    status: "review_ready",
    assessment: {
      setId: base.setId,
      title,
      main: main.main,
      edition: main.digest,
      mode: "main",
      count: chosen.length,
      objective: "Prüfen",
    },
    createdAt: store.iso(),
    startedAt: null,
    reason: null,
    activeMs: 0,
    usage: { input: 0, cached: 0, output: 0 },
    limits: {
      concurrency: 3,
      maxMinutes: null,
      maxTasks: 4,
      tokenBudget: null,
    },
  };
  const task = store.enqueue(state, {
    roleId: "coordinator",
    cardId: null,
    objective: "Test",
  });
  task.status = "accepted";
  task.result = {
    summary: "Test",
    verdict: "revise",
    reviewDecisions: [],
    nextStep: "Prüfen",
    proposal: null,
    localizations: null,
    findings: [
      {
        severity: "major",
        category: "Preis",
        observation: "Preis",
        evidence: "Karte",
        recommendation: "Kosten prüfen",
      },
    ],
  };
  store.writeMeta("state", state);
  t.mock.method(store, "projectSnapshot", () => null);
  const row = store.snapshot().recommendations![0]!;
  const start = (edition: string) =>
    store.command({
      command: "start_basic_design",
      expectedRevision: store.executionState().revision,
      idempotencyKey: randomUUID(),
      payload: {
        setId: projectId,
        recommendationId: row.id,
        directives: "Kosten prüfen",
        selection: { kind: "cards", targetIds: [old.id, external.id] },
        edition,
      },
    });
  assert.throws(() => start("stale"), { code: "CARD_EDITION_CHANGED" });
  assert.deepEqual(store.snapshot().recommendations, [row]);
  start(options.edition!);
  assert.deepEqual(store.snapshot().recommendations, [
    { ...row, status: "design", orderId: store.basicDesign()!.id },
  ]);
  const entry = store
    .basicDesignState()
    .cards!.find((c) => c.targetId === old.id)!;
  assert.equal(entry.current, null);
  assert.equal(entry.history[0]!.number, 3);
  const claim = store.claim({})!;
  assert.equal(claim.input.basicDesign!.previousDraft, null);
  assert.deepEqual(
    claim.input.basicDesign!.scope.targets.map((c) => c.title),
    [old.title, external.title],
  );
  assert.equal(claim.input.setOverview.length, chosen.length);
});

test("Zahlen trennen gedruckte Kosten, Nuller, variable Preise, Agenden und offene Skizzen", () => {
  const printed = (
    id: string,
    type: CatalogCard["cardType"],
    characteristics: Record<string, unknown>,
    side: CatalogCard["side"] = "corp",
  ): CatalogCard => ({
    ...base,
    id,
    number: id,
    side,
    cardType: type,
    facts: { rarity: "common", characteristics, rules: "Ziehe eine Karte." },
  });
  const cards = [
    printed("A", "agenda", { numeric: { advancementRequirement: 4 } }),
    printed("V", "operation", { playCost: { kind: "variable_x" } }),
    printed("O", "operation", { playCost: { kind: "fixed", credits: 0 } }),
    printed("I", "ice", { numeric: { rezCost: 6, trashCost: 5 } }),
    printed(
      "P",
      "program",
      { numeric: { installCost: 8, memoryCost: 3 } },
      "runner",
    ),
    { ...base, origin: "draft" as const, id: "D", side: null, cardType: null },
    {
      ...printed(
        "Q",
        "event",
        { playCost: { kind: "fixed", credits: 1 } },
        "runner",
      ),
      setId: "other",
    },
  ];
  const edition = {
    sets: [...pool().sets, { id: "other", title: "Andere" }],
    cards,
    digest: "draft",
    main: "a",
    mode: "development" as const,
  };
  const { reviewStats, reviewIndex } = reviewNumbers(edition, base.setId);
  const set = reviewStats.sets[base.setId]!;
  assert.deepEqual(set.total.bands, [1, 0, 0, 0, 0, 1, 1]);
  assert.deepEqual(set.total.byPrice, { 0: 1, 6: 1, 8: 1 });
  assert.deepEqual(
    [
      set.total.count,
      set.total.fixed,
      set.total.agenda,
      set.total.variable,
      set.total.draft,
    ],
    [6, 3, 1, 1, 1],
  );
  assert.deepEqual(set.corp.percentages, [50, 0, 0, 0, 0, 50, 0]);
  assert.equal(set.runner.fixed, 1);
  assert.equal(set.types.program!.mean, 8);
  assert.equal(set.open!.percentages[0], null);
  assert.equal(set.total.rarity.common, 5);
  assert.equal(reviewStats.sets.other!.total.byPrice[1], 1);
  assert.deepEqual(reviewIndex.comparisons["text:kartenzug"], [0]);
  assert.equal(reviewIndex.byNumber.P, 4);
  assert.throws(
    () => reviewNumbers({ ...edition, cards: [base] }, base.setId),
    { code: "CARD_CATALOG_INVALID" },
  );
});

test("Laufende Setprüfung wartet auf Ergebnisse, hält die Lease und lädt keine Produktionshistorie", async (t) => {
  const store = fixture();
  const controller = new StudioController(
    store,
    {
      execute(input, _session, cb, signal) {
        cb.session(randomUUID());
        return new Promise((resolve, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          });
          workers.push({
            role: input.role,
            activity: cb.activity,
            finish: () =>
              resolve({
                usage: { input: 10, cached: 5, output: 2 },
                result: {
                  verdict: "pass",
                  summary: "Vollständig geprüft",
                  findings: [],
                  nextStep: "Keine weiteren Schritte.",
                  reviewDecisions: [],
                  proposal: null,
                  localizations: null,
                },
              }),
          });
        });
      },
    },
    root,
  );
  const workers: {
    role: string;
    activity: (s: string) => void;
    finish: () => void;
  }[] = [];
  t.after(() => controller.stop());
  const edition = store.catalog("main");
  store.command({
    command: "start_set_review",
    idempotencyKey: randomUUID(),
    expectedRevision: store.executionState().revision,
    payload: { setId: base.setId, mode: "main", edition: edition.digest },
  });
  const archive = t.mock.method(store, "basicDesignState");
  controller.tick();
  assert.equal(workers.length, 3);
  controller.tick();
  const heartbeat = t.mock.method(store, "heartbeat");
  const advance = t.mock.method(store, "advanceProject"),
    read = t.mock.method(store, "executionState"),
    claim = t.mock.method(store, "claim");
  workers[0]!.activity("Prüfe Kosten");
  for (let n = 0; n < 60; n++) controller.tick();
  assert.equal(heartbeat.mock.callCount(), 60);
  assert.equal(advance.mock.callCount(), 0);
  assert.equal(read.mock.callCount(), 0);
  assert.equal(claim.mock.callCount(), 0);
  assert.equal(archive.mock.callCount(), 0);
  const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
  workers[0]!.finish();
  await flush();
  controller.tick();
  assert.equal(workers.length, 3);
  assert.ok(advance.mock.callCount() > 0);
  const control = (command: "pause" | "start") =>
    store.command({
      command,
      idempotencyKey: randomUUID(),
      expectedRevision: store.executionState().revision,
      payload: {},
    });
  controller.tick();
  control("pause");
  controller.tick();
  assert.equal(store.executionState().run!.status, "paused");
  workers[1]!.finish();
  workers[2]!.finish();
  await flush();
  controller.tick();
  assert.equal(workers.length, 3);
  assert.equal(store.executionState().run!.status, "paused");
  control("start");
  controller.tick();
  assert.equal(workers.length, 4);
  assert.equal(workers[3]!.role, "coordinator");
  controller.tick();
  workers[3]!.finish();
  await flush();
  controller.tick();
  assert.equal(store.executionState().run!.status, "review_ready");
  assert.equal(controller.active.size, 0);
  assert.equal(controller.fatal, null);
});

test("Fachtexte folgen dem dreiseitigen Abgleich von main, Produktion und Basis", () => {
  const changes = {
    incoming: new Set(["production", "both", "conflict"]),
    local: new Set(["main", "both", "conflict"]),
    different: new Set(["production", "main", "conflict"]),
  };
  const pick = (path: string) => reviewSourceCommit(path, "a", "b", changes);
  assert.equal(pick("unchanged"), "a");
  assert.equal(pick("main"), "a");
  assert.equal(pick("production"), "b");
  assert.equal(pick("both"), "a");
  assert.throws(() => pick("conflict"), { code: "CARD_EDITION_CONFLICT" });
});
