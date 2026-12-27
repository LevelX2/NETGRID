import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  archiveLimit,
  planCardAssetZipParts,
  verifyCardAssetZip,
} from "./lib/card-asset-zip.mjs";
import {
  bindingsSchema,
  packageCardAssets,
  verifyPackageIndex,
} from "./package-card-assets.mjs";

const basis = "a".repeat(40);
const webps = [
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQlC70qP+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQqVrUsf+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQvYa0uv+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQ0rK0o/+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQ5t6UrP+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQ+wp1tf+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQkDZVvv+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQpGJVp/+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQuY41sP+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQzboVuf+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQ4uYVov+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQ9hL2qv+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQiz7Ws/+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQoGq2vP+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQtJa2pf+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQycKWrv+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQ3e52t/+BiOh/AAA=",
  "UklGRiIAAABXRUJQVlA4TBUAAAAvAUAAAAdQ8horBBAABU3/Y0RE/wMA",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAdQh0ZXqf+BiOh/AAA=",
  "UklGRh4AAABXRUJQVlA4TBEAAAAvAUAAAAfQm3I3sv+BiOh/AAA=",
].map((s) => Buffer.from(s, "base64"));
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const copy = (v) => JSON.parse(JSON.stringify(v));
const replace = (root, b, content) =>
  binding(
    root,
    b.catalogCardId,
    b.printingId,
    b.language,
    content,
    b.logicalPath,
  );
const archiveFiles = (dir) =>
  readdirSync(dir)
    .filter((p) => p.endsWith(".zip"))
    .sort();
const inventory = (bindings) => ({
  schemaVersion: bindingsSchema,
  issues: [],
  bindings,
});
function binding(root, id, printingId, language, content, logicalPath) {
  const bytes = webps[content];
  const hash = digest(bytes);
  logicalPath ??=
    language === "identity"
      ? "generated-identities/" + printingId + ".webp"
      : language === "de" && id === 1
        ? "de/rendered/full/" + printingId + ".webp"
        : "generated-synthetic/" +
          printingId +
          "-" +
          language +
          "-" +
          hash.slice(0, 16) +
          ".webp";
  const sourcePath = logicalPath.startsWith("de/")
    ? "data/card-assets/localized/" + logicalPath
    : "data/local-assets/card-images/" + logicalPath;
  const source = path.join(root, sourcePath);
  mkdirSync(path.dirname(source), { recursive: true });
  writeFileSync(source, bytes);
  return {
    catalogCardId: id,
    printingId,
    language,
    family: language === "identity" ? "system" : "synthetic",
    sourcePath,
    logicalPath,
    byteSize: bytes.length,
    sha256: hash,
  };
}
function verifiedReader(root, b) {
  const bytes = readFileSync(path.join(root, b.sourcePath));
  assert.equal(bytes.length, b.byteSize);
  assert.equal(digest(bytes), b.sha256);
  return bytes;
}
function fixture(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "netgrid-asset-package-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const root = path.join(dir, "source");
  mkdirSync(root);
  function card(id, name, contents) {
    return ["de", "en", "fr"].map((lang, i) =>
      binding(root, id, name, lang, contents[i]),
    );
  }
  const first = card(1, "alpha", [0, 1, 1]); // two distinct bindings, identical content
  const identities = [
    binding(root, 900, "identity_corp", "identity", 2),
    binding(root, 901, "identity_runner", "identity", 3),
  ];
  const current = [...first, ...identities];
  const out = path.join(dir, "packages");
  const run = (tag, bindings = current, previous, options = {}) =>
    packageCardAssets({
      root,
      basis,
      tag: "draft-" + tag,
      out,
      previous,
      limit: 600,
      inventory: inventory(bindings),
      readAsset: verifiedReader,
      ...options,
    });
  return { dir, root, out, current, first, identities, card, run };
}
function measure(result) {
  return {
    bindings: result.index.bindings.length,
    requiredHashes: Object.keys(result.index.sources).length,
    newContents: result.newContentHashes.length,
    archives: result.newArchives.length,
    bytes: result.newArchiveBytes,
  };
}

