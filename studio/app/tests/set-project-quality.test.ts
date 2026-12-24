import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, type TestContext } from "node:test";
import {
  assessWorkPlan,
  type WorkPlan,
  type WorkPlanContext,
} from "../src/work-plan.ts";
import {
  SetProjectRepository,
  validateSetArtifactContent,
  type ArtifactRevision,
  type DesignActor,
  type DesignRevisionDecision,
  type SetArtifactContent,
  type SetProjectSettings,
  type SetSlot,
} from "../src/set-project.ts";
import { StudioError, isRepairableSubmissionError } from "../src/validation.ts";

const hash = (letter: string) => letter.repeat(64);
const actor = (roleId = "designer-systems"): DesignActor => ({
  taskId: `task-${randomUUID()}`,
  inputHash: hash("a"),
  roleId,
  sessionId: randomUUID(),
});
const settings = (): SetProjectSettings => ({
  title: { de: "Wartungsfenster", en: "Maintenance Window" },
  goal: "Ein zusammenhängender zweisprachiger Theorieentwurf.",
  binding: {
    setBriefHash: hash("b"),
    defaultsHash: hash("c"),
    sourceRevision: hash("d"),
  },
  allowedKinds: ["theory", "documentation"],
  phase: "structure",
});
const slot = (
  id = "C1",
  side: "corp" | "runner" = "corp",
  cardType: SetSlot["cardType"] = "ice",
): SetSlot => ({
  id,
  state: "active",
  side,
  cardType,
  rarity: "common",
  function: "Zugängliche Verteidigung.",
  complexityTarget: "Ein kurzer Gedanke ohne laufende Buchführung.",
  deckIdeas: ["Klassische Verteidigung"],
});
const skeleton = (): SetArtifactContent => ({
  kind: "set_skeleton",
  slots: [
    slot(),
    slot("R1", "runner", "program"),
    slot("A1", "corp", "agenda"),
  ],
});
const card = (
  slotId = "C1",
  side: "corp" | "runner" = "corp",
  cardType: SetSlot["cardType"] = "ice",
): Extract<SetArtifactContent, { kind: "card" }> => ({
  kind: "card",
  slotId,
  side,
  cardType,
  characteristics: {
    installCost: null,
    rezCost: 3,
    playCost: null,
    trashCost: null,
    memoryCost: null,
    advancementRequirement: null,
    agendaPoints: null,
    strength: { kind: "fixed", value: 1 },
    subtypes: ["wall"],
    unique: false,
  },
  texts: {
    de: { title: "Boreas", subtitle: null, rulesText: "Beende den Run." },
    en: { title: "Boreas", subtitle: null, rulesText: "End the run." },
  },
  designNotes: "Funktion im Set; noch kein Engine- oder Balancenachweis.",
});
const sharedRules = (): Extract<SetArtifactContent, { kind: "set_rules" }> => ({
  kind: "set_rules",
  texts: {
    de: {
      title: "Wartung",
      subtitle: null,
      rulesText:
        "Eine Karte in Wartung verliert ihre Fähigkeiten. Reparatur kostet eine Aktion und 2 Credits.",
    },
    en: {
      title: "Maintenance",
      subtitle: null,
      rulesText:
        "A card under maintenance loses its abilities. Repair costs one action and 2 credits.",
    },
  },
  designNotes:
    "Gemeinsamer theoretischer Vertrag; keine Engine- oder Balancefreigabe.",
});

test("Ausarbeitungen weisen eine nackte Stärke mit korrigierbarem Feldpfad ab und übernehmen nur das ausdrückliche Stärkemodell", () => {
  const valid = card();
  assert.deepEqual(validateSetArtifactContent(valid), valid);
  for (const strength of [3, "3", undefined]) {
    const invalid = structuredClone(valid) as unknown as {
      characteristics: { strength: unknown };
    };
    invalid.characteristics.strength = strength;
    assert.throws(
      () => validateSetArtifactContent(invalid),
      (error: unknown) => {
        assert.ok(error instanceof StudioError);
        assert.equal(error.code, "SET_PROJECT_INVALID_CHARACTERISTICS");
        assert.match(error.message, /characteristics\.strength/);
        assert.equal(isRepairableSubmissionError(error), true);
        return true;
      },
    );
  }
  assert.equal(
    isRepairableSubmissionError(
      new StudioError("SET_PROJECT_INVALID_SHAPE", "beschädigte andere Quelle"),
    ),
    false,
  );
});

