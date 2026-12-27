import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import {
  packageCardAssets,
  bindingsSchema,
  verifyPackageIndex,
} from "./package-card-assets.mjs";
import { productionBindingsSchema } from "./lib/card-production-bindings.mjs";
import { prepareCardAssetPublication } from "./prepare-card-asset-publication.mjs";
import { deliverCardAssets } from "./card-asset-delivery.mjs";
import {
  createPublicAssetReader,
  fetchCardAssets,
} from "./fetch-card-assets.mjs";
import { actionsMetadataFetch } from "./ci-asset-metadata.mjs";
import { resolveSelection, verifyCardAssets } from "./sync-card-assets.mjs";
import {
  readCardAssetWorkspace,
  writeCardAssetWorkspaceConfig,
  workspaceConfigPath,
} from "./lib/card-asset-workspace.mjs";
import {
  deliverySelectionPath,
  deliverySelectionSchema,
  validateDeliverySelection,
} from "./lib/card-asset-delivery-selection.mjs";

const sharp = createRequire(
  new URL("../packages/card-images/package.json", import.meta.url),
)("sharp");
const hash = (b) => createHash("sha256").update(b).digest("hex");
const repo = "LevelX2/NETGRID-Assets",
  base = "a".repeat(40),
  next = "b".repeat(40);
const api = "https://api.github.com/repos/" + repo,
  binary = "https://github.com/" + repo + "/releases/download/";
const copy = (v) => JSON.parse(JSON.stringify(v));
const put = (file, bytes) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, bytes);
};
const json = (file, v) => put(file, JSON.stringify(v));
const webp = (color) =>
  sharp({
    create: { width: 756, height: 1056, channels: 3, background: color },
  })
    .webp({ lossless: true })
    .toBuffer();
const png = (color) =>
  sharp({ create: { width: 5, height: 4, channels: 3, background: color } })
    .png()
    .toBuffer();