test("deterministic ZIP parts: sorted unique bytes, strict file boundaries, genuine index and old/new independent content", async (t) => {
  const f = fixture(t);
  const a = await f.run("v1");
  const b = await f.run("v1", [...f.current].reverse(), undefined, {
    out: path.join(f.dir, "second"),
  });
  assert.deepEqual(measure(a), {
    bindings: 5,
    requiredHashes: 4,
    newContents: 4,
    archives: 2,
    bytes: 1108,
  });
  assert.equal(
    readFileSync(a.indexFile, "utf8"),
    readFileSync(b.indexFile, "utf8"),
  );
  for (const archive of a.index.archives) {
    assert.ok(archive.byteSize < 600);
    const file = path.join(f.out, archive.name);
    assert.deepEqual(
      readFileSync(file),
      readFileSync(path.join(f.dir, "second", archive.name)),
    );
    const verified = verifyCardAssetZip(file, archive.containedHashes, 600);
    assert.equal(verified.sha256, archive.sha256);
    assert.equal(verified.byteSize, archive.byteSize);
  }
  assert.equal(
    a.index.sources[f.first[1].sha256].entry,
    "sha256/" + f.first[2].sha256 + ".webp",
  );
  const old = readFileSync(a.indexFile);
  await assert.rejects(f.run("v1"), /index_already_exists/);
  assert.deepEqual(readFileSync(a.indexFile), old);
});