test("Gemeinsame Setregeln benötigen beide vollständigen Sprachfassungen", () => {
  const valid = sharedRules();
  assert.deepEqual(validateSetArtifactContent(valid), valid);
  for (const lang of ["de", "en"] as const) {
    const empty = sharedRules();
    empty.texts[lang].rulesText = " ";
    assert.throws(() => validateSetArtifactContent(empty), {
      code: "SET_PROJECT_INCOMPLETE_LOCALIZATION",
    });
  }
  assert.throws(
    () =>
      validateSetArtifactContent({ ...valid, texts: { de: valid.texts.de } }),
    StudioError,
  );
  assert.throws(
    () => validateSetArtifactContent({ ...valid, slots: [] }),
    StudioError,
  );
});

test("Designtextgrenzen bleiben unverändert und benennen Feld, tatsächliche Länge und Grenze", () => {
  const content = card();
  content.designNotes = "x".repeat(12000);
  assert.equal(validateSetArtifactContent(content).kind, "card");
  content.designNotes = "x".repeat(12556);
  assert.throws(
    () => validateSetArtifactContent(content),
    (error: unknown) => {
      assert.ok(error instanceof StudioError);
      assert.equal(error.code, "SET_PROJECT_INVALID_TEXT");
      assert.match(error.message, /designNotes.*12000.*12556/);
      assert.equal(
        isRepairableSubmissionError(error),
        false,
        "Der Repositoryvalidator darf beschädigte Quellen nicht als Agentenantwort umdeuten.",
      );
      return true;
    },
  );
  content.designNotes = "Begründung bleibt erhalten.";
  content.texts.en.title = " ";
  assert.throws(() => validateSetArtifactContent(content), /texts\.en\.title/);
  content.texts.en.title = "Boreas";
  content.texts.de.subtitle = "x".repeat(251);
  assert.throws(
    () => validateSetArtifactContent(content),
    /texts\.de\.subtitle.*250.*251/,
  );
  content.texts.de.subtitle = null;
  content.texts.en.rulesText = "x".repeat(30001);
  assert.throws(
    () => validateSetArtifactContent(content),
    /texts\.en\.rulesText.*30000.*30001/,
  );
});
function tx<T>(db: DatabaseSync, action: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = action();
    db.exec("COMMIT");
    return value;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function fixture(t: TestContext) {
  const folder = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-set-project-quality-"),
  );
  const file = path.join(folder, "studio.sqlite");
  let db = new DatabaseSync(file);
  let repo = new SetProjectRepository(db);
  tx(db, () => {
    repo.initializeSchema();
    repo.createProject("maintenance-window", settings());
  });
  t.after(() => {
    db.close();
    assert.equal(path.dirname(path.resolve(folder)), path.resolve(os.tmpdir()));
    rmSync(folder, { recursive: true });
  });
  return {
    file,
    get db() {
      return db;
    },
    get repo() {
      return repo;
    },
    reopen() {
      db.close();
      db = new DatabaseSync(file);
      repo = new SetProjectRepository(db);
    },
    tx<T>(action: () => T) {
      return tx(db, action);
    },
  };
}
function proposal(
  f: ReturnType<typeof fixture>,
  content: SetArtifactContent,
  predecessorRevisionId: string | null = null,
  author = actor(),
): ArtifactRevision {
  return f.tx(() =>
    f.repo.proposeArtifact("maintenance-window", {
      expectedSetRevision: f.repo.getProject("maintenance-window").setRevision,
      predecessorRevisionId,
      author,
      content,
    }),
  );
}
function decision(
  revision: ArtifactRevision,
  kind: DesignRevisionDecision["decision"] = "commit",
  reviewer = actor("review-acceptance"),
): DesignRevisionDecision {
  return {
    kind: "design_revision_commit",
    revisionId: revision.id,
    revisionHash: revision.hash,
    authorInputHash: revision.author.inputHash,
    reviewer,
    decision: kind,
    reason:
      "Diese genaue Revision als theoretischen Designstand übernehmen; keine Produktfreigabe.",
  };
}
function apply(
  f: ReturnType<typeof fixture>,
  decisions: DesignRevisionDecision[],
) {
  return f.tx(() =>
    f.repo.applyDesignDecisions(
      "maintenance-window",
      f.repo.getProject("maintenance-window").setRevision,
      decisions,
    ),
  );
}

