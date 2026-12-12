import type { BasicDesignState } from "./basic-design.ts";
import type { Task } from "./contracts.ts";
import type { State, StudioStore } from "./store.ts";

type Context = Pick<StudioStore, "readMeta" | "writeMeta" | "event" | "now">;
type Observation = { since: number; scope: string };

// A capacity wait only covers the same requested model on parallel orders.
export function productionWait(
  tasks: Task[],
  data: BasicDesignState,
  now: number,
) {
  const active = new Set(
    data.sessions.filter((o) => o.status === "producing").map((o) => o.runId),
  );
  const delayed = (task: Task) =>
    task.retryAt !== undefined && task.retryAt > now;
  const models = new Set(
    tasks
      .filter((t) => t.status === "queued" && active.has(t.runId) && delayed(t))
      .map((t) => t.execution?.requested.model)
      .filter(Boolean),
  );
  return (task: Task, parallel: boolean) =>
    delayed(task) ||
    Boolean(
      parallel &&
      task.execution?.requested.model &&
      models.has(task.execution.requested.model),
    );
}

export function resetProductionObservation(store: Context) {
  if (store.readMeta<Observation>("production-observation"))
    store.writeMeta("production-observation", null);
  if (store.readMeta<string>("production-stall")) {
    store.writeMeta("production-stall", null);
    store.event(
      "production.stall_cleared",
      null,
      "Die bisherige Stillstandsmeldung gilt nicht mehr.",
    );
  }
}

export function diagnoseProductionQueue(
  store: Context,
  state: State,
  data: BasicDesignState,
) {
  if (data.productionPaused) return resetProductionObservation(store);
  const now = store.now();
  const waiting = productionWait(state.tasks, data, now);
  const running = state.tasks.filter((t) => t.status === "running");
  const partial = running.length > 0;
  const limit = Math.min(3, state.run?.limits.concurrency ?? 0);
  const busy = running.filter(
    (t) => t.basicDesign?.productionStage !== "illustration",
  ).length;
  if (partial && busy >= limit) return resetProductionObservation(store);
  const accepted = new Set(
    state.tasks.filter((t) => t.status === "accepted").map((t) => t.id),
  );
  const byRun = new Map<string, Task[]>();
  for (const t of state.tasks) {
    let tasks = byRun.get(t.runId);
    if (!tasks) {
      tasks = [];
      byRun.set(t.runId, tasks);
    }
    tasks.push(t);
  }
  const blocked: string[] = [];
  const affected: string[] = [];
  for (const order of data.sessions) {
    const p = order.production;
    if (!p || !["producing", "attention"].includes(order.status)) continue;
    const tasks = byRun.get(order.runId) ?? [];
    const ready = tasks.filter(
      (t) =>
        t.status === "queued" && t.dependsOn.every((id) => accepted.has(id)),
    );
    const available = ready.filter((t) => !waiting(t, !!p.parallel));
    const failures = tasks.filter(
      (t) => t.status === "failed" || t.status === "stale",
    );
    if (partial) {
      if (
        order.status !== "producing" ||
        !p.sharedWorkspace ||
        p.savedWork ||
        p.personalImage ||
        !available.some(
          (t) => t.basicDesign?.productionStage === "implementation",
        )
      )
        continue;
    } else if (!failures.length && ready.length && !available.length) continue;
    affected.push(order.id);
    for (const t of failures)
      blocked.push(order.title + " (" + (t.error?.code ?? t.status) + ")");
  }
  if (!affected.length) return resetProductionObservation(store);
  const scope = JSON.stringify([partial, affected.sort()]);
  const previous = store.readMeta<Observation>("production-observation");
  if (!previous || previous.scope !== scope) {
    resetProductionObservation(store);
    store.writeMeta("production-observation", { since: now, scope });
    return;
  }
  if (now - previous.since < 60000) return;
  const reason =
    (partial
      ? "Seit mindestens einer Minute sind nur " +
        busy +
        " von " +
        limit +
        " Plätzen belegt, obwohl Codeaufträge warten. "
      : "Seit mindestens einer Minute kein ausführbarer Produktionsschritt. ") +
    (blocked.length
      ? blocked.join(", ")
      : "Belegungen und Abhängigkeiten prüfen.");
  if (store.readMeta<string>("production-stall") !== reason) {
    store.writeMeta("production-stall", reason);
    store.event(
      partial ? "production.underutilized" : "production.stalled",
      null,
      reason,
    );
  }
}
