import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { createServer, request } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  connect as connectTls,
  getCACertificates,
  setDefaultCACertificates,
} from "node:tls";
import { afterAll, beforeAll, expect, test } from "vitest";
import {
  createPrivateDiagnosticReceiver,
  supportsPrivateDiagnosticStorage,
  type PrivateDiagnosticReceiverOptions,
} from "./private-diagnostic-receiver";
import { createPrivateDiagnosticSink } from "./private-diagnostic-sink";

const writer = "test_writer_only_" + "w".repeat(32);
const analyst = "test_analyst_only_" + "a".repeat(32);
const recipient = "synthetic-analyst";
const hash = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
let dir: string;
let tls: PrivateDiagnosticReceiverOptions["tls"];

const supported = supportsPrivateDiagnosticStorage();
const it = test.runIf(supported);

test.skipIf(supported)(
  "refuses unsupported storage before TLS setup or file access",
  async () => {
    await expect(
      createPrivateDiagnosticReceiver({
        storageDir: "unused",
        recipient,
        writerTokenSha256: hash(writer),
        analystTokenSha256: hash(analyst),
        tls: { key: "", cert: "" },
      }),
    ).rejects.toThrow("requires Linux/POSIX");
  },
);

beforeAll(async () => {
  if (!supported) return;
  dir = await mkdtemp(join(tmpdir(), "netgrid-private-diag-test-"));
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost,IP:127.0.0.1",
      "-keyout",
      join(dir, "test.key"),
      "-out",
      join(dir, "test.crt"),
    ],
    { stdio: "ignore" },
  );
  tls = {
    cert: await readFile(join(dir, "test.crt")),
    key: await readFile(join(dir, "test.key")),
  };
});
afterAll(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});

function envelope() {
  const generatedAt = new Date().toISOString();
  return {
    version: 1,
    reference: randomUUID(),
    deliveryId: randomUUID(),
    recipient,
    generatedAt,
    scopes: ["technical"],
    technical: {
      occurredAt: generatedAt,
      area: "match",
      reason: "ai_decision_failed" as const,
    },
  };
}

async function start(
  overrides: Partial<PrivateDiagnosticReceiverOptions> = {},
) {
  const storageDir = overrides.storageDir ?? join(dir, randomUUID());
  const server = await createPrivateDiagnosticReceiver({
    storageDir,
    recipient,
    tls,
    writerTokenSha256: hash(writer),
    analystTokenSha256: hash(analyst),
    ...overrides,
  });
  const listening = once(server, "listening");
  server.listen(0, "127.0.0.1");
  await listening;
  const port = (server.address() as AddressInfo).port;
  const fetch = (
    path: string,
    method: "POST" | "GET",
    credential?: string,
    body?: string,
    extras: Record<string, string> = {},
  ) =>
    new Promise<{
      status: number | undefined;
      text: string;
      digest: string | string[] | undefined;
    }>((resolve, reject) => {
      const headers = {
        ...(credential ? { authorization: `Bearer ${credential}` } : {}),
        ...(body !== undefined
          ? {
              "content-type": "application/json",
              "content-length": String(Buffer.byteLength(body)),
              "x-netgrid-recipient": recipient,
              "x-netgrid-sha256": hash(body),
            }
          : {}),
        ...extras,
      };
      const req = request(
        {
          host: "127.0.0.1",
          servername: "localhost",
          port,
          path: "/v1/diagnostics" + path,
          method,
          headers,
          ca: tls.cert,
          agent: false,
        },
        (res) => {
          res.setEncoding("utf8");
          let text = "";
          res.on("data", (chunk: string) => {
            text += chunk;
          });
          res.on("error", reject);
          res.on("end", () =>
            resolve({
              status: res.statusCode,
              text,
              digest: res.headers["x-netgrid-sha256"],
            }),
          );
        },
      );
      req.on("error", reject);
      req.end(body);
    });
  const stop = () =>
    new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  return { fetch, port, storageDir, stop };
}