test("Setregeln werden unabhängig versioniert, ohne Kartenslots umzuschreiben", (t) => {
  const f = fixture(t);
  const originalSkeleton = proposal(f, skeleton(), null, actor("coordinator"));
  apply(f, [decision(originalSkeleton)]);
  const content = sharedRules();
  const first = proposal(f, content, null, actor("coordinator"));
  assert.equal(first.artifactId, "set-rules");
  assert.throws(() => apply(f, [decision(first, "commit", first.author)]), {
    code: "SET_PROJECT_SELF_APPROVAL",
  });
  apply(f, [decision(first)]);
  const next = sharedRules();
  next.texts.de.rulesText += " Neuinstallation entfernt den Zustand.";
  next.texts.en.rulesText += " Reinstallation clears the state.";
  const second = proposal(f, next, first.id, actor("coordinator"));
  assert.notEqual(second.hash, first.hash);
  apply(f, [decision(second)]);
  assert.equal(
    f.repo.getProject("maintenance-window").artifactHeads["set-skeleton"],
    originalSkeleton.id,
  );
  assert.deepEqual(f.repo.getArtifactRevision(first.id).content, content);
  assert.equal(
    f.repo.planningState("maintenance-window", hash("e")).cardIds.length,
    3,
  );
  f.reopen();
  assert.deepEqual(f.repo.getArtifactRevision(second.id).content, next);
  assert.throws(
    () => proposal(f, next, originalSkeleton.id, actor("coordinator")),
    { code: "SET_PROJECT_PARENT_DRIFT" },
  );
});
function baseline(f: ReturnType<typeof fixture>) {
  const first = proposal(f, skeleton(), null, actor("coordinator"));
  apply(f, [decision(first)]);
  return first;
}
const availability: Pick<WorkPlanContext, "roles" | "capabilities"> = {
  roles: [
    "designer-systems",
    "coordinator",
    "review-acceptance",
    "set-reviewer",
    "art-director",
  ].map((id) => ({ id, executable: true })),
  capabilities: [
    { id: "reviews", available: true, reason: "Lesender Adapter vorhanden." },
    { id: "art", available: false, reason: "Bildadapter fehlt." },
  ],
};
function checkpointInput(
  f: ReturnType<typeof fixture>,
  checkpointId = "round-1",
  ownerReviewStateHash = hash("e"),
) {
  const current = f.repo.planningState(
    "maintenance-window",
    ownerReviewStateHash,
  );
  const plan: WorkPlan = {
    binding: current.binding,
    tasks: [
      {
        key: "next-card",
        roleId: "designer-systems",
        targetIds: ["card:C1"],
        kind: "theory",
        objective: "Eine vollständige Kartenfassung erstellen.",
        acceptanceCriteria: ["DE und EN mit denselben sprachneutralen Werten."],
        dependsOn: [],
      },
    ],
  };
  const assessment = assessWorkPlan(plan, {
    ...availability,
    ...current,
    allowedKinds: f.repo.getProject("maintenance-window").allowedKinds,
  });
  return {
    checkpointId,
    expectedSetRevision: f.repo.getProject("maintenance-window").setRevision,
    ownerReviewStateHash,
    plan,
    independentlyAcceptedPlan: {
      kind: "work_plan_commit",
      planHash: assessment.planHash,
      author: actor("coordinator"),
      reviewer: actor("review-acceptance"),
      reason:
        "Genauen Folgeplan unabhängig gegen Setstand und Auftrag geprüft.",
    },
  };
}

test("Alle Mutationen benötigen dieselbe äußere Owner-Transaktion und committen sie niemals selbst", (t) => {
  const f = fixture(t);
  assert.throws(() => f.repo.initializeSchema(), {
    code: "SET_PROJECT_OWNER_TRANSACTION_REQUIRED",
  });
  assert.throws(() => f.repo.createProject("other", settings()), {
    code: "SET_PROJECT_OWNER_TRANSACTION_REQUIRED",
  });
  f.db.exec("BEGIN IMMEDIATE");
  f.repo.createProject("rolled-back", settings());
  assert.equal(f.db.isTransaction, true);
  f.db.exec("ROLLBACK");
  assert.throws(() => f.repo.getProject("rolled-back"), {
    code: "SET_PROJECT_NOT_FOUND",
  });
});

test("Projekt, Setgerüst, Kartenrevisionen und Inhaltsentscheidungen bleiben nach Wiederöffnung erhalten", (t) => {
  const f = fixture(t);
  baseline(f);
  const first = proposal(f, card());
  const adopted = apply(f, [decision(first)]);
  assert.equal(adopted.project.setRevision, 2);
  f.reopen();
  const current = f.repo.getProject("maintenance-window");
  assert.equal(current.artifactHeads["card:C1"], first.id);
  assert.deepEqual(f.repo.getArtifactRevision(first.id), first);
  assert.equal(f.repo.designDecisions(current.id).length, 2);
  assert.equal(f.repo.projectHistory(current.id).length, 3);
});

