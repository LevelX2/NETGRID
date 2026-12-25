import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import os from "node:os";
import { test } from "node:test";
import { packageCardAssets, bindingsSchema } from "./package-card-assets.mjs";
import { productionBindingsSchema } from "./lib/card-production-bindings.mjs";
import { browserDisplayAssetsSource } from "./lib/browser-display-assets.mjs";
import {
  createPublicAssetReader,
  fetchCardAssets,
} from "./fetch-card-assets.mjs";
import {
  resolveSelection,
  syncCardAssets,
  verifyCardAssets,
} from "./sync-card-assets.mjs";

const sharp = createRequire(
  new URL("../packages/card-images/package.json", import.meta.url),
)("sharp");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const basis = "a".repeat(40);
const repo = "LevelX2/NETGRID-Assets";
const api = "https://api.github.com/repos/" + repo;
const cdn = "https://release-assets.githubusercontent.com/synthetic/";
const codeRoot = path.resolve(import.meta.dirname, "..");
const put = (file, bytes) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, bytes);
};
const json = (file, value) => put(file, JSON.stringify(value, null, 2) + "\n");
const clone = (x) => JSON.parse(JSON.stringify(x));
function fixture(t) {
  const temp = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-public-fetch-test-"),
  );
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = path.join(temp, "text-only");
  mkdirSync(root);
  return {
    temp,
    root,
    store: path.join(temp, "store"),
    target: path.join(temp, "target"),
    packages: path.join(temp, "drafts"),
  };
}
async function webp(background, lossless) {
  return sharp({
    create: { width: 756, height: 1056, channels: 3, background },
  })
    .webp({ lossless })
    .toBuffer();
}
async function gameBindings(f, lossless = true) {
  const bytes = [await webp("red", lossless), await webp("blue", lossless)];
  const rows = ["de", "en", "fr"].map((language, i) => {
    const content = bytes[i ? 1 : 0],
      hash = sha(content);
    const logicalPath =
      "generated-runner-programs/alpha-" +
      language +
      "-" +
      hash.slice(0, 16) +
      ".webp";
    const sourcePath = "data/local-assets/card-images/" + logicalPath;
    put(path.join(f.root, sourcePath), content);
    return {
      catalogCardId: 1,
      printingId: "alpha",
      language,
      family: "runner-programs",
      sourcePath,
      logicalPath,
      byteSize: content.length,
      sha256: hash,
    };
  });
  return rows;
}
async function productionBindings(f) {
  const bytes = await sharp({
    create: { width: 24, height: 18, channels: 3, background: "gold" },
  })
    .png()
    .toBuffer();
  const sourcePath = "data/card-assets/runner-programs/art/a.png";
  put(path.join(f.root, sourcePath), bytes);
  return [
    {
      printingId: "alpha",
      role: "art",
      sourcePath,
      logicalPath: sourcePath,
      format: "png",
      byteSize: bytes.length,
      sha256: sha(bytes),
      width: 24,
      height: 18,
      provenance: {
        kind: "native",
        manifest: "data/card-assets/runner-programs/art/manifest.json",
      },
    },
  ];
}
async function pack(f, kind, rows, suffix) {
  return packageCardAssets({
    root: f.root,
    basis,
    tag: "draft-" + suffix,
    out: f.packages,
    kind,
    inventory: {
      schemaVersion:
        kind === "game" ? bindingsSchema : productionBindingsSchema,
      bindings: rows,
      issues: [],
    },
    readAsset: (root, binding) =>
      readFileSync(path.join(root, binding.sourcePath)),
  });
}
// Independent, minimal published-index fixture built from an actual local
// checked ZIP. The 7a preparation tool has separate tests; no remote action.
function publicFixture(draft, f, kind, suffix) {
  const tag = "assets-" + kind + "-" + suffix;
  const index = clone(draft.index);
  index.status = "release-candidate";
  index.mode = "publication";
  index.releaseTag = tag;
  index.previousIndex = null;
  const contents = new Map(),
    renamed = new Map();
  for (const [i, archive] of index.archives.entries()) {
    const name = tag + "-part-" + String(i + 1).padStart(4, "0") + ".zip";
    contents.set(name, readFileSync(path.join(f.packages, archive.name)));
    renamed.set(archive.name, name);
    archive.name = name;
    archive.repository = repo;
    archive.releaseTag = tag;
  }
  for (const source of Object.values(index.sources))
    source.archive = renamed.get(source.archive);
  const remote = { tag, kind, index, contents };
  return refreshIndex(remote);
}
function refreshIndex(remote) {
  const indexName = remote.tag + ".index.json";
  const bytes = Buffer.from(JSON.stringify(remote.index, null, 2) + "\n");
  remote.contents.set(indexName, bytes);
  remote.indexSha = sha(bytes);
  remote.indexBytes = bytes.length;
  remote.assets = [...remote.contents].map(([name, body], i) => ({
    id: i + 1,
    state: "uploaded",
    name,
    size: body.length,
    digest: "sha256:" + sha(body),
    browser_download_url:
      "https://github.com/" +
      repo +
      "/releases/download/" +
      remote.tag +
      "/" +
      name,
  }));
  return remote;
}
function responses(remote, options = {}) {
  const calls = [];
  const fetcher = async (url, opts) => {
    assert.equal(opts.credentials, "omit");
    assert.equal(opts.redirect, "manual");
    assert.equal(opts.method, "GET");
    assert.ok(
      !Object.keys(opts.headers).some((key) =>
        /authorization|cookie/i.test(key),
      ),
    );
    calls.push(url);
    if (options.denied && url === api)
      return new Response(null, { status: 403 });
    if (url === api)
      return Response.json({
        full_name: repo,
        private: false,
        visibility: "public",
        ...options.repository,
      });
    if (url === api + "/releases/tags/" + remote.tag)
      return Response.json({
        id: 17,
        tag_name: remote.tag,
        draft: false,
        immutable: true,
        published_at: "2026-01-01T10:00:00Z",
        ...options.release,
      });
    if (url === api + "/git/ref/tags/" + remote.tag)
      return Response.json({
        ref: "refs/tags/" + remote.tag,
        object: { type: "commit", sha: "b".repeat(40) },
        ...options.ref,
      });
    if (url.startsWith(api + "/releases/17/assets?per_page=100&page=")) {
      const page = Number(new URL(url).searchParams.get("page"));
      return Response.json(
        (options.assets ?? remote.assets).slice((page - 1) * 100, page * 100),
      );
    }
    const name = path.posix.basename(new URL(url).pathname);
    if (
      url.startsWith(
        "https://github.com/" + repo + "/releases/download/" + remote.tag + "/",
      )
    ) {
      return new Response(null, {
        status: 302,
        headers: { location: (options.badRedirect ?? cdn) + name },
      });
    }
    if (!url.startsWith(cdn) || !remote.contents.has(name))
      throw Error("unexpected synthetic URL");
    if (options.downloadDenied === name)
      return new Response(null, { status: 403 });
    if (options.interrupted === name) {
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(remote.contents.get(name).subarray(0, 10));
            controller.error(new Error("synthetic transfer cut"));
          },
        }),
      );
    }
    return new Response(options.bodies?.get(name) ?? remote.contents.get(name));
  };
  return { fetcher, calls };
}
function options(f, remote, transport, destination = "download-" + remote.tag) {
  return {
    root: f.root,
    store: f.store,
    target: f.target,
    downloadDir: path.join(f.temp, destination),
    kind: remote.kind,
    tag: remote.tag,
    basis,
    indexSha: remote.indexSha,
    indexBytes: remote.indexBytes,
    current: remote.index.bindings,
    fetcher: transport.fetcher,
  };
}
function removeSources(f, rows) {
  for (const row of rows) rmSync(path.join(f.root, row.sourcePath));
}
test("anonymous game-only fixed release: all measured bytes plus offline reconstruction, without image paths or production index", async (t) => {
  const f = fixture(t),
    rows = await gameBindings(f);
  const draft = await pack(f, "game", rows, "game");
  const remote = publicFixture(draft, f, "game", "first");
  removeSources(f, rows);
  const transport = responses(remote),
    request = options(f, remote, transport);
  const result = await fetchCardAssets(request);
  assert.equal(result.bindings, 3);
  assert.equal(result.hashes, 2);
  assert.equal(result.offlineVerified, true);
  assert.equal(
    result.downloadBytes,
    [...remote.contents.values()].reduce((n, b) => n + b.length, 0),
  );
  assert.deepEqual(
    result.downloads.map((a) => [a.name, a.byteSize, a.sha256]).sort(),
    [...remote.contents]
      .map(([name, bytes]) => [name, bytes.length, sha(bytes)])
      .sort(),
  );
  assert.equal(
    transport.calls.filter((url) => url.startsWith(cdn)).length,
    remote.contents.size,
  );
  assert.ok(
    transport.calls.every(
      (url) => !url.includes("production") && !url.includes("latest"),
    ),
  );
  const selection = resolveSelection({
    indexFile: result.indexFile,
    indexSha: remote.indexSha,
    basis,
    kind: "game",
    current: rows,
  });
  const count = transport.calls.length;
  assert.deepEqual((await verifyCardAssets({ ...f, selection })).errors, []);
  assert.equal(transport.calls.length, count);
  for (const row of rows)
    assert.equal(
      sha(readFileSync(path.join(result.consumer, row.logicalPath))),
      row.sha256,
    );
});
test("production is a separately requested fixed release with unchanged PNG bytes", async (t) => {
  const f = fixture(t),
    rows = await productionBindings(f);
  const remote = publicFixture(
    await pack(f, "production", rows, "production"),
    f,
    "production",
    "first",
  );
  removeSources(f, rows);
  const transport = responses(remote);
  const result = await fetchCardAssets(options(f, remote, transport));
  assert.equal(result.bindings, 1);
  assert.equal(
    sha(readFileSync(path.join(result.consumer, rows[0].logicalPath))),
    rows[0].sha256,
  );
  assert.ok(transport.calls.every((url) => !url.includes("assets-game-")));
});
test("reject remote metadata and transfer failures; an already verified selection survives", async (t) => {
  const f = fixture(t),
    rows = await gameBindings(f),
    draft = await pack(f, "game", rows, "negative");
  removeSources(f, rows);
  const previous = publicFixture(draft, f, "game", "previous");
  const old = await fetchCardAssets(options(f, previous, responses(previous)));
  const oldSelection = resolveSelection({
    indexFile: old.indexFile,
    indexSha: previous.indexSha,
    basis,
    kind: "game",
    current: rows,
  });
  const remote = publicFixture(draft, f, "game", "next"),
    arch = remote.index.archives[0].name,
    indexName = remote.tag + ".index.json";
  const a = remote.assets.find((x) => x.name === arch);
  const damaged = Buffer.from(remote.contents.get(arch));
  damaged[0] ^= 1;
  const variants = [
    ["denied", { denied: true }, /anonymous_http:repository:403/],
    ["download-denied", { downloadDenied: arch }, /anonymous_download_http/],
    [
      "not-published",
      { release: { published_at: null } },
      /published_immutable_release_required/,
    ],
    [
      "wrong-tag",
      { release: { tag_name: "assets-game-other" } },
      /published_immutable_release_required/,
    ],
    [
      "wrong-ref",
      { ref: { ref: "refs/tags/assets-game-other" } },
      /fixed_tag_ref/,
    ],
    [
      "extra-paginated",
      {
        assets: [
          ...remote.assets,
          ...Array.from({ length: 100 }, (_, i) => ({
            ...a,
            id: 100 + i,
            name: "extra-" + i + ".zip",
          })),
        ],
      },
      /release_asset_list_mismatch/,
    ],
    [
      "private",
      { repository: { private: true, visibility: "private" } },
      /public_repository_required/,
    ],
    [
      "draft",
      { release: { draft: true } },
      /published_immutable_release_required/,
    ],
    [
      "mutable",
      { release: { immutable: false } },
      /published_immutable_release_required/,
    ],
    [
      "missing",
      { assets: remote.assets.filter((x) => x.name !== arch) },
      /release_asset_list_mismatch/,
    ],
    [
      "extra",
      { assets: [...remote.assets, { ...a, id: 99, name: "extra.zip" }] },
      /release_asset_list_mismatch/,
    ],
    [
      "duplicate-name",
      { assets: [...remote.assets, { ...a, id: 99 }] },
      /duplicate_or_invalid_asset/,
    ],
    [
      "duplicate-id",
      { assets: [...remote.assets, { ...a, name: "extra.zip" }] },
      /duplicate_or_invalid_asset/,
    ],
    [
      "traversal",
      { assets: [...remote.assets, { ...a, id: 99, name: "../escape.zip" }] },
      /duplicate_or_invalid_asset/,
    ],
    [
      "size-claim",
      {
        assets: remote.assets.map((x) =>
          x.name === arch ? { ...x, size: x.size + 1 } : x,
        ),
      },
      /asset_metadata/,
    ],
    [
      "digest-claim",
      {
        assets: remote.assets.map((x) =>
          x.name === arch ? { ...x, digest: "sha256:" + "0".repeat(64) } : x,
        ),
      },
      /asset_metadata/,
    ],
    ["wrong-bytes", { bodies: new Map([[arch, damaged]]) }, /asset_digest/],
    [
      "short",
      { bodies: new Map([[arch, damaged.subarray(0, damaged.length - 1)]]) },
      /asset_size/,
    ],
    ["interrupted", { interrupted: arch }, /transfer_interrupted/],
    [
      "redirect",
      { badRedirect: "https://unrelated.invalid/" },
      /asset_redirect/,
    ],
    [
      "index",
      { bodies: new Map([[indexName, Buffer.alloc(remote.indexBytes)]]) },
      /asset_digest/,
    ],
  ];
  for (const [name, injection, expected] of variants) {
    const request = options(
      f,
      remote,
      responses(remote, injection),
      "failed-" + name,
    );
    await assert.rejects(fetchCardAssets(request), expected, name);
    assert.ok(!existsSync(request.downloadDir), name);
    assert.ok(!existsSync(path.join(f.target, "game", remote.indexSha)), name);
    assert.ok(
      !readdirSync(f.temp).some((x) => x.startsWith(".asset-public-download-")),
      name,
    );
    assert.deepEqual(
      (await verifyCardAssets({ ...f, selection: oldSelection })).errors,
      [],
      name,
    );
  }
  const evil = publicFixture(draft, f, "game", "badpath");
  evil.index.archives[0].name = "../escape.zip";
  refreshIndex(evil);
  await assert.rejects(
    fetchCardAssets(options(f, evil, responses(evil))),
    /archive_metadata/,
  );
  const malformed = publicFixture(draft, f, "game", "badzip"),
    first = malformed.index.archives[0];
  const changed = Buffer.concat([
    malformed.contents.get(first.name),
    Buffer.from("extra"),
  ]);
  malformed.contents.set(first.name, changed);
  first.sha256 = sha(changed);
  first.byteSize = changed.length;
  refreshIndex(malformed);
  await assert.rejects(
    fetchCardAssets(options(f, malformed, responses(malformed))),
    /card_asset_zip_invalid/,
  );
  // Build a fully valid larger archive containing an entire second printing,
  // then remove only its declaration. The remaining printing stays complete.
  const primary = await gameBindings(f);
  const extraBytes = await webp("green", true),
    undeclared = sha(extraBytes);
  const extraRows = primary.map((row) => {
    const logicalPath =
      "generated-runner-programs/beta-" +
      row.language +
      "-" +
      undeclared.slice(0, 16) +
      ".webp";
    const sourcePath = "data/local-assets/card-images/" + logicalPath;
    put(path.join(f.root, sourcePath), extraBytes);
    return {
      ...row,
      catalogCardId: 2,
      printingId: "beta",
      logicalPath,
      sourcePath,
      sha256: undeclared,
      byteSize: extraBytes.length,
    };
  });
  const larger = await pack(
    f,
    "game",
    [...primary, ...extraRows],
    "extra-entry",
  );
  removeSources(f, [...primary, ...extraRows]);
  const hiddenExtra = publicFixture(larger, f, "game", "undeclared-zip-entry");
  hiddenExtra.index.archives[0].containedHashes =
    hiddenExtra.index.archives[0].containedHashes.filter(
      (hash) => hash !== undeclared,
    );
  hiddenExtra.index.bindings = hiddenExtra.index.bindings.filter(
    (binding) => binding.sha256 !== undeclared,
  );
  delete hiddenExtra.index.sources[undeclared];
  refreshIndex(hiddenExtra);
  // Archive bytes and whole archive SHA remain valid, yet the declared
  // content list omits a real extra image entry. The ZIP verifier must fail.
  await assert.rejects(
    fetchCardAssets(options(f, hiddenExtra, responses(hiddenExtra))),
    /card_asset_zip_invalid/,
  );
  assert.deepEqual(
    (await verifyCardAssets({ ...f, selection: oldSelection })).errors,
    [],
  );
});

