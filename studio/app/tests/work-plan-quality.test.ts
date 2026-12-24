import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assessWorkPlan,
  type WorkKind,
  type WorkPlan,
  type WorkPlanContext,
  type WorkPlanTask,
} from "../src/work-plan.ts";

function context(): WorkPlanContext {
  return {
    binding: {
      setBriefHash: "a".repeat(64),
      sourceRevision: "b".repeat(64),
      reviewStateHash: "c".repeat(64),
    },
    roles: [
      "coordinator",
      "designer-systems",
      "rules-editor",
      "art-director",
      "playtest-analyst",
      "implementation",
      "set-reviewer",
      "review-acceptance",
    ].map((id) => ({ id, executable: true })),
    cardIds: ["K2", "R1"],
    capabilities: [
      {
        id: "reviews",
        available: true,
        reason: "Lesender Reviewadapter verfügbar.",
      },
      {
        id: "art",
        available: false,
        reason: "Bildadapter noch nicht angebunden.",
      },
      {
        id: "playtests",
        available: false,
        reason: "Mechanik noch nicht spielbar.",
      },
      {
        id: "implementation",
        available: false,
        reason: "Schreibender Adapter fehlt.",
      },
    ],
    allowedKinds: ["theory", "documentation"],
  };
}

function task(key: string, changes: Partial<WorkPlanTask> = {}): WorkPlanTask {
  return {
    key,
    roleId: "designer-systems",
    targetIds: ["K2"],
    kind: "theory",
    objective:
      "Vergleiche die Kostenkurve von K2 mit den gebundenen Bestandskarten.",
    acceptanceCriteria: [
      "Starke und schwache Einsatzlage mit benannter Vergleichskarte begründen.",
    ],
    dependsOn: [],
    ...changes,
  };
}

test("Setartefaktziele sind nur nach ausdrücklichem Angebot des Controllers planbar", () => {
  const current = context();
  const value = {
    binding: current.binding,
    tasks: [
      task("contract", {
        roleId: "coordinator",
        targetIds: ["set-rules"],
        kind: "documentation",
      }),
    ],
  };
  assert.throws(() => assessWorkPlan(value, current), {
    code: "WORK_PLAN_UNKNOWN_CARD",
  });
  assert.equal(
    assessWorkPlan(value, { ...current, artifactIds: ["set-rules"] }).status,
    "proposal_ready",
  );
  assert.throws(
    () => assessWorkPlan(value, { ...current, artifactIds: ["K2"] }),
    { code: "WORK_PLAN_INVALID_CONTEXT" },
  );
});

function plan(tasks: readonly WorkPlanTask[], current = context()): WorkPlan {
  return { binding: { ...current.binding }, tasks };
}

function frozen<Value>(value: Value): Value {
  if (value !== null && typeof value === "object") {
    for (const child of Object.values(value)) frozen(child);
    Object.freeze(value);
  }
  return value;
}

test("Ein gebundener Folgeplan ergibt eine deterministische DAG-Reihenfolge und bleibt Vorschlag", () => {
  const tasks = [
    task("set-review", {
      roleId: "set-reviewer",
      targetIds: [],
      dependsOn: ["rules", "design"],
    }),
    task("rules", { roleId: "rules-editor", dependsOn: ["design"] }),
    task("design"),
  ];
  const first = assessWorkPlan(plan(tasks), context());
  const second = assessWorkPlan(plan([...tasks].reverse()), context());
  assert.equal(first.status, "proposal_ready");
  assert.deepEqual(first.order, ["design", "rules", "set-review"]);
  assert.deepEqual(
    first.plan.tasks.map((entry) => [
      entry.key,
      entry.roleId,
      entry.targetIds,
      entry.dependsOn,
    ]),
    [
      ["design", "designer-systems", ["K2"], []],
      ["rules", "rules-editor", ["K2"], ["design"]],
      ["set-review", "set-reviewer", [], ["design", "rules"]],
    ],
  );
  const withoutRulesDependency = assessWorkPlan(
    plan(
      tasks.map((entry) =>
        entry.key === "set-review"
          ? { ...entry, dependsOn: ["design"] }
          : entry,
      ),
    ),
    context(),
  );
  assert.deepEqual(withoutRulesDependency.order, first.order);
  assert.notEqual(withoutRulesDependency.planHash, first.planHash);
  assert.deepEqual(first.blockers, []);
  assert.equal(first.planHash, second.planHash);
  assert.deepEqual(first, second);
  assert.equal(Object.hasOwn(first, "accepted"), false);
  assert.equal(Object.hasOwn(first, "setStatus"), false);
});

