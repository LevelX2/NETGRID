import type { Limits, RunDetail, Task, UsageCoverage } from "./contracts.ts";
import type { AgentInput } from "./adapter.ts";
import { ensure } from "./validation.ts";
import type { State, StudioStore } from "./store.ts";
type Context = Pick<StudioStore, "db" | "readMeta" | "projects">;
export function usageCoverage(store: Context, tasks: Task[]): UsageCoverage {
  const activeTasks = tasks.filter((task) => task.status === "running").length;
  let unmeasuredAttempts = 0;
  let partialAttempts = 0;
  if (tasks.length) {
    const rows = store.db
      .prepare(
        `SELECT i.taskId,i.attempt,o.value FROM inputs i LEFT JOIN outputs o ON o.taskId=i.taskId AND o.attempt=i.attempt WHERE i.taskId IN (${tasks.map(() => "?").join(",")})`,
      )
      .all(...tasks.map((task) => task.id)) as {
      taskId: string;
      attempt: number;
      value: string | null;
    }[];
    for (const row of rows) {
      if (
        tasks.some(
          (task) =>
            task.id === row.taskId &&
            task.attempt === row.attempt &&
            task.status === "running",
        )
      )
        continue;
      const outcome =
        row.value === null
          ? null
          : (JSON.parse(row.value) as {
              status?: string;
              usage?: Task["usage"];
              usageEvidence?: Task["usageEvidence"];
            });
      if (!outcome?.usage) unmeasuredAttempts++;
      else if (
        outcome.status === "failed" &&
        outcome.usageEvidence?.complete !== true
      )
        partialAttempts++;
    }
  }
  return {
    complete:
      activeTasks === 0 && unmeasuredAttempts === 0 && partialAttempts === 0,
    activeTasks,
    unmeasuredAttempts,
    partialAttempts,
  };
}
export function runDetail(store: Context, id: string): RunDetail {
  const state = store.readMeta<State>("state");
  ensure(state, "STATE_MISSING", "Studiostand fehlt.", 500);
  const run =
    state.run?.id === id
      ? state.run
      : state.previousRuns?.find((candidate) => candidate.id === id);
  ensure(
    run,
    "UNKNOWN_RUN",
    "Für diesen Lauf ist kein gespeicherter Laufdatensatz vorhanden.",
    404,
  );
  const tasks = state.tasks.filter((task) => task.runId === id);
  let firstInput: string | undefined;
  for (const task of tasks) {
    const row = store.db
      .prepare(
        "SELECT value FROM inputs WHERE taskId=? ORDER BY attempt LIMIT 1",
      )
      .get(task.id) as { value: string } | undefined;
    if (row) {
      firstInput = row.value;
      break;
    }
  }
  return {
    usageCoverage: usageCoverage(store, tasks),
    run,
    tasks,
    setBrief: firstInput
      ? (JSON.parse(firstInput) as AgentInput).setBrief
      : null,
  };
}
export function projectCardReviews(store: Context, projectId: string): Task[] {
  store.projects.getProject(projectId);
  const state = store.readMeta<State>("state");
  ensure(state, "STATE_MISSING", "Studiostand fehlt.", 500);
  return structuredClone(
    state.tasks.filter(
      (task) =>
        task.workflow?.projectId === projectId &&
        task.roleId === "rules-editor" &&
        task.status === "accepted" &&
        task.result,
    ),
  );
}
export function limits(value: unknown): Limits {
  ensure(
    value && typeof value === "object" && !Array.isArray(value),
    "INVALID_LIMITS",
    "Laufgrenzen fehlen.",
  );
  const input = value as Record<string, unknown>;
  for (const [key, min, max] of [
    ["concurrency", 1, 6],
    ["maxTasks", 1, 100],
    ["maxMinutes", 1, 2880],
  ] as const) {
    ensure(
      Number.isInteger(input[key]) &&
        Number(input[key]) >= min &&
        Number(input[key]) <= max,
      "INVALID_LIMITS",
      `${key}: Ganzzahl zwischen ${min} und ${max} erforderlich.`,
    );
  }
  ensure(
    input.tokenBudget === null ||
      (Number.isInteger(input.tokenBudget) && Number(input.tokenBudget) > 0),
    "INVALID_LIMITS",
    "tokenBudget muss null oder eine positive Ganzzahl sein.",
  );
  return input as unknown as Limits;
}
