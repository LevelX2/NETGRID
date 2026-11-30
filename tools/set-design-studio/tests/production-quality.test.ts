import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { ProductionTools } from "../src/production-tools.ts";
import {
  validProductionTestArguments,
  validProductionCheckArguments,
  verifyProduction,
} from "../src/production-runtime.ts";
import { workerTimeLimitMs } from "../src/controller.ts";
import type { AgentInput, WorkerOutput } from "../src/adapter.ts";

test("Produktionswerkzeuge lesen paginiert, bearbeiten eindeutige Dateien und führen Node mit wörtlichen Argumenten im eigenen Checkout aus", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-tools-"));
  t.after(() => rmSync(root, { recursive: true }));
  const tools = new ProductionTools(root);
  await tools.call("write_file", {
    path: "card.txt",
    text: "erste\nzweite\ndritte",
  });
  assert.deepEqual(
    await tools.call("read_file", {
      path: "card.txt",
      startLine: 2,
      lineCount: 1,
    }),
    { text: "zweite", startLine: 2, totalLines: 3, nextLine: 3 },
  );
  await tools.call("edit_file", {
    path: "card.txt",
    oldText: "zweite",
    text: "neu",
  });
  assert.equal(
    readFileSync(path.join(root, "card.txt"), "utf8"),
    "erste\nneu\ndritte",
  );
  await assert.rejects(
    tools.call("edit_file", {
      path: "card.txt",
      oldText: "fehlt",
      text: "neu",
    }),
    { code: "PRODUCTION_EDIT_AMBIGUOUS" },
  );
  const literal = "Text mit '$ und Leerzeichen";
  const result = (await tools.call("run_command", {
    program: "node",
    args: [
      "-e",
      "console.log(process.cwd());console.log(process.argv[1])",
      literal,
    ],
  })) as { exitCode: number; output: string };
  assert.equal(result.exitCode, 0);
  assert.ok(result.output.includes(root));
  assert.ok(result.output.includes(literal));
});
test("Produktionsdateien können weder durch relative Pfade noch über eine Dateiverknüpfung außerhalb des Checkouts überschrieben werden", async (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-bounds-"));
  t.after(() => rmSync(root, { recursive: true }));
  const checkout = path.join(root, "checkout");
  mkdirSync(checkout);
  writeFileSync(path.join(root, "outside.txt"), "bewahren");
  const tools = new ProductionTools(checkout);
  await assert.rejects(
    tools.call("write_file", { path: "../outside.txt", text: "falsch" }),
    { code: "PRODUCTION_PATH_INVALID" },
  );
  symlinkSync(
    root,
    path.join(checkout, "linked"),
    process.platform === "win32" ? "junction" : "dir",
  );
  await assert.rejects(
    tools.call("write_file", { path: "linked/outside.txt", text: "falsch" }),
    { code: "PRODUCTION_PATH_INVALID" },
  );
  assert.equal(
    readFileSync(path.join(root, "outside.txt"), "utf8"),
    "bewahren",
  );
});
test("Ausführungsprüfung akzeptiert pnpm Testscripte und den regulären exec-vitest-run-Aufruf, lehnt leere oder ungeeignete Angaben ab", () => {
  for (const args of [
    ["--filter", "@netgrid/engine", "test", "src/card.test.ts"],
    [
      "exec",
      "vitest",
      "run",
      "packages/engine/src/card.test.ts",
      "--maxWorkers=1",
    ],
    ["test:cards"],
  ])
    assert.equal(validProductionTestArguments(args), true);
  for (const args of [
    [],
    ["dev"],
    ["exec", "vitest"],
    ["exec", "vitest", "watch"],
    [3],
    null,
  ])
    assert.equal(validProductionTestArguments(args), false);
  assert.equal(
    validProductionCheckArguments(["--filter", "@netgrid/engine", "typecheck"]),
    true,
  );
  assert.equal(validProductionCheckArguments(["check:cards:structure"]), true);
  assert.equal(
    validProductionCheckArguments(["exec", "tsc", "--noEmit"]),
    true,
  );
});
test("Ein Theoriebericht oder fehlende Prüfungen kann die tatsächliche Kartenproduktion nicht abschließen", async () => {
  const input = {
    basicDesign: {
      approvedDraft: { hash: "draft" },
      approval: { decisionHash: "decision" },
      production: {
        stage: "implementation",
        artifact: { hash: "artifact" },
        workspace: "unused",
      },
    },
  } as unknown as AgentInput;
  const output = {
    result: {
      proposal: {
        body: JSON.stringify({
          kind: "basic_design_production",
          approvedDraftHash: "draft",
          approvalHash: "decision",
          stage: "implementation",
          outcome: "complete",
          reason: "Explizite negative Fixture.",
          checks: [],
        }),
      },
    },
  } as WorkerOutput;
  await assert.rejects(
    verifyProduction(input, output, new AbortController().signal, () =>
      assert.fail("Keine Übernahme ohne Test"),
    ),
    { code: "PRODUCTION_CHECKS_MISSING" },
  );
});
test("Ausführende Codearbeit erhält 45 Minuten, Bild und Layout 20 Minuten; die normalen Reviewfristen bleiben eigenständig", () => {
  assert.equal(
    workerTimeLimitMs({
      roleId: "implementation",
      basicDesign: { kind: "production", productionStage: "implementation" },
    }),
    45 * 60000,
  );
  assert.equal(
    workerTimeLimitMs({
      roleId: "art-director",
      basicDesign: { kind: "production", productionStage: "illustration" },
    }),
    20 * 60000,
  );
  assert.equal(
    workerTimeLimitMs({
      roleId: "art-director",
      basicDesign: { kind: "production", productionStage: "layout" },
    }),
    20 * 60000,
  );
});
