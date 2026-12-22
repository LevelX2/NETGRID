import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createHash } from "node:crypto";

const origin = "https://api.github.com";
const prefix = "/repos/LevelX2/NETGRID/";
const cdnHosts = new Set([
  "release-assets.githubusercontent.com",
  "objects.githubusercontent.com",
  "github-production-release-asset-2e65be.s3.amazonaws.com",
]);
const isCdn = (host: string) =>
  cdnHosts.has(host) ||
  /^productionresultssa\d+\.blob\.core\.windows\.net$/.test(host);
export const fileLimit = 8 * 1024 ** 3;
export const metadataLimit = 1024 ** 2;

const pythonZip = `
import sys, zipfile, stat, shutil
f=sys.argv[1]
spec=dict(zip(sys.argv[2::2], map(int,sys.argv[3::2])))
with zipfile.ZipFile(f) as z:
    entries=z.infolist()
    assert len(entries)==len(spec)
    assert {m.filename for m in entries}==set(spec)
    for m in entries:
        mode=stat.S_IFMT(m.external_attr >> 16)
        assert not m.is_dir() and mode in (0,stat.S_IFREG)
        assert 0 < m.file_size <= spec[m.filename] and not m.flag_bits & 1
    with z.open(sys.argv[2]) as source:
        shutil.copyfileobj(source,sys.stdout.buffer,65536)
`;

export function artifactEntry(
  file: string,
  member: string,
  bounds: Record<string, number>,
) {
  // Names and bounds come from the verified manifest or the fixed metadata shape.
  const entries = [
    [member, bounds[member]],
    ...Object.entries(bounds).filter(([n]) => n !== member),
  ];
  if (
    entries.some(
      ([filename, max]) =>
        typeof filename !== "string" ||
        !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/.test(filename) ||
        typeof max !== "number" ||
        !Number.isSafeInteger(max) ||
        max < 1,
    )
  )
    throw Error("unsafe_update_archive");
  const child = spawn(
    "python3",
    [
      "-I",
      "-c",
      pythonZip,
      file,
      ...entries.flatMap(([n, max]) => [String(n), String(max)]),
    ],
    {
      stdio: ["ignore", "pipe", "ignore"],
      signal: AbortSignal.timeout(120_000),
    },
  );
  const disposition = new Promise<void>((resolve, reject) => {
    child.once("error", () => reject(Error("update_artifact_reader_failed")));
    child.once("close", (code) =>
      code === 0 ? resolve() : reject(Error("unsafe_update_archive")),
    );
  });
  // Returning a stream and completion promise lets the caller enforce a size bound.
  void disposition.catch(() => undefined);
  return { stream: child.stdout, disposition, stop: () => child.kill() };
}

export async function collect(input: AsyncIterable<Uint8Array>, limit: number) {
  let total = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of input) {
    total += chunk.byteLength;
    if (total > limit) throw Error("update_response_too_large");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks, total);
}

export async function writeUpdateFile(
  source: NodeJS.ReadableStream,
  path: string,
  limit: number,
  expected?: { size: number; sha256: string },
  progress?: (size: number) => void,
) {
  let size = 0;
  const hash = createHash("sha256");
  await pipeline(
    source,
    new Transform({
      transform(chunk: Buffer, _encoding, done) {
        size += chunk.length;
        if (size > limit) return done(Error("update_response_too_large"));
        hash.update(chunk);
        progress?.(size);
        done(null, chunk);
      },
    }),
    createWriteStream(path, { flags: "wx", mode: 0o600 }),
    {
      signal: AbortSignal.timeout(10 * 60_000),
    },
  );
  const digest = hash.digest("hex");
  const stored = await stat(path);
  if (
    !size ||
    !stored.isFile() ||
    stored.size !== size ||
    (expected && (expected.size !== size || expected.sha256 !== digest))
  )
    throw Error("update_package_integrity");
  return { size, digest };
}

function bodyStream(body: NonNullable<Response["body"]>) {
  async function* read() {
    const reader = body.getReader();
    let done = false;
    try {
      while (!done) {
        const chunk = await reader.read();
        done = chunk.done;
        if (!chunk.done) yield chunk.value;
      }
    } finally {
      if (!done) await reader.cancel();
      reader.releaseLock();
    }
  }
  return Readable.from(read(), { objectMode: false });
}

export class NetgridGitHub {
  constructor(
    private readonly token: string | undefined,
    private readonly get = fetch,
  ) {}
  async json(tail: string): Promise<unknown> {
    const response = await this.request(tail, false);
    return JSON.parse(
      (await collect(bodyStream(response.body!), metadataLimit)).toString(
        "utf8",
      ),
    );
  }
  async download(tail: string) {
    const response = await this.request(tail, true);
    return bodyStream(response.body!);
  }
  /** Resolves a version tag, including annotated tags, to its commit. */
  async tagCommit(value: unknown) {
    if (typeof value !== "string" || !/^v1\.0\.[1-9]\d{0,14}$/.test(value))
      return null;
    let doc: unknown = await this.json("git/ref/tags/" + value);
    for (let i = 0; i < 3; i++) {
      const o = (doc as { object?: { sha?: unknown; type?: unknown } } | null)
        ?.object;
      if (typeof o?.sha !== "string" || !/^[0-9a-f]{40}$/.test(o.sha))
        return null;
      if (o.type === "commit") return o.sha;
      if (o.type !== "tag") return null;
      doc = await this.json("git/tags/" + o.sha);
    }
    return null;
  }
  private async request(tail: string, binary: boolean) {
    if (
      !/^(releases(?:\?per_page=\d+|\/assets\/\d+|\/tags\/v1\.0\.[1-9]\d{0,14})|git\/(?:ref\/tags\/v1\.0\.[1-9]\d{0,14}(?:-beta(?:\.\d{1,5})?)?|tags\/[0-9a-f]{40})|actions\/(?:workflows\/ci\.yml\/runs\?branch=main&status=success&per_page=\d+|runs\/\d+\/artifacts\?per_page=\d+|artifacts\/\d+\/zip))$/.test(
        tail,
      )
    )
      throw Error("unsafe_update_source");
    let url = new URL(prefix + tail, origin);
    const signal = AbortSignal.timeout(binary ? 10 * 60_000 : 25_000);
    for (let hop = 0; hop < 3; hop++) {
      const isApi = url.origin === origin;
      if (
        !isApi &&
        (!isCdn(url.hostname) ||
          url.protocol !== "https:" ||
          url.port ||
          url.username ||
          url.password)
      )
        throw Error("unsafe_update_redirect");
      const headers = isApi
        ? {
            // Actions ZIPs use a JSON API request followed by a CDN redirect.
            // Only release assets negotiate their bytes via octet-stream.
            accept:
              binary && tail.startsWith("releases/assets/")
                ? "application/octet-stream"
                : "application/vnd.github+json",
            "x-github-api-version": "2022-11-28",
            "user-agent": "NETGRID-server-update",
            ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
          }
        : {};
      const response = await this.get(url, {
        headers,
        signal,
        redirect: "manual",
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        await response.body?.cancel();
        if (!binary || !location) throw Error("unsafe_update_redirect");
        const next = new URL(location, url);
        if (!isCdn(next.hostname)) throw Error("unsafe_update_redirect");
        url = next;
        continue;
      }
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        throw Error(
          response.status === 404 || response.status === 410
            ? "update_source_unavailable"
            : response.status === 403 || response.status === 401
              ? "update_source_forbidden"
              : "update_source_failed",
        );
      }
      return response;
    }
    throw Error("unsafe_update_redirect");
  }
}
