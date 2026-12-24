import assert from "node:assert/strict";
import { test } from "node:test";
import {
  basicDesignControlHash,
  type BasicDesignCard,
  type BasicDesignSession,
  type BasicDesignState,
} from "../src/basic-design.ts";
import type { CardProduction } from "../src/production-contract.ts";
import type { Task } from "../src/contracts.ts";
import { rebindProductionRepository } from "../src/production-repository.ts";

const target = "C:/isolated-set";
function fixture() {
  const session: BasicDesignSession = {
    id: "order",
    runId: "run",
    set: { kind: "existing", id: "set", title: "Set", brief: "Bound brief" },
    scope: { selector: { kind: "all" }, targetIds: [], targets: [] },
    status: "paused",
    directives: "Implement the approved card.",
    iteration: 1,
    latestDraft: {
      iteration: 1,
      hash: "draft",
      summary: "Approved draft",
      cards: [],
    },
    iterations: [],
    approval: {
      draftHash: "draft",
      decisionHash: "human-decision",
      targetIds: [],
      activeTargetIds: [],
      approvedAt: "2026-12-06",
    },
    approvalHistory: [],
    reason: "Paused",
    elaborations: [],
    specialistReports: [],
    returnToBasic: null,
    production: {
      sourceRepository: "C:/main",
      workspace: "C:/private-card",
      runtimeRepository: "C:/studio",
      artifact: { hash: "artifact" },
      definitionId: 727,
      printing: { printingId: "printing", collectorNumber: "C56" },
      results: [],
    } as unknown as CardProduction,
  };
  const completed = structuredClone(session);
  completed.id = "completed";
  completed.runId = "completed-run";
  completed.status = "implemented";
  const card = (order: BasicDesignSession): BasicDesignCard => ({
    setId: order.set.id,
    setTitle: order.set.title,
    targetId: order.id,
    target: {
      id: order.id,
      title: order.id,
      side: null,
      cardType: null,
      seed: "",
      sourceHash: null,
    },
    orderIds: [order.id],
    currentOrderId: order.id,
    status: order.status,
    current: null,
    history: [],
    approval: null,
    elaboration: null,
    production: structuredClone(order.production!),
  });
  const data: BasicDesignState = {
    currentId: session.id,
    sessions: [session, completed],
    cards: [card(session), card(completed)],
  };
  const task = {
    id: "task",
    runId: "run",
    status: "queued",
    attempt: 4,
    inputHash: "old-input",
    attemptToken: null,
    leaseUntil: null,
  } as Task;
  const unrelatedTask = { ...task, id: "other-task", runId: completed.runId };
  const tasks = [task, unrelatedTask];
  const payload = {
    repository: target,
    reason: "Complete this set in its isolated worktree.",
    orders: [
      {
        sessionId: session.id,
        expectedOrderHash: basicDesignControlHash(session),
        expectedRepository: "C:/main",
      },
    ],
  };
  return { data, session, completed, task, tasks, payload };
}
test("moves only the bound paused production and requires a newly bound attempt", () => {
  const f = fixture(),
    before = structuredClone(f.session),
    completed = structuredClone(f.completed);
  const completedCard = structuredClone(f.data.cards![1]);
  const unrelatedTask = structuredClone(f.tasks[1]);
  const inputBefore = structuredClone(f.task);
  const result = rebindProductionRepository(
    f.data,
    f.tasks,
    target,
    f.payload,
    "now",
  );
  assert.deepEqual(result.orders, ["order"]);
  assert.equal(f.session.production!.sourceRepository, target);
  assert.deepEqual(f.session.approval, before.approval);
  assert.deepEqual(f.session.latestDraft, before.latestDraft);
  assert.deepEqual(f.session.production!.artifact, before.production!.artifact);
  assert.equal(f.session.production!.workspace, before.production!.workspace);
  assert.deepEqual(f.completed, completed);
  assert.equal(f.task.status, "stale");
  assert.equal(f.task.error?.code, "PRODUCTION_REPOSITORY_REBOUND");
  assert.equal(f.task.inputHash, "old-input");
  assert.equal(f.task.attempt, 4);
  assert.deepEqual(result, {
    orders: [f.session.id],
    repository: target,
    reason: f.payload.reason,
  });
  assert.deepEqual(f.data.cards![0]!.production, f.session.production);
  assert.deepEqual(f.data.cards![1], completedCard);
  assert.deepEqual(f.tasks[1], unrelatedTask);
  assert.deepEqual(f.task, {
    ...inputBefore,
    status: "stale",
    attemptToken: null,
    leaseUntil: null,
    updatedAt: "now",
    error: { code: "PRODUCTION_REPOSITORY_REBOUND", message: f.payload.reason },
  });
});
test("rejects an active production without changing its target", () => {
  const f = fixture();
  f.task.status = "running";
  const before = structuredClone({ data: f.data, tasks: f.tasks });
  assert.throws(
    () => rebindProductionRepository(f.data, f.tasks, target, f.payload, "now"),
    { code: "PRODUCTION_REPOSITORY_CHANGE_NOT_READY", status: 409 },
  );
  assert.deepEqual({ data: f.data, tasks: f.tasks }, before);
});
test("rejects stale intent and a target outside the started repository", () => {
  const f = fixture();
  f.session.directives = "A changed request";
  assert.throws(
    () => rebindProductionRepository(f.data, f.tasks, target, f.payload, "now"),
    { code: "PRODUCTION_REPOSITORY_BINDING_CHANGED", status: 409 },
  );
  const fresh = fixture();
  fresh.payload.repository = "C:/different";
  assert.throws(
    () =>
      rebindProductionRepository(
        fresh.data,
        fresh.tasks,
        target,
        fresh.payload,
        "now",
      ),
    { code: "PRODUCTION_REPOSITORY_NOT_CONFIGURED", status: 409 },
  );
  assert.equal(fresh.session.production!.sourceRepository, "C:/main");
});
test("validates every binding before moving any order", () => {
  const f = fixture();
  f.payload.orders.push({
    sessionId: "completed",
    expectedOrderHash: basicDesignControlHash(f.completed),
    expectedRepository: "C:/main",
  });
  const before = structuredClone({ data: f.data, tasks: f.tasks });
  assert.throws(
    () => rebindProductionRepository(f.data, f.tasks, target, f.payload, "now"),
    { code: "PRODUCTION_REPOSITORY_CHANGE_NOT_READY", status: 409 },
  );
  assert.deepEqual({ data: f.data, tasks: f.tasks }, before);
});
test("does not reinterpret an already accepted production stage", () => {
  const f = fixture();
  f.session.production!.results.push({
    stage: "implementation",
    taskId: "accepted",
    summary: "Pass",
    files: ["spec.ts"],
    checks: [],
  });
  assert.throws(
    () => rebindProductionRepository(f.data, f.tasks, target, f.payload, "now"),
    { code: "PRODUCTION_REPOSITORY_CHANGE_NOT_READY", status: 409 },
  );
  assert.equal(f.session.production!.results[0]!.taskId, "accepted");
});