const colors = await Promise.all(
  ["#112233", "#224455", "#336677", "#448899", "#55aabb"].map(webp),
);
const arts = await Promise.all(["#12a456", "#f3ac22"].map(png));
function gameRow(root, id, printingId, language, bytes) {
  const sha256 = hash(bytes),
    family = language === "identity" ? "system" : "runner-programs";
  const logicalPath =
    language === "identity"
      ? "generated-identities/" + printingId + ".webp"
      : language === "de"
        ? "de/rendered/full/" + printingId + ".webp"
        : "generated-" +
          family +
          "/" +
          printingId +
          "-" +
          language +
          "-" +
          sha256.slice(0, 16) +
          ".webp";
  const sourcePath = logicalPath.startsWith("de/")
    ? "data/card-assets/localized/" + logicalPath
    : "data/local-assets/card-images/" + logicalPath;
  put(path.join(root, sourcePath), bytes);
  return {
    catalogCardId: id,
    printingId,
    language,
    family,
    sourcePath,
    logicalPath,
    byteSize: bytes.length,
    sha256,
  };
}
function gameRows(root, list, withIdentity = false, printing = "alpha") {
  return ["de", "en", "fr"]
    .map((lang, i) => gameRow(root, 1, printing, lang, list[i]))
    .concat(
      withIdentity
        ? [gameRow(root, 900, "identity_corp", "identity", colors[4])]
        : [],
    );
}
function artRow(root, image) {
  const sourcePath = "data/card-assets/runner-programs/art/alpha.png";
  put(path.join(root, sourcePath), image);
  return {
    printingId: "alpha",
    role: "art",
    sourcePath,
    logicalPath: sourcePath,
    format: "png",
    byteSize: image.length,
    sha256: hash(image),
    width: 5,
    height: 4,
    provenance: {
      kind: "native",
      manifest: "data/card-assets/runner-programs/art/manifest.json",
    },
  };
}
function fixture(t) {
  const parent = mkdtempSync(path.join(os.tmpdir(), "netgrid-asset-delivery-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = path.join(parent, "source");
  mkdirSync(root);
  const dirs = {
    game: path.join(parent, "draft-game"),
    production: path.join(parent, "draft-production"),
  };
  const remote = new Map();
  const pack = (kind, tag, rows, basis = base, previous, previousSha, limit) =>
    packageCardAssets({
      root,
      kind,
      basis,
      tag: "draft-" + tag,
      out: dirs[kind],
      previous,
      previousSha,
      ...(limit ? { limit } : {}),
      inventory: {
        schemaVersion:
          kind === "game" ? bindingsSchema : productionBindingsSchema,
        issues: [],
        bindings: rows,
      },
      readAsset: (r, b) => readFileSync(path.join(r, b.sourcePath)),
    });
  function publish(kind, tag, result, basis = result.index.basisCommit) {
    const out = path.join(parent, "published-" + tag);
    const plan = prepareCardAssetPublication({
      root,
      basis,
      out,
      [kind]: {
        releaseTag: tag,
        indexFile: result.indexFile,
        indexSha: hash(readFileSync(result.indexFile)),
        current: result.index.bindings,
      },
    });
    const rel = plan.releases[0],
      files = new Map();
    const indexFile = path.join(dirs[kind], rel.index.name);
    copyFileSync(path.join(out, rel.index.name), indexFile);
    files.set(rel.index.name, readFileSync(indexFile));
    for (const a of rel.assets) {
      const source = path.join(dirs[kind], a.sourceArchiveName),
        dest = path.join(dirs[kind], a.name);
      copyFileSync(source, dest);
      files.set(a.name, readFileSync(dest));
    }
    const index = JSON.parse(readFileSync(indexFile));
    verifyPackageIndex(index, dirs[kind]);
    remote.set(tag, { id: remote.size + 1, tag, files, index });
    return {
      plan: rel,
      index,
      indexFile,
      choice: {
        repository: repo,
        releaseTag: tag,
        indexName: rel.index.name,
        indexByteSize: rel.index.byteSize,
        indexSha256: rel.index.sha256,
        imageBasis: basis,
      },
    };
  }
  const select = (game, production) =>
    json(path.join(root, deliverySelectionPath), {
      schemaVersion: deliverySelectionSchema,
      game: game.choice,
      production: production.choice,
    });
  const paths = (name) => ({
    store: path.join(parent, name + "-store"),
    target: path.join(root, "output", name + "-consumer"),
    packages: path.join(parent, name + "-packages"),
  });
  const opts = (kind, rows, transport, name = "first") => ({
    root,
    kind,
    current: rows,
    fetcher: transport.fetcher,
    ...paths(name),
  });
  return { parent, root, dirs, remote, pack, publish, select, paths, opts };
}
function transport(remote, mutate = (url, response) => response) {
  const calls = [],
    downloads = [];
  const toJson = (value) => Response.json(value);
  async function fetcher(input, options) {
    const url = String(input);
    calls.push(url);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "manual");
    assert.ok(
      !Object.keys(options.headers).some(
        (n) => n.toLowerCase() === "authorization",
      ),
    );
    let response;
    if (url === api)
      response = toJson({
        full_name: repo,
        private: false,
        visibility: "public",
      });
    else if (url.startsWith(api + "/releases/tags/")) {
      const tag = decodeURIComponent(
          url.slice((api + "/releases/tags/").length),
        ),
        r = remote.get(tag);
      response = r
        ? toJson({
            id: r.id,
            tag_name: tag,
            draft: false,
            immutable: true,
            published_at: "2026-07-01T00:00:00Z",
          })
        : new Response("", { status: 404 });
    } else if (url.startsWith(api + "/git/ref/tags/")) {
      const tag = decodeURIComponent(
        url.slice((api + "/git/ref/tags/").length),
      );
      response = toJson({
        ref: "refs/tags/" + tag,
        object: { type: "commit", sha: "f".repeat(40) },
      });
    } else if (url.startsWith(api + "/releases/")) {
      const id = Number(url.slice((api + "/releases/").length).split("/")[0]),
        r = [...remote.values()].find((x) => x.id === id);
      response = r
        ? toJson(
            [...r.files].map(([name, bytes], i) => ({
              id: id * 1000 + i + 1,
              name,
              size: bytes.length,
              state: "uploaded",
              digest: "sha256:" + hash(bytes),
              browser_download_url: binary + r.tag + "/" + name,
            })),
          )
        : new Response("", { status: 404 });
    } else if (url.startsWith(binary)) {
      const [tag, name] = url.slice(binary.length).split("/"),
        r = remote.get(tag),
        bytes = r?.files.get(name);
      downloads.push({ tag, name });
      response = bytes
        ? new Response(bytes)
        : new Response("", { status: 404 });
    } else throw Error("unexpected simulated URL " + url);
    return mutate(url, response);
  }
  return { fetcher, calls, downloads };
}
function removeSources(root, rows) {
  for (const b of rows) rmSync(path.join(root, b.sourcePath), { force: true });
}
const choiceFile = (root) =>
  JSON.parse(readFileSync(path.join(root, deliverySelectionPath)));
async function initial(f) {
  const game = gameRows(f.root, [colors[0], colors[1], colors[2]]);
  const production = [artRow(f.root, arts[0])];
  const g = f.publish(
    "game",
    "assets-game-v1",
    await f.pack("game", "g1", game),
  );
  const p = f.publish(
    "production",
    "assets-production-v1",
    await f.pack("production", "p1", production),
  );
  f.select(g, p);
  return { game, production, g, p };
}

test("CI metadata is pinned and a denial, redirect or transport failure never retries anonymously", async () => {
  const token = "synthetic-test-value";
  let attempts = 0;
  const anonymous = async () => {
    attempts++;
    throw Error("unexpected anonymous request");
  };
  assert.throws(() => actionsMetadataFetch(""), /metadata_token_required/);
  const guarded = actionsMetadataFetch(token, anonymous);
  const options = {
    credentials: "omit",
    redirect: "manual",
    method: "GET",
    headers: { Accept: "application/vnd.github+json" },
  };
  for (const url of [
    binary + "tag/game.zip",
    api + "-other/releases",
    api + "/../else",
    api.replace("api.github.com", "example.org"),
  ])
    await assert.rejects(guarded(url, options), /metadata_request_invalid/);
  await assert.rejects(
    guarded(api, { ...options, redirect: "follow" }),
    /metadata_request_invalid/,
  );
  await assert.rejects(
    guarded(api, { ...options, method: "POST" }),
    /metadata_request_invalid/,
  );
  assert.equal(attempts, 0);
  for (const status of [302, 401, 403, 429, 0]) {
    attempts = 0;
    const metadata = actionsMetadataFetch(token, async (url, request) => {
      attempts++;
      assert.equal(url, api);
      assert.equal(request.headers.Authorization, "Bearer " + token);
      if (!status) throw Error(token);
      return new Response(token, {
        status,
        headers: {
          location: "https://example.org/",
          "x-ratelimit-remaining": "0",
          "x-untrusted": token,
        },
      });
    });
    const reader = createPublicAssetReader(anonymous, metadata);
    await assert.rejects(
      reader.getRelease("assets-game-v1", "game"),
      (error) => {
        assert.match(
          error.message,
          status
            ? new RegExp(
                "actions_http:repository:" +
                  status +
                  " metadata_requests=1 x-ratelimit-remaining=0$",
              )
            : /actions_request:repository metadata_requests=1$/,
        );
        assert.ok(!error.message.includes(token));
        return true;
      },
    );
    assert.equal(attempts, 1);
  }
});

test("8a: cold game, warm software-only, one new hash retains older immutable ZIP; mixed cold/fresh read exactly required sources", async (t) => {
  const f = fixture(t),
    first = await initial(f);
  removeSources(f.root, first.game);
  removeSources(f.root, first.production);
  const cold = transport(f.remote);
  const one = await deliverCardAssets({
    ...f.opts("game", first.game, cold),
    configureWorkspace: "web",
  });
  assert.equal(one.bindings, 3);
  assert.equal(
    one.downloadedImageBytes,
    first.g.index.archives.reduce((n, a) => n + a.byteSize, 0),
  );
  assert.ok(cold.calls.every((url) => !url.includes("assets-production-")));
  assert.equal(
    readCardAssetWorkspace({ root: f.root }).resolveGameImage(first.game[0])
      .sha256,
    first.game[0].sha256,
  );
  const stable = transport(f.remote);
  put(
    path.join(f.root, "software-only.txt"),
    "new software, identical image basis",
  );
  const warm = await deliverCardAssets(f.opts("game", first.game, stable));
  assert.equal(warm.downloadedImageBytes, 0);
  assert.equal(warm.downloadedIndexBytes, 0);
  assert.equal(stable.calls.length, 0);
  assert.equal(warm.basis, base);
  const changed = gameRows(f.root, [colors[3], colors[1], colors[2]]);
  await assert.rejects(
    f.pack("game", "missing-sha", changed, next, first.g.indexFile),
    /previous_index_sha/,
  );
  const delta = await f.pack(
    "game",
    "g2",
    changed,
    next,
    first.g.indexFile,
    first.g.choice.indexSha256,
  );
  assert.deepEqual(delta.newContentHashes, [changed[0].sha256]);
  assert.equal(delta.newArchives.length, 1);
  const g2 = f.publish("game", "assets-game-v2", delta, next);
  assert.deepEqual(
    g2.index.archives.filter((a) => a.releaseTag === "assets-game-v1"),
    first.g.index.archives,
  );
  assert.equal(g2.plan.assets.length, 1);
  assert.equal(g2.plan.reusedArchiveSources.length, 1);
  assert.equal(
    g2.plan.uploadByteSize,
    g2.choice.indexByteSize + g2.plan.assets[0].byteSize,
  );
  const previous = f.paths("first"),
    config = readFileSync(path.join(f.root, workspaceConfigPath));
  f.select(g2, first.p);
  removeSources(f.root, changed);
  const partial = transport(f.remote);
  const two = await deliverCardAssets({
    ...f.opts("game", changed, partial),
    configureWorkspace: "web",
  });
  assert.equal(two.downloadedImageBytes, g2.plan.assets[0].byteSize);
  assert.deepEqual(
    partial.downloads.map((v) => v.tag),
    ["assets-game-v2", "assets-game-v2"],
  );
  assert.equal(two.basis, next);
  assert.notDeepEqual(
    readFileSync(path.join(f.root, workspaceConfigPath)),
    config,
  );
  assert.equal(
    hash(readFileSync(path.join(one.consumer, first.game[0].logicalPath))),
    first.game[0].sha256,
  );
  const old = resolveSelection({
    indexFile: path.join(previous.packages, first.g.choice.indexName),
    indexSha: first.g.choice.indexSha256,
    basis: base,
    kind: "game",
    current: first.game,
  });
  assert.deepEqual(
    (await verifyCardAssets({ root: f.root, ...previous, selection: old }))
      .errors,
    [],
  );
  const fresh = transport(f.remote);
  const three = await deliverCardAssets(
    f.opts("game", changed, fresh, "second"),
  );
  assert.equal(
    three.downloadedImageBytes,
    g2.index.archives.reduce((n, a) => n + a.byteSize, 0),
  );
  assert.deepEqual(
    new Set(fresh.downloads.map((v) => v.tag)),
    new Set(["assets-game-v1", "assets-game-v2"]),
  );
  assert.equal(
    fresh.downloads.filter((v) => v.name === first.g.choice.indexName).length,
    0,
  );
  const explicit = transport(f.remote);
  const proof = await fetchCardAssets({
    root: f.root,
    store: path.join(f.parent, "fresh-store"),
    target: path.join(f.parent, "fresh-consumer"),
    downloadDir: path.join(f.parent, "fresh-download"),
    kind: "game",
    tag: g2.choice.releaseTag,
    basis: next,
    indexSha: g2.choice.indexSha256,
    indexBytes: g2.choice.indexByteSize,
    current: changed,
    fetcher: explicit.fetcher,
  });
  assert.equal(proof.downloads.length, 3);
  assert.ok(proof.offlineVerified);
});

test("CI revalidates the public production ZIP and fully checks a 304 cache hit", async (t) => {
  const f = fixture(t);
  const { production, p } = await initial(f);
  const archive = p.index.archives[0];
  const validator = '"production-1"';
  const packages = f.paths("ci-cache").packages;
  const zip = path.join(packages, archive.name);
  const target = "https://release-assets.githubusercontent.com/probe";
  let scenario = "cold";
  const apiCalls = [],
    downloads = [];
  const remote = transport(f.remote);
  async function fetcher(url, options) {
    const headers = new Headers(options.headers);
    assert.equal(headers.has("authorization"), false);
    assert.equal(options.redirect, "manual");
    const conditional = headers.get("if-none-match");
    if (url.endsWith(".zip") || url === target) {
      assert.equal(conditional, scenario === "cold" ? null : validator);
      if (url !== target)
        return new Response(null, {
          status: 302,
          headers: { location: target },
        });
      downloads.push(scenario);
      if (scenario === "denied") return new Response(null, { status: 403 });
      if (
        scenario === "cold" ||
        scenario === "fresh" ||
        scenario === "changed"
      ) {
        const bytes = Buffer.from(
          f.remote.get(p.choice.releaseTag).files.get(archive.name),
        );
        if (scenario === "changed") bytes[0] ^= 1;
        return new Response(bytes, { headers: { etag: validator } });
      }
      return new Response(null, {
        status: 304,
        headers: { etag: scenario === "mismatch" ? '"other"' : validator },
      });
    }
    assert.equal(conditional, null);
    apiCalls.push(url);
    const response = await remote.fetcher(url, options);
    if (scenario === "mutated" && url.includes("/releases/tags/"))
      return Response.json({ ...(await response.json()), immutable: false });
    return response;
  }
  async function run(name) {
    scenario = name;
    // Each runner starts with a fresh store and consumer. Only ZIPs and
    // validators are restored. Force a fresh index even when present.
    return deliverCardAssets({
      ...f.opts("production", production, { fetcher }, name),
      packages,
      revalidateProduction: true,
    });
  }
  const cold = await run("cold");
  assert.equal(cold.downloadedImageBytes, archive.byteSize);
  assert.equal(readFileSync(zip + ".etag", "utf8"), validator);
  apiCalls.length = 0;
  const warm = await run("warm");
  assert.equal(warm.downloadedImageBytes, 0);
  assert.equal(warm.downloadedIndexBytes, p.choice.indexByteSize);
  assert.deepEqual(warm.cachedArchives, [archive.name]);
  assert.deepEqual(warm.archiveReads, cold.archiveReads);
  assert.equal(warm.archiveBytes, archive.byteSize);
  assert.equal(warm.bindings, cold.bindings);
  assert.equal(
    hash(readFileSync(path.join(warm.consumer, production[0].logicalPath))),
    production[0].sha256,
  );
  assert.ok(apiCalls.includes(api));
  assert.ok(apiCalls.some((url) => url.includes("/git/ref/tags/")));
  assert.ok(apiCalls.some((url) => url.includes("/assets?")));
  assert.ok(apiCalls.some((url) => url.endsWith(".index.json")));
  assert.deepEqual(downloads, ["cold", "warm"]);
  const refreshed = await run("fresh");
  assert.equal(refreshed.downloadedImageBytes, archive.byteSize);
  assert.deepEqual(refreshed.cachedArchives, []);
  for (const [name, reason] of [
    ["changed", /asset_digest/],
    ["denied", /anonymous_download_http/],
    ["mismatch", /archive_validator_mismatch/],
    ["mutated", /published_immutable_release_required/],
  ])
    await assert.rejects(run(name), reason);
  for (const bad of [
    "*",
    'W/"weak"',
    '"a", "b"',
    validator + "\r\nAuthorization: test",
  ]) {
    writeFileSync(zip + ".etag", bad);
    await assert.rejects(run("invalid-validator"), /archive_validator_invalid/);
  }
  writeFileSync(zip + ".etag", validator);
  const corrupt = readFileSync(zip);
  corrupt[0] ^= 1;
  writeFileSync(zip, corrupt);
  await assert.rejects(run("corrupt"), /card_asset_archive/);
  assert.deepEqual(readFileSync(zip), corrupt);
  assert.equal(
    hash(readFileSync(path.join(warm.consumer, production[0].logicalPath))),
    production[0].sha256,
  );
});

test("8a: production independent incremental source and removed whole archive remains reusable without normal download", async (t) => {
  const f = fixture(t),
    first = await initial(f);
  const p1 = await deliverCardAssets(
    f.opts("production", first.production, transport(f.remote), "p"),
  );
  const art2 = [artRow(f.root, arts[1])];
  const p2Draft = await f.pack(
    "production",
    "p2",
    art2,
    next,
    first.p.indexFile,
    first.p.choice.indexSha256,
  );
  const p2 = f.publish("production", "assets-production-v2", p2Draft, next);
  assert.equal(p2.plan.assets.length, 1);
  assert.deepEqual(p2.plan.reusedArchiveSources, first.p.index.archives);
  f.select(first.g, p2);
  const separate = transport(f.remote);
  const p2Result = await deliverCardAssets(
    f.opts("production", art2, separate, "p"),
  );
  assert.equal(p2Result.downloadedImageBytes, p2.plan.assets[0].byteSize);
  assert.ok(separate.calls.every((url) => !url.includes("assets-game-")));
  assert.equal(
    hash(readFileSync(path.join(p1.consumer, first.production[0].logicalPath))),
    first.production[0].sha256,
  );
  // The old whole part is not currently needed (new source replaces same path).
  const newStore = transport(f.remote);
  await deliverCardAssets(f.opts("production", art2, newStore, "p2-cold"));
  assert.ok(newStore.downloads.every((v) => v.tag === "assets-production-v2"));
  const reintroduced = [artRow(f.root, arts[0])];
  const p3Draft = await f.pack(
    "production",
    "p3",
    reintroduced,
    "c".repeat(40),
    p2.indexFile,
    p2.choice.indexSha256,
  );
  assert.equal(p3Draft.newArchives.length, 0);
  const p3 = f.publish("production", "assets-production-v3", p3Draft);
  assert.equal(p3.plan.assets.length, 0);
  assert.equal(p3.plan.assetCount, 1);
  assert.equal(p3.plan.reusedArchiveSources.length, 2);
  f.select(first.g, p3);
  const oldOnly = transport(f.remote);
  const p3Result = await deliverCardAssets(
    f.opts("production", reintroduced, oldOnly, "p3-cold"),
  );
  assert.equal(
    p3Result.downloadedImageBytes,
    first.p.index.archives[0].byteSize,
  );
  assert.deepEqual(
    oldOnly.downloads.map((v) => v.tag),
    ["assets-production-v3", "assets-production-v1"],
  );
  assert.equal(choiceFile(f.root).game.imageBasis, base);
  assert.equal(choiceFile(f.root).production.imageBasis, "c".repeat(40));
  // Only ZIPs from the bound sources can be reused. A cache hit must
  // still check the immutable historical release owning the whole part.
  const packages = f.paths("p3-cold").packages;
  const oldArchive = first.p.index.archives[0].name;
  const etag = '"historical"';
  const fromCache = (name, network) =>
    deliverCardAssets({
      ...f.opts("production", reintroduced, network, name),
      packages,
      revalidateProduction: true,
    });
  await assert.rejects(
    fromCache("no-validator", transport(f.remote)),
    /cache_archive_validator/,
  );
  writeFileSync(path.join(packages, oldArchive + ".etag"), etag);
  const remote = transport(f.remote, (url, response) =>
    url.endsWith("/" + oldArchive)
      ? new Response(null, { status: 304, headers: { etag } })
      : response,
  );
  const cached = await fromCache("historical", remote);
  assert.deepEqual(cached.cachedArchives, [oldArchive]);
  assert.equal(cached.downloadedImageBytes, 0);
  assert.ok(remote.calls.includes(api + "/git/ref/tags/assets-production-v1"));
  const denied = transport(f.remote, (url, response) =>
    url.endsWith("/git/ref/tags/assets-production-v1")
      ? new Response(null, { status: 403 })
      : response,
  );
  await assert.rejects(
    fromCache("denied-history", denied),
    /anonymous_http:tag_ref:403/,
  );
});

test("8a: mismatched index, old release, missing/corrupt delta and corrupt local content fail without changing existing selection", async (t) => {
  const f = fixture(t),
    first = await initial(f);
  const old = await deliverCardAssets({
    ...f.opts("game", first.game, transport(f.remote)),
    configureWorkspace: "web",
  });
  const oldConfig = readFileSync(path.join(f.root, workspaceConfigPath));
  const bytesBefore = readFileSync(
    path.join(old.consumer, first.game[0].logicalPath),
  );
  const changed = gameRows(f.root, [colors[3], colors[1], colors[2]]);
  const delta = await f.pack(
    "game",
    "g2",
    changed,
    next,
    first.g.indexFile,
    first.g.choice.indexSha256,
  );
  const g2 = f.publish("game", "assets-game-v2", delta, next);
  f.select(g2, first.p);
  const negative = [
    [
      "interrupted",
      (url, response) => {
        if (!url.endsWith("/" + g2.plan.assets[0].name)) return response;
        const prefix = f.remote
          .get("assets-game-v2")
          .files.get(g2.plan.assets[0].name)
          .subarray(0, 32);
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(prefix);
            },
            pull(controller) {
              controller.error(new Error("connection reset"));
            },
          }),
        );
      },
      /transfer_interrupted/,
    ],
    [
      "missing",
      (url, r) =>
        url.endsWith("/" + g2.plan.assets[0].name)
          ? new Response("", { status: 404 })
          : r,
      /anonymous_download_http/,
    ],
    [
      "mutable",
      (url, r) =>
        url.endsWith("/releases/tags/assets-game-v2")
          ? Response.json({
              id: 3,
              tag_name: "assets-game-v2",
              draft: false,
              immutable: false,
              published_at: "2026-07-01T00:00:00Z",
            })
          : r,
      /published_immutable_release_required/,
    ],
    [
      "corrupt",
      (url, r) =>
        url.endsWith("/" + g2.plan.assets[0].name)
          ? new Response(Buffer.alloc(g2.plan.assets[0].byteSize))
          : r,
      /asset_digest/,
    ],
    [
      "extra",
      async (url, r) =>
        url ===
        api +
          "/releases/" +
          f.remote.get("assets-game-v2").id +
          "/assets?per_page=100&page=1"
          ? Response.json([
              ...(await r.json()),
              { id: 99999, name: "unexpected.zip" },
            ])
          : r,
      /release_asset_list_mismatch/,
    ],
  ];
  for (const [name, mutate, match] of negative) {
    const injected = transport(f.remote, mutate);
    const request = {
      ...f.opts("game", changed, injected, "negative-" + name),
      configureWorkspace: "web",
    };
    await assert.rejects(deliverCardAssets(request), match, name);
    assert.equal(
      existsSync(path.join(request.target, "game", g2.choice.indexSha256)),
      false,
    );
    assert.deepEqual(readdirSync(request.packages), []);
    const active = readCardAssetWorkspace({ root: f.root });
    for (const row of first.game) {
      assert.equal(active.resolveGameImage(row).sha256, row.sha256);
    }
    assert.deepEqual(
      readFileSync(path.join(f.root, workspaceConfigPath)),
      oldConfig,
    );
  }
  const mismatch = transport(f.remote);
  await assert.rejects(
    deliverCardAssets(f.opts("game", first.game, mismatch, "mismatch")),
    /current_binding_mismatch/,
  );
  const oldMutable = transport(f.remote, (url, r) =>
    url.endsWith("/releases/tags/assets-game-v1")
      ? Response.json({
          id: 1,
          tag_name: "assets-game-v1",
          draft: false,
          immutable: false,
          published_at: "2026-07-01T00:00:00Z",
        })
      : r,
  );
  await assert.rejects(
    deliverCardAssets(f.opts("game", changed, oldMutable, "old-mutable")),
    /published_immutable_release_required/,
  );
  const corruptStore = path.join(
      f.paths("first").store,
      "sha256",
      first.game[1].sha256,
    ),
    original = readFileSync(corruptStore);
  writeFileSync(corruptStore, Buffer.alloc(original.length));
  const warm = transport(f.remote);
  await assert.rejects(
    deliverCardAssets({
      ...f.opts("game", changed, warm),
      configureWorkspace: "web",
    }),
    /content_digest/,
  );
  assert.equal(warm.downloads.filter((v) => v.name.endsWith(".zip")).length, 0);
  writeFileSync(corruptStore, original);
  assert.deepEqual(
    readFileSync(path.join(old.consumer, first.game[0].logicalPath)),
    bytesBefore,
  );
  assert.deepEqual(
    readFileSync(path.join(f.root, workspaceConfigPath)),
    oldConfig,
  );
  const malformed = choiceFile(f.root);
  malformed.game.indexSha256 = "0".repeat(64);
  json(path.join(f.root, deliverySelectionPath), malformed);
  await assert.rejects(
    deliverCardAssets(f.opts("game", changed, transport(f.remote), "bad-sha")),
    /asset_metadata|asset_digest/,
  );
  const wrong = choiceFile(f.root);
  wrong.game = wrong.production;
  assert.throws(() => validateDeliverySelection(wrong), /binding:game/);
});