test("Theorie und Dokumentationsentwürfe bleiben auch für Fachrollen ohne Produktionsadapter möglich", () => {
  const result = assessWorkPlan(
    plan([
      task("art-brief", {
        roleId: "art-director",
        kind: "documentation",
        targetIds: [],
      }),
      task("test-plan", { roleId: "playtest-analyst", kind: "theory" }),
      task("code-review", { roleId: "implementation", kind: "theory" }),
    ]),
    context(),
  );
  assert.equal(result.status, "proposal_ready");
  assert.deepEqual(result.blockers, []);
});

test("Ein fehlender Bildadapter erzeugt konkrete und fortgepflanzte Blocker ohne Ersatzauftrag", () => {
  const current = {
    ...context(),
    allowedKinds: ["theory", "illustration"] as WorkKind[],
  };
  const proposed = plan(
    [
      task("image", { roleId: "art-director", kind: "illustration" }),
      task("image-review", { roleId: "set-reviewer", dependsOn: ["image"] }),
      task("integration", {
        roleId: "coordinator",
        dependsOn: ["image-review", "independent-design"],
      }),
      task("independent-design"),
    ],
    current,
  );
  const result = assessWorkPlan(proposed, current);
  assert.equal(result.status, "blocked");
  assert.deepEqual(
    result.blockers.map((entry) => [
      entry.taskKey,
      entry.code,
      entry.capabilityId,
      entry.dependencyKey,
    ]),
    [
      ["image", "CAPABILITY_UNAVAILABLE", "art", null],
      ["image-review", "BLOCKED_DEPENDENCY", null, "image"],
      ["integration", "BLOCKED_DEPENDENCY", null, "image-review"],
    ],
  );
  assert.ok(
    result.blockers[0]!.reason.includes("Bildadapter noch nicht angebunden."),
  );
  assert.equal(
    result.plan.tasks.find((entry) => entry.key === "image")!.kind,
    "illustration",
  );
  assert.ok(
    !result.blockers.some((entry) => entry.taskKey === "independent-design"),
  );
  const ready = assessWorkPlan(proposed, {
    ...current,
    capabilities: current.capabilities.map((capability) =>
      capability.id === "art" ? { ...capability, available: true } : capability,
    ),
  });
  assert.equal(ready.status, "proposal_ready");
  assert.deepEqual(ready.blockers, []);
  assert.equal(ready.planHash, result.planHash);
  assert.deepEqual(ready.plan, result.plan);
});

test("Fehlende Spiel- und Codeadapter werden nicht als ausführbare Theorie umgedeutet", () => {
  const current = {
    ...context(),
    allowedKinds: ["playtest", "implementation"] as WorkKind[],
  };
  const result = assessWorkPlan(
    plan(
      [
        task("play", { roleId: "playtest-analyst", kind: "playtest" }),
        task("code", { roleId: "implementation", kind: "implementation" }),
      ],
      current,
    ),
    current,
  );
  assert.equal(result.status, "blocked");
  assert.deepEqual(
    result.blockers.map((entry) => entry.capabilityId),
    ["implementation", "playtests"],
  );
  assert.deepEqual(
    result.plan.tasks.map((entry) => entry.kind),
    ["implementation", "playtest"],
  );
});

test("Nicht konfigurierte Fähigkeiten sind sichtbare Voraussetzungen und kein stiller Reviewersatz", () => {
  const current = {
    ...context(),
    capabilities: [],
    allowedKinds: ["theory"] as WorkKind[],
  };
  const result = assessWorkPlan(plan([task("design")], current), current);
  assert.equal(result.status, "blocked");
  assert.deepEqual(
    result.blockers.map((entry) => entry.code),
    ["CAPABILITY_NOT_CONFIGURED"],
  );
  assert.equal(result.blockers[0]!.capabilityId, "reviews");
});

test("Ein vorhandener Adapter öffnet keine vom Auftrag geschlossene Nutzergrenze", () => {
  const current = {
    ...context(),
    capabilities: [
      {
        id: "implementation",
        available: true,
        reason: "Technisch angebunden.",
      },
    ],
  };
  const result = assessWorkPlan(
    plan(
      [task("code", { kind: "implementation", roleId: "implementation" })],
      current,
    ),
    current,
  );
  assert.equal(result.status, "blocked");
  assert.deepEqual(
    result.blockers.map((entry) => entry.code),
    ["OUTSIDE_AUTHORIZED_SCOPE"],
  );
});

test("Jede Änderung von Setbrief, Quellenrevision oder Reviewstand verlangt einen neu gebundenen Plan", () => {
  for (const field of [
    "setBriefHash",
    "sourceRevision",
    "reviewStateHash",
  ] as const) {
    const current = context();
    const proposed = plan([task("design")], current);
    const changed = {
      ...current,
      binding: { ...current.binding, [field]: "d".repeat(64) },
    };
    assert.throws(() => assessWorkPlan(proposed, changed), {
      code: "WORK_PLAN_BINDING_MISMATCH",
      status: 409,
    });
  }
});

