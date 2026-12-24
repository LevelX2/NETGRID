import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import {
  basicDesignControlHash,
  type BasicDesignSession,
  type BasicDesignState,
} from "../src/basic-design.ts";
import type { Task } from "../src/contracts.ts";
import { relocateStudioStorage } from "../src/storage-relocation.ts";
import {
  resolveStudioPaths,
  sourceStudioPackageDirectory,
} from "../src/paths.ts";
import { authoringCatalogPath } from "../src/authoring-sources.ts";

function fixture() {
  const session: BasicDesignSession = {
    id: "order",
    runId: "run",
    set: { kind: "existing", id: "set", title: "Set", brief: "Bound brief" },
    scope: { selector: { kind: "all" }, targetIds: [], targets: [] },
    status: "paused",
    directives: "Implement approved card",
    iteration: 1,
    latestDraft: {
      iteration: 1,
      hash: "draft",
      summary: "Approved",
      cards: [],
    },
    iterations: [],
    approval: {
      draftHash: "draft",
      decisionHash: "human",
      targetIds: [],
      activeTargetIds: [],
      approvedAt: "2026-12-06",
    },
    approvalHistory: [],
    reason: "Paused for storage move",
    elaborations: [],
    specialistReports: [],
    returnToBasic: null,
    production: {
      sourceRepository: "C:/isolated-set",
      workspace: "C:/old/job/checkout",
      runtimeRepository: "C:/old/runtime",
      artifact: { hash: "artifact" },
      results: [
        {
          stage: "implementation",
          taskId: "accepted",
          files: ["spec.ts"],
          checks: [],
          summary: "Accepted on original source",
        },
      ],
    } as unknown as NonNullable<BasicDesignSession["production"]>,
  };
  const data: BasicDesignState = {
    currentId: session.id,
    sessions: [session],
    cards: [],
  };
  const configured = {
    runtimeRepository: path.resolve("C:/central/studio/runtime/active"),
    dataDirectory: path.resolve("C:/central/studio/data"),
    workspaceRoot: path.resolve("C:/worktrees"),
  };
  const task = {
    id: "queued",
    runId: "run",
    status: "failed",
    attempt: 4,
    inputHash: "original-input",
    basicDesign: { kind: "production" },
    error: { code: "ORIGINAL_DIAGNOSIS", message: "Retain exact diagnosis" },
  } as Task;
  const accepted = {
    id: "accepted",
    runId: "run",
    status: "accepted",
    attempt: 2,
    inputHash: "accepted-input",
  } as Task;
  const payload = {
    reason: "Move storage without changing the approved card",
    orders: [
      {
        sessionId: session.id,
        expectedOrderHash: basicDesignControlHash(session),
        expectedWorkspace: session.production!.workspace,
        expectedRuntimeRepository: session.production!.runtimeRepository,
        expectedArtifactHash: session.production!.artifact.hash,
        workspace: path.join(
          configured.workspaceRoot,
          "studio-production-order",
        ),
        jobDirectory: path.join(configured.dataDirectory, "jobs/order"),
      },
    ],
  };
  return { data, session, configured, task, accepted, payload };
}

test("physical relocation preserves human approval, source and accepted checks", () => {
  const f = fixture(),
    before = structuredClone(f.session),
    accepted = structuredClone(f.accepted);
  relocateStudioStorage(
    f.data,
    [f.task, f.accepted],
    f.configured,
    f.payload,
    "now",
  );
  assert.deepEqual(f.session.approval, before.approval);
  assert.deepEqual(f.session.latestDraft, before.latestDraft);
  assert.deepEqual(f.session.production!.results, before.production!.results);
  assert.deepEqual(f.accepted, accepted);
  assert.equal(
    f.session.production!.sourceRepository,
    before.production!.sourceRepository,
  );
  assert.equal(f.session.production!.workspace, f.payload.orders[0]!.workspace);
  assert.equal(
    f.session.production!.jobDirectory,
    f.payload.orders[0]!.jobDirectory,
  );
  assert.equal(f.session.production!.dataDirectory, f.configured.dataDirectory);
  assert.equal(f.task.status, "stale");
  assert.equal(f.task.inputHash, "original-input");
  assert.equal(f.task.attempt, 4);
  assert.match(f.task.error!.message, /ORIGINAL_DIAGNOSIS/);
});