test("8a: actual delivery CLI uses independent current text collectors and explicit separate workspace bases, no Git image file required", async (t) => {
  const f = fixture(t),
    game = gameRows(f.root, [colors[0], colors[1], colors[2]]),
    image = artRow(f.root, arts[0]);
  const familyId = "runner-programs",
    manifestPath = "data/card-assets/" + familyId + "/cards.images.json";
  const family = {
    schemaVersion: "generated-card-images-v1",
    status: "complete",
    imageFormat: "full_card",
    assetDirectory: "generated-" + familyId,
    cards: [
      {
        cardId: 1,
        printingId: "alpha",
        sourceSetId: "classic",
        title: { en: "Alpha", fr: "Alfa" },
        artwork: { file: "art/alpha.png", sha256: image.sha256 },
        ...Object.fromEntries(
          game
            .filter((b) => b.language !== "de")
            .map((b) => [
              b.language,
              { file: b.logicalPath, sha256: b.sha256, byteSize: b.byteSize },
            ]),
        ),
      },
    ],
  };
  const localized = {
    cards: [
      {
        cardId: 1,
        printingId: "alpha",
        displayOnly: true,
        localizedTitle: "Alpha",
        rendered: {
          full: "rendered/full/alpha.webp",
          fullSha256: game[0].sha256,
          fullByteSize: game[0].byteSize,
        },
      },
    ],
  };
  const config = {
    families: [
      {
        id: familyId,
        exportName: "runnerProgramCardImageData",
        schemaVersion: family.schemaVersion,
        cardCount: 1,
        languages: ["en", "fr"],
      },
    ],
    systemIdentities: [],
  };
  const writeJson = (relative, value) =>
    json(path.join(f.root, relative), value);
  writeJson("package.json", { type: "module" });
  writeJson("scripts/card-image-manifests.json", config);
  writeJson("data/card-assets/localized/de/cards.de.json", localized);
  writeJson(manifestPath, family);
  writeJson("data/card-assets/" + familyId + "/art/manifest.json", {
    assets: [
      {
        printingId: "alpha",
        cardId: 1,
        sourceSetId: "classic",
        file: "alpha.png",
        sha256: image.sha256,
        width: image.width,
        height: image.height,
        byteSize: image.byteSize,
      },
    ],
  });
  writeJson("docs/ui-designsets/french-card-shells/classic/manifest.json", {
    schemaVersion: "french-titleless-card-shells-v1",
    locale: "fr",
    setId: "classic",
    cards: [
      {
        cardDefinitionId: 1,
        printingId: "alpha",
        art: image.sourcePath,
        artSHA256: image.sha256,
      },
    ],
    publishedFrenchPrintingsPreserved: [],
  });
  writeJson("scripts/release-product-boundary.json", {
    classifications: [
      {
        id: "product_optional",
        paths: [manifestPath, ...game.map((b) => b.sourcePath)],
      },
    ],
  });
  const { browserDisplayAssetsSource } =
    await import("./lib/browser-display-assets.mjs");
  put(
    path.join(f.root, "data/card-assets/browser-display-assets.json"),
    browserDisplayAssetsSource({
      localizedDeCardSkinData: localized,
      fullCardImageCollections: [
        { assetDirectory: family.assetDirectory, data: family },
      ],
      systemIdentities: config.systemIdentities,
    }),
  );
  put(
    path.join(f.root, "packages/catalog/src/index.ts"),
    'export const createRuntimeCardsById=()=>({1:{catalogCardId:1,printingId:"alpha",setId:"classic",type:"program"}});\n',
  );
  writeCardAssetWorkspaceConfig({ root: f.root, mode: "git", profile: "full" });
  const gCurrent = (
    await (
      await import("./lib/card-asset-bindings.mjs")
    ).collectCardAssetBindings({ root: f.root })
  ).bindings;
  const pCurrent = (
    await (
      await import("./lib/card-production-bindings.mjs")
    ).collectProductionBindings({ root: f.root })
  ).bindings;
  const g = f.publish(
    "game",
    "assets-game-v1",
    await f.pack("game", "g", gCurrent, base),
  );
  const p = f.publish(
    "production",
    "assets-production-v1",
    await f.pack("production", "p", pCurrent, next),
  );
  f.select(g, p);
  removeSources(f.root, [...gCurrent, ...pCurrent]);
  const responses = {};
  responses[api] = {
    json: { full_name: repo, private: false, visibility: "public" },
  };
  for (const [tag, r] of f.remote) {
    responses[api + "/releases/tags/" + tag] = {
      json: {
        id: r.id,
        tag_name: tag,
        draft: false,
        immutable: true,
        published_at: "2026-07-01T00:00:00Z",
      },
    };
    responses[api + "/git/ref/tags/" + tag] = {
      json: {
        ref: "refs/tags/" + tag,
        object: { type: "commit", sha: "f".repeat(40) },
      },
    };
    responses[api + "/releases/" + r.id + "/assets?per_page=100&page=1"] = {
      json: [...r.files].map(([name, bytes], i) => ({
        id: r.id * 1000 + i + 1,
        name,
        size: bytes.length,
        state: "uploaded",
        digest: "sha256:" + hash(bytes),
        browser_download_url: binary + tag + "/" + name,
      })),
    };
    for (const [name, bytes] of r.files)
      responses[binary + tag + "/" + name] = {
        bytes: bytes.toString("base64"),
      };
  }
  const preload = path.join(f.parent, "transport.mjs"),
    log = path.join(f.parent, "calls.log");
  put(
    preload,
    `import { appendFileSync } from "node:fs";
const responses=${JSON.stringify(responses)};
globalThis.fetch=async (url,options)=>{
  if(options.credentials!=="omit"||Object.keys(options.headers).some(n=>n.toLowerCase()==="authorization"))throw Error("not anonymous");
  appendFileSync(${JSON.stringify(log)},String(url)+"\\n");
  const response=responses[String(url)];if(!response)throw Error("unexpected simulated URL");
  return response.json?Response.json(response.json):new Response(Buffer.from(response.bytes,"base64"));
};`,
  );
  const paths = f.paths("cli"),
    command = path.join(import.meta.dirname, "card-asset-delivery.mjs");
  function run(kind, args = []) {
    return JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--import",
          pathToFileURL(preload).href,
          command,
          "--root",
          f.root,
          "--kind",
          kind,
          "--store",
          paths.store,
          "--target",
          paths.target,
          "--packages",
          paths.packages,
          ...args,
        ],
        { encoding: "utf8" },
      ),
    );
  }
  const first = run("game", ["--configure-workspace", "web"]);
  assert.equal(first.basis, base);
  assert.equal(first.bindings, 3);
  assert.ok(!readFileSync(log, "utf8").includes("assets-production"));
  const oldLog = readFileSync(log, "utf8");
  assert.equal(run("game").downloadedImageBytes, 0);
  assert.equal(readFileSync(log, "utf8"), oldLog);
  const production = run("production");
  assert.equal(production.basis, next);
  assert.equal(production.bindings, 1);
  // Run the two CI entry points against the same fixed responses. Neither
  // the public URLs nor a redirected asset may receive an Actions token.
  const ciPreload = path.join(f.parent, "actions-transport.mjs");
  const ci = path.join(import.meta.dirname, "ci-asset-metadata.mjs");
  const ciPaths = f.paths("ci");
  put(
    ciPreload,
    `import assert from "node:assert/strict";
const responses=${JSON.stringify(responses)};
const cdn="https://release-assets.githubusercontent.com/synthetic/";
globalThis.fetch=async (url,options)=>{
  assert.equal(options.credentials,"omit");
  assert.equal(options.redirect,"manual");
  assert.equal(options.method,"GET");
  const headers=new Headers(options.headers);
  assert.equal(headers.has("Cookie"),false);
  const apiRequest=url.startsWith("https://api.github.com/");
  assert.equal(headers.get("Authorization"),apiRequest?"Bearer synthetic-test-value":null);
  if(url.startsWith("${binary}"))
    return new Response(null,{status:302,headers:{location:cdn+url.slice("${binary}".length)}});
  const response=responses[url.replace(cdn,"${binary}")];
  assert.ok(response);
  if(apiRequest) return Response.json(response.json);
  return new Response(Buffer.from(response.bytes,"base64"));
};`,
  );
  const runCI = (operation, args) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--import",
          pathToFileURL(ciPreload).href,
          ci,
          operation,
          "--root",
          f.root,
          ...args,
        ],
        {
          cwd: path.resolve(import.meta.dirname, ".."),
          env: {
            ...process.env,
            NETGRID_ASSET_METADATA_TOKEN: "synthetic-test-value",
          },
          encoding: "utf8",
        },
      ),
    );
  for (const kind of ["game", "production"]) {
    const report = runCI("delivery", [
      "--kind",
      kind,
      "--store",
      ciPaths.store,
      "--target",
      ciPaths.target,
      "--packages",
      ciPaths.packages,
    ]);
    assert.ok(report.downloadedImageBytes > 0);
    assert.equal(
      report.indexSha,
      kind === "game" ? first.indexSha : production.indexSha,
    );
  }
  const indexOut = path.join(f.parent, "ci-public-index");
  const publicIndex = runCI("index", ["--out", indexOut]);
  assert.equal(publicIndex.gameAssets.indexSha256, first.indexSha);
  const offlineIndex = runCI("index", [
    "--out",
    path.join(f.parent, "ci-local-index"),
    "--index",
    publicIndex.indexFile,
  ]);
  assert.deepEqual(offlineIndex.gameAssets, publicIndex.gameAssets);

  // No implicit switch when independently preparing production.
  assert.equal(readCardAssetWorkspace({ root: f.root }).profile, "web");
  const configure = path.join(import.meta.dirname, "card-asset-workspace.mjs"),
    args = [
      "configure",
      "--root",
      f.root,
      "--mode",
      "packages",
      "--profile",
      "full",
      "--store",
      paths.store,
      "--target",
      paths.target,
      "--game-basis",
      base,
      "--game-index",
      first.indexFile,
      "--game-index-sha256",
      first.indexSha,
      "--production-basis",
      next,
      "--production-index",
      production.indexFile,
      "--production-index-sha256",
      production.indexSha,
    ];
  const result = JSON.parse(
    execFileSync(process.execPath, [configure, ...args], { encoding: "utf8" }),
  );
  assert.equal(result.gameVersion, first.indexSha);
  assert.equal(result.productionVersion, production.indexSha);
  const { prepareWorkspace } =
    await import("./prepare-card-asset-workspace.mjs");
  const remote = transport(f.remote);
  const input = {
    root: f.root,
    cache: path.join(f.parent, "shared"),
    fetcher: remote.fetcher,
  };
  const draft = await prepareWorkspace({ ...input, profile: "draft" });
  assert.deepEqual(
    draft.results.map((r) => r.bindings),
    [3, 1],
  );
  assert.deepEqual(await prepareWorkspace({ ...input, profile: "startup" }), {
    mode: "draft",
    unchanged: true,
  });
  const offline = {
    ...input,
    fetcher: () => {
      throw Error("unexpected network");
    },
  };
  const full = await prepareWorkspace({ ...offline, profile: "full" });
  assert.deepEqual(
    full.results.map((r) => r.archiveBytes),
    [0, 0],
  );
  assert.deepEqual(await prepareWorkspace({ ...offline, profile: "startup" }), {
    mode: "packages",
    unchanged: true,
  });
  const configFile = path.join(f.root, workspaceConfigPath);
  const before = readFileSync(configFile);
  let interrupted = false;
  await assert.rejects(
    prepareWorkspace({
      ...input,
      profile: "full",
      cache: path.join(f.parent, "incomplete"),
      fetcher: async (url, options) => {
        if (String(url).includes("assets-production")) {
          interrupted = true;
          throw Error("production unavailable");
        }
        return remote.fetcher(url, options);
      },
    }),
    /card_asset_public_fetch_invalid:anonymous_request:release/,
  );
  assert.ok(interrupted);
  assert.deepEqual(readFileSync(configFile), before);
  assert.throws(
    () =>
      execFileSync(process.execPath, [configure, ...args, "--basis", base], {
        stdio: "pipe",
      }),
    /conflicting_shared_and_kind_basis/,
  );
});

