import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { StudioStore } from "../src/store.ts";
import { StudioController } from "../src/controller.ts";
import { createStudioServer } from "../src/server.ts";
import type { SourceBundle } from "../src/sources.ts";
import type { AgentAdapter } from "../src/adapter.ts";

const logicalPort = 4899;
const origin = `http://localhost:${logicalPort}`;
const repository = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
async function fixture(t: TestContext) {
  const temporary = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-studio-http-quality-"),
  );
  const bundle: SourceBundle = {
    cards: [],
    framework: "Fixture",
    setBrief: {
      title: "Maintenance Window",
      body: "Gebundener Setbrief für den HTTP-Test.",
      hash: "http-brief-1",
      sourcePath: "docs/set-design/sets/maintenance-window/brief.md",
    },
    titles: [],
    manifest: [],
    repository,
  };
  const store = new StudioStore(
    path.join(temporary, "studio.sqlite"),
    bundle,
    [],
  );
  const adapter: AgentAdapter = {
    async execute() {
      throw new Error("In diesen HTTP-Tests dürfen keine Agenten starten.");
    },
  };
  const controller = new StudioController(store, adapter, repository);
  const server = createStudioServer(
    controller,
    path.join(repository, "tools/set-design-studio/web"),
    logicalPort,
  );
  await new Promise<void>((resolve) =>
    server.server.listen(0, "127.0.0.1", resolve),
  );
  const actualPort = (server.server.address() as AddressInfo).port;
  t.after(async () => {
    server.closeClients();
    await new Promise<void>((resolve, reject) =>
      server.server.close((error) => (error ? reject(error) : resolve())),
    );
    if (!store.closed) store.close();
    const resolved = path.resolve(temporary);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    rmSync(resolved, { recursive: true });
  });
  async function request(
    url: string,
    headers: Record<string, string> = {},
    chunks: Buffer[] = [],
    method = "GET",
  ) {
    return await new Promise<{
      status: number;
      headers: http.IncomingHttpHeaders;
      text: string;
    }>((resolve, reject) => {
      const req = http.request(
        {
          hostname: "127.0.0.1",
          port: actualPort,
          path: url,
          method,
          headers: { host: `localhost:${logicalPort}`, ...headers },
        },
        (response) => {
          const buffers: Buffer[] = [];
          response.on("data", (chunk) => buffers.push(chunk));
          response.on("end", () =>
            resolve({
              status: response.statusCode!,
              headers: response.headers,
              text: Buffer.concat(buffers).toString("utf8"),
            }),
          );
        },
      );
      req.on("error", reject);
      void (async () => {
        for (const chunk of chunks) {
          req.write(chunk);
          await new Promise((resolve) => setTimeout(resolve, 3));
        }
        req.end();
      })().catch(reject);
    });
  }
  async function session() {
    const response = await request("/api/session");
    assert.equal(response.status, 200);
    return {
      token: (JSON.parse(response.text) as { csrfToken: string }).csrfToken,
      cookie: response.headers["set-cookie"]![0]!.split(";")[0]!,
      headers: response.headers,
    };
  }
  return { store, request, session };
}

test("Die lokale Sitzung und statische Oberfläche besitzen die benötigten Browsergrenzen", async (t) => {
  const f = await fixture(t);
  const page = await f.request("/");
  assert.equal(page.status, 200);
  assert.match(
    String(page.headers["content-security-policy"]),
    /frame-ancestors 'none'/,
  );
  assert.equal(page.headers["cache-control"], "no-store");
  const session = await f.session();
  assert.match(session.token, /^[0-9a-f]{64}$/);
  assert.match(session.headers["set-cookie"]![0]!, /HttpOnly; SameSite=Strict/);
  assert.equal((await f.request("/api/state")).status, 401);
  assert.equal(
    (await f.request("/api/state", { cookie: session.cookie })).status,
    200,
  );
});

test("Laufakten sind ausschließlich lesend und sitzungsgebunden mit eindeutiger Laufkennung erreichbar", async (t) => {
  const f = await fixture(t);
  f.store.command({
    command: "create_run",
    idempotencyKey: randomUUID(),
    expectedRevision: f.store.snapshot().revision,
    payload: {
      name: "Gebundene Laufakte",
      limits: {
        concurrency: 1,
        maxTasks: 8,
        maxMinutes: 10,
        tokenBudget: null,
      },
    },
  });
  const run = f.store.snapshot().run!;
  assert.equal((await f.request(`/api/runs/${run.id}`)).status, 401);
  const session = await f.session();
  const response = await f.request(`/api/runs/${run.id}`, {
    cookie: session.cookie,
  });
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(response.text), {
    usageCoverage: {
      complete: true,
      activeTasks: 0,
      unmeasuredAttempts: 0,
      partialAttempts: 0,
    },
    run,
    tasks: [],
    setBrief: null,
  });
  assert.equal(
    (await f.request("/api/runs/bad-id", { cookie: session.cookie })).status,
    400,
  );
  assert.equal(
    (await f.request(`/api/runs/${randomUUID()}`, { cookie: session.cookie }))
      .status,
    404,
  );
  assert.equal(
    (
      await f.request(
        `/api/runs/${run.id}`,
        { cookie: session.cookie },
        [],
        "POST",
      )
    ).status,
    404,
  );
});

