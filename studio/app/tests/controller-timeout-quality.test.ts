import assert from "node:assert/strict";
import { test } from "node:test";
import { StudioController, workerTimeLimitMs } from "../src/controller.ts";
import type { StudioStore } from "../src/store.ts";
import type { AgentAdapter } from "../src/adapter.ts";
import { fileURLToPath } from "node:url";
import { WorkerFailure } from "../src/adapter.ts";
import { StudioError } from "../src/validation.ts";

test("Datenbankfehler des Controllers bleiben beim Abbruch des laufenden Auftrags erkennbar", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const errors = t.mock.method(console, "error", () => {});
  const databaseError = Object.assign(new Error("original database fault"), {
    code: "ERR_SQLITE_ERROR",
    errcode: 10,
    errstr: "disk I/O error",
  });
  const task = {
    id: "active-task",
    roleId: "coordinator",
    attemptToken: "attempt",
    status: "running",
  };
  let heartbeats = 0,
    claimed = false;
  const failures: { id: string; token: string; error: unknown }[] = [];
  const store = {
    heartbeat() {
      if (++heartbeats === 2) throw databaseError;
    },
    advanceProject() {},
    closed: false,
    executionState: () => ({
      tasks: [task],
      run: { limits: { concurrency: 1 } },
    }),
    snapshot: () => ({
      events: [],
      tasks: [task],
      run: { limits: { concurrency: 1 } },
    }),
    claim: () => {
      if (claimed) return null;
      claimed = true;
      return { task, input: {} };
    },
    fail: (id: string, token: string, error: unknown) => {
      failures.push({ id, token, error });
    },
  } as unknown as StudioStore;
  const adapter = {
    execute: async (_input, _session, _callbacks, signal) =>
      await new Promise((_resolve, reject) =>
        signal.addEventListener(
          "abort",
          () =>
            reject(
              Object.assign(
                new Error("The operation was aborted", {
                  cause: signal.reason,
                }),
                { name: "AbortError" },
              ),
            ),
          { once: true },
        ),
      ),
  } as AgentAdapter;
  const controller = new StudioController(
    store,
    adapter,
    fileURLToPath(new URL("../../..", import.meta.url)),
  );
  controller.start();
  t.mock.timers.tick(1000);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(controller.fatal, databaseError);
  assert.equal(controller.stopped, true);
  assert.equal(failures.length, 1);
  assert.equal(failures[0]!.id, task.id);
  assert.equal(failures[0]!.token, task.attemptToken);
  const failure = failures[0]!.error;
  assert.ok(failure instanceof WorkerFailure);
  assert.ok(failure.cause instanceof StudioError);
  assert.equal(failure.cause.code, "CONTROLLER_FAILED");
  assert.equal(failure.cause.cause, databaseError);
  const diagnostic = JSON.parse(String(errors.mock.calls[0]!.arguments[0]));
  assert.equal(diagnostic.diagnostic.code, "ERR_SQLITE_ERROR");
  assert.equal(diagnostic.diagnostic.errcode, 10);
  assert.match(diagnostic.diagnostic.stack, /original database fault/);
  assert.equal(controller.active.size, 0);
});

test("Grunddesign und Zusammenführung erhalten ein zur gebundenen Kartenzahl passendes Zeitfenster", () => {
  for (const [cards, minutes] of [
    [1, 45],
    [8, 45],
    [16, 60],
    [32, 120],
    [65, 255],
  ]) {
    for (const kind of ["perspective", "integration"])
      assert.equal(
        workerTimeLimitMs({
          roleId: kind === "perspective" ? "designer-systems" : "coordinator",
          basicDesign: {
            kind,
            targetIds: Array.from(
              { length: cards! },
              (_, index) => `card:${index}`,
            ),
          },
        }),
        minutes! * 60000,
      );
  }
});

test("der echte Controller lässt 32 Kartenziele über 45 Minuten laufen und beendet sie erst nach 120 Minuten", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const task = {
    id: "design-task",
    roleId: "designer-systems",
    attemptToken: "attempt",
    status: "running",
    basicDesign: {
      kind: "perspective",
      targetIds: Array.from({ length: 32 }, (_, i) => `card:${i}`),
    },
  };
  let claimed = false;
  let signal: AbortSignal | undefined;
  const failures: { id: string; token: string; error: unknown }[] = [];
  const store = {
    heartbeat() {},
    advanceProject() {},
    closed: false,
    executionState: () => ({
      tasks: [task],
      run: { limits: { concurrency: 1 } },
    }),
    snapshot: () => ({
      events: [],
      tasks: [task],
      run: { limits: { concurrency: 1 } },
    }),
    claim: () => {
      if (claimed) return null;
      claimed = true;
      return { task, input: {} };
    },
    fail: (id: string, token: string, error: unknown) => {
      failures.push({ id, token, error });
    },
  } as unknown as StudioStore;
  const adapter = {
    execute: async (_input, _session, _callbacks, abort) => {
      signal = abort;
      return await new Promise((_resolve, reject) =>
        abort.addEventListener("abort", () => reject(abort.reason), {
          once: true,
        }),
      );
    },
  } as AgentAdapter;
  const controller = new StudioController(
    store,
    adapter,
    fileURLToPath(new URL("../../..", import.meta.url)),
  );
  controller.tick();
  assert.ok(signal);
  t.mock.timers.tick(45 * 60000);
  assert.equal(signal.aborted, false);
  t.mock.timers.tick(75 * 60000 - 1);
  assert.equal(signal.aborted, false);
  assert.equal(failures.length, 0, "no attempt failure before the bound deadline");
  t.mock.timers.tick(1);
  assert.equal(signal.aborted, true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(failures.length, 1);
  assert.equal(failures[0]!.id, task.id);
  assert.equal(failures[0]!.token, task.attemptToken);
  const failure = failures[0]!.error;
  assert.equal((failure as { code: string }).code, "TASK_TIMEOUT");
  assert.equal(controller.active.size, 0);
});