test("candidate synchronization independently rejects lossy WebP even with a fully populated draft store", async (t) => {
  const f = fixture(t),
    rows = await gameBindings(f, false);
  const draft = await pack(f, "game", rows, "old-lossy-draft");
  const old = resolveSelection({
    indexFile: draft.indexFile,
    indexSha: sha(readFileSync(draft.indexFile)),
    basis,
    kind: "game",
    current: rows,
  });
  await syncCardAssets({ ...f, selection: old });
  assert.deepEqual(
    (await verifyCardAssets({ ...f, selection: old })).errors,
    [],
  );
  const candidate = publicFixture(draft, f, "game", "must-be-lossless");
  const packages = path.join(f.temp, "candidate");
  for (const [file, bytes] of candidate.contents)
    put(path.join(packages, file), bytes);
  const selection = resolveSelection({
    indexFile: path.join(packages, candidate.tag + ".index.json"),
    indexSha: candidate.indexSha,
    basis,
    kind: "game",
    current: rows,
  });
  await assert.rejects(
    syncCardAssets({ ...f, packages, selection }),
    /card_asset_publication_webp_lossless/,
  );
  assert.ok(!existsSync(path.join(f.target, "game", candidate.indexSha)));
  assert.deepEqual(
    (await verifyCardAssets({ ...f, selection: old })).errors,
    [],
  );
  await assert.rejects(
    fetchCardAssets(options(f, candidate, responses(candidate))),
    /card_asset_publication_webp_lossless/,
  );
});

