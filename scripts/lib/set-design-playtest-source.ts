import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { relative, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import {
  boundPath,
  readBoundFile,
  requireFact,
  safeRelativePath,
  sha256,
  type FileBinding,
} from "./set-design-playtest-contract.ts";

export const PLAYTEST_NATIVE_HINT_BUILDER_SOURCE =
  "scripts/lib/card-spec-ai-hint-artifact-builder.ts";

export const PLAYTEST_SOURCE_ROOTS = [
  "packages/ai",
  "packages/engine",
  "packages/shared",
  "packages/cards",
  "packages/runtime-data",
  "packages/catalog",
  "packages/decks",
  "data/ai",
  "data/scenarios",
  "data/decks",
  "data/card-assets/localized/de/cards.de.json",
  "docs/source/Corpspoiler 1.0.txt",
  "docs/source/Runnerspoiler 1.0.txt",
  "docs/source/Proteusspoiler.txt",
  "docs/source/Classicspoiler.txt",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  "scripts/run-set-design-playtest.ts",
  "scripts/lib/set-design-playtest-contract.ts",
  "scripts/lib/set-design-playtest-source.ts",
  "scripts/lib/set-design-playtest-capture.ts",
  PLAYTEST_NATIVE_HINT_BUILDER_SOURCE,
  "scripts/lib/set-design-playtest-quality.test.ts",
  "scripts/ai-selfplay-evidence-registry.mjs",
  "scripts/netgrid-work.mjs",
  "scripts/lib/ai-selfplay-evidence-registry.mjs",
  "scripts/lib/write-json-document.mjs",
];
export type SourceManifest = {
  schemaVersion: "netgrid.set-design-playtest-source.v1";
  commit: string;
  nodeVersion: string;
  roots: string[];
  extraFiles: string[];
  files: Array<FileBinding & { bytes: number }>;
  archive: { file: "source-snapshot.tar.gz"; sha256: string; bytes: number };
  provenance: "complete-bound-source-bytes-including-dirty-and-untracked-overlay";
};
export function git(repository: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd: repository,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  }).trim();
}
function inventory(
  repository: string,
  roots: string[],
  extras: string[],
): string[] {
  const files = git(repository, [
    "ls-files",
    "-c",
    "-o",
    "--exclude-standard",
    "--",
    ...roots,
  ])
    .split(/\r?\n/)
    .filter(Boolean);
  return [...new Set([...files, ...extras])].sort().map((path) => {
    safeRelativePath(path);
    requireFact(
      !/(^|\/)(?:\.git|node_modules|\.env(?:\.[^/]*)?|secrets?)(\/|$)|\.(?:sqlite(?:-wal|-shm)?|db|pem|key)$/i.test(
        path,
      ),
      "SOURCE_PRIVATE_PATH",
      path,
    );
    requireFact(
      lstatSync(resolve(repository, path)).isFile(),
      "SOURCE_NOT_REGULAR_FILE",
      path,
    );
    boundPath(repository, path);
    return path;
  });
}

function tarHeader(path: string, size: number): Buffer {
  const header = Buffer.alloc(512);
  let name = path,
    prefix = "";
  if (Buffer.byteLength(name) > 100) {
    const split = path.lastIndexOf("/");
    prefix = path.slice(0, split);
    name = path.slice(split + 1);
  }
  requireFact(
    Buffer.byteLength(name) <= 100 && Buffer.byteLength(prefix) <= 155,
    "SOURCE_PATH_TOO_LONG",
    path,
  );
  header.write(name, 0, 100, "utf8");
  const octal = (value: number, offset: number, length: number) => {
    const digits = value.toString(8).padStart(length - 1, "0");
    requireFact(digits.length < length, "SOURCE_FILE_TOO_LARGE", path);
    header.write(`${digits}\0`, offset, length, "ascii");
  };
  octal(0o644, 100, 8);
  octal(0, 108, 8);
  octal(0, 116, 8);
  octal(size, 124, 12);
  octal(0, 136, 12);
  header.fill(32, 148, 156);
  header[156] = 48;
  header.write("ustar\0", 257, 6, "ascii");
  header.write("00", 263, 2, "ascii");
  header.write(prefix, 345, 155, "utf8");
  const checksum = header.reduce((sum, byte) => sum + byte, 0);
  header.write(checksum.toString(8).padStart(6, "0") + "\0 ", 148, 8, "ascii");
  return header;
}

