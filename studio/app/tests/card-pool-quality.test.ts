import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { studioCardPool } from "../src/card-pool.ts";
import { normalCardImplementations } from "../src/normal-card-implementations.ts";
import {
  SetProjectRepository,
  type ArtifactRevision,
  type SetArtifactContent,
} from "../src/set-project.ts";
import { normalImplementationFixture } from "./normal-card-implementation-fixture.ts";

test("Der Kartenpool erhält frühere Sets beim Beginn eines neuen Sets und bindet Karten über echte kanonische Köpfe", (t) => {
  const f = normalImplementationFixture(t);
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const repo = new SetProjectRepository(db);
  const tx = <T>(work: () => T): T => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  };
  tx(() => repo.initializeSchema());
  const author = {
    roleId: "coordinator",
    taskId: "fixture-author",
    inputHash: "a".repeat(64),
    sessionId: randomUUID(),
  };
  const reviewer = {
    roleId: "rules-editor",
    taskId: "fixture-review",
    inputHash: "b".repeat(64),
    sessionId: randomUUID(),
  };
  const commit = (
    projectId: string,
    content: SetArtifactContent,
    predecessorRevisionId: string | null = null,
  ) =>
    tx(() => {
      const project = repo.getProject(projectId);
      const revision = repo.proposeArtifact(projectId, {
        expectedSetRevision: project.setRevision,
        content,
        author,
        predecessorRevisionId,
      });
      repo.applyDesignDecisions(projectId, project.setRevision, [
        {
          kind: "design_revision_commit",
          revisionId: revision.id,
          revisionHash: revision.hash,
          authorInputHash: author.inputHash,
          reviewer,
          decision: "commit",
          reason: "Isolierte Setkatalog-Fixture; keine gespielte Partie.",
        },
      ]);
      return revision;
    });
  const create = (id: string, title: string, slotId: string) => {
    tx(() =>
      repo.createProject(id, {
        title: { de: title, en: title },
        goal: "Readmodel-Fixture",
        binding: {
          setBriefHash: "c".repeat(64),
          defaultsHash: "d".repeat(64),
          sourceRevision: "e".repeat(64),
        },
        allowedKinds: ["implementation"],
        phase: "cards",
      }),
    );
    const skeleton = commit(id, {
      kind: "set_skeleton",
      slots: [
        {
          id: slotId,
          side: "runner",
          cardType: "resource",
          state: "active",
          rarity: "common",
          function: "Fixture",
          complexityTarget: "simple",
          deckIdeas: [],
        },
      ],
    });
    const text = (locale: typeof f.revision.content.texts.de) => ({
      title: locale.title,
      subtitle: locale.subtitle,
      rulesText: locale.rulesText,
    });
    const card = commit(id, {
      ...f.revision.content,
      slotId,
      texts: {
        de: text(f.revision.content.texts.de),
        en: text(f.revision.content.texts.en),
      },
    });
    return { skeleton, card };
  };
  const old = create("old-set", "Wartungsfenster", "mw-r17");
  writeFileSync(
    f.file,
    f.body.replace(
      `studio:card:mw-r17:${f.revision.hash}`,
      `studio:card:mw-r17:${old.card.hash}`,
    ),
  );
  const next = create("next-set", "Nachtschicht", "ah-r01");
  assert.deepEqual(
    studioCardPool(f.repository, repo.catalog()).records.map(
      (record) => record.cardId,
    ),
    ["card:mw-r17"],
  );
  const nextPath =
    "packages/cards/src/specs/after-hours/ah_r01_fixture.card-spec.ts";
  const nextBody = f.body
    .replace("cardDefinitionId(625)", "cardDefinitionId(9001)")
    .replaceAll('"maintenance-window"', '"after-hours"')
    .replace(
      'printingId: "maintenance_window_pilot_005_service-retainer"',
      'printingId: "after_hours_ah-r01"',
    )
    .replace('collectorNumber: "MW-R17"', 'collectorNumber: "AH-R01"')
    .replace(
      `studio:card:mw-r17:${f.revision.hash}`,
      `studio:card:ah-r01:${next.card.hash}`,
    );
  mkdirSync(path.dirname(path.join(f.repository, nextPath)), {
    recursive: true,
  });
  writeFileSync(path.join(f.repository, nextPath), nextBody);
  writeFileSync(
    f.index,
    f.indexText([
      { cardDefinitionId: 625, sourcePath: f.sourcePath },
      { cardDefinitionId: 9001, sourcePath: nextPath },
    ]),
  );
  const pool = studioCardPool(f.repository, repo.catalog());
  assert.equal(
    pool.schemaVersion,
    "netgrid.set-design-normal-implementations.v2",
  );
  assert.deepEqual(
    pool.records.map((record) => [record.cardId, record.setId]),
    [
      ["card:mw-r17", "maintenance-window"],
      ["card:ah-r01", "after-hours"],
    ],
  );
  assert.deepEqual(
    pool.records.map((record) => ({
      cardId: record.cardId,
      revision: record.artifactRevisionId,
      hash: record.artifactHash,
      definition: record.cardDefinitionId,
      printing: record.printingId,
    })),
    [
      {
        cardId: old.card.artifactId,
        revision: old.card.id,
        hash: old.card.hash,
        definition: 625,
        printing: "maintenance_window_pilot_005_service-retainer",
      },
      {
        cardId: next.card.artifactId,
        revision: next.card.id,
        hash: next.card.hash,
        definition: 9001,
        printing: "after_hours_ah-r01",
      },
    ],
  );
  assert.ok(pool.records.every((record) => record.matchesStudioReference));
  assert.deepEqual(
    pool.records.map((record) => record.collectorNumber),
    ["MW-R17", "AH-R01"],
  );
  assert.deepEqual(
    pool.sets.map((set) => set.project.id),
    ["old-set", "next-set"],
  );
  assert.equal(
    normalCardImplementations(f.repository, [old.card, next.card]).records
      .length,
    1,
    "Die ausführende Wartungsfenster-Produktion behält ihren expliziten Quellumfang.",
  );
  const ambiguous = {
    ...old.card,
    id: randomUUID(),
    hash: "f".repeat(64),
    projectId: "different-set",
  } as ArtifactRevision;
  const resolved = normalCardImplementations(
    f.repository,
    [ambiguous, old.card],
    { kind: "all_studio_sets" },
  );
  assert.equal(
    resolved.records[0]!.artifactRevisionId,
    old.card.id,
    "Die gedruckte Quellenbindung entscheidet, nicht die Reihenfolge der Sets.",
  );
  assert.throws(
    () =>
      normalCardImplementations(
        f.repository,
        [ambiguous, { ...ambiguous, id: randomUUID() }],
        { kind: "all_studio_sets" },
      ),
    /Mehrere Sets/,
  );
  assert.equal(old.skeleton.content.kind, "set_skeleton");
  if (old.skeleton.content.kind !== "set_skeleton") return;
  commit(
    "old-set",
    {
      kind: "set_skeleton",
      slots: old.skeleton.content.slots.map((slot) => ({
        ...slot,
        state: "retired",
      })),
    },
    old.skeleton.id,
  );
  assert.throws(() => studioCardPool(f.repository, repo.catalog()), {
    code: "CARD_POOL_SET_BINDING_INVALID",
  });
});
