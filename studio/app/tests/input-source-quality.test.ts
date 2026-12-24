import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test, type TestContext } from "node:test";
import type { AgentInput } from "../src/adapter.ts";
import {
  BoundInputReader,
  inputSourceConfiguration,
  materializeInputSource,
  sourceLinkedBrief,
} from "../src/sdk-input-source.ts";
import { buildReviewEvidence } from "../src/review-evidence.ts";
import { runtimeRevision } from "../src/sources.ts";

const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
function bound(id: string, fields: Record<string, unknown> = {}): AgentInput {
  const input = {
    task: { id, inputHash: "", reviewOf: [] as string[] },
    ...fields,
  };
  input.task.inputHash = digest(input);
  return input as unknown as AgentInput;
}
function fixture(t: TestContext) {
  const repository = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-bound-input-"),
  );
  t.after(() => {
    const resolved = path.resolve(repository);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    assert.ok(path.basename(resolved).startsWith("netgrid-bound-input-"));
    rmSync(resolved, { recursive: true });
  });
  const original = bound("author", {
    role: "coordinator",
    framework: "Originalrahmen äß😀",
    project: { rules: "Vollständiger Originaltext.\n".repeat(2000) },
  });
  const input = bound("reader", {
    role: "review-acceptance",
    framework: "Aktueller Rahmen",
    instructions: "Unabhängig fachlich prüfen.",
    setBrief: { title: "Set", body: "Gemeinsame Linie" },
    feedback: null,
    task: { id: "reader", inputHash: "", reviewOf: [original.task.id] },
    project: {
      artifacts: Array.from({ length: 60 }, (_, i) => ({
        id: String(i),
        text: "Vollständige Karte.\n".repeat(200),
      })),
      taskKind: "acceptance",
      targetIds: ["set-rules"],
      protocol: "Konkrete Inhaltsentscheidung",
    },
    dependencies: [
      {
        result: { proposal: { body: "Unveränderter gültiger Entwurf" } },
        submissionRejections: [
          { response: '{"body":"Abbruchä\\n' },
          { response: '{"body":"zweites Originalß' },
        ],
      },
    ],
    reviewEvidence: buildReviewEvidence({}, [
      {
        taskId: original.task.id,
        inputHash: original.task.inputHash,
        input: original,
      },
    ]),
  });
  const binding = materializeInputSource(repository, input);
  return {
    repository,
    input,
    original,
    binding,
    reader: new BoundInputReader(binding),
  };
}

test("vollständiger Claim und beide Rohkorrekturen liegen JSON-stringexakt in einer einmal gebundenen Quelle", (t) => {
  const f = fixture(t);
  assert.equal(
    readFileSync(f.binding.sourceFile, "utf8"),
    JSON.stringify(f.input),
  );
  assert.deepEqual(materializeInputSource(f.repository, f.input), f.binding);
  assert.deepEqual(
    f.reader.read({ path: ["dependencies"] }).value,
    f.input.dependencies,
  );
  const brief = sourceLinkedBrief(f.input, f.binding);
  assert.equal(brief.source.inputHash, f.input.task.inputHash);
  assert.equal(JSON.stringify(brief).includes("Vollständige Karte"), false);
  assert.equal(JSON.stringify(brief).includes("Abbruchä"), false);
  assert.ok(JSON.stringify(brief).length < 3000);
});

test("lange Originaltexte werden serverseitig exakt rekonstruiert und ausdrücklich vollständig paginiert", (t) => {
  const f = fixture(t);
  let start = 0,
    restored = "",
    pages = 0;
  for (;;) {
    const reply = f.reader.read({
      scope: "original",
      originalTaskId: "author",
      path: ["project", "rules"],
      start,
    });
    assert.equal(reply.view, "text");
    assert.equal(reply.inputHash, f.input.task.inputHash);
    assert.equal(reply.originalTaskId, "author");
    assert.equal(reply.sourceTaskId, f.original.task.id);
    assert.equal(reply.sourceInputHash, f.original.task.inputHash);
    assert.equal(reply.offset, start);
    restored += reply.value as string;
    pages++;
    if (reply.nextOffset === null) break;
    start = reply.nextOffset as number;
  }
  assert.ok(pages > 1);
  assert.equal(
    restored,
    (f.original.project as unknown as { rules: string }).rules,
  );
});