/** Reads the compressed archive itself, validates every member byte/hash and CRC. */
export async function verifySourceArchive(
  path: string,
  files: SourceManifest["files"],
): Promise<void> {
  const expected = new Map(files.map((file) => [file.path, file]));
  let buffer = Buffer.alloc(0),
    entry: SourceManifest["files"][number] | null = null;
  let remaining = 0,
    padding = 0,
    zeros = 0;
  let hash = createHash("sha256");
  const stream = createReadStream(path).pipe(createGunzip());
  for await (const chunk of stream) {
    buffer = Buffer.concat([buffer, chunk as Buffer]);
    for (;;) {
      if (entry) {
        const size = Math.min(remaining, buffer.length);
        hash.update(buffer.subarray(0, size));
        buffer = buffer.subarray(size);
        remaining -= size;
        if (remaining) break;
        requireFact(
          hash.digest("hex") === entry.sha256,
          "SNAPSHOT_HASH_MISMATCH",
          entry.path,
        );
        expected.delete(entry.path);
        entry = null;
      }
      if (padding) {
        const size = Math.min(padding, buffer.length);
        requireFact(
          buffer.subarray(0, size).every((byte) => byte === 0),
          "SNAPSHOT_INVALID",
          "nonzero padding",
        );
        buffer = buffer.subarray(size);
        padding -= size;
        if (padding) break;
      }
      if (buffer.length < 512) break;
      const header = buffer.subarray(0, 512);
      buffer = buffer.subarray(512);
      if (header.every((byte) => byte === 0)) {
        zeros += 1;
        continue;
      }
      requireFact(zeros === 0, "SNAPSHOT_INVALID", "data after terminator");
      const string = (offset: number, length: number) =>
        header
          .subarray(offset, offset + length)
          .toString("utf8")
          .replace(/\0.*$/s, "");
      const checksum = parseInt(string(148, 8).trim(), 8);
      const actual = header.reduce(
        (sum, byte, index) => sum + (index >= 148 && index < 156 ? 32 : byte),
        0,
      );
      requireFact(
        checksum === actual && header[156] === 48,
        "SNAPSHOT_INVALID",
        "tar header checksum/type",
      );
      const prefix = string(345, 155),
        name = string(0, 100),
        full = prefix ? `${prefix}/${name}` : name;
      entry = expected.get(full) ?? null;
      requireFact(entry, "SNAPSHOT_UNEXPECTED_FILE", full);
      remaining = parseInt(string(124, 12), 8);
      requireFact(remaining === entry.bytes, "SNAPSHOT_SIZE_MISMATCH", full);
      padding = (512 - (remaining % 512)) % 512;
      hash = createHash("sha256");
    }
  }
  requireFact(
    !entry &&
      !padding &&
      buffer.length === 0 &&
      zeros >= 2 &&
      expected.size === 0,
    "SNAPSHOT_INCOMPLETE",
    `missing ${expected.size} files`,
  );
}