test("Projektvorgaben werden versioniert; alte Bindung und falsche Version überschreiben nichts", (t) => {
  const f = fixture(t);
  const original = f.repo.getProject("maintenance-window");
  const changed = f.tx(() =>
    f.repo.reviseProject(original.id, original.version, {
      ...settings(),
      binding: { ...settings().binding, defaultsHash: hash("f") },
    }),
  );
  assert.equal(changed.setRevision, 1);
  assert.equal(
    f.repo.projectHistory(original.id)[0]!.binding.defaultsHash,
    hash("c"),
  );
  assert.throws(
    () =>
      f.tx(() =>
        f.repo.reviseProject(original.id, original.version, settings()),
      ),
    { code: "SET_PROJECT_PROJECT_DRIFT" },
  );
});

test("Proposals ändern keinen übernommenen Head; reine Reviewannahme reicht nicht als Inhaltsübernahme", (t) => {
  const f = fixture(t);
  const first = proposal(f, skeleton(), null, actor("coordinator"));
  assert.deepEqual(f.repo.getProject(first.projectId).artifactHeads, {});
  assert.throws(
    () =>
      f.tx(() =>
        f.repo.applyDesignDecisions(first.projectId, 0, [
          { ...decision(first), kind: "review_accepted" },
        ]),
      ),
    { code: "SET_PROJECT_CONTENT_DECISION_REQUIRED" },
  );
  assert.deepEqual(f.repo.getProject(first.projectId).artifactHeads, {});
});

test("Designübernahmen verlangen verschiedene Autoren- und Revieweraufgaben, Rollen und Sitzungen", (t) => {
  const f = fixture(t);
  const first = proposal(f, skeleton(), null, actor("coordinator"));
  for (const reviewer of [
    { ...actor("review-acceptance"), roleId: first.author.roleId },
    { ...actor("review-acceptance"), sessionId: first.author.sessionId },
    { ...actor("review-acceptance"), taskId: first.author.taskId },
  ])
    assert.throws(() => apply(f, [decision(first, "commit", reviewer)]), {
      code: "SET_PROJECT_SELF_APPROVAL",
    });
  assert.deepEqual(f.repo.getProject(first.projectId).artifactHeads, {});
});

test("Revisionshash und ursprünglicher Autoreninput sind verpflichtend gebunden", (t) => {
  const f = fixture(t);
  const first = proposal(f, skeleton(), null, actor("coordinator"));
  for (const bad of [
    { ...decision(first), revisionHash: hash("0") },
    { ...decision(first), authorInputHash: hash("0") },
  ])
    assert.throws(() => apply(f, [bad]), {
      code: "SET_PROJECT_REVIEW_BINDING_MISMATCH",
    });
  assert.equal(f.repo.designDecisions(first.projectId).length, 0);
});

test("Zwei unabhängige Karten desselben Snapshots werden gemeinsam ohne selbstverursachten Parentdrift übernommen", (t) => {
  const f = fixture(t);
  baseline(f);
  const corp = proposal(f, card());
  const runner = proposal(
    f,
    card("R1", "runner", "program"),
    null,
    actor("designer-experience"),
  );
  assert.equal(corp.baseSetRevision, runner.baseSetRevision);
  const result = apply(f, [decision(corp), decision(runner)]);
  assert.equal(result.project.setRevision, corp.baseSetRevision + 1);
  assert.equal(result.project.artifactHeads["card:C1"], corp.id);
  assert.equal(result.project.artifactHeads["card:R1"], runner.id);
});

test("Alternative Kartenfassungen ersetzen keinen inzwischen geänderten Artefakthead", (t) => {
  const f = fixture(t);
  baseline(f);
  const first = proposal(f, card());
  apply(f, [decision(first)]);
  const left = proposal(
    f,
    { ...card(), designNotes: "Alternative links." },
    first.id,
  );
  const right = proposal(
    f,
    { ...card(), designNotes: "Alternative rechts." },
    first.id,
  );
  apply(f, [decision(left)]);
  assert.throws(() => apply(f, [decision(right)]), {
    code: "SET_PROJECT_PARENT_DRIFT",
  });
  assert.equal(
    f.repo.getProject(first.projectId).artifactHeads["card:C1"],
    left.id,
  );
  assert.throws(() => proposal(f, card()), {
    code: "SET_PROJECT_PARENT_REQUIRED",
  });
});