test("kompakte Titelverzeichnisse werden in exakten Wertseiten statt einzelnen Zeilen gelesen", (t) => {
  const f = fixture(t);
  const rows = Array.from({ length: 1301 }, (_, i) => [
    `ref-${i}`,
    `Name ${i} äß😀`,
    "corp",
    "upgrade",
  ]);
  const input = bound("title-pages", { table: rows, label: "Nur Text" });
  const reader = new BoundInputReader(
    materializeInputSource(f.repository, input),
  );
  const restored: unknown[] = [];
  let start = 0,
    pages = 0;
  for (;;) {
    const reply = reader.read({ path: ["table"], start, count: 100 });
    assert.equal(reply.view, "value");
    assert.equal(reply.sha256, digest(rows));
    assert.equal(reply.sourceInputHash, input.task.inputHash);
    assert.equal(reply.start, start);
    assert.ok(Array.isArray(reply.value));
    restored.push(...reply.value);
    pages++;
    if (reply.nextStart === null) break;
    assert.ok(reply.nextStart! > start);
    start = reply.nextStart!;
  }
  assert.equal(pages, 14);
  assert.deepEqual(restored, rows);
  for (const count of [0, -1, 101, 1.5])
    assert.throws(() => reader.read({ path: ["table"], count }), {
      code: "SDK_INPUT_SOURCE_QUERY",
    });
  assert.throws(() => reader.read({ path: ["label"], count: 1 }), {
    code: "SDK_INPUT_SOURCE_QUERY",
  });
  assert.throws(
    () => reader.read({ path: ["table"], start: rows.length + 1, count: 1 }),
    { code: "SDK_INPUT_SOURCE_QUERY" },
  );
});

test("große aktuelle Container bleiben vollständige paginierte Indizes ohne abgeschnittene Karten", (t) => {
  const f = fixture(t);
  const first = f.reader.read({ path: ["project", "artifacts"] });
  assert.equal(first.view, "index");
  assert.equal(first.complete, false);
  assert.equal(first.children?.length, 20);
  assert.equal(first.nextStart, 20);
  const third = f.reader.describe({
    path: ["project", "artifacts"],
    start: 40,
  });
  assert.equal(third.children!.length, 20);
  assert.equal(third.nextStart, null);
  assert.deepEqual(third.children![0]!.path, ["project", "artifacts", 40]);
  assert.equal(
    f.reader.read({ path: ["project", "artifacts", 40, "id"] }).value,
    "40",
  );
});

for (const query of [
  { path: ["__proto__"] },
  { path: ["constructor"] },
  { path: ["project", "artifacts", -1] },
  { path: ["project", "artifacts", "0"] },
  { path: ["../secret.txt"] },
  { scope: "original", originalTaskId: "foreign-task" },
  { start: -1 },
])
  test(`fremde oder ungültige Quellenabfrage bleibt sichtbar gesperrt: ${JSON.stringify(query)}`, (t) => {
    const f = fixture(t);
    assert.throws(
      () => f.reader.read(query as Parameters<BoundInputReader["read"]>[0]),
      (error) =>
        String((error as { code?: string }).code).startsWith("SDK_INPUT_"),
    );
  });

test("veränderte Claims und beschädigte vorhandene Quelldateien werden weder neu gehasht noch überschrieben", (t) => {
  const f = fixture(t);
  const changed = structuredClone(f.input);
  changed.framework = "nach Claim verändert";
  assert.throws(() => materializeInputSource(f.repository, changed), {
    code: "REVIEW_EVIDENCE_INPUT_HASH_MISMATCH",
  });
  writeFileSync(f.binding.sourceFile, "PRIVATE_UNBOUND_REPLACEMENT");
  assert.throws(() => new BoundInputReader(f.binding), {
    code: "SDK_INPUT_SOURCE_DRIFT",
  });
  assert.throws(() => materializeInputSource(f.repository, f.input), {
    code: "SDK_INPUT_SOURCE_DRIFT",
  });
  assert.equal(
    readFileSync(f.binding.sourceFile, "utf8"),
    "PRIVATE_UNBOUND_REPLACEMENT",
  );
});

