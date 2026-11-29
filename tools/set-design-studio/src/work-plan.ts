import { createHash } from "node:crypto";
import { StudioError } from "./validation.ts";

export type WorkKind =
  | "theory"
  | "documentation"
  | "illustration"
  | "playtest"
  | "implementation";

export const WORK_PLAN_LIMITS = {
  tasks: 32,
  key: 64,
  keyPattern: "^[a-z][a-z0-9_-]*$",
  roleId: 100,
  targetId: 160,
  targets: 3,
  objective: 12000,
  criteria: 8,
  criterion: 4000,
} as const;

export type WorkPlanBinding = {
  readonly setBriefHash: string;
  readonly sourceRevision: string;
  readonly reviewStateHash: string;
};

export type WorkPlanTask = {
  readonly key: string;
  readonly roleId: string;
  /** The only target binding: [] is global; one to three IDs is a small batch. */
  readonly targetIds: readonly string[];
  readonly kind: WorkKind;
  readonly objective: string;
  readonly acceptanceCriteria: readonly string[];
  /** Keys in this batch only. The previous round is bound by reviewStateHash. */
  readonly dependsOn: readonly string[];
};

export type WorkPlan = {
  readonly binding: WorkPlanBinding;
  readonly tasks: readonly WorkPlanTask[];
};

/** Supplied by the controller, never by the plan author or a pass verdict. */
export type WorkPlanContext = {
  readonly binding: WorkPlanBinding;
  readonly roles: readonly {
    readonly id: string;
    readonly executable: boolean;
  }[];
  readonly cardIds: readonly string[];
  /** Explicit non-card targets offered by the controller; absent means none. */
  readonly artifactIds?: readonly string[];
  readonly capabilities: readonly {
    readonly id: string;
    readonly available: boolean;
    readonly reason: string;
  }[];
  readonly allowedKinds: readonly WorkKind[];
};

export type WorkPlanBlocker = {
  readonly taskKey: string;
  readonly code:
    | "ROLE_UNAVAILABLE"
    | "OUTSIDE_AUTHORIZED_SCOPE"
    | "CAPABILITY_NOT_CONFIGURED"
    | "CAPABILITY_UNAVAILABLE"
    | "BLOCKED_DEPENDENCY";
  readonly reason: string;
  readonly capabilityId: string | null;
  readonly dependencyKey: string | null;
};

export type WorkPlanAssessment = {
  readonly plan: WorkPlan;
  readonly planHash: string;
  readonly order: readonly string[];
  /** Readiness of a proposal; neither independent acceptance nor dispatch permission. */
  readonly status: "proposal_ready" | "blocked";
  readonly blockers: readonly WorkPlanBlocker[];
};

const kinds: readonly WorkKind[] = [
  "theory",
  "documentation",
  "illustration",
  "playtest",
  "implementation",
];
const capabilityFor: Readonly<Record<WorkKind, string>> = {
  theory: "reviews",
  documentation: "reviews",
  illustration: "art",
  playtest: "playtests",
  implementation: "implementation",
};
const bindingKeys = [
  "setBriefHash",
  "sourceRevision",
  "reviewStateHash",
] as const;

function reject(code: string, message: string, status = 422): never {
  throw new StudioError(`WORK_PLAN_${code}`, message, status);
}

function object(value: unknown, field: string): Record<string, unknown> {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    reject(
      "INVALID_SHAPE",
      `${field}: ein gewöhnliches Objekt ist erforderlich.`,
    );
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    if (
      typeof key !== "string" ||
      !descriptor.enumerable ||
      !("value" in descriptor)
    )
      reject(
        "INVALID_SHAPE",
        `${field}: nur sichtbare Datenfelder sind erlaubt.`,
      );
  }
  return value as Record<string, unknown>;
}