test("stale storage bindings fail before any state is changed", () => {
  const f = fixture(),
    before = structuredClone(f.data),
    tasks = structuredClone([f.task, f.accepted]);
  f.payload.orders[0]!.expectedWorkspace = "C:/other";
  assert.throws(
    () =>
      relocateStudioStorage(
        f.data,
        [f.task, f.accepted],
        f.configured,
        f.payload,
        "now",
      ),
    /Auftragsstand/,
  );
  assert.deepEqual(f.data, before);
  assert.deepEqual([f.task, f.accepted], tasks);
});

test("active work cannot be relocated", () => {
  const f = fixture();
  f.task.status = "running";
  assert.throws(
    () =>
      relocateStudioStorage(f.data, [f.task], f.configured, f.payload, "now"),
    /Laufende Arbeit/,
  );
  assert.equal(f.session.production!.workspace, "C:/old/job/checkout");
});

test("a superseded historical production keeps its completed evidence during relocation", () => {
  const f = fixture();
  f.session.status = "superseded";
  const results = structuredClone(f.session.production!.results);
  relocateStudioStorage(
    f.data,
    [f.task, f.accepted],
    f.configured,
    f.payload,
    "now",
  );
  assert.equal(f.session.status, "superseded");
  assert.deepEqual(f.session.production!.results, results);
});

test("installed runtime and durable data have independent explicit roots", () => {
  const storage = resolveStudioPaths("C:/central/studio/runtime/active", {
    studioRoot: "C:/central/studio",
    workspaceRoot: "C:/worktrees",
  });
  assert.equal(
    storage.database,
    path.resolve("C:/central/studio/data/studio.sqlite"),
  );
  assert.equal(storage.workspaceRoot, path.resolve("C:/worktrees"));
  assert.notEqual(
    storage.dataDirectory,
    path.resolve("C:/central/studio/runtime/active"),
  );
});

test("a frozen set uses the renderer package declared by its own source catalog", () => {
  const repository = mkdtempSync(path.join(tmpdir(), "studio-frozen-source-"));
  try {
    const catalog = JSON.parse(
      readFileSync(
        new URL(
          "../../../docs/architecture/card-rules/card-authoring-sources.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    catalog.rendering.renderer =
      "tools/set-design-studio/scripts/render-type-card-previews.mjs";
    const file = path.join(repository, authoringCatalogPath);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(catalog));
    assert.equal(
      sourceStudioPackageDirectory(repository),
      "tools/set-design-studio",
    );
  } finally {
    assert.equal(path.dirname(repository), path.resolve(tmpdir()));
    rmSync(repository, { recursive: true });
  }
});

test("shared production stays in the configured checkout after a move", () => {
  const f = fixture();
  f.session.production!.sharedWorkspace = true;
  f.session.status = "implemented";
  const binding = f.payload.orders[0]!;
  binding.expectedOrderHash = basicDesignControlHash(f.session);
  const target = path.join(
    f.configured.workspaceRoot,
    "studio-production",
    "NETGRID",
  );
  const config = { ...f.configured, sharedRepository: target };
  assert.throws(
    () => relocateStudioStorage(f.data, [], config, f.payload, "now"),
    /Zielpfade/,
  );
  binding.workspace = target;
  assert.throws(
    () => relocateStudioStorage(f.data, [], f.configured, f.payload, "now"),
    /Produktionsworktree/,
  );
  const before = structuredClone(f.session.production!);
  relocateStudioStorage(f.data, [], config, f.payload, "now");
  assert.equal(f.session.production!.workspace, target);
  assert.equal(f.session.production!.sourceRepository, before.sourceRepository);
  assert.deepEqual(f.session.production!.results, before.results);
});
