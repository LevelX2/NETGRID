import { createHash, randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { link, lstat, open, opendir, realpath, unlink } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { isDiagnosticTechnical } from "./private-diagnostic-schema";
import type { DiagnosticEnvelope } from "./private-diagnostic-consent";

const maxBytes = 4 * 1024 * 1024;
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
type TechnicalSeat = "player_a" | "player_b";
type Sink = (
  envelope: DiagnosticEnvelope,
  technicalSlot?: TechnicalSeat,
) => Promise<"queued" | "stored">;
type SinkOptions = {
  directory: string;
  recipient: string;
  retentionDays: number;
  url?: string;
  writerFile?: string;
  request?: typeof fetch;
  now?: () => number;
};

function denied(): never {
  throw Error("diagnostic_sink_unavailable");
}
function configuration(options: SinkOptions) {
  if (
    !isAbsolute(options.directory) ||
    !Number.isInteger(options.retentionDays) ||
    options.retentionDays < 1 ||
    options.retentionDays > 30
  )
    denied();
  if (!options.url && !options.writerFile) return;
  if (!options.url || !options.writerFile || !isAbsolute(options.writerFile))
    denied();
  const url = new URL(options.url);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hash ||
    url.search ||
    url.pathname !== "/v1/diagnostics"
  )
    denied();
  return url.href;
}
async function privateDir(path: string) {
  const stat = await lstat(path);
  if (
    !stat.isDirectory() ||
    stat.isSymbolicLink() ||
    (stat.mode & 0o077) !== 0 ||
    (process.getuid && stat.uid !== process.getuid()) ||
    (await realpath(path)) !== resolve(path)
  )
    denied();
}
async function writerCredential(file: string) {
  const fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = await fd.stat();
    if (
      !stat.isFile() ||
      stat.size > 1024 ||
      (stat.mode & 0o077) !== 0 ||
      (process.getuid && stat.uid !== process.getuid() && stat.uid !== 0)
    )
      denied();
    const token = (await fd.readFile({ encoding: "utf8" })).trim();
    if (!/^[a-zA-Z0-9_-]{32,128}$/.test(token)) denied();
    return token;
  } finally {
    await fd.close();
  }
}
async function limitedReceipt(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) denied();
  const parts: Uint8Array[] = [];
  let n = 0;
  try {
    for (;;) {
      const r = await reader.read();
      if (r.done) break;
      n += r.value.byteLength;
      if (n > 2048) denied();
      parts.push(r.value);
    }
    return JSON.parse(Buffer.concat(parts).toString("utf8")) as unknown;
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}
async function keepOnlyCurrent(
  root: string,
  maxAge: number,
  now: number,
  enforceQuota = true,
) {
  const dir = await opendir(root);
  let count = 0;
  let scanned = 0;
  for await (const entry of dir) {
    if (++scanned > 1024) denied();
    if (
      !entry.isFile() ||
      !entry.name.endsWith(".json") ||
      (!uuid.test(entry.name.slice(0, -5)) &&
        !relayName.test(entry.name.slice(0, -5)))
    )
      continue;
    const file = join(root, entry.name);
    const stat = await lstat(file).catch(() => undefined);
    if (!stat?.isFile() || (process.getuid && stat.uid !== process.getuid()))
      continue;
    if (stat.mtimeMs + maxAge < now) await unlink(file).catch(() => undefined);
    else count++;
  }
  if (enforceQuota && count >= 64) denied();
}
const relayName = /^relay-[a-f0-9]{64}$/;
async function readBound(path: string) {
  let fd;
  try {
    fd = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return;
    throw e;
  }
  try {
    const stat = await fd.stat();
    if (
      !stat.isFile() ||
      stat.size < 2 ||
      stat.size > maxBytes ||
      (stat.mode & 0o077) !== 0 ||
      (process.getuid && stat.uid !== process.getuid())
    )
      denied();
    return await fd.readFile();
  } finally {
    await fd.close();
  }
}
async function spool(options: SinkOptions, body: Buffer, name: string) {
  if (!uuid.test(name) && !relayName.test(name)) denied();
  const destination = join(options.directory, name + ".json");
  const existing = await readBound(destination);
  if (existing) return existing;
  await keepOnlyCurrent(
    options.directory,
    options.retentionDays * 86_400_000,
    options.now?.() ?? Date.now(),
  );
  const tmp = join(
    options.directory,
    "." + name + "." + randomUUID() + ".working",
  );
  const file = await open(
    tmp,
    constants.O_CREAT |
      constants.O_EXCL |
      constants.O_WRONLY |
      constants.O_NOFOLLOW,
    0o600,
  );
  try {
    await file.writeFile(body);
    await file.sync();
    await file.close();
    try {
      await link(tmp, destination);
      return body;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      const winner = await readBound(destination);
      if (!winner) denied();
      return winner;
    }
  } finally {
    await file.close().catch(() => undefined);
    await unlink(tmp).catch(() => undefined);
  }
}
function hashOfGame(v: unknown) {
  return (
    v &&
    typeof v === "object" &&
    (v as { expectedStateHash?: unknown }).expectedStateHash
  );
}
export async function expireDiagnosticOutbox(
  directory: string,
  retentionDays: number,
) {
  await privateDir(directory);
  await keepOnlyCurrent(
    directory,
    retentionDays * 86_400_000,
    Date.now(),
    false,
  );
}