test("motif replacement packages only the new source and its three language editions", async (t) => {
  const f = fixture(t);
  const old = await initial(f);
  const game = [
    ...old.game,
    gameRow(f.root, 900, "identity_corp", "identity", colors[4]),
  ];
  const baseGame = await f.pack("game", "base-with-other", game);
  const unchanged = await f.pack(
    "game",
    "unchanged",
    game,
    next,
    baseGame.indexFile,
  );
  assert.deepEqual(unchanged.newArchives, []);
  assert.deepEqual(unchanged.newContentHashes, []);

  const changedArt = artRow(f.root, arts[1]);
  const production = await f.pack(
    "production",
    "changed-motif",
    [changedArt],
    next,
    old.p.indexFile,
    old.p.choice.indexSha256,
  );
  assert.deepEqual(production.newContentHashes, [hash(arts[1])]);
  assert.equal(production.newArchives.length, 1);

  const editions = await Promise.all(
    ["#aabbcc", "#ccddee", "#eeeeff"].map((background) =>
      sharp({ create: { width: 756, height: 1056, channels: 3, background } })
        .composite([{ input: arts[1] }])
        .webp({ lossless: true })
        .toBuffer(),
    ),
  );
  const rows = [...gameRows(f.root, editions), game[3]];
  const changed = await f.pack(
    "game",
    "changed-editions",
    rows,
    next,
    baseGame.indexFile,
  );
  const expected = editions.map(hash).sort();
  assert.equal(changed.newArchives.length, 1);
  assert.deepEqual([...changed.newContentHashes].sort(), expected);
  assert.deepEqual(
    [...changed.newArchives[0].containedHashes].sort(),
    expected,
  );
  assert.deepEqual(
    changed.index.sources[game[3].sha256],
    baseGame.index.sources[game[3].sha256],
  );
});