test("Plan und Task können weder Annahme noch Abschluss oder Gateübersteuerung einschleusen", () => {
  for (const addition of [
    { approved: true },
    { setStatus: "complete" },
    { overrideGates: true },
  ])
    assert.throws(
      () =>
        assessWorkPlan({ ...plan([task("design")]), ...addition }, context()),
      { code: "WORK_PLAN_INVALID_SHAPE" },
    );
  assert.throws(
    () =>
      assessWorkPlan(
        plan([{ ...task("design"), userApproved: true } as WorkPlanTask]),
        context(),
      ),
    { code: "WORK_PLAN_INVALID_SHAPE" },
  );
});

test("Unbekannte Rollen und Karten werden abgewiesen; globale Aufgaben besitzen leere targetIds", () => {
  assert.throws(
    () =>
      assessWorkPlan(
        plan([task("design", { roleId: "foreign-role" })]),
        context(),
      ),
    { code: "WORK_PLAN_UNKNOWN_ROLE" },
  );
  assert.throws(
    () =>
      assessWorkPlan(
        plan([task("design", { targetIds: ["foreign-card"] })]),
        context(),
      ),
    { code: "WORK_PLAN_UNKNOWN_CARD" },
  );
  assert.equal(
    assessWorkPlan(
      plan([task("set", { roleId: "set-reviewer", targetIds: [] })]),
      context(),
    ).status,
    "proposal_ready",
  );
});

test("Eine deaktivierte bekannte Rolle ist explizit blockiert und wird nicht ersetzt", () => {
  const current = {
    ...context(),
    roles: [{ id: "designer-systems", executable: false }],
  };
  const result = assessWorkPlan(plan([task("design")], current), current);
  assert.equal(result.status, "blocked");
  assert.deepEqual(
    result.blockers.map((entry) => entry.code),
    ["ROLE_UNAVAILABLE"],
  );
  assert.equal(result.plan.tasks[0]!.roleId, "designer-systems");
});

test("Freie Abnahmeaufträge bleiben auch bei technisch verfügbarer Rolle verboten", () => {
  assert.throws(
    () =>
      assessWorkPlan(
        plan([task("self-approve", { roleId: "review-acceptance" })]),
        context(),
      ),
    { code: "WORK_PLAN_RESERVED_ROLE" },
  );
});

test("Batchgrenze und eindeutige Taskkeys begrenzen den Vorschlag ohne Kartenquote", () => {
  assert.equal(
    assessWorkPlan(
      plan(Array.from({ length: 32 }, (_, i) => task(`work-${i}`))),
      context(),
    ).plan.tasks.length,
    32,
  );
  assert.throws(
    () =>
      assessWorkPlan(
        plan(Array.from({ length: 33 }, (_, i) => task(`work-${i}`))),
        context(),
      ),
    { code: "WORK_PLAN_BATCH_SIZE" },
  );
  assert.throws(() => assessWorkPlan(plan([]), context()), {
    code: "WORK_PLAN_BATCH_SIZE",
  });
  assert.throws(
    () => assessWorkPlan(plan([task("same"), task("same")]), context()),
    { code: "WORK_PLAN_DUPLICATE_TASK" },
  );
});

test("Fremde, eigene, doppelte und zyklische Abhängigkeiten sind keine gültige DAG", () => {
  const cases: [readonly WorkPlanTask[], string][] = [
    [[task("a", { dependsOn: ["previous-round-task"] })], "UNKNOWN_DEPENDENCY"],
    [[task("a", { dependsOn: ["a"] })], "SELF_DEPENDENCY"],
    [[task("a"), task("b", { dependsOn: ["a", "a"] })], "DUPLICATE_VALUE"],
    [
      [task("a", { dependsOn: ["b"] }), task("b", { dependsOn: ["a"] })],
      "DEPENDENCY_CYCLE",
    ],
  ];
  for (const [tasks, code] of cases)
    assert.throws(() => assessWorkPlan(plan(tasks), context()), {
      code: `WORK_PLAN_${code}`,
    });
});

