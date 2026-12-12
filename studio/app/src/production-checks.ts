import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import type { Task } from "./contracts.ts";
import { isProductionOrder, type BasicDesignState } from "./basic-design.ts";
import { StudioError } from "./validation.ts";

// Use the Vitest summary, not the command, exit code or temporary log name.
// Package-relative paths from different projects must not collide.
export function failedTestNames(output: string) {
  const names = new Set<string>();
  let project: string | undefined;
  for (const raw of stripVTControlCharacters(output).split(/\r?\n/)) {
    const line = raw.trim();
    if (/^RUN\s+v\d/.test(line)) {
      project = line
        .replaceAll("\\", "/")
        .match(/\/((?:packages|apps)\/[\w.-]+|studio\/app)\/?$/)?.[1];
      continue;
    }
    const match =
      /^FAIL\s+([\w./\\-]+\.(?:test|spec)\.[cm]?[jt]sx?)\s+>\s+(.+)$/.exec(
        line,
      );
    if (!match) continue;
    const file = match[1]!.replaceAll("\\", "/").replace(/^\.\//, "");
    if (file.startsWith("/") || file.split("/").includes("..")) continue;
    const relative = /^(packages|apps|studio)\//.test(file)
      ? file
      : project && project + "/" + file;
    if (relative) names.add(relative + " > " + match[2]!.trim());
  }
  return [...names];
}
export class ProductionCheckFailure extends StudioError {
  readonly tests: string[];
  constructor(code: number | null, log: string, output: string) {
    super(
      "PRODUCTION_CHECK_FAILED",
      "Produktionsprüfung fehlgeschlagen (Exit " + code + "). Diagnose: " + log,
      422,
    );
    this.tests = failedTestNames(output);
  }
}

// Reconstruct the evidence of currently blocked attempts from their own
// numbered check logs when upgrading a controller with queued production.
export function bindBlockedChecks(
  directory: string,
  data: BasicDesignState,
  tasks: Task[],
) {
  for (const task of tasks) {
    if (
      task.status !== "failed" ||
      task.error?.code !== "WORKER_FAILED" ||
      task.basicDesign?.productionStage !== "implementation" ||
      task.error.failedTests ||
      !task.startedAt
    )
      continue;
    const order = data.sessions.find(
      (o) =>
        o.id === task.basicDesign!.sessionId &&
        o.runId === task.runId &&
        isProductionOrder(o),
    );
    const log =
      /^Produktionsprüfung fehlgeschlagen \(Exit \d+\)\. Diagnose: (.+[\\/]test-\d+\.log)$/.exec(
        task.error.message,
      )?.[1];
    if (!order?.production || !log || !/^[a-f0-9-]{36}$/i.test(order.id))
      continue;
    const root = path.join(directory, "jobs", order.id);
    if (
      root !== order.production.jobDirectory ||
      log !== path.join(root, path.basename(log))
    )
      continue;
    const info = lstatSync(log, { throwIfNoEntry: false });
    if (
      !info?.isFile() ||
      info.mtimeMs < Date.parse(task.startedAt) ||
      info.mtimeMs > Date.parse(task.updatedAt) + 1000
    )
      continue;
    task.error.failedTests = failedTestNames(readFileSync(log, "utf8"));
  }
}

export function sharedCheckFailures(data: BasicDesignState, tasks: Task[]) {
  const byTest = new Map<
    string,
    Map<string, { taskId: string; slot: number; title: string }>
  >();
  for (const task of tasks) {
    if (
      task.status !== "failed" ||
      task.basicDesign?.productionStage !== "implementation" ||
      !task.error?.failedTests?.length
    )
      continue;
    const order = data.sessions.find(
      (o) =>
        o.id === task.basicDesign!.sessionId &&
        o.runId === task.runId &&
        isProductionOrder(o),
    );
    const slot = order?.production?.workerSlot;
    if (!order || !slot) continue;
    for (const name of task.error.failedTests) {
      const entries = byTest.get(name) ?? new Map();
      entries.set(order.id, {
        taskId: task.id,
        slot,
        title: order.title ?? order.set.title,
      });
      byTest.set(name, entries);
    }
  }
  return [...byTest].flatMap(([test, entries]) => {
    const workers = [...entries.values()].sort((a, b) => a.slot - b.slot);
    return new Set(workers.map((w) => w.slot)).size >= 2
      ? [{ test, workers }]
      : [];
  });
}
