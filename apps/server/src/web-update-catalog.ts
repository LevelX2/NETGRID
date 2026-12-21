import {
  mkdtemp,
  readFile,
  rename,
  rm,
  statfs,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import {
  type ManifestChannel,
  type UpdateManifest,
  type UpdatePackage,
  UPDATE_MANIFEST_MAX_BYTES,
  verifyUpdateManifest,
} from "../../../scripts/release/update-trust.mjs";
import {
  artifactEntry,
  collect,
  NetgridGitHub,
  writeUpdateFile,
} from "./web-update-github";

export type CatalogStatus = "unchecked" | "ready" | "failed";
type ReleaseRow = {
  id: string;
  version: string;
  build: number;
  commit: string;
  publishedAt: number;
  notes: string;
  compatible: boolean;
  reason?: string;
};
type Item = {
  row: ReleaseRow;
  manifest: UpdateManifest;
  pkg: UpdatePackage;
  manifestBytes: Buffer;
  signatureBytes: Buffer;
  source: string;
  artifact: boolean;
};
export type CatalogReply = {
  channel: ManifestChannel;
  checkedAt: number | null;
  status: CatalogStatus;
  reason?: string;
  releases: ReleaseRow[];
};
type Snapshot = { reply: CatalogReply; entries: Map<string, Item> };
const ttl = 6 * 60 * 60 * 1000;
const metaFiles = {
  "update-manifest.json": UPDATE_MANIFEST_MAX_BYTES,
  "update-manifest.sig": 64,
};
const records = (v: unknown): Record<string, unknown>[] => {
  if (!Array.isArray(v)) throw Error("update_source_failed");
  return v.filter(
    (x): x is Record<string, unknown> =>
      !!x && typeof x === "object" && !Array.isArray(x),
  );
};
const fields = (doc: unknown, key: string) =>
  records(
    doc && typeof doc === "object"
      ? (doc as Record<string, unknown>)[key]
      : null,
  );
const id = (v: unknown) =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? String(v) : null;
const date = (v: unknown) =>
  typeof v === "string" && Number.isFinite(Date.parse(v)) ? Date.parse(v) : 0;
const githubFailure = new Set([
  "update_source_unavailable",
  "update_source_forbidden",
  "update_source_failed",
  "unsafe_update_redirect",
]);
const why = (error: unknown) =>
  error instanceof Error && githubFailure.has(error.message)
    ? error.message
    : "update_source_failed";
export function updateCatalogChannel(channel: unknown): ManifestChannel {
  if (channel === "stable" || channel === "beta" || channel === "development")
    return channel;
  throw Error("update_channel_invalid");
}

export class WebUpdateCatalog {
  private readonly cache = new Map<ManifestChannel, Snapshot>();
  private readonly pending = new Map<ManifestChannel, Promise<CatalogReply>>();
  private readonly api: NetgridGitHub;
  constructor(
    private readonly options: {
      publicKey: () => Promise<Buffer>;
      token?: string | undefined;
      incoming: string;
      glibc: boolean;
      installedBuild?: number;
      now?: () => number;
      get?: typeof fetch;
    },
  ) {
    this.api = new NetgridGitHub(options.token, options.get);
  }
  private now() {
    return this.options.now?.() ?? Date.now();
  }
  status(channel: ManifestChannel): CatalogReply {
    const current = this.cache.get(channel)?.reply;
    return (
      current ?? { channel, status: "unchecked", checkedAt: null, releases: [] }
    );
  }
  refresh(channel: ManifestChannel, force = false): Promise<CatalogReply> {
    const current = this.status(channel);
    if (
      !force &&
      current.checkedAt !== null &&
      this.now() - current.checkedAt < ttl
    )
      return Promise.resolve(current);
    const pending = this.pending.get(channel);
    if (pending) return pending;
    const run = this.rebuild(channel).finally(() =>
      this.pending.delete(channel),
    );
    this.pending.set(channel, run);
    return run;
  }
  private async rebuild(channel: ManifestChannel): Promise<CatalogReply> {
    let checkedAt = this.now();
    const entries = new Map<string, Item>();
    let reason: string | undefined;
    let key: Buffer | undefined;
    try {
      key = await this.options.publicKey();
    } catch {
      reason = "update_not_configured";
    }
    if (key) {
      try {
        const batch =
          channel === "development"
            ? await this.development(key)
            : await this.releases(channel, key);
        for (const item of batch) entries.set(item.row.id, item);
        if (!entries.size) reason = "update_no_verified_packages";
      } catch (error) {
        reason = why(error);
      }
    }
    checkedAt = this.now();
    const rows = [...entries.values()]
      .map(({ row }) => row)
      .sort((a, b) => b.build - a.build || b.publishedAt - a.publishedAt);
    const reply: CatalogReply = {
      channel,
      checkedAt,
      releases: rows,
      status: reason ? "failed" : "ready",
      ...(reason ? { reason } : {}),
    };
    this.cache.set(channel, { reply, entries });
    return reply;
  }
  private item(
    channel: ManifestChannel,
    key: Buffer,
    manifestBytes: Buffer,
    signatureBytes: Buffer,
    binding: {
      publishedAt: number;
      source: Map<string, string>;
      artifact: boolean;
      commit?: string;
    },
  ): Item {
    const m = verifyUpdateManifest({
      manifestBytes,
      signatureBytes,
      publicKeyPem: key,
      allowedChannel: channel,
    });
    if (binding.commit && binding.commit !== m.commit)
      throw Error("update_source_mismatch");
    for (const pkg of m.packages)
      if (!binding.source.has(binding.artifact ? pkg.id : pkg.filename))
        throw Error("update_incomplete");
    const pkg = m.packages.find((p) => p.id === "linux-x64-tar.gz")!;
    const older = (this.options.installedBuild ?? 0) >= m.build;
    const row: ReleaseRow = {
      id: [m.channel, m.commit, pkg.sha256].join(":"),
      version: m.version,
      build: m.build,
      commit: m.commit,
      publishedAt: binding.publishedAt || Date.parse(m.createdAt),
      notes: m.changes,
      compatible: this.options.glibc && !older,
      ...(!this.options.glibc
        ? { reason: "update_platform_incompatible" }
        : older
          ? { reason: "update_not_newer" }
          : {}),
    };
    return {
      row,
      manifest: m,
      pkg,
      manifestBytes,
      signatureBytes,
      artifact: binding.artifact,
      source: binding.source.get(binding.artifact ? pkg.id : pkg.filename)!,
    };
  }
  private async tagCommit(value: unknown) {
    if (typeof value !== "string" || !/^v1\.0\.[1-9]\d{0,14}$/.test(value))
      return null;
    let doc: unknown = await this.api.json("git/ref/tags/" + value);
    for (let i = 0; i < 3; i++) {
      const o = (doc as { object?: { sha?: unknown; type?: unknown } } | null)
        ?.object;
      if (typeof o?.sha !== "string" || !/^[0-9a-f]{40}$/.test(o.sha))
        return null;
      if (o.type === "commit") return o.sha;
      if (o.type !== "tag") return null;
      doc = await this.api.json("git/tags/" + o.sha);
    }
    return null;
  }
  private async releases(channel: "stable" | "beta", key: Buffer) {
    const candidates = records(
      await this.api.json("releases?per_page=16"),
    ).filter(
      (r) =>
        r.draft === false &&
        !!date(r.published_at) &&
        (r.prerelease === false ||
          (channel === "beta" && r.prerelease === true)),
    );
    const verified: Item[] = [];
    for (const r of candidates) {
      if (!Array.isArray(r.assets)) continue;
      const assets = records(r.assets);
      const source = new Map<string, string>();
      for (const a of assets) {
        const number = id(a.id);
        if (
          typeof a.name === "string" &&
          number &&
          a.state === "uploaded" &&
          !source.has(a.name)
        )
          source.set(a.name, "releases/assets/" + number);
      }
      const manifestFile = source.get("update-manifest.json");
      const signatureFile = source.get("update-manifest.sig");
      if (!manifestFile || !signatureFile) continue;
      try {
        const commit = await this.tagCommit(r.tag_name);
        if (!commit) continue;
        const [manifest, signature] = await Promise.all([
          this.api
            .download(manifestFile)
            .then((s) => collect(s, UPDATE_MANIFEST_MAX_BYTES)),
          this.api.download(signatureFile).then((s) => collect(s, 64)),
        ]);
        const item = this.item(
          r.prerelease === true ? "beta" : "stable",
          key,
          manifest,
          signature,
          {
            source,
            artifact: false,
            publishedAt: date(r.published_at),
            commit,
          },
        );
        if (
          r.tag_name !== "v" + item.manifest.version ||
          item.manifest.version !== "1.0." + item.manifest.build ||
          item.manifest.packages.some(
            (pkg) =>
              !assets.some(
                (a) =>
                  a.name === pkg.filename &&
                  a.size === pkg.size &&
                  a.state === "uploaded",
              ),
          )
        )
          continue;
        verified.push(item);
      } catch (error) {
        if (error instanceof Error && githubFailure.has(error.message))
          throw error;
      }
    }
    return verified;
  }
  private async development(key: Buffer) {
    const runs = fields(
      await this.api.json(
        "actions/workflows/ci.yml/runs?branch=main&status=success&per_page=8",
      ),
      "workflow_runs",
    );
    const verified: Item[] = [];
    for (const r of runs) {
      const runId = id(r.id);
      if (
        !runId ||
        r.status !== "completed" ||
        r.conclusion !== "success" ||
        (r.event !== "workflow_dispatch" && r.event !== "push") ||
        (r.path !== ".github/workflows/ci.yml" &&
          r.path !== ".github/workflows/ci.yml@main") ||
        r.head_branch !== "main" ||
        typeof r.head_sha !== "string" ||
        !/^[0-9a-f]{40}$/.test(r.head_sha) ||
        (r.head_repository as { full_name?: unknown } | null)?.full_name !==
          "LevelX2/NETGRID"
      )
        continue;
      const artifacts = fields(
        await this.api.json("actions/runs/" + runId + "/artifacts?per_page=60"),
        "artifacts",
      ).filter((a) => a.expired === false && date(a.expires_at) > this.now());
      const source = new Map<string, string>();
      for (const a of artifacts) {
        const aid = id(a.id);
        if (
          aid &&
          typeof a.name === "string" &&
          a.name.startsWith("netgrid-update-")
        )
          source.set(
            a.name.slice("netgrid-update-".length),
            "actions/artifacts/" + aid + "/zip",
          );
      }
      const metadata = source.get("development");
      if (!metadata) continue;
      const folder = await mkdtemp(join(this.options.incoming, ".metadata-"));
      try {
        const zip = join(folder, "metadata.zip");
        await writeUpdateFile(
          await this.api.download(metadata),
          zip,
          UPDATE_MANIFEST_MAX_BYTES * 2,
        );
        const load = async (name: keyof typeof metaFiles) => {
          const entry = artifactEntry(zip, name, metaFiles);
          try {
            const bytes = await collect(entry.stream, metaFiles[name]);
            await entry.disposition;
            return bytes;
          } finally {
            entry.stop();
          }
        };
        const [manifest, signature] = await Promise.all([
          load("update-manifest.json"),
          load("update-manifest.sig"),
        ]);
        verified.push(
          this.item("development", key, manifest, signature, {
            source,
            artifact: true,
            publishedAt: date(r.created_at),
            commit: r.head_sha,
          }),
        );
      } catch (error) {
        if (error instanceof Error && githubFailure.has(error.message))
          throw error;
      } finally {
        await rm(folder, { recursive: true, force: true });
      }
    }
    return verified;
  }
  resolve(channel: ManifestChannel, packageId: string): Item {
    const snapshot = this.cache.get(channel);
    const item = snapshot?.entries.get(packageId);
    if (
      !snapshot ||
      !item ||
      !item.row.compatible ||
      snapshot.reply.checkedAt === null ||
      this.now() - snapshot.reply.checkedAt >= ttl
    )
      throw Error("update_package_stale");
    return item;
  }
  async readPreparationStatus(): Promise<unknown> {
    try {
      const file = await readFile(
        join(this.options.incoming, "download-status.json"),
      );
      if (file.byteLength > 4096) return;
      return JSON.parse(file.toString("utf8"));
    } catch {
      return undefined;
    }
  }
  async storePreparationStatus(value: object) {
    const folder = await mkdtemp(join(this.options.incoming, ".status-"));
    try {
      const file = join(folder, "status.json");
      await writeFile(file, JSON.stringify(value), { mode: 0o600, flag: "wx" });
      await rename(file, join(this.options.incoming, "download-status.json"));
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }
  async prepare(item: Item, progress: (bytes: number) => void) {
    const fs = await statfs(this.options.incoming, { bigint: true });
    const free = fs.bavail * fs.bsize;
    const bound =
      item.pkg.size + Math.max(16 * 1024 ** 2, Math.ceil(item.pkg.size / 25));
    if (
      free <
      BigInt((item.artifact ? bound : 0) + item.pkg.size + 64 * 1024 ** 2)
    )
      throw Error("update_no_space");
    const folder = await mkdtemp(join(this.options.incoming, ".download-"));
    const file = join(folder, "package.tar.gz");
    try {
      const response = await this.api.download(item.source);
      if (!item.artifact)
        await writeUpdateFile(
          response,
          file,
          item.pkg.size,
          item.pkg,
          progress,
        );
      else {
        const zip = join(folder, "artifact.zip");
        await writeUpdateFile(response, zip, bound);
        const entry = artifactEntry(zip, item.pkg.filename, {
          [item.pkg.filename]: item.pkg.size,
        });
        try {
          await Promise.all([
            writeUpdateFile(
              entry.stream,
              file,
              item.pkg.size,
              item.pkg,
              progress,
            ),
            entry.disposition,
          ]);
        } finally {
          entry.stop();
        }
        await rm(zip, { force: true });
      }
      await writeFile(
        join(folder, "update-manifest.json"),
        item.manifestBytes,
        { mode: 0o600, flag: "wx" },
      );
      await writeFile(
        join(folder, "update-manifest.sig"),
        item.signatureBytes,
        { mode: 0o600, flag: "wx" },
      );
      const destination = join(this.options.incoming, item.pkg.sha256);
      try {
        await rename(folder, destination);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "EEXIST" && code !== "ENOTEMPTY") throw error;
        // Never overwrite an existing spool: the privileged stage verifies its
        // exact signed identity and content again before accepting it.
        await rm(folder, { recursive: true, force: true });
      }
      return destination;
    } catch (error) {
      await rm(folder, { recursive: true, force: true });
      throw error;
    }
  }
}

export function productionUpdateCatalog(
  incoming: string,
  installedBuild: string | null,
) {
  const linuxGlibc =
    process.platform === "linux" &&
    process.arch === "x64" &&
    Boolean(
      (
        process.report.getReport() as {
          header?: { glibcVersionRuntime?: string };
        }
      ).header?.glibcVersionRuntime,
    ) &&
    Number(process.versions.node.split(".")[0]) === 24;
  return new WebUpdateCatalog({
    publicKey: () =>
      readFile(
        process.env.NETGRID_UPDATE_PUBLIC_KEY_FILE ??
          "/etc/netgrid/update-public-key.pem",
      ),
    token: process.env.NETGRID_UPDATE_GITHUB_TOKEN,
    incoming,
    glibc: linuxGlibc,
    ...(installedBuild ? { installedBuild: Number(installedBuild) } : {}),
  });
}