test("set lifecycle, cold and populated catalog: drafts, stable, expansion, rename, same-path replacement, removal, return, motif and frame", async (t) => {
  const f = fixture(t);
  // Many unbound development drafts never contribute a hash to the released index.
  for (let i = 8; i < 12; i++) binding(f.root, 88, "unreleased_" + i, "en", i);
  const baseline = await f.run("baseline");
  const cold = (name, bindings) =>
    f.run(name + "-cold", bindings, undefined, {
      out: path.join(f.dir, name + "-cold"),
    });
  const stable = await f.run("stable", f.current, baseline.indexFile);
  const stableCold = await cold("stable", f.current);
  assert.deepEqual(measure(stable), {
    bindings: 5,
    requiredHashes: 4,
    newContents: 0,
    archives: 0,
    bytes: 0,
  });
  assert.equal(archiveFiles(f.out).length, baseline.newArchives.length);
  const extension = f.card(2, "bravo", [4, 5, 6]);
  const extended = [...f.current, ...extension];
  const grow = await f.run("extension", extended, stable.indexFile);
  const growCold = await cold("extension", extended);
  assert.equal(grow.newContentHashes.length, 3);
  assert.equal(grow.index.bindings.length, 8);
  const renamed = extended.map((b) =>
    b.catalogCardId === 2
      ? binding(
          f.root,
          2,
          "bravo_renamed",
          b.language,
          [4, 5, 6][["de", "en", "fr"].indexOf(b.language)],
        )
      : b,
  );
  const rename = await f.run("rename", renamed, grow.indexFile);
  const renameCold = await cold("rename", renamed);
  assert.equal(rename.newArchiveBytes, 0);
  assert.equal(
    rename.index.bindings.find(
      (b) => b.catalogCardId === 2 && b.language === "en",
    ).logicalPath,
    "generated-synthetic/bravo_renamed-en-" +
      digest(webps[5]).slice(0, 16) +
      ".webp",
  );
  const replaced = renamed.map((b) =>
    b === f.first[0] ? replace(f.root, b, 7) : b,
  );
  const changed = await f.run("replacement", replaced, rename.indexFile);
  const changedCold = await cold("replacement", replaced);
  assert.equal(changed.newContentHashes.length, 1);
  assert.notEqual(
    changed.index.bindings.find((b) => b.logicalPath === f.first[0].logicalPath)
      .sha256,
    f.first[0].sha256,
  );
  const removed = replaced.filter((b) => b.catalogCardId !== 2);
  const reduced = await f.run("removed", removed, changed.indexFile);
  const reducedCold = await cold("removed", removed);
  assert.equal(reduced.index.bindings.length, 5);
  assert.equal(reduced.newArchiveBytes, 0);
  assert.ok(!Object.hasOwn(reduced.index.sources, extension[0].sha256));
  const returned = removed.map((b) =>
    b.catalogCardId === 1 && b.language === "de" ? replace(f.root, b, 0) : b,
  );
  const restored = await f.run("returned", returned, reduced.indexFile);
  const restoredCold = await cold("returned", returned);
  assert.equal(restored.newArchiveBytes, 0);
  assert.deepEqual(
    restored.index.sources[f.first[0].sha256],
    baseline.index.sources[f.first[0].sha256],
  );
  // New motif changes all three language assets of one card only.
  const motif = [
    ...f.card(1, "alpha", [8, 9, 10]),
    ...extension,
    ...f.identities,
  ];
  const motifDelta = await f.run("motif", motif, restored.indexFile);
  assert.equal(motifDelta.newContentHashes.length, 3);
  const motifCold = await f.run("motif-cold", motif, undefined, {
    out: path.join(f.dir, "cold-motif"),
  });
  assert.equal(motifCold.newContentHashes.length, 8);
  // Shared frame changes all languages for both cards, identities unchanged.
  const frame = [
    ...f.card(1, "alpha", [11, 12, 13]),
    ...f.card(2, "bravo", [14, 15, 16]),
    ...f.identities,
  ];
  const frameDelta = await f.run("frame", frame, motifDelta.indexFile);
  const newBase = await f.run("new-basis", frame);
  const noHistory = await f.run("frame-cold", frame, undefined, {
    out: path.join(f.dir, "cold-frame"),
  });
  assert.equal(frameDelta.newContentHashes.length, 6);
  assert.equal(newBase.newContentHashes.length, 8);
  assert.equal(newBase.newArchiveBytes, noHistory.newArchiveBytes);
  assert.ok(
    newBase.index.archives.every((a) => a.releaseTag === "draft-new-basis"),
  );
  assert.equal(newBase.index.previousIndex, null);
  for (const result of [
    baseline,
    stable,
    grow,
    rename,
    changed,
    reduced,
    restored,
    motifDelta,
    frameDelta,
    newBase,
  ])
    verifyPackageIndex(result.index, f.out);
  assert.ok(frameDelta.newArchiveBytes < newBase.newArchiveBytes);
  assert.equal(stableCold.newArchiveBytes, baseline.newArchiveBytes);
  assert.equal(growCold.newArchiveBytes, renameCold.newArchiveBytes);
  assert.equal(
    changedCold.newContentHashes.length,
    Object.keys(changed.index.sources).length,
  );
  assert.equal(
    reducedCold.newContentHashes.length,
    Object.keys(reduced.index.sources).length,
  );
  assert.equal(restoredCold.newArchiveBytes, baseline.newArchiveBytes);
  console.log(
    "set-lifecycle-measurements",
    JSON.stringify({
      baseline: measure(baseline),
      stable: measure(stable),
      stableCold: measure(stableCold),
      extension: measure(grow),
      extensionCold: measure(growCold),
      rename: measure(rename),
      renameCold: measure(renameCold),
      samePath: measure(changed),
      samePathCold: measure(changedCold),
      removal: measure(reduced),
      removalCold: measure(reducedCold),
      return: measure(restored),
      returnCold: measure(restoredCold),
      motifDelta: measure(motifDelta),
      motifCold: measure(motifCold),
      frameDelta: measure(frameDelta),
      newBase: measure(newBase),
      frameCold: measure(noHistory),
    }),
  );
});