test("Parallel geprüfte neue Karten übernehmen ihre ursprünglichen Revisionen und setzen nur unabhängige Slotergänzungen zusammen", (t) => {
  const f = fixture(t);
  baseline(f);
  const original = f.repo.getProject("maintenance-window");
  const originalSkeleton = f.repo.getArtifactRevision(
    original.artifactHeads["set-skeleton"]!,
  );
  assert.equal(originalSkeleton.content.kind, "set_skeleton");
  if (originalSkeleton.content.kind !== "set_skeleton") return;
  const originalSlots = originalSkeleton.content.slots;
  const pairs = ["C2", "C3", "C4"].map((slotId) => {
    const author = actor();
    const addition = proposal(
      f,
      {
        kind: "set_skeleton",
        slots: [...originalSlots, slot(slotId)],
      },
      originalSkeleton.id,
      author,
    );
    const draft = f.tx(() =>
      f.repo.proposeArtifact(
        original.id,
        {
          expectedSetRevision: original.setRevision,
          predecessorRevisionId: null,
          author,
          content: card(slotId),
        },
        addition.id,
      ),
    );
    return { addition, draft };
  });
  for (const pair of pairs.slice().reverse())
    apply(f, [decision(pair.addition), decision(pair.draft)]);
  const current = f.repo.getProject(original.id);
  const assembled = f.repo.getArtifactRevision(
    current.artifactHeads["set-skeleton"]!,
  );
  assert.equal(assembled.content.kind, "set_skeleton");
  if (assembled.content.kind === "set_skeleton")
    assert.deepEqual(
      new Set(assembled.content.slots.map((value) => value.id)),
      new Set(["C1", "R1", "A1", "C2", "C3", "C4"]),
    );
  for (const pair of pairs) {
    assert.equal(current.artifactHeads[pair.draft.artifactId], pair.draft.id);
    const accepted = f.repo
      .designDecisions(original.id)
      .find((value) => value.revisionId === pair.addition.id)!;
    assert.equal(accepted.revisionHash, pair.addition.hash);
    assert.deepEqual(
      f.repo.getArtifactRevision(pair.addition.id),
      pair.addition,
    );
  }
  assert.deepEqual(
    assembled.assembly?.reviewedRevisionId,
    pairs[0]!.addition.id,
  );
  f.reopen();
  assert.deepEqual(f.repo.getArtifactRevision(assembled.id), assembled);
});

test("Parallele Slotergänzungen übergehen weder geänderte gemeinsame Slots noch doppelte Zielplätze", (t) => {
  for (const collision of [false, true]) {
    const f = fixture(t);
    baseline(f);
    const original = f.repo.getProject("maintenance-window");
    const old = f.repo.getArtifactRevision(
      original.artifactHeads["set-skeleton"]!,
    );
    assert.equal(old.content.kind, "set_skeleton");
    if (old.content.kind !== "set_skeleton") return;
    const author = actor();
    const addition = proposal(
      f,
      { kind: "set_skeleton", slots: [...old.content.slots, slot("C2")] },
      old.id,
      author,
    );
    const draft = f.tx(() =>
      f.repo.proposeArtifact(
        original.id,
        {
          expectedSetRevision: original.setRevision,
          predecessorRevisionId: null,
          author,
          content: card("C2"),
        },
        addition.id,
      ),
    );
    const changed = proposal(
      f,
      {
        kind: "set_skeleton",
        slots: collision
          ? [...old.content.slots, slot("C2")]
          : old.content.slots.map((value) => ({
              ...value,
              function: "Andere gemeinsame Planung.",
            })),
      },
      old.id,
    );
    apply(f, [decision(changed)]);
    assert.throws(() => apply(f, [decision(addition), decision(draft)]), {
      code: "SET_PROJECT_PARENT_DRIFT",
    });
    assert.equal(
      f.repo.getProject(original.id).artifactHeads["set-skeleton"],
      changed.id,
    );
    assert.equal(
      f.repo.getProject(original.id).artifactHeads["card:C2"],
      undefined,
    );
  }
});

test("Rückgabe erzeugt neue Autorenrevision mit Vorgänger und frischem Basishead; Block kann unabhängig neu geprüft werden", (t) => {
  const f = fixture(t);
  baseline(f);
  const first = proposal(f, card());
  apply(f, [decision(first, "return")]);
  assert.throws(() => apply(f, [decision(first)]), {
    code: "SET_PROJECT_REVISION_ALREADY_DECIDED",
  });
  const revision = proposal(
    f,
    { ...card(), designNotes: "Konkret korrigierte Fassung." },
    first.id,
  );
  assert.equal(revision.predecessorRevisionId, first.id);
  assert.equal(revision.baseRevisionId, null);
  const blocked = decision(revision, "block");
  apply(f, [blocked]);
  assert.throws(() => apply(f, [blocked]), {
    code: "SET_PROJECT_DECISION_REPLAY",
  });
  const result = apply(f, [decision(revision)]);
  assert.equal(result.project.artifactHeads["card:C1"], revision.id);
  assert.deepEqual(
    f.repo.designDecisions(first.projectId).map((entry) => entry.decision),
    ["commit", "return", "block", "commit"],
  );
});