export function createPrivateDiagnosticSink(options: SinkOptions): Sink {
  const url = configuration(options);
  return async (envelope, technicalSlot) => {
    if (
      !uuid.test(envelope.reference) ||
      !uuid.test(envelope.deliveryId) ||
      envelope.recipient !== options.recipient
    )
      denied();
    if (
      envelope.technical !== undefined &&
      !isDiagnosticTechnical(envelope.technical)
    )
      denied();
    const proposed = Buffer.from(JSON.stringify(envelope), "utf8");
    if (proposed.length > maxBytes) denied();
    await privateDir(options.directory);
    await keepOnlyCurrent(
      options.directory,
      options.retentionDays * 86_400_000,
      options.now?.() ?? Date.now(),
      false,
    );
    // Persist the original delivery UUID and exact bytes so an unconfirmed
    // response or process restart cannot generate a duplicate at the receiver.
    // The consent coordinator must approve this exact incident/scope again
    // after a restart; the relay file never dispatches anything autonomously.
    const scopes = envelope.scopes.slice().sort().join(",");
    // This trusted seat discriminator partitions local retries only. It must
    // never become a delivery field or change dedupe for the shared full scope.
    if (
      technicalSlot !== undefined &&
      (scopes !== "technical" ||
        (technicalSlot !== "player_a" && technicalSlot !== "player_b"))
    )
      denied();
    const ledger =
      "relay-" +
      createHash("sha256")
        .update(
          JSON.stringify([
            url ?? "manual",
            envelope.reference,
            envelope.recipient,
            scopes,
            ...(technicalSlot === undefined ? [] : [technicalSlot]),
          ]),
        )
        .digest("hex");
    const body = await spool(options, proposed, ledger);
    const original = JSON.parse(body.toString("utf8")) as DiagnosticEnvelope;
    if (
      original.version !== 1 ||
      !uuid.test(original.deliveryId) ||
      original.reference !== envelope.reference ||
      original.recipient !== envelope.recipient ||
      !Array.isArray(original.scopes) ||
      original.scopes.slice().sort().join(",") !== scopes ||
      hashOfGame(original.game) !== hashOfGame(envelope.game) ||
      (original.technical !== undefined &&
        !isDiagnosticTechnical(original.technical))
    )
      denied();
    if (!url) {
      const queued = await spool(options, body, original.deliveryId);
      if (!queued.equals(body)) denied();
      return "queued";
    }
    const token = await writerCredential(options.writerFile!);
    const response = await (options.request ?? fetch)(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
      body: new Uint8Array(body),
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + token,
        "x-netgrid-recipient": options.recipient,
        "x-netgrid-sha256": createHash("sha256").update(body).digest("hex"),
      },
    });
    if (!response.ok) {
      await response.body?.cancel();
      denied();
    }
    const receipt = await limitedReceipt(response);
    if (!receipt || typeof receipt !== "object" || Array.isArray(receipt))
      denied();
    const r = receipt as Record<string, unknown>;
    if (
      r.reference !== envelope.reference ||
      r.deliveryId !== original.deliveryId ||
      typeof r.duplicate !== "boolean"
    )
      denied();
    return "stored";
  };
}