function fields(
  value: Record<string, unknown>,
  expected: readonly string[],
  field: string,
) {
  if (
    Object.keys(value).length !== expected.length ||
    expected.some((key) => !Object.hasOwn(value, key))
  )
    reject("INVALID_SHAPE", `${field}: unerwartete oder fehlende Felder.`);
}

function text(
  value: unknown,
  field: string,
  max: number = WORK_PLAN_LIMITS.objective,
): string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > max
  )
    reject(
      "INVALID_TEXT",
      `${field}: konkreter nicht leerer Text mit höchstens ${max} Zeichen erforderlich.`,
    );
  return value;
}

function list(value: unknown, field: string): readonly unknown[] {
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    Reflect.ownKeys(value).length !== value.length + 1
  )
    reject(
      "INVALID_SHAPE",
      `${field}: vollständige gewöhnliche Liste erforderlich.`,
    );
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor))
      reject(
        "INVALID_SHAPE",
        `${field}[${index}]: vollständiger Datenwert erforderlich.`,
      );
  }
  return value;
}

function binding(value: unknown, field: string): WorkPlanBinding {
  const source = object(value, field);
  fields(source, bindingKeys, field);
  for (const key of bindingKeys)
    if (typeof source[key] !== "string" || !/^[a-f0-9]{64}$/.test(source[key]))
      reject(
        "INVALID_BINDING",
        `${field}.${key}: vollständiger SHA-256-Hash erforderlich.`,
      );
  return {
    setBriefHash: source.setBriefHash as string,
    sourceRevision: source.sourceRevision as string,
    reviewStateHash: source.reviewStateHash as string,
  };
}

function strings(value: unknown, field: string, max: number): string[] {
  const result = list(value, field).map((entry, index) =>
    text(entry, `${field}[${index}]`, max),
  );
  if (new Set(result).size !== result.length)
    reject(
      "DUPLICATE_VALUE",
      `${field}: doppelte Einträge sind nicht zulässig.`,
    );
  return result;
}

function kind(value: unknown, field: string): WorkKind {
  if (typeof value !== "string" || !kinds.includes(value as WorkKind))
    reject("UNKNOWN_KIND", `${field}: unbekannte Arbeitsart.`);
  return value as WorkKind;
}

function freeze<Value>(value: Value): Value {
  if (value !== null && typeof value === "object") {
    for (const entry of Object.values(value)) freeze(entry);
    Object.freeze(value);
  }
  return value;
}

function contextValues(context: WorkPlanContext) {
  const root = object(context, "context");
  const currentBinding = binding(root.binding, "context.binding");
  const roles = new Map<string, boolean>();
  for (const entry of list(root.roles, "context.roles")) {
    const role = object(entry, "context.roles[]");
    const id = text(role.id, "context.roles[].id", 100);
    if (roles.has(id) || typeof role.executable !== "boolean")
      reject(
        "INVALID_CONTEXT",
        `Rolle ${id}: doppelte oder ungültige Verfügbarkeit.`,
      );
    roles.set(id, role.executable);
  }
  const cardIds = new Set(strings(root.cardIds, "context.cardIds", 160));
  const artifactIds = new Set(
    root.artifactIds === undefined
      ? []
      : strings(root.artifactIds, "context.artifactIds", 160),
  );
  if ([...artifactIds].some((id) => cardIds.has(id)))
    reject(
      "INVALID_CONTEXT",
      "Karten- und Setartefaktziele müssen getrennt bezeichnet sein.",
    );
  const capabilities = new Map<
    string,
    { available: boolean; reason: string }
  >();
  for (const entry of list(root.capabilities, "context.capabilities")) {
    const capability = object(entry, "context.capabilities[]");
    const id = text(capability.id, "context.capabilities[].id", 100);
    if (capabilities.has(id) || typeof capability.available !== "boolean")
      reject(
        "INVALID_CONTEXT",
        `Fähigkeit ${id}: doppelte oder ungültige Verfügbarkeit.`,
      );
    capabilities.set(id, {
      available: capability.available,
      reason: text(capability.reason, `context.capabilities.${id}.reason`),
    });
  }
  const allowed = list(root.allowedKinds, "context.allowedKinds").map((value) =>
    kind(value, "context.allowedKinds[]"),
  );
  if (new Set(allowed).size !== allowed.length)
    reject(
      "INVALID_CONTEXT",
      "context.allowedKinds enthält doppelte Einträge.",
    );
  return {
    binding: currentBinding,
    roles,
    cardIds,
    artifactIds,
    capabilities,
    allowed: new Set(allowed),
  };
}