it("isolates TLS upload and analyst retrieval, verifies receipt and idempotency across restart", async () => {
  const record = envelope();
  const body = JSON.stringify(record);
  const a = await start();
  try {
    expect((await a.fetch("", "POST", analyst, body)).status).toBe(401);
    const saved = await a.fetch("", "POST", writer, body);
    expect(saved.status).toBe(201);
    expect(JSON.parse(saved.text)).toEqual({
      reference: record.reference,
      deliveryId: record.deliveryId,
      duplicate: false,
    });
    expect(saved.text).not.toContain("ai_decision_failed");
    expect((await a.fetch("/" + record.deliveryId, "GET")).status).toBe(401);
    expect((await a.fetch("/" + record.deliveryId, "GET", writer)).status).toBe(
      401,
    );
    expect((await a.fetch("/" + record.reference, "GET", analyst)).status).toBe(
      404,
    );
    const downloaded = await a.fetch("/" + record.deliveryId, "GET", analyst);
    expect(downloaded).toEqual({
      status: 200,
      text: body,
      digest: hash(body),
    });
    expect((await stat(a.storageDir)).mode & 0o777).toBe(0o700);
    expect(
      (await stat(join(a.storageDir, record.deliveryId + ".json"))).mode &
        0o777,
    ).toBe(0o600);
  } finally {
    await a.stop();
  }
  const b = await start({ storageDir: a.storageDir });
  try {
    const duplicate = await b.fetch("", "POST", writer, body);
    expect(duplicate.status).toBe(200);
    expect(JSON.parse(duplicate.text).duplicate).toBe(true);
    const conflict = await b.fetch(
      "",
      "POST",
      writer,
      JSON.stringify({
        ...record,
        technical: { ...record.technical, online: true },
      }),
    );
    expect(conflict.status).toBe(409);
    expect(await readdir(b.storageDir)).toEqual([record.deliveryId + ".json"]);
  } finally {
    await b.stop();
  }
});