test("Fremde Origins, Hostnamen und websiteübergreifende Aufrufe werden vor Sitzungsvergabe abgewiesen", async (t) => {
  const f = await fixture(t);
  assert.equal(
    (await f.request("/api/session", { origin: "https://foreign.example" }))
      .status,
    403,
  );
  assert.equal(
    (await f.request("/api/session", { host: "foreign.example" })).status,
    403,
  );
  assert.equal(
    (await f.request("/api/session", { "sec-fetch-site": "cross-site" }))
      .status,
    403,
  );
});

test("Schreibzugriffe benötigen die konkrete Sitzung und ihre CSRF-Kennung", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const payload = Buffer.from(
    JSON.stringify({
      command: "create_run",
      idempotencyKey: randomUUID(),
      expectedRevision: f.store.snapshot().revision,
      payload: {
        name: "Prüflauf",
        limits: {
          concurrency: 1,
          maxTasks: 12,
          maxMinutes: 10,
          tokenBudget: null,
        },
      },
    }),
  );
  assert.equal(
    (
      await f.request(
        "/api/commands",
        { cookie: session.cookie, origin, "content-type": "application/json" },
        [payload],
        "POST",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await f.request(
        "/api/commands",
        {
          cookie: session.cookie,
          origin,
          "content-type": "application/json",
          "x-csrf-token": "é".repeat(64),
        },
        [payload],
        "POST",
      )
    ).status,
    403,
  );
  assert.equal(f.store.snapshot().run, null);
});

test("Über Chunkgrenzen geteilte Umlaute bleiben beim Speichern unverändert", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const name = "Prüfung für vollständige Übergaben";
  const payload = Buffer.from(
    JSON.stringify({
      command: "create_run",
      idempotencyKey: randomUUID(),
      expectedRevision: f.store.snapshot().revision,
      payload: {
        name,
        limits: {
          concurrency: 1,
          maxTasks: 12,
          maxMinutes: 10,
          tokenBudget: null,
        },
      },
    }),
  );
  const split = payload.indexOf(Buffer.from("ü")) + 1;
  assert.ok(split > 1);
  const response = await f.request(
    "/api/commands",
    {
      cookie: session.cookie,
      origin,
      "content-type": "application/json",
      "x-csrf-token": session.token,
    },
    [payload.subarray(0, split), payload.subarray(split)],
    "POST",
  );
  assert.equal(response.status, 200, response.text);
  assert.equal(f.store.snapshot().run?.name, name);
});

test("Ungültiges UTF-8 scheitert sichtbar statt Zeichen im Auftrag zu ersetzen", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const prefix = Buffer.from(
    '{"command":"create_run","idempotencyKey":"invalid-utf8","expectedRevision":1,"payload":{"name":"',
  );
  const suffix = Buffer.from(
    '","limits":{"concurrency":1,"maxTasks":12,"maxMinutes":10,"tokenBudget":null}}}',
  );
  const response = await f.request(
    "/api/commands",
    {
      cookie: session.cookie,
      origin,
      "content-type": "application/json",
      "x-csrf-token": session.token,
    },
    [Buffer.concat([prefix, Buffer.from([0xff]), suffix])],
    "POST",
  );
  assert.equal(response.status, 400, response.text);
  assert.equal(f.store.snapshot().run, null);
});

test("Ein korrekt autorisierter Befehl bleibt bei Wiederholung idempotent", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const payload = Buffer.from(
    JSON.stringify({
      command: "create_run",
      idempotencyKey: randomUUID(),
      expectedRevision: f.store.snapshot().revision,
      payload: {
        name: "Einmalig",
        limits: {
          concurrency: 1,
          maxTasks: 12,
          maxMinutes: 10,
          tokenBudget: null,
        },
      },
    }),
  );
  const headers = {
    cookie: session.cookie,
    origin,
    "content-type": "application/json",
    "x-csrf-token": session.token,
  };
  const first = await f.request("/api/commands", headers, [payload], "POST");
  const second = await f.request("/api/commands", headers, [payload], "POST");
  assert.equal(first.status, 200, first.text);
  assert.equal(second.status, 200, second.text);
  assert.equal(second.text, first.text);
});

test("Überdimensionierte Befehle verändern den gespeicherten Stand nicht", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const response = await f.request(
    "/api/commands",
    {
      cookie: session.cookie,
      origin,
      "content-type": "application/json",
      "x-csrf-token": session.token,
    },
    [Buffer.from(JSON.stringify({ excessive: "x".repeat(45000) }))],
    "POST",
  );
  assert.equal(response.status, 413, response.text);
  assert.equal(f.store.snapshot().run, null);
});