export async function captureSourceSnapshot(
  repository: string,
  directory: string,
  extraFiles: string[] = [],
  roots = PLAYTEST_SOURCE_ROOTS,
): Promise<FileBinding> {
  mkdirSync(directory, { recursive: true });
  const target = resolve(directory, "source-snapshot.tar.gz"),
    partial = `${target}.partial`;
  const manifestPath = resolve(directory, "source-manifest.json");
  requireFact(
    !existsSync(target) && !existsSync(partial) && !existsSync(manifestPath),
    "SNAPSHOT_EXISTS",
    directory,
  );
  const commit = git(repository, ["rev-parse", "HEAD"]);
  const files = inventory(repository, roots, extraFiles).map((path) => {
    const bytes = readFileSync(boundPath(repository, path));
    return { path, sha256: sha256(bytes), bytes: bytes.length };
  });
  async function* entries() {
    for (const file of files) {
      const bytes = readBoundFile(repository, file);
      yield tarHeader(file.path, bytes.length);
      yield bytes;
      const padding = (512 - (bytes.length % 512)) % 512;
      if (padding) yield Buffer.alloc(padding);
    }
    yield Buffer.alloc(1024);
  }
  await pipeline(
    Readable.from(entries()),
    createGzip({ level: 6 }),
    createWriteStream(partial, { flags: "wx" }),
  );
  await verifySourceArchive(partial, files);
  requireFact(
    JSON.stringify(inventory(repository, roots, extraFiles)) ===
      JSON.stringify(files.map((file) => file.path)),
    "SOURCE_INVENTORY_DRIFT",
    "source files changed during capture",
  );
  for (const file of files) readBoundFile(repository, file);
  requireFact(
    git(repository, ["rev-parse", "HEAD"]) === commit,
    "SOURCE_COMMIT_DRIFT",
    "commit changed during source capture",
  );
  renameSync(partial, target);
  const archiveBytes = readFileSync(target);
  const manifest: SourceManifest = {
    schemaVersion: "netgrid.set-design-playtest-source.v1",
    commit,
    nodeVersion: process.version,
    roots,
    extraFiles,
    files,
    archive: {
      file: "source-snapshot.tar.gz",
      sha256: sha256(archiveBytes),
      bytes: archiveBytes.length,
    },
    provenance:
      "complete-bound-source-bytes-including-dirty-and-untracked-overlay",
  };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", {
    flag: "wx",
  });
  return {
    path: relative(repository, manifestPath).replaceAll("\\", "/"),
    sha256: sha256(readFileSync(manifestPath)),
  };
}

export function verifySourceManifest(
  repository: string,
  ref: FileBinding,
  requiredRuntimeFiles: readonly string[] = [],
): SourceManifest {
  const manifest: SourceManifest = JSON.parse(
    readBoundFile(repository, ref).toString("utf8"),
  );
  requireFact(
    manifest.schemaVersion === "netgrid.set-design-playtest-source.v1" &&
      /^[a-f0-9]{40}$/.test(manifest.commit) &&
      manifest.nodeVersion === process.version &&
      Array.isArray(manifest.files) &&
      manifest.files.length > 0,
    "SOURCE_MANIFEST_INVALID",
    ref.path,
  );
  // Callers declare additional executed producers explicitly; a valid subset
  // snapshot alone cannot prove that those runtime sources were included.
  for (const path of requiredRuntimeFiles) {
    safeRelativePath(path);
    requireFact(
      manifest.files.some((file) => file.path === path),
      "SOURCE_REQUIRED_RUNTIME_FILE_MISSING",
      path,
    );
  }
  requireFact(
    JSON.stringify(
      inventory(repository, manifest.roots, manifest.extraFiles),
    ) === JSON.stringify(manifest.files.map((file) => file.path)),
    "SOURCE_INVENTORY_DRIFT",
    ref.path,
  );
  for (const file of manifest.files) {
    requireFact(
      /^[a-f0-9]{64}$/.test(file.sha256) &&
        Number.isSafeInteger(file.bytes) &&
        file.bytes >= 0,
      "SOURCE_MANIFEST_INVALID",
      file.path,
    );
    requireFact(
      readBoundFile(repository, file).length === file.bytes,
      "SOURCE_SIZE_DRIFT",
      file.path,
    );
  }
  return manifest;
}