it("rejects integrity, recipient, version, scope and payload size mismatches without storage", async () => {
  const a = await start({ maxBytes: 512 });
  try {
    const record = envelope();
    const body = JSON.stringify(record);
    expect(
      (
        await a.fetch("", "POST", writer, body, {
          "x-netgrid-sha256": "0".repeat(64),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await a.fetch("", "POST", writer, body, {
          "x-netgrid-recipient": "someone-else",
        })
      ).status,
    ).toBe(400);
    for (const bad of [
      { ...record, recipient: "someone-else" },
      { ...record, version: 2 },
      { ...record, deliveryId: record.reference },
      { ...record, scopes: ["technical", "technical"] },
      { ...record, game: {} },
      { ...record, scopes: ["full"], technical: undefined },
      { ...record, extra: true },
      {
        ...record,
        technical: { ...record.technical, raw: "synthetic-account-marker" },
      },
      {
        ...record,
        technical: {
          ...record.technical,
          occurredAt: "2026-02-31T12:00:00.000Z",
        },
      },
      { ...record, generatedAt: "2020-01-01T12:00:00.000Z" },
    ])
      expect(
        (await a.fetch("", "POST", writer, JSON.stringify(bad))).status,
      ).toBe(400);
    const duplicateField = body.replace(
      '"area":"match"',
      '"area":"synthetic-private-marker","area":"match"',
    );
    expect((await a.fetch("", "POST", writer, duplicateField)).status).toBe(
      400,
    );
    expect((await a.fetch("", "POST", writer, " ".repeat(600))).status).toBe(
      413,
    );
    expect(await readdir(a.storageDir)).toEqual([]);
  } finally {
    await a.stop();
  }
});

it("limits writes, never serves a tampered report, and deletes expired reports", async () => {
  const a = await start({ requestsPerMinute: 2, retentionMs: 60_000 });
  try {
    const first = envelope();
    const other = envelope();
    expect(
      (await a.fetch("", "POST", writer, JSON.stringify(first))).status,
    ).toBe(201);
    expect(
      (await a.fetch("", "POST", writer, JSON.stringify(other))).status,
    ).toBe(201);
    expect(
      (await a.fetch("", "POST", writer, JSON.stringify(envelope()))).status,
    ).toBe(429);
    const corrupted = join(a.storageDir, first.deliveryId + ".json");
    await writeFile(
      corrupted,
      Buffer.from("0".repeat(64) + "\n" + JSON.stringify(first)),
    );
    const broken = await a.fetch("/" + first.deliveryId, "GET", analyst);
    expect(broken.status).toBe(500);
    expect(broken.text).not.toContain("ai_decision_failed");
    const expired = join(a.storageDir, other.deliveryId + ".json");
    const old = new Date(Date.now() - 65_000);
    await utimes(expired, old, old);
    expect((await a.fetch("/" + other.deliveryId, "GET", analyst)).status).toBe(
      404,
    );
    expect(await readdir(a.storageDir)).toEqual([first.deliveryId + ".json"]);
  } finally {
    await a.stop();
  }
});

it("does not commit an interrupted upload and permits the exact validated retry", async () => {
  const a = await start();
  try {
    const record = envelope();
    const body = JSON.stringify(record);
    const socket = connectTls({
      host: "127.0.0.1",
      servername: "localhost",
      port: a.port,
      ca: tls.cert,
    });
    await once(socket, "secureConnect");
    const closed = once(socket, "close");
    socket.end(
      [
        "POST /v1/diagnostics HTTP/1.1",
        "Host: localhost",
        "Connection: close",
        "Authorization: Bearer " + writer,
        "Content-Type: application/json",
        "Content-Length: " + Buffer.byteLength(body),
        "X-NETGRID-Recipient: " + recipient,
        "X-NETGRID-SHA256: " + hash(body),
        "",
        body.slice(0, 40),
      ].join("\r\n"),
    );
    socket.resume();
    await closed;
    expect(await readdir(a.storageDir)).toEqual([]);
    expect((await a.fetch("", "POST", writer, body)).status).toBe(201);
    expect((await a.fetch("", "POST", writer, body)).status).toBe(200);
  } finally {
    await a.stop();
  }
});

it("does not evict an active report when private storage capacity is reached", async () => {
  const a = await start({ maxReports: 1 });
  try {
    const record = envelope();
    const body = JSON.stringify(record);
    expect((await a.fetch("", "POST", writer, body)).status).toBe(201);
    expect(
      (await a.fetch("", "POST", writer, JSON.stringify(envelope()))).status,
    ).toBe(503);
    expect((await a.fetch("", "POST", writer, body)).status).toBe(200);
    expect((await a.fetch("/" + record.deliveryId, "GET", analyst)).text).toBe(
      body,
    );
  } finally {
    await a.stop();
  }
});

it("discovers all and only live private deliveries for the exact ticket reference using analyst auth", async () => {
  const first = envelope();
  const second = { ...envelope(), reference: first.reference };
  const full = {
    ...envelope(),
    reference: first.reference,
    scopes: ["full"],
    technical: undefined,
    game: { syntheticPrivateReplayMarker: "opaque-full-record" },
  };
  const unrelated = envelope();
  const path = "/by-reference/" + first.reference;
  const a = await start();
  try {
    for (const record of [first, second, full, unrelated]) {
      expect(
        (await a.fetch("", "POST", writer, JSON.stringify(record))).status,
      ).toBe(201);
    }
    expect(await a.fetch(path, "GET")).toMatchObject({
      status: 401,
      text: '{"error":"unauthorized"}',
    });
    expect(await a.fetch(path, "GET", writer)).toMatchObject({
      status: 401,
      text: '{"error":"unauthorized"}',
    });
    expect((await a.fetch("", "GET", analyst)).status).toBe(404);
    expect((await a.fetch("/by-reference/", "GET", analyst)).status).toBe(404);
    expect((await a.fetch(path + "?list=1", "GET", analyst)).status).toBe(404);
    expect(
      (
        await a.fetch(
          "/by-reference/" + first.reference.slice(0, -1),
          "GET",
          analyst,
        )
      ).status,
    ).toBe(404);
    const matched = await a.fetch(path, "GET", analyst);
    expect(matched.status).toBe(200);
    expect(JSON.parse(matched.text)).toEqual({
      reference: first.reference,
      deliveries: [
        { deliveryId: first.deliveryId, scopes: ["technical"] },
        { deliveryId: second.deliveryId, scopes: ["technical"] },
        { deliveryId: full.deliveryId, scopes: ["full"] },
      ].sort((a, b) => a.deliveryId.localeCompare(b.deliveryId)),
    });
    expect(matched.text).not.toContain(unrelated.deliveryId);
    expect(matched.text).not.toContain("opaque-full-record");
  } finally {
    await a.stop();
  }
  const b = await start({ storageDir: a.storageDir });
  try {
    const matched = await b.fetch(path, "GET", analyst);
    expect(matched.status).toBe(200);
    expect(JSON.parse(matched.text).deliveries).toHaveLength(3);
    const old = new Date(Date.now() - 8 * 86_400_000);
    await utimes(join(b.storageDir, first.deliveryId + ".json"), old, old);
    const remaining = await b.fetch(path, "GET", analyst);
    expect(remaining.status).toBe(200);
    expect(JSON.parse(remaining.text).deliveries).toHaveLength(2);
    expect(remaining.text).not.toContain(first.deliveryId);
    // The test intentionally uses only returned IDs to fetch the actual evidence.
    const fullId: unknown = JSON.parse(remaining.text).deliveries.find(
      (row: { scopes: string[] }) => row.scopes.includes("full"),
    )?.deliveryId;
    expect(typeof fullId).toBe("string");
    const data = await b.fetch("/" + String(fullId), "GET", analyst);
    expect(data).toEqual({
      status: 200,
      text: JSON.stringify(full),
      digest: hash(JSON.stringify(full)),
    });
    await utimes(join(b.storageDir, second.deliveryId + ".json"), old, old);
    await utimes(join(b.storageDir, full.deliveryId + ".json"), old, old);
    expect((await b.fetch(path, "GET", analyst)).status).toBe(404);
  } finally {
    await b.stop();
  }
});

it("fails closed before listening when the protected receiver directory is not owner-only", async () => {
  const storageDir = join(dir, "bad-storage-mode");
  await mkdir(storageDir, { mode: 0o755 });
  // Explicit mode makes the fixture deterministic even with a restrictive umask.
  await chmod(storageDir, 0o755);
  await expect(start({ storageDir })).rejects.toThrow("mode-0700");
  expect(await readdir(storageDir)).toEqual([]);
});

it("uses the actual sender and TLS receiver with verified certificate, no redirects and matching receipts", async () => {
  const a = await start();
  const record = {
    ...envelope(),
    version: 1 as const,
    scopes: ["technical" as const],
  };
  const outbox = join(dir, "sender-slot");
  const writerFile = join(dir, "sender-writer.synthetic");
  await mkdir(outbox, { mode: 0o700 });
  await writeFile(writerFile, writer, { mode: 0o600 });
  const url = `https://127.0.0.1:${a.port}/v1/diagnostics`;
  const sinkAt = (endpoint: string) =>
    createPrivateDiagnosticSink({
      recipient,
      retentionDays: 7,
      directory: outbox,
      writerFile,
      url: endpoint,
    });
  let redirectInsteadOfBadReceipt = true;
  const fake = createServer(tls, (req, res) => {
    req.resume();
    req.on("end", () => {
      if (redirectInsteadOfBadReceipt) {
        res.writeHead(307, { location: url }).end();
      } else {
        res.writeHead(201, { "content-type": "application/json" }).end(
          JSON.stringify({
            reference: record.reference,
            deliveryId: randomUUID(),
            duplicate: false,
          }),
        );
      }
    });
  });
  const certs = getCACertificates("default");
  try {
    const listening = once(fake, "listening");
    fake.listen(0, "127.0.0.1");
    await listening;
    await expect(sinkAt(url)(record)).rejects.toThrow();
    expect(await readdir(a.storageDir)).toEqual([]);
    // Trust only this short-lived fixture in this isolated test worker.
    setDefaultCACertificates([...certs, tls.cert]);
    const fakeUrl = `https://127.0.0.1:${(fake.address() as AddressInfo).port}/v1/diagnostics`;
    await expect(sinkAt(fakeUrl)(record)).rejects.toThrow();
    expect(await readdir(a.storageDir)).toEqual([]);
    redirectInsteadOfBadReceipt = false;
    await expect(sinkAt(fakeUrl)(record)).rejects.toThrow();
    const sink = sinkAt(url);
    await expect(sink(record)).resolves.toBe("stored");
    await expect(sink(record)).resolves.toBe("stored");
    await expect(
      sinkAt(url)({ ...record, deliveryId: randomUUID() }),
    ).resolves.toBe("stored");
    const retrieved = await a.fetch("/" + record.deliveryId, "GET", analyst);
    const body = JSON.stringify(record);
    expect(retrieved).toEqual({
      status: 200,
      text: body,
      digest: hash(body),
    });
    expect(await readdir(a.storageDir)).toEqual([record.deliveryId + ".json"]);
  } finally {
    setDefaultCACertificates(certs);
    await new Promise<void>((resolve) => fake.close(() => resolve()));
    await a.stop();
  }
});