test("Leere Aufgaben und unprüfbare Kriterien werden als ungültiger Plan zurückgewiesen", () => {
  assert.throws(
    () =>
      assessWorkPlan(plan([task("design", { objective: " \n " })]), context()),
    { code: "WORK_PLAN_INVALID_TEXT" },
  );
  assert.throws(
    () =>
      assessWorkPlan(
        plan([task("design", { acceptanceCriteria: [] })]),
        context(),
      ),
    { code: "WORK_PLAN_INVALID_CRITERIA" },
  );
  assert.throws(
    () =>
      assessWorkPlan(
        plan([task("design", { acceptanceCriteria: [" "] })]),
        context(),
      ),
    { code: "WORK_PLAN_INVALID_TEXT" },
  );
  assert.throws(
    () =>
      assessWorkPlan(
        plan([task("design", { kind: "publish" as WorkKind })]),
        context(),
      ),
    { code: "WORK_PLAN_UNKNOWN_KIND" },
  );
});

test("Widersprüchlicher Kontext und ungültige Hashbindungen scheitern strukturiert", () => {
  const current = context();
  assert.throws(
    () =>
      assessWorkPlan(plan([task("design")]), {
        ...current,
        roles: [...current.roles, current.roles[0]!],
      }),
    { code: "WORK_PLAN_INVALID_CONTEXT" },
  );
  assert.throws(
    () =>
      assessWorkPlan(plan([task("design")]), {
        ...current,
        capabilities: [...current.capabilities, current.capabilities[0]!],
      }),
    { code: "WORK_PLAN_INVALID_CONTEXT" },
  );
  assert.throws(
    () =>
      assessWorkPlan(
        {
          ...plan([task("design")]),
          binding: { ...current.binding, sourceRevision: "unbound" },
        },
        current,
      ),
    { code: "WORK_PLAN_INVALID_BINDING" },
  );
});

test("Eingaben bleiben unverändert; normalisierte Ergebnisse sind unabhängig und eingefroren", () => {
  const current = frozen(context());
  const proposed = frozen(
    plan([task("b", { dependsOn: ["a"] }), task("a")], current),
  );
  const beforeContext = JSON.stringify(current);
  const beforePlan = JSON.stringify(proposed);
  const result = assessWorkPlan(proposed, current);
  assert.equal(JSON.stringify(current), beforeContext);
  assert.equal(JSON.stringify(proposed), beforePlan);
  assert.notEqual(result.plan.binding, proposed.binding);
  assert.notEqual(
    result.plan.tasks[0]!.acceptanceCriteria,
    proposed.tasks[1]!.acceptanceCriteria,
  );
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.plan.tasks[0]!.acceptanceCriteria));
  assert.throws(
    () => (result.plan.tasks as WorkPlanTask[]).push(task("forged")),
    TypeError,
  );
});

test("Nicht gewöhnliche Objekte, Accessors und lückenhafte Listen ersetzen keine Plandaten", () => {
  const accessor = Object.defineProperty({}, "binding", {
    enumerable: true,
    get() {
      throw new Error("Nicht ausführen.");
    },
  });
  assert.throws(() => assessWorkPlan(accessor, context()), {
    code: "WORK_PLAN_INVALID_SHAPE",
  });
  assert.throws(
    () =>
      assessWorkPlan(
        { binding: context().binding, tasks: new Array(1) },
        context(),
      ),
    { code: "WORK_PLAN_INVALID_SHAPE" },
  );
  assert.throws(() => assessWorkPlan(new Date(), context()), {
    code: "WORK_PLAN_INVALID_SHAPE",
  });
});

test("Explizite targetIds sind einmalig kanonisiert und verändern den Planhash ohne Humantextumschreibung", () => {
  const first = assessWorkPlan(
    plan([task("d", { targetIds: ["R1", "K2"] })]),
    context(),
  );
  const reverse = assessWorkPlan(
    plan([task("d", { targetIds: ["K2", "R1"] })]),
    context(),
  );
  const single = assessWorkPlan(
    plan([task("d", { targetIds: ["K2"] })]),
    context(),
  );
  assert.equal(first.planHash, reverse.planHash);
  assert.notEqual(first.planHash, single.planHash);
  assert.deepEqual(first.plan.tasks[0]!.targetIds, ["K2", "R1"]);
  assert.equal(first.plan.tasks[0]!.objective, task("d").objective);
  assert.throws(
    () =>
      assessWorkPlan(plan([task("d", { targetIds: ["K2", "K2"] })]), context()),
    { code: "WORK_PLAN_DUPLICATE_VALUE" },
  );
  assert.throws(
    () =>
      assessWorkPlan(
        plan([task("d", { targetIds: ["K2", "R1", "x", "y"] })]),
        context(),
      ),
    { code: "WORK_PLAN_TARGET_BATCH_SIZE" },
  );
  const old = task("d") as unknown as Record<string, unknown>;
  delete old.targetIds;
  old.cardId = "K2";
  assert.throws(
    () =>
      assessWorkPlan({ binding: context().binding, tasks: [old] }, context()),
    { code: "WORK_PLAN_INVALID_SHAPE" },
  );
});
