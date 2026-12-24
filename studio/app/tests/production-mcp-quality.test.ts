import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { AgentInput } from "../src/adapter.ts";
import { materializeInputSource } from "../src/sdk-input-source.ts";

test("Produktions-MCP weist Discovery per JSON-RPC zurück und initialisiert danach den gebundenen Werkzeugzugriff", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-production-mcp-"));
  t.after(() => rmSync(root, { recursive: true }));
  writeFileSync(path.join(root, "fixture.txt"), "Gebundener Inhalt.\n");
  const input = {
    task: { id: "production-mcp-fixture", inputHash: "", reviewOf: [] },
    basicDesign: { stage: "production", production: { workspace: root } },
  };
  input.task.inputHash = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  const binding = materializeInputSource(root, input as unknown as AgentInput);
  const requests = [
    { jsonrpc: "2.0", id: 1, method: "server/discover" },
    {
      jsonrpc: "2.0",
      id: 2,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "fixture", version: "1" },
      },
    },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 3, method: "tools/list" },
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "read_file", arguments: { path: "fixture.txt" } },
    },
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "read_file", arguments: { path: "../foreign.txt" } },
    },
    { jsonrpc: "2.0", id: 6, method: "resources/list" },
  ];
  const runServer = () => spawnSync(
    process.execPath,
    [
      path.resolve(import.meta.dirname, "../src/production-tools-server.mjs"),
      binding.sourceFile,
      binding.fileSHA256,
      binding.taskId,
      binding.inputHash,
    ],
    {
      input: requests.map((q) => JSON.stringify(q)).join("\n") + "\n",
      encoding: "utf8",
      windowsHide: true,
      timeout: 15_000,
    },
  );
  const sourceBytes = readFileSync(binding.sourceFile);
  // A changed source file must not unlock even the initial RPC operations.
  writeFileSync(binding.sourceFile, Buffer.concat([sourceBytes, Buffer.from("\n")]));
  const stale = runServer();
  assert.notEqual(stale.status, 0);
  assert.match(stale.stderr, /SDK_INPUT_SOURCE_DRIFT/);
  assert.equal(stale.stdout, "");
  writeFileSync(binding.sourceFile, sourceBytes);
  const processResult = runServer();
  assert.equal(processResult.status, 0, processResult.stderr);
  const replies = processResult.stdout
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  assert.deepEqual(
    replies.map((r) => r.id).sort((a, b) => a - b),
    [1, 2, 3, 4, 5, 6],
  );
  const byId = (id: number) => replies.find(reply => reply.id === id);
  assert.equal(byId(1).error.code, -32601);
  assert.equal(Object.hasOwn(byId(1), "result"), false);
  assert.equal(byId(2).result.protocolVersion, "2025-06-18");
  assert.ok(
    byId(3).result.tools.some(
      (tool: { name: string }) => tool.name === "read_file",
    ),
  );
  assert.equal(
    JSON.parse(byId(4).result.content[0].text).text,
    "Gebundener Inhalt.\n",
  );
  assert.equal(byId(5).result.isError, true);
  assert.equal(
    JSON.parse(byId(5).result.content[0].text).code,
    "PRODUCTION_PATH_INVALID",
  );
  assert.equal(byId(6).error.code, -32601);
  assert.equal(Object.hasOwn(byId(6), "result"), false);
});