test("strict size boundary includes ZIP metadata, no empty parts or oversized single entry", () => {
  const entry = { sha256: digest(webps[0]), byteSize: webps[0].length };
  const empty = planCardAssetZipParts([]);
  assert.deepEqual(empty, []);
  const exact = planCardAssetZipParts([entry])[0].byteSize;
  assert.equal(planCardAssetZipParts([entry], exact + 1).length, 1);
  assert.throws(
    () => planCardAssetZipParts([entry], exact),
    /single_entry_exceeds_limit/,
  );
  assert.throws(() => planCardAssetZipParts([entry, entry]), /duplicate_hash/);
  assert.throws(
    () => planCardAssetZipParts([entry], archiveLimit + 1),
    /archive_limit/,
  );
  assert.throws(
    () => planCardAssetZipParts([{ ...entry, byteSize: archiveLimit - 1 }]),
    /single_entry_exceeds_limit/,
  );
});

test("invalid binding lists, paths, duplicate and incomplete bindings fail closed", async (t) => {
  const f = fixture(t);
  const cases = [
    [[...f.current, f.current[0]], /duplicate_binding/],
    [f.current.filter((b) => b.language !== "fr"), /incomplete_languages/],
    [
      [
        { ...f.current[0], sourcePath: "../private.webp" },
        ...f.current.slice(1),
      ],
      /binding_value/,
    ],
    [
      [
        { ...f.current[0], logicalPath: "bad/path.webp" },
        ...f.current.slice(1),
      ],
      /logical_source_mismatch/,
    ],
    [
      [{ ...f.current[0], sha256: "x" }, ...f.current.slice(1)],
      /binding_value/,
    ],
    [
      [{ ...f.current[0], byteSize: 0 }, ...f.current.slice(1)],
      /binding_value/,
    ],
    [
      [{ ...f.current[0], extra: "unexpected" }, ...f.current.slice(1)],
      /fields:binding/,
    ],
    [
      [
        { ...f.current[2], byteSize: f.current[1].byteSize + 1 },
        ...f.current.slice(0, 2),
        ...f.current.slice(3),
      ],
      /hash_size_conflict/,
    ],
  ];
  for (let i = 0; i < cases.length; i++)
    await assert.rejects(f.run("bad" + i, cases[i][0]), cases[i][1]);
  await assert.rejects(
    f.run("badissues", f.current, undefined, {
      inventory: { ...inventory(f.current), issues: [{ code: "missing" }] },
    }),
    /inventory_not_complete/,
  );
  await assert.rejects(f.run("latest"), /draft_tag/);
});

test("non-WebP bytes with matching declared digest are rejected before archive creation", async (t) => {
  const f = fixture(t);
  const bytes = Buffer.from("not actually a WebP but a valid digest");
  const b = { ...f.first[0], byteSize: bytes.length, sha256: digest(bytes) };
  writeFileSync(path.join(f.root, b.sourcePath), bytes);
  await assert.rejects(
    f.run("bad-format", [b, ...f.current.slice(1)]),
    /not_webp_riff/,
  );
  assert.deepEqual(archiveFiles(f.out), []);
});

