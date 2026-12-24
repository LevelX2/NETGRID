import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import type { AgentAdapter, WorkerOutput } from "../src/adapter.ts";
import type { Command, Role, WorkerResult } from "../src/contracts.ts";
import { StudioController } from "../src/controller.ts";
import { StudioStore } from "../src/store.ts";
import { hash, type SourceBundle } from "../src/sources.ts";

const repository = fileURLToPath(new URL("../../..", import.meta.url));
const execution = {
  model: "fixture-model",
  reasoningEffort: "high",
  source: "codex-session-turn-context" as const,
};
const roles: Role[] = [
  "coordinator",
  "rules-editor",
  "naming-editor",
  "balance-reviewer",
  "set-reviewer",
  "review-acceptance",
  "studio-quality",
].map((id) => ({
  id,
  name: id,
  description: "Gebundene theoretische Leistung",
  instructions: "Prüfe die aktuelle gebundene Fassung vollständig.",
  skillPath: "fixture",
  revision: hash(id),
  executable: true,
  execution: { ...execution, source: "fixture" },
}));
function result(): WorkerResult {
  return {
    summary: "Vollständige aktuelle Autorenleistung.",
    verdict: "pass",
    findings: [],
    proposal: null,
    nextStep: "Die gebundene aktuelle Fassung unabhängig prüfen.",
    reviewDecisions: [],
    localizations: null,
  };
}
function output(value = result()): WorkerOutput {
  return {
    result: value,
    rawResponse: JSON.stringify(value),
    usage: { input: 13, cached: 2, output: 7 },
    execution,
  };
}
function command(
  store: StudioStore,
  name: Command["command"],
  payload: Record<string, unknown> = {},
) {
  store.command({
    command: name,
    payload,
    expectedRevision: store.snapshot().revision,
    idempotencyKey: randomUUID(),
  });
}

