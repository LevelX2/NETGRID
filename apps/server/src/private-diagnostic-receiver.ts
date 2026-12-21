import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { constants } from "node:fs";
import {
  lstat,
  mkdir,
  open,
  opendir,
  realpath,
  rename,
  unlink,
} from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:https";
import { isAbsolute, join, resolve } from "node:path";
import {
  isDiagnosticTechnical,
  isDiagnosticUtc,
} from "./private-diagnostic-schema";

const rootPath = "/v1/diagnostics";
const referencePath = rootPath + "/by-reference/";
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex = /^[0-9a-f]{64}$/;
const slug = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const uploadKeys = new Set([
  "version",
  "reference",
  "deliveryId",
  "recipient",
  "generatedAt",
  "scopes",
  "technical",
  "game",
]);
const minute = 60_000;
const day = 24 * 60 * minute;
const decoder = new TextDecoder("utf-8", { fatal: true });
const sha = (data: Uint8Array | string): Buffer =>
  createHash("sha256").update(data).digest();
const notFound = (error: unknown) =>
  (error as NodeJS.ErrnoException).code === "ENOENT";

export interface PrivateDiagnosticReceiverOptions {
  readonly recipient: string;
  // Supply SHA-256 of separate, randomly generated, high-entropy bearer tokens.
  readonly writerTokenSha256: string;
  readonly analystTokenSha256: string;
  // Dedicated directory, owned by the receiver process and outside all web roots.
  readonly storageDir: string;
  readonly tls: {
    readonly cert: string | Buffer;
    readonly key: string | Buffer;
  };
  readonly maxBytes?: number;
  readonly maxReports?: number;
  readonly requestsPerMinute?: number;
  readonly retentionMs?: number;
}

interface EnvelopeBinding {
  reference: string;
  deliveryId: string;
  generatedAt: string;
  scopes: ("technical" | "full")[];
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function decodeBody(
  body: Buffer,
  recipient: string,
): EnvelopeBinding | undefined {
  try {
    const value: unknown = JSON.parse(decoder.decode(body));
    // The operator exporter uses JSON.stringify. Require its exact bytes so an
    // overwritten duplicate field cannot pass validation yet be kept on disk.
    if (!Buffer.from(JSON.stringify(value)).equals(body)) return undefined;
    if (
      !isRecord(value) ||
      Object.keys(value).some((key) => !uploadKeys.has(key)) ||
      value.version !== 1 ||
      value.recipient !== recipient ||
      typeof value.reference !== "string" ||
      !uuid.test(value.reference) ||
      typeof value.deliveryId !== "string" ||
      !uuid.test(value.deliveryId) ||
      value.reference === value.deliveryId ||
      !isDiagnosticUtc(value.generatedAt) ||
      !Array.isArray(value.scopes) ||
      value.scopes.length < 1 ||
      value.scopes.length > 2 ||
      value.scopes.some(
        (scope: unknown) => scope !== "technical" && scope !== "full",
      ) ||
      new Set(value.scopes).size !== value.scopes.length ||
      Object.hasOwn(value, "technical") !==
        value.scopes.includes("technical") ||
      Object.hasOwn(value, "game") !== value.scopes.includes("full") ||
      (value.scopes.includes("technical") &&
        !isDiagnosticTechnical(value.technical)) ||
      (value.scopes.includes("full") && !isRecord(value.game))
    )
      return undefined;
    const scopes: EnvelopeBinding["scopes"] = [];
    if (value.scopes.includes("technical")) scopes.push("technical");
    if (value.scopes.includes("full")) scopes.push("full");
    return {
      reference: value.reference,
      deliveryId: value.deliveryId,
      generatedAt: value.generatedAt,
      scopes,
    };
  } catch {
    return undefined;
  }
}
function limit(
  value: number | undefined,
  defaultValue: number,
  min: number,
  max: number,
): number {
  const resolved = value ?? defaultValue;
  if (!Number.isSafeInteger(resolved) || resolved < min || resolved > max) {
    throw new Error("Invalid private diagnostic receiver limits");
  }
  return resolved;
}
function singleHeader(req: IncomingMessage, name: string): string | undefined {
  const values = req.headersDistinct[name];
  return values?.length === 1 ? values[0] : undefined;
}
function reply(
  res: ServerResponse,
  code: number,
  payload: object | Buffer,
): void {
  if (res.destroyed || res.writableEnded) return;
  const body = Buffer.isBuffer(payload)
    ? payload
    : Buffer.from(JSON.stringify(payload));
  res.writeHead(code, {
    "Cache-Control": "no-store",
    "Content-Length": body.length,
    "Content-Type": "application/json",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "attachment",
    Connection: "close",
    ...(code === 429 ? { "Retry-After": "60" } : {}),
  });
  res.end(body);
}
class IntakeError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}
async function readUpload(
  req: IncomingMessage,
  expected: number,
): Promise<Buffer> {
  const body = Buffer.alloc(expected);
  let length = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    if (chunk.length > expected - length)
      throw new IntakeError(413, "body_too_large");
    chunk.copy(body, length);
    length += chunk.length;
  }
  if (length !== expected) throw new IntakeError(400, "incomplete_body");
  return body;
}