/** Controller evidence is validated outside the new-payload error boundary. */
export function assertWorkPlanContext(context: WorkPlanContext): void {
  contextValues(context);
}

/**
 * Validates a bounded proposal against the controller's current source/review
 * state. Semantic quality and independent acceptance remain separate gates.
 * No returned status closes a set assignment or authorizes an execution.
 */
export function assessWorkPlan(
  value: unknown,
  context: WorkPlanContext,
): WorkPlanAssessment {
  const current = contextValues(context);
  const root = object(value, "plan");
  fields(root, ["binding", "tasks"], "plan");
  const bound = binding(root.binding, "plan.binding");
  for (const field of bindingKeys)
    if (bound[field] !== current.binding[field])
      reject(
        "BINDING_MISMATCH",
        `plan.binding.${field}: Setbrief, Quellen- oder Reviewstand ist veraltet; neu gebundener Plan erforderlich.`,
        409,
      );
  const entries = list(root.tasks, "plan.tasks");
  if (entries.length < 1 || entries.length > WORK_PLAN_LIMITS.tasks)
    reject(
      "BATCH_SIZE",
      "Ein Folgeplan benötigt 1 bis 32 konkrete Aufträge; eine leere Liste belegt keinen Setabschluss.",
    );
  const tasks: WorkPlanTask[] = [];
  const keys = new Set<string>();
  for (const entry of entries) {
    const task = object(entry, "plan.tasks[]");
    fields(
      task,
      [
        "key",
        "roleId",
        "targetIds",
        "kind",
        "objective",
        "acceptanceCriteria",
        "dependsOn",
      ],
      "plan.tasks[]",
    );
    const key = text(task.key, "task.key", WORK_PLAN_LIMITS.key);
    if (!new RegExp(WORK_PLAN_LIMITS.keyPattern).test(key))
      reject(
        "INVALID_KEY",
        `${key}: benannter Taskkey mit Kleinbuchstaben, Ziffern, Bindestrichen oder Unterstrichen erforderlich.`,
      );
    if (keys.has(key))
      reject("DUPLICATE_TASK", `Auftrag ${key} ist mehrfach definiert.`);
    keys.add(key);
    const roleId = text(task.roleId, `${key}.roleId`, WORK_PLAN_LIMITS.roleId);
    if (roleId === "review-acceptance")
      reject(
        "RESERVED_ROLE",
        `${key}: unabhängige Ergebnisabnahme wird ausschließlich vom Controller gebunden.`,
      );
    if (!current.roles.has(roleId))
      reject("UNKNOWN_ROLE", `${key}: Rolle ${roleId} ist nicht bekannt.`);
    const targetIds = strings(
      task.targetIds,
      `${key}.targetIds`,
      WORK_PLAN_LIMITS.targetId,
    ).sort();
    if (targetIds.length > WORK_PLAN_LIMITS.targets)
      reject("TARGET_BATCH_SIZE", `${key}: maximal drei Karten pro Auftrag.`);
    for (const targetId of targetIds)
      if (!current.cardIds.has(targetId) && !current.artifactIds.has(targetId))
        reject(
          "UNKNOWN_CARD",
          `${key}: Karte ${targetId} gehört nicht zum aktuellen aktiven Slotbestand.`,
        );
    const acceptanceCriteria = strings(
      task.acceptanceCriteria,
      `${key}.acceptanceCriteria`,
      WORK_PLAN_LIMITS.criterion,
    );
    if (
      acceptanceCriteria.length < 1 ||
      acceptanceCriteria.length > WORK_PLAN_LIMITS.criteria
    )
      reject(
        "INVALID_CRITERIA",
        `${key}: ein bis acht konkrete Abnahmekriterien erforderlich.`,
      );
    tasks.push({
      key,
      roleId,
      targetIds,
      kind: kind(task.kind, `${key}.kind`),
      objective: text(task.objective, `${key}.objective`),
      acceptanceCriteria,
      dependsOn: strings(
        task.dependsOn,
        `${key}.dependsOn`,
        WORK_PLAN_LIMITS.key,
      ).sort(),
    });
  }
  tasks.sort((left, right) =>
    left.key < right.key ? -1 : left.key > right.key ? 1 : 0,
  );
  for (const task of tasks)
    for (const dependency of task.dependsOn) {
      if (!keys.has(dependency))
        reject(
          "UNKNOWN_DEPENDENCY",
          `${task.key}: Abhängigkeit ${dependency} ist kein Auftrag dieses Plans.`,
        );
      if (dependency === task.key)
        reject(
          "SELF_DEPENDENCY",
          `${task.key}: ein Auftrag kann nicht von sich selbst abhängen.`,
        );
    }
  const order: string[] = [];
  while (order.length < tasks.length) {
    const next = tasks.find(
      (task) =>
        !order.includes(task.key) &&
        task.dependsOn.every((dependency) => order.includes(dependency)),
    );
    if (!next)
      reject(
        "DEPENDENCY_CYCLE",
        `Zyklische Aufträge: ${tasks
          .filter((task) => !order.includes(task.key))
          .map((task) => task.key)
          .join(", ")}.`,
      );
    order.push(next.key);
  }
  const blockers: WorkPlanBlocker[] = [];
  const blocked = new Set<string>();
  const add = (
    taskKey: string,
    code: WorkPlanBlocker["code"],
    reason: string,
    capabilityId: string | null = null,
    dependencyKey: string | null = null,
  ) => {
    blockers.push({ taskKey, code, reason, capabilityId, dependencyKey });
    blocked.add(taskKey);
  };
  for (const key of order) {
    const task = tasks.find((entry) => entry.key === key)!;
    if (!current.roles.get(task.roleId))
      add(
        key,
        "ROLE_UNAVAILABLE",
        `${key}: Rolle ${task.roleId} ist derzeit nicht ausführbar.`,
      );
    if (!current.allowed.has(task.kind))
      add(
        key,
        "OUTSIDE_AUTHORIZED_SCOPE",
        `${key}: ${task.kind} gehört nicht zum beauftragten Arbeitsumfang; bestehende Nutzergates bleiben erhalten.`,
      );
    const capabilityId = capabilityFor[task.kind];
    const capability = current.capabilities.get(capabilityId);
    if (!capability)
      add(
        key,
        "CAPABILITY_NOT_CONFIGURED",
        `${key}: erforderliche Fähigkeit ${capabilityId} ist nicht konfiguriert.`,
        capabilityId,
      );
    else if (!capability.available)
      add(
        key,
        "CAPABILITY_UNAVAILABLE",
        `${key}: ${capabilityId} ist nicht verfügbar. ${capability.reason}`,
        capabilityId,
      );
    for (const dependency of task.dependsOn)
      if (blocked.has(dependency))
        add(
          key,
          "BLOCKED_DEPENDENCY",
          `${key}: Voraussetzung ${dependency} ist blockiert.`,
          null,
          dependency,
        );
  }
  const plan: WorkPlan = { binding: bound, tasks };
  return freeze({
    plan,
    planHash: createHash("sha256").update(JSON.stringify(plan)).digest("hex"),
    order,
    status: blockers.length ? "blocked" : "proposal_ready",
    blockers,
  });
}