function gameManifestFixture(f, rows) {
  const faces = Object.fromEntries(
    rows.map((b) => [
      b.language,
      { file: b.logicalPath, sha256: b.sha256, byteSize: b.byteSize },
    ]),
  );
  const family = {
    schemaVersion: "generated-card-images-v1",
    status: "complete",
    imageFormat: "full_card",
    assetDirectory: "generated-runner-programs",
    cards: [
      {
        cardId: 1,
        printingId: "alpha",
        sourceSetId: "classic",
        title: { de: "Alpha", en: "Alpha", fr: "Alfa" },
        ...faces,
      },
    ],
  };
  const localized = { cards: [] };
  json(path.join(f.root, "package.json"), { type: "module" });
  json(path.join(f.root, "scripts/card-image-manifests.json"), {
    families: [
      {
        id: "runner-programs",
        exportName: "runnerProgramCardImageData",
        schemaVersion: family.schemaVersion,
        cardCount: 1,
        languages: ["de", "en", "fr"],
      },
    ],
    systemIdentities: [],
  });
  json(
    path.join(f.root, "data/card-assets/runner-programs/cards.images.json"),
    family,
  );
  json(
    path.join(f.root, "data/card-assets/localized/de/cards.de.json"),
    localized,
  );
  json(path.join(f.root, "scripts/release-product-boundary.json"), {
    classifications: [
      {
        id: "product_optional",
        paths: [
          "data/card-assets/runner-programs/cards.images.json",
          ...rows.map((b) => b.sourcePath),
        ],
      },
    ],
  });
  put(
    path.join(f.root, "data/card-assets/browser-display-assets.json"),
    browserDisplayAssetsSource({
      localizedDeCardSkinData: localized,
      fullCardImageCollections: [
        { assetDirectory: family.assetDirectory, data: family },
      ],
      systemIdentities: [],
    }),
  );
  put(
    path.join(f.root, "packages/catalog/src/index.ts"),
    'export const createRuntimeCardsById=()=>({1:{catalogCardId:1,printingId:"alpha",setId:"classic",type:"program"}});\n',
  );
}
test("real CLI entry point uses synthetic anonymous transport and only the independent current text inventory", async (t) => {
  const f = fixture(t),
    rows = await gameBindings(f);
  gameManifestFixture(f, rows);
  const remote = publicFixture(
    await pack(f, "game", rows, "cli"),
    f,
    "game",
    "cli",
  );
  removeSources(f, rows);
  const preload = path.join(f.temp, "anonymous-fixture.mjs");
  const metadata = {
    [api]: { full_name: repo, private: false, visibility: "public" },
    [api + "/releases/tags/" + remote.tag]: {
      id: 17,
      tag_name: remote.tag,
      draft: false,
      immutable: true,
      published_at: "2026-01-01T10:00:00Z",
    },
    [api + "/git/ref/tags/" + remote.tag]: {
      ref: "refs/tags/" + remote.tag,
      object: { type: "commit", sha: "b".repeat(40) },
    },
    [api + "/releases/17/assets?per_page=100&page=1"]: remote.assets,
  };
  const assets = Object.fromEntries(
    remote.assets.map((a) => [
      a.browser_download_url,
      remote.contents.get(a.name).toString("base64"),
    ]),
  );
  put(
    preload,
    `const metadata=${JSON.stringify(metadata)},assets=${JSON.stringify(assets)}; globalThis.fetch=async(url,opts)=>{if(opts.credentials!=="omit"||Object.keys(opts.headers).some(k=>/authorization|cookie/i.test(k)))throw Error("authenticated");if(Object.hasOwn(metadata,url))return Response.json(metadata[url]);if(Object.hasOwn(assets,url))return new Response(Buffer.from(assets[url],"base64"));throw Error("unexpected URL");};\n`,
  );
  const destination = path.join(f.temp, "fresh-download");
  const result = JSON.parse(
    execFileSync(
      process.execPath,
      [
        "--import",
        pathToFileURL(preload).href,
        path.join(codeRoot, "scripts/fetch-card-assets.mjs"),
        "--kind",
        "game",
        "--root",
        f.root,
        "--basis",
        basis,
        "--tag",
        remote.tag,
        "--index-sha256",
        remote.indexSha,
        "--index-bytes",
        String(remote.indexBytes),
        "--download-dir",
        destination,
        "--store",
        f.store,
        "--target",
        f.target,
      ],
      { cwd: codeRoot, encoding: "utf8" },
    ),
  );
  assert.equal(result.offlineVerified, true);
  assert.equal(result.bindings, 3);
  const check = JSON.parse(
    execFileSync(
      process.execPath,
      [
        path.join(codeRoot, "scripts/sync-card-assets.mjs"),
        "verify",
        "--kind",
        "game",
        "--root",
        f.root,
        "--basis",
        basis,
        "--index",
        result.indexFile,
        "--index-sha256",
        remote.indexSha,
        "--store",
        f.store,
        "--target",
        f.target,
      ],
      { cwd: codeRoot, encoding: "utf8" },
    ),
  );
  assert.deepEqual(check.errors, []);
});