test("archive and prior index contradictions, missing archive, unexpected entry, content corruption and symlink fail closed", async (t) => {
  const f = fixture(t);
  const a = await f.run("first");
  const old = a.index;
  const first = old.archives[0],
    file = path.join(f.out, first.name),
    bytes = readFileSync(file);
  const badCases = [
    [
      (index) =>
        (index.sources[Object.keys(index.sources)[0]].archive = "wrong.zip"),
      /source_map/,
    ],
    [(index) => (index.archives[0].name = "../wrong.zip"), /archive_metadata/],
    [
      (index) => (index.archives[0].repository = "elsewhere"),
      /archive_metadata/,
    ],
    [
      (index) => (index.archives[0].byteSize = archiveLimit),
      /archive_metadata/,
    ],
    [(index) => (index.archives[0].sha256 = "0".repeat(64)), /archive_digest/],
    [
      (index) => index.archives[0].containedHashes.pop(),
      /central_header|end_or_unexpected_entry/,
    ],
    [
      (index) => index.archives.splice(0, 1),
      /archive_part_gap|missing_archive_content/,
    ],
    [
      (index) => index.bindings[0].byteSize++,
      /binding_archive_size|hash_size_conflict/,
    ],
  ];
  for (const [modify, err] of badCases) {
    const index = copy(old);
    modify(index);
    assert.throws(() => verifyPackageIndex(index, f.out), err);
  }
  // Body mutation preserves size and header: SHA and CRC must catch it.
  const corrupted = Buffer.from(bytes);
  corrupted[30 + ("sha256/".length + 64 + ".webp".length) + 25] ^= 1;
  writeFileSync(file, corrupted);
  assert.throws(() => verifyPackageIndex(old, f.out), /entry_digest/);
  await assert.rejects(
    f.run("badprevious", f.current, a.indexFile),
    /entry_digest/,
  );
  writeFileSync(file, Buffer.concat([bytes, Buffer.from([1])]));
  assert.throws(
    () => verifyPackageIndex(old, f.out),
    /end_or_unexpected_entry/,
  );
  writeFileSync(file, bytes);
  const d = await f.run("second", f.current, a.indexFile);
  assert.equal(d.newArchives.length, 0);
  const delta = copy(d.index);
  delta.previousIndex.sha256 = "0".repeat(64);
  assert.throws(() => verifyPackageIndex(delta, f.out), /previous_digest/);
  // A previous index in another directory is not a local package source.
  await assert.rejects(
    f.run("foreign", f.current, path.join(f.dir, "other", "index.json")),
    /previous_not_in_output_directory/,
  );
  rmSync(file);
  assert.throws(() => verifyPackageIndex(old, f.out), /ENOENT/);
  if (process.platform !== "win32") {
    const copyFile = path.join(f.dir, "copy.zip");
    writeFileSync(copyFile, bytes);
    symlinkSync(copyFile, file);
    assert.throws(() => verifyPackageIndex(old, f.out), /file_not_regular/);
    rmSync(file);
  }
  writeFileSync(file, bytes);
  verifyPackageIndex(old, f.out);
  verifyPackageIndex(d.index, f.out);
});

