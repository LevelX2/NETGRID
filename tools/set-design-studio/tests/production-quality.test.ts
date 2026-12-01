import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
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
  integrateProductionCode,
  captureProductionLayout,
  publishProductionLayout,
  verifyProduction,
} from "../src/production-runtime.ts";
import { workerTimeLimitMs } from "../src/controller.ts";
import type { AgentInput, WorkerOutput } from "../src/adapter.ts";
import type { CardProduction } from "../src/production-contract.ts";

for (const conflict of [false, true])
  test(`Layoutänderungen bleiben erhalten und respektieren fremde Vorlagenarbeit; Konflikt=${conflict}`, (t) => {
    const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-layout-"));
    t.after(() => rmSync(root, { recursive: true }));
    const source = path.join(root, "source"),
      workspace = path.join(root, "checkout");
    mkdirSync(source);
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    git(source, "config", "core.autocrlf", "false");
    const relative = "docs/ui-designsets/maintenance-window/frames.mjs";
    const base = "Upgrade: alt\n" + "Abstand\n".repeat(15) + "Programm: alt\n";
    mkdirSync(path.dirname(path.join(source, relative)), { recursive: true });
    writeFileSync(path.join(source, relative), base);
    git(source, "add", ".");
    git(source, "commit", "--quiet", "-m", "Fixture base");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    const copied = base.replace("Upgrade: alt", "Upgrade: fremder Stand");
    writeFileSync(path.join(workspace, relative), copied);
    writeFileSync(path.join(source, relative), copied);
    const production = {
      workspace,
      sourceRepository: source,
    } as CardProduction;
    const layoutBaseTree = captureProductionLayout(production);
    writeFileSync(
      path.join(root, "job.json"),
      JSON.stringify({ layoutBaseTree }),
    );
    writeFileSync(
      path.join(workspace, relative),
      copied.replace("Programm: alt", "Programm: lesbar"),
    );
    const current = copied.replace(
      conflict ? "Programm: alt" : "Upgrade: fremder Stand",
      conflict ? "Programm: gleichzeitig geändert" : "Upgrade: noch neuer",
    );
    writeFileSync(path.join(source, relative), current);
    if (conflict) {
      assert.throws(() => publishProductionLayout(production));
      assert.equal(readFileSync(path.join(source, relative), "utf8"), current);
    } else {
      assert.deepEqual(publishProductionLayout(production), [relative]);
      assert.equal(
        readFileSync(path.join(source, relative), "utf8"),
        current.replace("Programm: alt", "Programm: lesbar"),
      );
      assert.deepEqual(publishProductionLayout(production), [relative]);
      assert.equal(git(source, "diff", "--cached", "--name-only"), "");
      assert.equal(git(source, "show", "HEAD:" + relative), base.trim());
    }
    writeFileSync(
      path.join(workspace, "unrelated.ts"),
      "Nicht zum Layoutauftrag gehörend",
    );
    assert.throws(() => publishProductionLayout(production), {
      code: "PRODUCTION_LAYOUT_SCOPE",
    });
  });

for (const conflict of [false, true])
  test(`Codeübernahme erhält fremde uncommittete Abschnitte derselben Datei; Konflikt=${conflict}`, (t) => {
    const root = mkdtempSync(
      path.join(tmpdir(), "netgrid-production-integration-"),
    );
    t.after(() => rmSync(root, { recursive: true }));
    const source = path.join(root, "source"),
      workspace = path.join(root, "checkout");
    mkdirSync(source);
    const git = (cwd: string, ...args: string[]) =>
      execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        windowsHide: true,
      }).trim();
    git(source, "init", "--quiet");
    git(source, "config", "user.name", "NETGRID fixture");
    git(source, "config", "user.email", "fixture@netgrid.invalid");
    git(source, "config", "core.autocrlf", "false");
    const base =
      "Karte A: alt\n" +
      "unveränderter Abstand\n".repeat(15) +
      "Karte B: alt\n";
    writeFileSync(path.join(source, "cards.md"), base);
    git(source, "add", "cards.md");
    git(source, "commit", "--quiet", "-m", "Fixture base");
    git(source, "worktree", "add", "--quiet", "--detach", workspace);
    writeFileSync(
      path.join(workspace, "cards.md"),
      base.replace("Karte A: alt", "Karte A: neu"),
    );
    writeFileSync(
      path.join(source, "cards.md"),
      base.replace(
        conflict ? "Karte A: alt" : "Karte B: alt",
        "Fremde Arbeit bleibt erhalten",
      ),
    );
    const production = {
      workspace,
      sourceRepository: source,
    } as CardProduction;
    const before = git(source, "rev-parse", "HEAD");
    if (conflict) {
      assert.throws(() => integrateProductionCode(production, "fixture"));
      assert.equal(git(source, "rev-parse", "HEAD"), before);
      assert.equal(git(source, "diff", "--cached", "--name-only"), "");
      assert.equal(
        readFileSync(path.join(source, "cards.md"), "utf8"),
        base.replace("Karte A: alt", "Fremde Arbeit bleibt erhalten"),
      );
    } else {
      assert.deepEqual(integrateProductionCode(production, "fixture"), [
        "cards.md",
      ]);
      assert.notEqual(git(source, "rev-parse", "HEAD"), before);
      assert.equal(
        git(source, "show", "HEAD:cards.md"),
        base.replace("Karte A: alt", "Karte A: neu").trim(),
      );
      assert.equal(
        readFileSync(path.join(source, "cards.md"), "utf8"),
        base
          .replace("Karte A: alt", "Karte A: neu")
          .replace("Karte B: alt", "Fremde Arbeit bleibt erhalten"),
      );
      assert.equal(git(source, "diff", "--cached", "--name-only"), "");
      assert.equal(git(source, "diff", "--name-only"), "cards.md");
    }
  });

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