for (const roleId of [
  "rules-editor",
  "naming-editor",
  "balance-reviewer",
  "set-reviewer",
]) {
  test(`${roleId} erhält die aktuelle angenommene Fassung; technische Originalrückweisungen bleiben bei ihrer Abnahme`, async (t) => {
    const directory = mkdtempSync(
      path.join(tmpdir(), "studio-fach-dependency-"),
    );
    const source: SourceBundle = {
      repository,
      framework: "Theoretische Arbeit ohne Enginefreigabe.",
      cards: [],
      titles: [],
      setBrief: {
        title: "Testset",
        body: "Gebundener kleiner Auftrag.",
        sourcePath: "brief.md",
        hash: hash("brief"),
      },
      authoringSources: [],
      manifest: [{ path: "brief.md", hash: hash("brief") }],
    };
    const store = new StudioStore(
      path.join(directory, "studio.sqlite"),
      source,
      roles,
      {
        runtimeRevision: "runtime-one",
      },
    );
    t.after(() => {
      store.close();
      assert.equal(
        path.dirname(path.resolve(directory)),
        path.resolve(tmpdir()),
      );
      rmSync(directory, { recursive: true });
    });
    command(store, "create_run", {
      name: "Fachprüfung",
      limits: {
        concurrency: 1,
        maxTasks: 20,
        maxMinutes: 10,
        tokenBudget: null,
      },
    });
    command(store, "enqueue", {
      roleId: "coordinator",
      cardId: null,
      objective: "Liefere die aktuelle Fassung.",
      dependsOn: [],
    });
    const author = store.snapshot().tasks.at(-1)!;
    command(store, "enqueue", {
      roleId,
      cardId: null,
      objective: "Prüfe die aktuelle Autorenfassung.",
      dependsOn: [author.id],
    });
    const specialist = store.snapshot().tasks.at(-1)!;
    command(store, "start");
    const session = randomUUID(),
      rejectedRaw: string[] = [];
    let calls = 0;
    const adapter: AgentAdapter = {
      async execute(_input, _previous, callbacks) {
        callbacks.session(session);
        calls++;
        const value = result();
        if (calls <= 2) {
          value.summary = "";
          value.proposal = {
            title: `Verworfene technische Fassung ${calls}`,
            body: "Unvollständiger technischer Antworttext. ".repeat(500),
            rationale:
              "Diese alte technische Antwort ist keine angenommene Fassung.",
          };
          rejectedRaw.push(JSON.stringify(value));
        }
        return output(value);
      },
    };
    const controller = new StudioController(store, adapter, repository);
    controller.tick();
    for (let index = 0; controller.active.size && index < 500; index++)
      await new Promise((resolve) => setTimeout(resolve, 1));
    assert.equal(controller.active.size, 0);
    assert.equal(controller.fatal, null);
    assert.equal(calls, 3);
    const originals = store.rejectedSubmissions(author.id, 1);
    assert.equal(originals.length, 2);
    assert.deepEqual(
      originals.map((entry) => entry.response),
      rejectedRaw,
    );
    const storedBytes = (table: "inputs" | "outputs") =>
      (
        store.db
          .prepare(`SELECT value FROM ${table} WHERE taskId=? AND attempt=1`)
          .get(author.id) as { value: string }
      ).value;
    const originalInput = storedBytes("inputs");
    const originalOutput = storedBytes("outputs");

    const acceptance = store.claim({})!;
    assert.equal(acceptance.task.roleId, "review-acceptance");
    const acceptanceDependency = (
      acceptance.input.dependencies as {
        id: string;
        inputHash: string;
        result: WorkerResult;
        submissionRejections: unknown[];
      }[]
    )[0]!;
    assert.deepEqual(acceptance.task.reviewOf, [author.id]);
    assert.deepEqual(
      acceptance.input.reviewEvidence!.targets.map((target) => [
        target.taskId,
        target.inputHash,
      ]),
      [[author.id, acceptanceDependency.inputHash]],
    );
    assert.equal(acceptanceDependency.id, author.id);
    assert.deepEqual(acceptanceDependency.result, result());
    assert.deepEqual(acceptanceDependency.submissionRejections, originals);
    store.updateWorker(
      acceptance.task.id,
      acceptance.task.attemptToken!,
      "session",
      randomUUID(),
    );
    const accepted = result();
    accepted.reviewDecisions = [
      {
        taskId: author.id,
        inputHash: acceptance.input.reviewEvidence!.targets[0]!.inputHash,
        decision: "accept",
        reason:
          "Die unveränderte aktuelle Leistung samt zwei Originalrückweisungen unabhängig geprüft.",
      },
    ];
    const forged = structuredClone(accepted);
    forged.reviewDecisions[0]!.taskId = specialist.id;
    const beforeForeign = store.snapshot();
    assert.throws(
      () =>
        store.finish(
          acceptance.task.id,
          acceptance.task.attemptToken!,
          output(forged),
        ),
      { code: "UNBOUND_REVIEW_TARGET", status: 422 },
    );
    assert.deepEqual(store.snapshot().tasks, beforeForeign.tasks);
    assert.deepEqual(store.snapshot().run!.usage, beforeForeign.run!.usage);
    assert.equal(store.claim({}), null);
    assert.equal(storedBytes("inputs"), originalInput);
    assert.equal(storedBytes("outputs"), originalOutput);
    store.finish(
      acceptance.task.id,
      acceptance.task.attemptToken!,
      output(accepted),
    );

    const claim = store.claim({})!;
    assert.equal(claim.task.id, specialist.id);
    assert.equal(claim.task.roleId, roleId);
    const dependency = (
      claim.input.dependencies as {
        id: string;
        inputHash: string;
        result: WorkerResult;
      }[]
    )[0]!;
    assert.equal(dependency.id, author.id);
    assert.equal(
      dependency.inputHash,
      acceptance.input.reviewEvidence!.targets[0]!.inputHash,
    );
    assert.deepEqual(dependency.result, result());
    assert.equal(Object.hasOwn(dependency, "submissionRejections"), false);
    assert.deepEqual(store.rejectedSubmissions(author.id, 1), originals);
    assert.equal(storedBytes("inputs"), originalInput);
    assert.equal(storedBytes("outputs"), originalOutput);
  });
}
