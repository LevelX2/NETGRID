import assert from "node:assert/strict";
import { test } from "node:test";
import {
  basicDesignControlHash,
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
  const data: BasicDesignState = {
    currentId: session.id,
    sessions: [session, completed],
    cards: [],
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
  const tasks = [task];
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
});
test("rejects an active production without changing its target", () => {
  const f = fixture();
  f.task.status = "running";
  assert.throws(
    () => rebindProductionRepository(f.data, f.tasks, target, f.payload, "now"),
    /aktive Arbeit/,
  );
  assert.equal(f.session.production!.sourceRepository, "C:/main");
});
test("rejects stale intent and a target outside the started repository", () => {
  const f = fixture();
  f.session.directives = "A changed request";
  assert.throws(
    () => rebindProductionRepository(f.data, f.tasks, target, f.payload, "now"),
    /Auftrag oder bisheriges/,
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
    /ausdrücklich gestarteten/,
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
  assert.throws(
    () => rebindProductionRepository(f.data, f.tasks, target, f.payload, "now"),
    /pausierte/,
  );
  assert.equal(f.session.production!.sourceRepository, "C:/main");
  assert.equal(f.task.status, "queued");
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
    /noch nicht übernommene/,
  );
  assert.equal(f.session.production!.results[0]!.taskId, "accepted");
});