test("package CLI collects authoritative synthetic files, never accepts an external binding list", async (t) => {
  const { execFileSync } = await import("node:child_process");
  const { browserDisplayAssetsSource } =
    await import("./lib/browser-display-assets.mjs");
  const f = fixture(t);
  const { writeCardAssetWorkspaceConfig } =
    await import("./lib/card-asset-workspace.mjs");
  writeCardAssetWorkspaceConfig({ root: f.root, mode: "git", profile: "full" });
  const writeJson = (relative, data) => {
    const dest = path.join(f.root, relative);
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, JSON.stringify(data, null, 2) + "\n");
  };
  writeJson("package.json", { type: "module" });
  const face = (b) => ({
    file: b.logicalPath,
    sha256: b.sha256,
    byteSize: b.byteSize,
  });
  const localized = {
    cards: [
      {
        cardId: 1,
        printingId: "alpha",
        displayOnly: true,
        localizedTitle: "Alpha-DE",
        rendered: {
          full: "rendered/full/alpha.webp",
          fullSha256: f.first[0].sha256,
          fullByteSize: f.first[0].byteSize,
        },
      },
    ],
  };
  const family = {
    schemaVersion: "generated-card-images-v1",
    status: "complete",
    imageFormat: "full_card",
    assetDirectory: "generated-synthetic",
    cards: [
      {
        cardId: 1,
        printingId: "alpha",
        title: { en: "Alpha", fr: "Alfa" },
        en: face(f.first[1]),
        fr: face(f.first[2]),
      },
    ],
  };
  const config = {
    families: [
      {
        id: "synthetic",
        exportName: "syntheticCardImageData",
        schemaVersion: "generated-card-images-v1",
        cardCount: 1,
        languages: ["en", "fr"],
      },
    ],
    systemIdentities: f.identities.map((b) => ({
      cardId: b.catalogCardId,
      printingId: b.printingId,
      ...face(b),
    })),
  };
  writeJson("scripts/card-image-manifests.json", config);
  writeJson("data/card-assets/synthetic/cards.images.json", family);
  writeJson("data/card-assets/localized/de/cards.de.json", localized);
  writeJson("scripts/release-product-boundary.json", {
    classifications: [
      {
        id: "product_optional",
        paths: [
          "data/card-assets/synthetic/cards.images.json",
          ...f.current.map((b) => b.sourcePath),
        ],
        patterns: ["data/local-assets/card-images/generated-synthetic/*.webp"],
      },
    ],
  });
  // Even a genuine, allowed-path old output with valid WebP bytes must not
  // become a current product binding merely because it exists on disk.
  const ignoredDraft = binding(f.root, 88, "unreleased_draft", "en", 15);
  assert.ok(ignoredDraft.sha256 !== f.first[1].sha256);
  const browserPath = path.join(
    f.root,
    "data/card-assets/browser-display-assets.json",
  );
  writeFileSync(
    browserPath,
    browserDisplayAssetsSource({
      localizedDeCardSkinData: localized,
      fullCardImageCollections: [
        { assetDirectory: "generated-synthetic", data: family },
      ],
      systemIdentities: config.systemIdentities,
    }),
  );
  const catalog = path.join(f.root, "packages/catalog/src/index.ts");
  mkdirSync(path.dirname(catalog), { recursive: true });
  writeFileSync(
    catalog,
    "export const createRuntimeCardsById = () => (" +
      JSON.stringify({
        1: {
          catalogCardId: 1,
          printingId: "alpha",
          setId: "synthetic",
          type: "program",
        },
        ...Object.fromEntries(
          f.identities.map((b) => [
            b.catalogCardId,
            {
              catalogCardId: b.catalogCardId,
              printingId: b.printingId,
              setId: "system",
              type: "identity",
            },
          ]),
        ),
      }) +
      ");\n",
  );
  // Under 'pnpm test:asset-package' use the real package script. Direct node
  // test invocation still exercises the same CLI file rather than an entry stub.
  const packageRoot = path.resolve(import.meta.dirname, "..");
  const packageManager = process.env.npm_execpath;
  const entry = packageManager
    ? [packageManager, "assets:package"]
    : [path.join(packageRoot, "scripts/package-card-assets.mjs")];
  const runCli = (tag, extra = []) =>
    execFileSync(
      process.execPath,
      [
        ...entry,
        "--root",
        f.root,
        "--basis",
        basis,
        "--tag",
        tag,
        "--out",
        f.out,
        "--max-archive-bytes",
        "600",
        ...extra,
      ],
      { cwd: packageRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  const raw = runCli("draft-cli");
  const result = JSON.parse(raw.trim().split("\n").at(-1));
  assert.equal(result.bindings, 5);
  assert.equal(result.requiredContentHashes, 4);
  assert.equal(result.newArchiveBytes, 1108);
  assert.equal(result.newArchives, 2);
  const indexFile = path.join(f.out, "draft-cli.index.json");
  const index = JSON.parse(readFileSync(indexFile, "utf8"));
  verifyPackageIndex(index, f.out);
  const stable = JSON.parse(
    runCli("draft-cli-next", ["--previous", indexFile])
      .trim()
      .split("\n")
      .at(-1),
  );
  assert.equal(stable.newArchiveBytes, 0);
  assert.equal(stable.newArchives, 0);
  // A stale browser projection and a changed file at the same path both fail
  // before additional index/archive creation.
  const oldBrowser = readFileSync(browserPath);
  writeFileSync(browserPath, "{}");
  assert.throws(
    () => runCli("draft-invalid-projection"),
    /CARD_ASSET_BROWSER_STALE/,
  );
  writeFileSync(browserPath, oldBrowser);
  writeFileSync(path.join(f.root, f.first[0].sourcePath), webps[7]);
  assert.throws(
    () => runCli("draft-invalid-content"),
    /CARD_ASSET_HASH_MISMATCH/,
  );
  assert.equal(archiveFiles(f.out).length, 2);
});