test("Slots bleiben stabil; Streichungen erhalten die ID als retired und erzeugen keine planbaren Geisterkarten", (t) => {
  const f = fixture(t);
  const first = baseline(f);
  const content = skeleton();
  assert.equal(content.kind, "set_skeleton");
  if (content.kind !== "set_skeleton") return;
  assert.throws(
    () =>
      proposal(
        f,
        {
          ...content,
          slots: content.slots.filter((entry) => entry.id !== "C1"),
        },
        first.id,
      ),
    { code: "SET_PROJECT_SLOT_ID_DRIFT" },
  );
  assert.throws(
    () =>
      proposal(
        f,
        {
          ...content,
          slots: content.slots.map((entry) =>
            entry.id === "C1" ? { ...entry, cardType: "asset" } : entry,
          ),
        },
        first.id,
      ),
    { code: "SET_PROJECT_SLOT_ID_DRIFT" },
  );
  const revised = proposal(
    f,
    {
      ...content,
      slots: content.slots.map((entry) =>
        entry.id === "C1" ? { ...entry, state: "retired" } : entry,
      ),
    },
    first.id,
  );
  apply(f, [decision(revised)]);
  assert.ok(
    !f.repo
      .planningState(first.projectId, hash("e"))
      .cardIds.includes("card:C1"),
  );
  assert.throws(() => proposal(f, card()), {
    code: "SET_PROJECT_SLOT_UNAVAILABLE",
  });
});

test("DE/EN, Untertitel und typisierte Header sind vollständig; fachlich blanke Commonagenden bleiben erlaubt", (t) => {
  const f = fixture(t);
  baseline(f);
  const blank = card("A1", "corp", "agenda");
  blank.texts.de.rulesText = "";
  blank.texts.en.rulesText = "";
  blank.characteristics = {
    ...blank.characteristics,
    rezCost: null,
    strength: null,
    subtypes: [],
    advancementRequirement: 3,
    agendaPoints: 1,
  };
  const revision = proposal(f, blank);
  apply(f, [decision(revision)]);
  assert.equal(f.repo.getArtifactRevision(revision.id).content.kind, "card");
  for (const bad of [
    { ...card(), texts: { de: card().texts.de, en: null } },
    {
      ...card(),
      texts: {
        de: { ...card().texts.de, subtitle: "Untertitel" },
        en: card().texts.en,
      },
    },
    {
      ...card(),
      texts: { de: { ...card().texts.de, rulesText: "" }, en: card().texts.en },
    },
    { ...card(), characteristics: { ...card().characteristics, rezCost: -1 } },
    {
      ...card(),
      characteristics: {
        ...card().characteristics,
        strength: { kind: "variable_design" },
      },
    },
    { ...card(), cardType: "node" },
    { ...card(), cardType: "prep" },
    { ...card(), cardType: "identity" },
  ])
    assert.throws(() => validateSetArtifactContent(bad));
  const variable = validateSetArtifactContent({
    ...card(),
    characteristics: {
      ...card().characteristics,
      strength: {
        kind: "variable_design",
        note: "X nur als zu prüfende Designhypothese.",
      },
    },
  });
  assert.equal(
    variable.kind === "card" && variable.characteristics.strength?.kind,
    "variable_design",
  );
});

test("Artifactcommits berühren keine Produktgates und weisen eingeschmuggelte Gatefelder ab", (t) => {
  const f = fixture(t);
  f.db.exec("CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)");
  const gates = JSON.stringify({
    cards: [
      {
        gates: {
          implementation: "not_evaluated",
          ai: "not_evaluated",
          balance: "not_evaluated",
        },
      },
    ],
  });
  f.db.prepare("INSERT INTO meta(key,value) VALUES('state',?)").run(gates);
  baseline(f);
  const revision = proposal(f, card());
  const result = apply(f, [decision(revision)]);
  assert.equal(result.decisions[0]!.scope, "design_only");
  assert.equal(
    (
      f.db.prepare("SELECT value FROM meta WHERE key='state'").get() as {
        value: string;
      }
    ).value,
    gates,
  );
  assert.throws(
    () =>
      validateSetArtifactContent({
        ...card(),
        gates: { implementation: "pass" },
      }),
    { code: "SET_PROJECT_INVALID_SHAPE" },
  );
});

