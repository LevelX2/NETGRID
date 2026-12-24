import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import type { Command, Role } from "../src/contracts.ts";
import type { WorkerOutput } from "../src/adapter.ts";
import { hash, type SourceBundle } from "../src/sources.ts";
import { StudioStore } from "../src/store.ts";

const roleIds = [
  "rules-editor",
  "naming-editor",
  "balance-reviewer",
  "set-reviewer",
  "studio-quality",
  "review-acceptance",
];
function roles(): Role[] {
  return roleIds.map((id) => ({
    id,
    name: id,
    description: "Begrenzte unabhängige Prüfung",
    instructions: `Fachvertrag ${id}.`,
    skillPath: "test/SKILL.md",
    revision: hash(`Fachvertrag ${id}; max`),
    executable: true,
  }));
}
function high(roleSet: Role[], id = "set-reviewer") {
  const changed = structuredClone(roleSet);
  changed.find((role) => role.id === id)!.revision = hash(
    `Fachvertrag ${id}; high`,
  );
  return changed;
}
function bundle(): SourceBundle {
  return {
    repository: "C:/source-fixture",
    framework: "Gebundene Fachquelle.",
    authoringSources: [],
    manifest: [{ path: "docs/source.md", hash: hash("Gebundene Fachquelle.") }],
    titles: [],
    setBrief: {
      title: "Set",
      body: "Konkreter Setbrief.",
      hash: hash("Brief"),
      sourcePath: "docs/brief.md",
    },
    cards: [
      {
        id: "K1",
        title: "Testkarte",
        side: "corp",
        group: "pilot",
        body: "Konkrete Regel.",
        texts: {
          de: {
            title: "Testkarte",
            subtitle: null,
            rulesText: "Konkrete Regel.",
          },
          en: null,
        },
        context: "Fachquelle",
        revision: 1,
        hash: hash("K1"),
        sourcePath: "docs/source.md",
        sourceHash: hash("Gebundene Fachquelle."),
        sourceLine: 1,
        gates: {
          rules: "Offen",
          names: "Offen",
          balance: "Offen",
          implementation: "Offen",
          ai: "Offen",
          art: "Offen",
        },
      },
    ],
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
    idempotencyKey: randomUUID(),
    expectedRevision: store.snapshot().revision,
  });
}
function fixture(t: TestContext) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "netgrid-role-source-"));
  const file = path.join(directory, "studio.sqlite");
  const opened: StudioStore[] = [];
  const open = (
    runtime = "runtime-a",
    roleSet = roles(),
    source = bundle(),
  ) => {
    const store = new StudioStore(file, source, roleSet, {
      runtimeRevision: runtime,
    });
    opened.push(store);
    return store;
  };
  t.after(() => {
    for (const store of opened) if (!store.closed) store.close();
    assert.equal(
      path.dirname(path.resolve(directory)),
      path.resolve(os.tmpdir()),
    );
    rmSync(directory, { recursive: true });
  });
  const store = open();
  command(store, "create_run", {
    name: "Quellenbindung",
    limits: { concurrency: 6, maxTasks: 20, maxMinutes: 60, tokenBudget: null },
  });
  for (const roleId of roleIds.filter((id) => id !== "review-acceptance"))
    command(store, "enqueue", {
      roleId,
      cardId: "K1",
      objective: "Prüfe die exakt gebundene Kartenfassung.",
      dependsOn: [],
    });
  command(store, "start");
  const claims = Array.from({ length: 5 }, () => {
    const claim = store.claim({});
    assert.ok(claim);
    store.updateWorker(
      claim.task.id,
      claim.task.attemptToken!,
      "session",
      randomUUID(),
    );
    return claim;
  });
  const output = (): WorkerOutput => ({
    result: {
      summary: "Vollständige begrenzte Prüfung.",
      verdict: "pass",
      findings: [],
      proposal: null,
      nextStep: "Gebundene Abnahme.",
      reviewDecisions: [],
      localizations: null,
    },
    usage: { input: 10, cached: 0, output: 5 },
  });
  for (const claim of claims)
    store.finish(claim.task.id, claim.task.attemptToken!, output());
  const acceptance = store.claim({});
  assert.ok(acceptance);
  assert.equal(acceptance.task.roleId, "review-acceptance");
  store.updateWorker(
    acceptance.task.id,
    acceptance.task.attemptToken!,
    "session",
    randomUUID(),
  );
  const accepted = output();
  accepted.result.reviewDecisions = (
    acceptance.input.dependencies as { id: string; inputHash: string }[]
  ).map((target) => ({
    taskId: target.id,
    inputHash: target.inputHash,
    decision: "accept",
    reason: "Auftrag und Original vollständig geprüft.",
  }));
  store.finish(acceptance.task.id, acceptance.task.attemptToken!, accepted);
  assert.ok(
    claims.every(
      (claim) =>
        store.snapshot().tasks.find((task) => task.id === claim.task.id)!
          .status === "accepted",
    ),
  );
  return { store, open, claims };
}
function originals(store: StudioStore) {
  return {
    inputs: store.db
      .prepare("SELECT * FROM inputs ORDER BY taskId,attempt")
      .all(),
    outputs: store.db
      .prepare("SELECT * FROM outputs ORDER BY taskId,attempt")
      .all(),
  };
}