// The real CI job had repository HTTP403 without any safe header evidence.
// Never treat that status alone as a quota diagnosis or retry anonymously.
test("anonymous metadata HTTP failures report safe quota headers and exact request count without retry or credentials", async () => {
  for (const { status, remaining, retry, afterRepo } of [
    { status: 403, remaining: "0", retry: "120", afterRepo: false },
    { status: 403, remaining: "12", retry: "private-token", afterRepo: true },
    { status: 429, remaining: undefined, retry: undefined, afterRepo: false },
  ]) {
    const calls = [];
    let cancelled = false;
    const headers = {
      "x-ratelimit-limit": "60",
      "x-ratelimit-reset": "1798218013",
      "x-ratelimit-used": "invalid-private-token",
      "x-ratelimit-resource": "core",
      ...(remaining === undefined
        ? {}
        : { "x-ratelimit-remaining": remaining }),
      ...(retry === undefined ? {} : { "retry-after": retry }),
      "x-unrelated-secret": "private-token",
    };
    const reader = createPublicAssetReader(async (url, opts) => {
      calls.push(url);
      assert.equal(opts.credentials, "omit");
      assert.equal(opts.redirect, "manual");
      assert.equal(opts.method, "GET");
      assert.ok(
        !Object.keys(opts.headers).some((key) =>
          /authorization|cookie/i.test(key),
        ),
      );
      if (afterRepo && calls.length === 1)
        return Response.json({
          full_name: repo,
          private: false,
          visibility: "public",
        });
      return new Response(
        new ReadableStream({
          cancel() {
            cancelled = true;
          },
        }),
        { status, headers },
      );
    });
    const label = afterRepo ? "release" : "repository";
    const count = afterRepo ? 2 : 1;
    await assert.rejects(
      reader.getRelease("assets-game-fixture", "game"),
      (error) => {
        assert.match(
          error.message,
          new RegExp(
            `anonymous_http:${label}:${status} metadata_requests=${count}(?: |$)`,
          ),
        );
        assert.match(error.message, /x-ratelimit-limit=60(?: |$)/);
        assert.match(error.message, /x-ratelimit-reset=1798218013(?: |$)/);
        assert.match(error.message, /x-ratelimit-resource=core(?: |$)/);
        if (remaining !== undefined)
          assert.match(
            error.message,
            new RegExp(`x-ratelimit-remaining=${remaining}(?: |$)`),
          );
        else assert.doesNotMatch(error.message, /x-ratelimit-remaining=/);
        if (retry === "120")
          assert.match(error.message, /retry-after=120(?: |$)/);
        else assert.doesNotMatch(error.message, /retry-after=/);
        assert.doesNotMatch(
          error.message,
          /private-token|rate_limit_exceeded|authorization|cookie/,
        );
        return true;
      },
    );
    assert.deepEqual(
      calls,
      afterRepo ? [api, api + "/releases/tags/assets-game-fixture"] : [api],
    );
    assert.equal(cancelled, true);
  }
});
