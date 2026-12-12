import readline from "node:readline";
import { BoundInputReader } from "./sdk-input-source.ts";
import { ProductionTools, PRODUCTION_TOOLS } from "./production-tools.ts";

const [sourceFile, fileSHA256, taskId, inputHash] = process.argv.slice(2);
const reader = new BoundInputReader({
  schemaVersion: "netgrid.sdk-input-source.v1",
  sourceFile,
  fileSHA256,
  taskId,
  inputHash,
});

// Read the sealed source directly after the same identity/hash validation as the source reader.
import { readFileSync } from "node:fs";
const input = JSON.parse(readFileSync(sourceFile, "utf8"));
if (
  input.basicDesign?.stage !== "production" ||
  !input.basicDesign.production?.workspace
)
  throw Error("Kein gebundener Produktionsauftrag.");
const production = input.basicDesign.production;
const executor = new ProductionTools(
  production.workspace,
  production.stage === "implementation" && production.workerSlot
    ? production.sourceRepository
    : undefined,
);
const tools = PRODUCTION_TOOLS.map((name) => ({
  name,
  description: {
    read_file:
      "Liest echte Projektdateien zeilenweise; nextLine zeigt Fortsetzung.",
    write_file: "Schreibt eine Datei ausschließlich im beauftragten Checkout.",
    edit_file: "Ersetzt einen eindeutigen exakten Text in einer Projektdatei.",
    run_command:
      "Führt git, node oder pnpm mit wörtlichen Argumenten im beauftragten Checkout aus. Keine Shellquotierung nötig.",
    view_image: "Zeigt eine vorhandene PNG-Datei aus dem Checkout.",
    copy_image:
      "Kopiert eine echte PNG-Datei aus CODEX_HOME/generated_images in den Checkout.",
  }[name],
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string" },
      startLine: { type: "integer", minimum: 1 },
      lineCount: { type: "integer", minimum: 1, maximum: 500 },
      text: { type: "string" },
      oldText: { type: "string" },
      source: { type: "string" },
      program: { type: "string", enum: ["git", "node", "pnpm"] },
      args: { type: "array", items: { type: "string" } },
    },
    additionalProperties: false,
  },
}));
const lines = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});
let ready = false;
for await (const line of lines) {
  let request;
  try {
    request = JSON.parse(line);
  } catch {
    continue;
  }
  if (request.id === undefined) {
    if (request.method === "notifications/initialized") ready = true;
    continue;
  }
  let result;
  try {
    if (request.method === "initialize")
      result = {
        protocolVersion: "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "netgrid-production", version: "1.0.0" },
      };
    else if (request.method === "ping") result = {};
    else if (ready && request.method === "tools/list") result = { tools };
    else if (ready && request.method === "tools/call") {
      const value = await executor.call(
        request.params.name,
        request.params.arguments ?? {},
      );
      result = {
        content: value.image
          ? [{ type: "image", mimeType: "image/png", data: value.image }]
          : [{ type: "text", text: JSON.stringify(value) }],
      };
    } else {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: request.id,
          error: {
            code: -32601,
            message: `Produktions-MCP-Methode nicht verfügbar: ${request.method}`,
          },
        }) + "\n",
      );
      continue;
    }
    process.stdout.write(
      JSON.stringify({ jsonrpc: "2.0", id: request.id, result }) + "\n",
    );
  } catch (error) {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: request.id,
        result: {
          isError: true,
          content: [
            {
              type: "text",
              text: JSON.stringify({
                code: error.code ?? "PRODUCTION_TOOL_FAILED",
                message: error.message,
              }),
            },
          ],
        },
      }) + "\n",
    );
  }
}