test("Ein anderer Rollenprofilwechsel erhält unveränderte angenommene Fachrollen über die ganze Quellenkette", (t) => {
  const f = fixture(t),
    initial = originals(f.store);
  const before = f.store.snapshot().tasks;
  f.store.close();
  const intermediate = f.open("runtime-b");
  const proofs = structuredClone(
    intermediate.readMeta<unknown[]>("runtime-source-equivalences"),
  );
  intermediate.close();
  const changed = f.open("runtime-c", high(roles()));
  for (const roleId of ["rules-editor", "naming-editor", "balance-reviewer"]) {
    const original = before.find((task) => task.roleId === roleId)!;
    assert.deepEqual(
      changed.snapshot().tasks.find((task) => task.id === original.id),
      original,
    );
    assert.equal(
      changed.sourceRevisionIsCurrent(
        original,
        changed.readMeta<{ sourceRevision: string }>("state")!.sourceRevision,
      ),
      true,
    );
  }
  assert.equal(
    changed.snapshot().tasks.find((task) => task.roleId === "set-reviewer")!
      .status,
    "stale",
  );
  assert.equal(
    changed.snapshot().tasks.find((task) => task.roleId === "studio-quality")!
      .status,
    "stale",
  );
  assert.deepEqual(originals(changed), initial);
  assert.deepEqual(
    changed
      .readMeta<unknown[]>("runtime-source-equivalences")!
      .slice(0, proofs!.length),
    proofs,
  );
});

test("Gleicher Sourcehash erlaubt keine geänderte konkrete Rolle, auch nicht mit zurückgefälschter gespeicherter Rollenliste", (t) => {
  const f = fixture(t);
  const original = f.store
    .snapshot()
    .tasks.find((task) => task.roleId === "rules-editor")!;
  const unchanged = f.store.snapshot().tasks.find((task) => task.roleId === "naming-editor")!;
  const before = originals(f.store);
  assert.equal(f.store.sourceRevisionIsCurrent(original, original.sourceRevision), true);
  assert.equal(f.store.sourceRevisionIsCurrent(unchanged, unchanged.sourceRevision), true);
  f.store.close();
  const changed = f.open("runtime-a", high(roles(), "rules-editor"));
  const revision = changed.readMeta<{ sourceRevision: string }>(
    "state",
  )!.sourceRevision;
  assert.equal(original.sourceRevision, revision);
  assert.equal(changed.sourceRevisionIsCurrent(original, revision), false);
  changed.transaction((state) => {
    state.roles.find((role) => role.id === "rules-editor")!.revision =
      original.roleRevision;
    // Adversarial persisted metadata must not revive an old gate either.
    state.tasks.find((task) => task.id === original.id)!.status = "accepted";
  });
  assert.equal(changed.sourceRevisionIsCurrent(original, revision), false);
  assert.equal(changed.sourceRevisionIsCurrent(unchanged, revision), true);
  assert.deepEqual(changed.snapshot().tasks.find((task) => task.id === unchanged.id), unchanged);
  assert.deepEqual(originals(changed), before);
  assert.equal(changed.snapshot().cards[0]!.gates.rules, "Offen");
  assert.throws(
    () =>
      changed.transaction((state) =>
        changed.bindReturnedAssignment(
          state,
          state.tasks.find((task) => task.id === original.id)!,
        ),
      ),
    { code: "INPUT_CHANGED" },
  );
});