test("Leerlauf und Heartbeat benötigen keine vollständige Studioansicht", () => {
  let heartbeats = 0;
  const store = {
    heartbeat: () => heartbeats++,
    advanceProject() {},
    executionState: () => ({ revision: 1, run: null, tasks: [] }),
    snapshot: () => {
      throw new Error("Unneeded full studio projection");
    },
  } as unknown as StudioStore;
  const controller = new StudioController(
    store,
    {} as AgentAdapter,
    fileURLToPath(new URL("../../..", import.meta.url)),
  );
  controller.tick();
  assert.equal(heartbeats, 1);
});

for (const roleId of [
  "balance-reviewer",
  "rules-editor",
  "naming-editor",
  "set-reviewer",
]) {
  test(`${roleId}: Karten-, Vertrags- und Setprüfungen erhalten 45 Minuten`, () => {
    assert.equal(
      workerTimeLimitMs({
        roleId,
        workflow: { kind: "review", targetIds: [] },
      }),
      45 * 60000,
    );
    assert.equal(
      workerTimeLimitMs({
        roleId,
        workflow: { kind: "review", targetIds: ["set-rules"] },
      }),
      45 * 60000,
    );
    assert.equal(
      workerTimeLimitMs({
        roleId,
        workflow: { kind: "review", targetIds: ["card:mw-r04"] },
      }),
      45 * 60000,
    );
  });
}

test("Schlussprüfung, Autoren- und Metaaufträge erhalten jeweils 45 Minuten", () => {
  assert.equal(
    workerTimeLimitMs({
      roleId: "set-reviewer",
      workflow: { kind: "final_review", targetIds: [] },
    }),
    45 * 60000,
  );
  assert.equal(
    workerTimeLimitMs({
      roleId: "designer-world",
      workflow: { kind: "design", targetIds: [] },
    }),
    45 * 60000,
  );
  assert.equal(
    workerTimeLimitMs({
      roleId: "review-acceptance",
      workflow: { kind: "acceptance", targetIds: [] },
    }),
    45 * 60000,
  );
});

for (const kind of ["elaboration", "specialist"])
  test(`Kartenauftrag ${kind} erhält auch ohne Projektworkflow 45 Minuten`, () => {
    assert.equal(
      workerTimeLimitMs({
        roleId: "rules-editor",
        basicDesign: { kind, targetIds: ["card:vorfertigungslinie"] },
      }),
      45 * 60000,
    );
  });

test("Die Regelprüfung einer Einzelkarte läuft über 15 Minuten und endet erst nach 45 Minuten", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const task = {
    id: "card-rules-task",
    roleId: "rules-editor",
    attemptToken: "attempt",
    status: "running",
    basicDesign: {
      kind: "specialist",
      targetIds: ["card:vorfertigungslinie"],
    },
  };
  let claimed = false;
  let signal: AbortSignal | undefined;
  const failures: { id: string; token: string; error: unknown }[] = [];
  const store = {
    heartbeat() {},
    advanceProject() {},
    closed: false,
    executionState: () => ({
      tasks: [task],
      run: { limits: { concurrency: 1 } },
    }),
    snapshot: () => ({ events: [], tasks: [task] }),
    claim: () => {
      if (claimed) return null;
      claimed = true;
      return { task, input: {} };
    },
    fail: (id: string, token: string, error: unknown) => {
      failures.push({ id, token, error });
    },
  } as unknown as StudioStore;
  const adapter = {
    execute: async (_input, _session, _callbacks, abort) => {
      signal = abort;
      return await new Promise((_resolve, reject) =>
        abort.addEventListener("abort", () => reject(abort.reason), {
          once: true,
        }),
      );
    },
  } as AgentAdapter;
  const controller = new StudioController(
    store,
    adapter,
    fileURLToPath(new URL("../../..", import.meta.url)),
  );
  controller.tick();
  assert.ok(signal);
  t.mock.timers.tick(15 * 60000);
  assert.equal(signal.aborted, false);
  t.mock.timers.tick(30 * 60000 - 1);
  assert.equal(signal.aborted, false);
  assert.equal(failures.length, 0, "no attempt failure before the bound deadline");
  t.mock.timers.tick(1);
  assert.equal(signal.aborted, true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(failures.length, 1);
  assert.equal(failures[0]!.id, task.id);
  assert.equal(failures[0]!.token, task.attemptToken);
  const failure = failures[0]!.error;
  assert.equal((failure as { code: string }).code, "TASK_TIMEOUT");
  assert.match((failure as Error).message, /45 Minuten.*rules-editor/);
  assert.equal(controller.active.size, 0);
});
