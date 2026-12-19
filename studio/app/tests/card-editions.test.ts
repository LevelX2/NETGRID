import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  mergeProduction,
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
  assert.equal(withDrafts(pool(base), data, "p").cards.length, 2);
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
  start("main");
  assert.throws(() => start("main"), { code: "SET_REVIEW_BUSY" });
  const designers = basicDesignRoles.map(() => store.claim({})!);
  assert.equal(store.claim({}), null);
  assert.deepEqual(
    new Set(designers.map((c) => c.task.roleId)),
    new Set(basicDesignRoles),
  );
  t.mock.method(store.editions!, "current", () => {
    throw Error("Kein Nachlesen aus einem neueren Stand");
  });
  const finish = (claim: (typeof designers)[number]) => {
    const { task, input } = claim;
    assert.equal(input.assessment?.edition, edition.digest);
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
        findings: [],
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
  finish(lead);
  assert.equal(store.claim({}), null);
  assert.equal(store.executionState().run!.status, "review_ready");
  assert.equal(store.executionState().tasks.length, 4);
  assert.equal(store.basicDesignState().sessions.length, 0);
  start(edition.digest);
  assert.deepEqual(store.claim({})!.input.setOverview, lead.input.setOverview);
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
  assert.ok(options.targets.some((c) => c.id === external.id));
  const start = (edition: string) =>
    store.command({
      command: "start_basic_design",
      expectedRevision: store.executionState().revision,
      idempotencyKey: randomUUID(),
      payload: {
        setId: projectId,
        selection: { kind: "cards", targetIds: [old.id, external.id] },
        edition,
      },
    });
  assert.throws(() => start("stale"), { code: "CARD_EDITION_CHANGED" });
  start(options.edition!);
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