test("Checkpoint reserviert genau eine Folgerunde und bleibt über Wiederöffnung sowie spätere Setänderung idempotent", (t) => {
  const f = fixture(t);
  baseline(f);
  const request = checkpointInput(f);
  const first = f.tx(() =>
    f.repo.recordCheckpoint("maintenance-window", request, availability),
  );
  assert.equal(first.replayed, false);
  assert.equal(first.checkpoint.scope, "design_only");
  const binding = f.repo.planningState("maintenance-window", hash("e"));
  assert.deepEqual(
    binding.binding,
    request.plan.binding,
    "Checkpointverwaltung darf ihren eigenen Reviewstand nicht entwerten",
  );
  f.reopen();
  const project = f.repo.getProject("maintenance-window");
  const revised = f.tx(() =>
    f.repo.reviseProject(project.id, project.version, {
      ...settings(),
      phase: "cards",
    }),
  );
  assert.ok(revised.setRevision > project.setRevision);
  const second = f.tx(() =>
    f.repo.recordCheckpoint(project.id, request, {
      roles: [],
      capabilities: [],
    }),
  );
  assert.equal(second.replayed, true);
  assert.deepEqual(second.checkpoint, first.checkpoint);
  f.reopen();
  const current = f.repo.getProject(project.id);
  assert.deepEqual(current, revised);
  assert.equal(current.phase, "cards");
  assert.equal(
    (
      f.db
        .prepare("SELECT count(*) AS n FROM set_project_checkpoints")
        .get() as { n: number }
    ).n,
    1,
  );
});

test("Geänderter Checkpointinhalt und derselbe Folgeplan unter neuer Kennung erzeugen keine zweite Runde", (t) => {
  const f = fixture(t);
  baseline(f);
  const request = checkpointInput(f);
  f.tx(() =>
    f.repo.recordCheckpoint("maintenance-window", request, availability),
  );
  assert.throws(
    () =>
      f.tx(() =>
        f.repo.recordCheckpoint(
          "maintenance-window",
          { ...request, ownerReviewStateHash: hash("f") },
          availability,
        ),
      ),
    { code: "SET_PROJECT_CHECKPOINT_CONFLICT" },
  );
  assert.throws(
    () =>
      f.tx(() =>
        f.repo.recordCheckpoint(
          "maintenance-window",
          { ...request, checkpointId: "different-key" },
          availability,
        ),
      ),
    { code: "SET_PROJECT_DUPLICATE_FOLLOWUP" },
  );
});

test("Planreadiness ist keine Agentenannahme; Selbstannahme und falscher Planhash scheitern", (t) => {
  const f = fixture(t);
  baseline(f);
  const request = checkpointInput(f);
  for (const bad of [
    { ...request, independentlyAcceptedPlan: { accepted: true } },
    {
      ...request,
      independentlyAcceptedPlan: {
        ...request.independentlyAcceptedPlan,
        kind: "review_accepted",
      },
    },
    {
      ...request,
      independentlyAcceptedPlan: {
        ...request.independentlyAcceptedPlan,
        reviewer: request.independentlyAcceptedPlan.author,
      },
    },
    {
      ...request,
      independentlyAcceptedPlan: {
        ...request.independentlyAcceptedPlan,
        planHash: hash("0"),
      },
    },
  ])
    assert.throws(() =>
      f.tx(() =>
        f.repo.recordCheckpoint("maintenance-window", bad, availability),
      ),
    );
  assert.equal(
    f.repo.getCheckpoint("maintenance-window", request.checkpointId),
    null,
  );
});

test("Folgeplan verwendet echte WorkPlan-Bindung, aktiven Slotbestand und Scope-/Capabilityprüfung", (t) => {
  const f = fixture(t);
  baseline(f);
  const request = checkpointInput(f);
  assert.deepEqual(
    f.repo.planningState("maintenance-window", hash("e")).cardIds,
    ["card:A1", "card:C1", "card:R1"],
  );
  assert.throws(
    () =>
      f.tx(() =>
        f.repo.recordCheckpoint(
          "maintenance-window",
          { ...request, ownerReviewStateHash: hash("f") },
          availability,
        ),
      ),
    { code: "WORK_PLAN_BINDING_MISMATCH" },
  );
  const foreign = {
    ...request,
    plan: {
      ...request.plan,
      tasks: [{ ...request.plan.tasks[0]!, targetIds: ["missing-card"] }],
    },
  };
  assert.throws(
    () =>
      f.tx(() =>
        f.repo.recordCheckpoint("maintenance-window", foreign, availability),
      ),
    { code: "WORK_PLAN_UNKNOWN_CARD" },
  );
  const project = f.repo.getProject("maintenance-window");
  f.tx(() =>
    f.repo.reviseProject(project.id, project.version, {
      ...settings(),
      allowedKinds: ["theory", "documentation", "illustration"],
    }),
  );
  const current = checkpointInput(f);
  const artPlan: WorkPlan = {
    ...current.plan,
    tasks: [
      {
        ...current.plan.tasks[0]!,
        kind: "illustration",
        roleId: "art-director",
      },
    ],
  };
  const assessed = assessWorkPlan(artPlan, {
    ...availability,
    ...f.repo.planningState(project.id, hash("e")),
    allowedKinds: ["theory", "documentation", "illustration"],
  });
  assert.equal(assessed.status, "blocked");
  assert.throws(
    () =>
      f.tx(() =>
        f.repo.recordCheckpoint(
          project.id,
          {
            ...current,
            plan: artPlan,
            independentlyAcceptedPlan: {
              ...current.independentlyAcceptedPlan,
              planHash: assessed.planHash,
            },
          },
          availability,
        ),
      ),
    { code: "SET_PROJECT_PLAN_BLOCKED" },
  );
});