for (const changedRole of ["rules-editor", "review-acceptance"])
  test(`Ein Abnahmeclaim erlaubt keine geänderte konkrete Rolle ${changedRole} bei gleichem Quellenhash`, (t) => {
    const f = fixture(t);
    const reviewerId = f.store
      .snapshot()
      .tasks.find((task) => task.roleId === "review-acceptance")!.id;
    f.store.close();
    const changed = f.open("runtime-a", high(roles(), changedRole));
    assert.throws(
      () =>
        changed.transaction((state) =>
          changed.reviewClaimTargets(
            state,
            state.tasks.find((task) => task.id === reviewerId)!,
          ),
        ),
      { code: "REVIEW_HASH_MISMATCH" },
    );
  });

test("Eine unbekannte Rolle ohne Revisionsbeleg bleibt auch bei identischem Sourcehash gesperrt", (t) => {
  const { store } = fixture(t);
  const task = structuredClone(store.snapshot().tasks[0]!);
  task.roleId = "unknown-role";
  delete (task as Partial<typeof task>).roleRevision;
  assert.equal(store.sourceRevisionIsCurrent(task, task.sourceRevision), false);
});

test("Eine leere geladene Rollenrevision ist kein Beleg für einen leeren Taskwert", (t) => {
  const f = fixture(t);
  f.store.close();
  const roleSet = roles();
  roleSet[0]!.revision = "";
  const changed = f.open("runtime-a", roleSet);
  const task = structuredClone(changed.snapshot().tasks[0]!);
  task.roleRevision = "";
  assert.equal(
    changed.sourceRevisionIsCurrent(task, task.sourceRevision),
    false,
  );
});

for (const drift of ["source", "role", "missing-role"] as const)
  test(`Echter ${drift}-Drift bleibt gesperrt und schreibt Originale nicht um`, (t) => {
    const f = fixture(t),
      initial = originals(f.store);
    const original = f.store
      .snapshot()
      .tasks.find((task) => task.roleId === "rules-editor")!;
    f.store.close();
    const source = bundle(),
      roleSet = roles();
    if (drift === "source") source.framework += " Geänderte Fachquelle.";
    if (drift === "role") {
      roleSet.find((role) => role.id === "rules-editor")!.instructions +=
        " Neue Fachregel.";
      roleSet.find((role) => role.id === "rules-editor")!.revision =
        hash("Neue Fachregel");
    }
    const changed = f.open(
      "runtime-b",
      drift === "missing-role"
        ? roleSet.filter((role) => role.id !== "rules-editor")
        : roleSet,
      source,
    );
    const revision = changed.readMeta<{ sourceRevision: string }>(
      "state",
    )!.sourceRevision;
    assert.equal(changed.sourceRevisionIsCurrent(original, revision), false);
    assert.equal(
      changed.snapshot().tasks.find((task) => task.id === original.id)!.status,
      "stale",
    );
    assert.deepEqual(originals(changed), initial);
  });

test("Ein unveränderter erster Warteschlangenauftrag bleibt erhalten, ein unterbrochener Versuch beginnt niemals automatisch neu", (t) => {
  const f = fixture(t);
  command(f.store, "pause");
  command(f.store, "enqueue", {
    roleId: "rules-editor",
    cardId: "K1",
    objective: "Noch nicht begonnener Fachauftrag.",
    dependsOn: [],
  });
  const queued = f.store.snapshot().tasks.at(-1)!;
  command(f.store, "start");
  const active = f.store.claim({});
  assert.ok(active);
  command(f.store, "enqueue", {
    roleId: "naming-editor",
    cardId: "K1",
    objective: "Unabhängiger Erstauftrag.",
    dependsOn: [],
  });
  const first = f.store.snapshot().tasks.at(-1)!;
  assert.equal(active.task.id, queued.id);
  const initial = originals(f.store);
  f.store.close();
  const changed = f.open("runtime-b", high(roles()));
  assert.equal(
    changed.snapshot().tasks.find((task) => task.id === active.task.id)!.status,
    "stale",
  );
  assert.deepEqual(
    changed.snapshot().tasks.find((task) => task.id === first.id),
    first,
  );
  assert.equal(changed.claim({}), null);
  assert.deepEqual(originals(changed), initial);
});