export function supportsPrivateDiagnosticStorage(): boolean {
  return (
    typeof process.getuid === "function" &&
    constants.O_NOFOLLOW !== undefined &&
    constants.O_DIRECTORY !== undefined
  );
}

/**
 * Standalone private receiver: never mount on the public/game server.
 * Caller owns lifecycle via server.listen/close. Use one process per storage directory.
 */
export async function createPrivateDiagnosticReceiver(
  options: PrivateDiagnosticReceiverOptions,
) {
  if (!supportsPrivateDiagnosticStorage()) {
    throw new Error(
      "Private diagnostic receiver requires Linux/POSIX owner and file descriptor protection",
    );
  }
  const { recipient, writerTokenSha256, analystTokenSha256, storageDir } =
    options;
  if (
    !slug.test(recipient) ||
    !hex.test(writerTokenSha256) ||
    !hex.test(analystTokenSha256) ||
    writerTokenSha256 === analystTokenSha256 ||
    !isAbsolute(storageDir)
  ) {
    throw new Error("Invalid private diagnostic receiver configuration");
  }
  const maxBytes = limit(
    options.maxBytes,
    8 * 1024 * 1024,
    1,
    16 * 1024 * 1024,
  );
  const maxReports = limit(options.maxReports, 128, 1, 1024);
  const maxRequests = limit(options.requestsPerMinute, 30, 1, 300);
  const retention = limit(options.retentionMs, 7 * day, minute, 30 * day);
  await mkdir(storageDir, { mode: 0o700 }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code !== "EEXIST") throw error;
    },
  );
  const dirStat = await lstat(storageDir);
  if (
    !dirStat.isDirectory() ||
    (dirStat.mode & 0o777) !== 0o700 ||
    dirStat.uid !== process.getuid?.() ||
    (await realpath(storageDir)) !== resolve(storageDir)
  ) {
    throw new Error(
      "Private diagnostic receiver requires an owned mode-0700 directory",
    );
  }

  const writerHash = Buffer.from(writerTokenSha256, "hex");
  const analystHash = Buffer.from(analystTokenSha256, "hex");
  const filename = (deliveryId: string) =>
    join(storageDir, deliveryId + ".json");
  const index = new Map<
    string,
    { reference: string; scopes: EnvelopeBinding["scopes"]; expiresAt: number }
  >();
  const remember = (binding: EnvelopeBinding, expiresAt: number) => {
    index.set(binding.deliveryId, {
      reference: binding.reference,
      scopes: binding.scopes,
      expiresAt,
    });
  };
  async function sweep(now: number): Promise<number> {
    let count = 0;
    // Drop stale index slots without allowing external storage changes to grow it.
    const activeIndexed = new Set<string>();
    for await (const entry of await opendir(storageDir)) {
      if (!entry.isFile()) continue;
      const path = join(storageDir, entry.name);
      if (entry.name.startsWith(".upload-") && uuid.test(entry.name.slice(8))) {
        await unlink(path);
      } else if (
        entry.name.endsWith(".json") &&
        uuid.test(entry.name.slice(0, -5))
      ) {
        if ((await lstat(path)).mtimeMs <= now - retention) await unlink(path);
        else {
          count++;
          const deliveryId = entry.name.slice(0, -5);
          if (index.has(deliveryId)) activeIndexed.add(deliveryId);
        }
      }
    }
    for (const deliveryId of index.keys())
      if (!activeIndexed.has(deliveryId)) index.delete(deliveryId);
    return count;
  }
  let pending = Promise.resolve();
  function serialized<T>(work: () => Promise<T>): Promise<T> {
    const result = pending.then(work);
    pending = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  async function getStored(deliveryId: string): Promise<
    | {
        body: Buffer;
        digest: Buffer;
        binding: EnvelopeBinding;
        expiresAt: number;
      }
    | undefined
  > {
    const file = await open(
      filename(deliveryId),
      constants.O_RDONLY | constants.O_NOFOLLOW,
    ).catch((error: unknown) => {
      if (!notFound(error)) throw error;
    });
    if (!file) return undefined;
    try {
      const fileStat = await file.stat();
      if (
        !fileStat.isFile() ||
        (fileStat.mode & 0o777) !== 0o600 ||
        fileStat.uid !== dirStat.uid ||
        fileStat.size <= 65 ||
        fileStat.size > 65 + maxBytes
      )
        throw new IntakeError(500, "storage_integrity");
      const expiresAt = fileStat.mtimeMs + retention;
      if (expiresAt <= Date.now()) {
        await unlink(filename(deliveryId));
        return undefined;
      }
      const bytes = await file.readFile();
      const digest = sha(bytes.subarray(65));
      const body = bytes.subarray(65);
      const binding = decodeBody(body, recipient);
      if (
        bytes.length !== fileStat.size ||
        bytes[64] !== 10 ||
        bytes.subarray(0, 64).toString("ascii") !== digest.toString("hex") ||
        binding?.deliveryId !== deliveryId
      )
        throw new IntakeError(500, "storage_integrity");
      return { body, digest, binding, expiresAt };
    } finally {
      await file.close();
    }
  }
  async function put(
    body: Buffer,
    digest: Buffer,
    binding: EnvelopeBinding,
  ): Promise<boolean> {
    const existing = await getStored(binding.deliveryId);
    if (existing) {
      if (
        !timingSafeEqual(existing.digest, digest) ||
        !existing.body.equals(body)
      ) {
        throw new IntakeError(409, "delivery_conflict");
      }
      remember(existing.binding, existing.expiresAt);
      return true;
    }
    const now = Date.now();
    const generated = Date.parse(binding.generatedAt);
    if (generated <= now - retention || generated > now + 5 * minute) {
      throw new IntakeError(400, "delivery_timestamp_out_of_range");
    }
    if ((await sweep(now)) >= maxReports)
      throw new IntakeError(503, "storage_full");
    const tmp = join(storageDir, ".upload-" + randomUUID());
    try {
      const file = await open(
        tmp,
        constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL,
        0o600,
      );
      try {
        await file.writeFile(
          Buffer.concat([Buffer.from(digest.toString("hex") + "\n"), body]),
        );
        await file.sync();
      } finally {
        await file.close();
      }
      await rename(tmp, filename(binding.deliveryId));
      const dir = await open(
        storageDir,
        constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
      );
      try {
        await dir.sync();
      } finally {
        await dir.close();
      }
      remember(
        binding,
        (await lstat(filename(binding.deliveryId))).mtimeMs + retention,
      );
    } finally {
      await unlink(tmp).catch((error: unknown) => {
        if (!notFound(error)) throw error;
      });
    }
    return false;
  }
  // Old partial uploads and expired reports are removed before accepting requests.
  if ((await sweep(Date.now())) > maxReports)
    throw new Error(
      "Private diagnostic receiver storage exceeds configured limit",
    );
  // Rebuild solely from the validated protected copies. No extra persistent
  // index contains links after the corresponding report expires.
  for await (const entry of await opendir(storageDir)) {
    if (
      !entry.isFile() ||
      !entry.name.endsWith(".json") ||
      !uuid.test(entry.name.slice(0, -5))
    )
      continue;
    const deliveryId = entry.name.slice(0, -5);
    try {
      const stored = await getStored(deliveryId);
      if (stored) remember(stored.binding, stored.expiresAt);
    } catch (error) {
      if (!(error instanceof IntakeError && error.code === "storage_integrity"))
        throw error;
    }
  }

  async function findDeliveries(reference: string) {
    const deliveries: {
      deliveryId: string;
      scopes: EnvelopeBinding["scopes"];
    }[] = [];
    const now = Date.now();
    for (const [deliveryId, entry] of index) {
      if (entry.reference !== reference) continue;
      if (entry.expiresAt <= now) {
        index.delete(deliveryId);
        continue;
      }
      // Only matching deliveries are inspected. An expired or missing file
      // must not be advertised because a stale indexed binding once existed.
      const info = await lstat(filename(deliveryId)).catch((error: unknown) => {
        if (!notFound(error)) throw error;
      });
      if (
        !info?.isFile() ||
        info.uid !== dirStat.uid ||
        (info.mode & 0o777) !== 0o600 ||
        info.mtimeMs <= now - retention ||
        info.mtimeMs + retention !== entry.expiresAt
      ) {
        index.delete(deliveryId);
        continue;
      }
      deliveries.push({ deliveryId, scopes: entry.scopes });
    }
    return deliveries.sort((a, b) => a.deliveryId.localeCompare(b.deliveryId));
  }

  const roleTimestamps: Record<"writer" | "analyst", number[]> = {
    writer: [],
    analyst: [],
  };
  let requestsInFlight = 0;
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const header = singleHeader(req, "authorization");
    const token = header?.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/)?.[1];
    const role =
      req.method === "POST" && req.url === rootPath
        ? "writer"
        : req.method === "GET" && req.url?.startsWith(rootPath + "/")
          ? "analyst"
          : undefined;
    if (!role) throw new IntakeError(404, "not_found");
    if (
      !token ||
      !timingSafeEqual(sha(token), role === "writer" ? writerHash : analystHash)
    ) {
      throw new IntakeError(401, "unauthorized");
    }
    const now = Date.now();
    const timestamps = roleTimestamps[role];
    while (timestamps[0] !== undefined && timestamps[0] <= now - minute)
      timestamps.shift();
    if (timestamps.length >= maxRequests)
      throw new IntakeError(429, "rate_limit");
    timestamps.push(now);

    if (role === "analyst") {
      if (req.url?.startsWith(referencePath)) {
        const reference = req.url.slice(referencePath.length);
        if (!uuid.test(reference)) throw new IntakeError(404, "not_found");
        const deliveries = await serialized(() => findDeliveries(reference));
        if (!deliveries.length) throw new IntakeError(404, "not_found");
        reply(res, 200, { reference, deliveries });
        return;
      }
      const deliveryId = req.url?.slice(rootPath.length + 1);
      if (!deliveryId || !uuid.test(deliveryId))
        throw new IntakeError(404, "not_found");
      const stored = await serialized(() => getStored(deliveryId));
      if (!stored) throw new IntakeError(404, "not_found");
      res.setHeader("X-NETGRID-Recipient", recipient);
      res.setHeader("X-NETGRID-SHA256", stored.digest.toString("hex"));
      reply(res, 200, stored.body);
      return;
    }
    if (
      singleHeader(req, "content-type") !== "application/json" ||
      req.headers["content-encoding"] ||
      req.headers["transfer-encoding"]
    )
      throw new IntakeError(415, "expected_json");
    if (singleHeader(req, "x-netgrid-recipient") !== recipient)
      throw new IntakeError(400, "recipient_binding");
    const expectedDigest = singleHeader(req, "x-netgrid-sha256");
    if (!expectedDigest || !hex.test(expectedDigest))
      throw new IntakeError(400, "missing_digest");
    const length = singleHeader(req, "content-length");
    if (!length || !/^[1-9][0-9]*$/.test(length))
      throw new IntakeError(411, "length_required");
    if (Number(length) > maxBytes) throw new IntakeError(413, "body_too_large");
    const body = await readUpload(req, Number(length));
    const digest = sha(body);
    if (!timingSafeEqual(digest, Buffer.from(expectedDigest, "hex")))
      throw new IntakeError(400, "digest_mismatch");
    const binding = decodeBody(body, recipient);
    if (!binding) throw new IntakeError(400, "invalid_envelope");
    const duplicate = await serialized(() => put(body, digest, binding));
    reply(res, duplicate ? 200 : 201, {
      reference: binding.reference,
      deliveryId: binding.deliveryId,
      duplicate,
    });
  }
  const server = createServer(
    {
      ...options.tls,
      minVersion: "TLSv1.2",
      requestTimeout: 15_000,
      headersTimeout: 8_000,
      connectionsCheckingInterval: 1000,
      handshakeTimeout: 8000,
      maxHeaderSize: 4096,
    },
    (req, res) => {
      if (requestsInFlight >= 8) {
        reply(res, 503, { error: "busy" });
        return;
      }
      requestsInFlight++;
      const deadline = setTimeout(() => req.destroy(), 15_000);
      deadline.unref();
      void handle(req, res)
        .catch((error: unknown) => {
          if (error instanceof IntakeError)
            reply(res, error.status, { error: error.code });
          else reply(res, 500, { error: "internal_failure" });
        })
        .finally(() => {
          requestsInFlight--;
          clearTimeout(deadline);
        });
    },
  );
  server.maxConnections = 32;
  server.maxRequestsPerSocket = 1;
  server.timeout = 15_000;
  // Reject Expect so clients cannot use it to receive 100 Continue before authorization.
  server.on("checkContinue", (_req, res) =>
    reply(res, 417, { error: "unexpected_expect" }),
  );
  const timer = setInterval(
    () => {
      void serialized(() => sweep(Date.now())).catch(() => {
        process.emitWarning(
          "Private diagnostic receiver could not sweep storage",
        );
      });
    },
    Math.min(retention, 15 * minute),
  );
  timer.unref();
  server.once("close", () => clearInterval(timer));
  return server;
}