test("Gemeinsamer äußerer Checkpoint rollt Artefaktübernahme, Folgerundenreservation und Owner-Run atomar zurück", (t) => {
  const f = fixture(t);
  baseline(f);
  const revision = proposal(f, card());
  f.db.exec("CREATE TABLE owner_runs(id TEXT PRIMARY KEY)");
  assert.throws(
    () =>
      f.tx(() => {
        f.repo.applyDesignDecisions(
          "maintenance-window",
          revision.baseSetRevision,
          [decision(revision)],
        );
        const receipt = f.repo.recordCheckpoint(
          "maintenance-window",
          checkpointInput(f),
          availability,
        );
        f.db
          .prepare("INSERT INTO owner_runs(id) VALUES(?)")
          .run(receipt.checkpoint.nextRoundId);
        throw new Error("Owner refuses commit");
      }),
    /Owner refuses commit/,
  );
  assert.equal(
    f.repo.getProject("maintenance-window").artifactHeads["card:C1"],
    undefined,
  );
  assert.equal(f.repo.getCheckpoint("maintenance-window", "round-1"), null);
  assert.equal(
    (
      f.db.prepare("SELECT count(*) AS n FROM owner_runs").get() as {
        n: number;
      }
    ).n,
    0,
  );
  assert.equal(f.repo.designDecisions("maintenance-window").length, 1);
});

test("Wiederholte identische Autorenproposals erhalten dieselbe Revision statt doppelter Fassungen", (t) => {
  const f = fixture(t);
  baseline(f);
  const author = actor();
  const first = proposal(f, card(), null, author);
  const second = proposal(f, structuredClone(card()), null, author);
  assert.equal(first.id, second.id);
  assert.equal(first.hash, second.hash);
  assert.equal(
    f.repo
      .listArtifactRevisions(first.projectId)
      .filter((entry) => entry.artifactId === "card:C1").length,
    1,
  );
});

test("Ein ungültiges zweites Batchreview schreibt auch keine erste Teilentscheidung", (t) => {
  const f = fixture(t);
  baseline(f);
  const first = proposal(f, card());
  const second = proposal(f, card("R1", "runner", "program"));
  f.db.exec("BEGIN IMMEDIATE");
  assert.throws(
    () =>
      f.repo.applyDesignDecisions(first.projectId, first.baseSetRevision, [
        decision(first),
        decision(second, "commit", second.author),
      ]),
    { code: "SET_PROJECT_SELF_APPROVAL" },
  );
  f.db.exec("COMMIT");
  assert.equal(f.repo.designDecisions(first.projectId).length, 1);
  assert.equal(
    f.repo.getProject(first.projectId).artifactHeads["card:C1"],
    undefined,
  );
});

test("Getter, versteckte Felder und nachträglich beschädigte Artefakte werden fail-closed zurückgewiesen", (t) => {
  assert.throws(
    () =>
      validateSetArtifactContent({
        kind: "set_skeleton",
        slots: [slot("x".repeat(156))],
      }),
    { code: "SET_PROJECT_INVALID_ID" },
  );
  let invoked = false;
  const unsafe = { ...card() };
  Object.defineProperty(unsafe, "slotId", {
    enumerable: true,
    get() {
      invoked = true;
      return "C1";
    },
  });
  assert.throws(() => validateSetArtifactContent(unsafe), {
    code: "SET_PROJECT_INVALID_SHAPE",
  });
  assert.equal(invoked, false);
  const hidden = { ...card() };
  Object.defineProperty(hidden, "productGate", {
    value: "pass",
    enumerable: false,
  });
  assert.throws(() => validateSetArtifactContent(hidden), {
    code: "SET_PROJECT_INVALID_SHAPE",
  });
  const f = fixture(t);
  baseline(f);
  const revision = proposal(f, card());
  f.db.prepare("UPDATE set_artifact_revisions SET value=? WHERE id=?").run(
    JSON.stringify({
      ...revision,
      content: { ...card(), designNotes: "Nachträglich verändert." },
    }),
    revision.id,
  );
  assert.throws(() => apply(f, [decision(revision)]), {
    code: "SET_PROJECT_ARTIFACT_CORRUPT",
  });
  assert.equal(
    f.repo.getProject(revision.projectId).artifactHeads[revision.artifactId],
    undefined,
  );
});