test("nur zwei lokale lesende MCP-Werkzeuge sind konfiguriert, ohne Shell- oder Netzwerkparameter", (t) => {
  const f = fixture(t),
    config = inputSourceConfiguration(f.repository, f.binding);
  assert.equal(config.command, process.execPath);
  assert.equal(config.required, true);
  assert.deepEqual(config.enabled_tools, ["describe_input", "read_input"]);
  assert.deepEqual(config.args.slice(1), [
    f.binding.sourceFile,
    f.binding.fileSHA256,
    f.binding.taskId,
    f.binding.inputHash,
  ]);
  assert.equal(Object.hasOwn(config, "url"), false);
});

test("echter stdio-MCP-Handshake liefert nur die gebundene Quelle und weist fremde Methoden zurück", (t) => {
  const f = fixture(t);
  const messages = [
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "native-peer", version: "1" },
      },
    },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "read_input", arguments: { path: ["dependencies"] } },
    },
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "read_input",
        arguments: { scope: "original", originalTaskId: "foreign-task" },
      },
    },
    { jsonrpc: "2.0", id: 5, method: "resources/list" },
    {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: {
        name: "read_input",
        arguments: { scope: "original", originalTaskId: f.original.task.id, path: ["framework"] },
      },
    },
  ];
  const server = path.resolve(
    import.meta.dirname,
    "../src/sdk-input-source-server.mjs",
  );
  const processResult = spawnSync(
    process.execPath,
    [
      server,
      f.binding.sourceFile,
      f.binding.fileSHA256,
      f.binding.taskId,
      f.binding.inputHash,
    ],
    {
      input: messages.map((value) => JSON.stringify(value)).join("\n") + "\n",
      encoding: "utf8",
      windowsHide: true,
      timeout: 15_000,
    },
  );
  assert.equal(processResult.status, 0, processResult.stderr);
  const replies = processResult.stdout
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  const byId = new Map(replies.map((reply) => [reply.id, reply]));
  assert.equal(byId.size, replies.length);
  assert.deepEqual([...byId.keys()].sort(), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(
    byId.get(2).result.tools.map((tool: { name: string }) => tool.name),
    ["describe_input", "read_input"],
  );
  assert.ok(
    byId.get(2).result.tools.every(
      (tool: {
        annotations: { readOnlyHint: boolean; openWorldHint: boolean };
      }) => tool.annotations.readOnlyHint && !tool.annotations.openWorldHint,
    ),
  );
  assert.deepEqual(
    JSON.parse(byId.get(3).result.content[0].text).value,
    f.input.dependencies,
  );
  assert.equal(byId.get(4).result.isError, true);
  assert.equal(byId.get(5).error.code, -32601);
  const original = JSON.parse(byId.get(6).result.content[0].text);
  assert.equal(original.sourceTaskId, f.original.task.id);
  assert.equal(original.sourceInputHash, f.original.task.inputHash);
  assert.equal(original.inputHash, f.input.task.inputHash);
  assert.equal(original.value, f.original.framework);
});

test("der ausführbare Quellenserver gehört zum Runtime-Fingerprint", (t) => {
  const f = fixture(t);
  const base = path.join(f.repository, "studio/app");
  mkdirSync(path.join(base, "src"), { recursive: true });
  writeFileSync(path.join(base, "package-lock.json"), "{}");
  writeFileSync(path.join(base, "src/adapter.ts"), "export const adapter = 1;");
  const server = path.join(base, "src/sdk-input-source-server.mjs");
  writeFileSync(server, "export const source = 1;");
  const before = runtimeRevision(f.repository);
  writeFileSync(server, "export const source = 2;");
  assert.notEqual(runtimeRevision(f.repository), before);
});
