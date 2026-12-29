import { writeCardAssetWorkspaceConfig } from "./lib/card-asset-workspace.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { encodeFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
import { activateCardImageManifests } from "./activate-card-image-manifests.mjs";
import { pruneCardImageDerivatives } from "./prune-card-image-derivatives.mjs";
import { crc32, deflateSync } from "node:zlib";

function chunk(kind, bytes) {
  const body = Buffer.concat([Buffer.from(kind), bytes]);
  const length = Buffer.alloc(4),
    crc = Buffer.alloc(4);
  length.writeUInt32BE(bytes.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(756);
header.writeUInt32BE(1056, 4);
header[8] = 8;
header[9] = 6;
const webp = await encodeFullCardImage(
  Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.alloc((756 * 4 + 1) * 1056))),
    chunk("IEND", Buffer.alloc(0)),
  ]),
);
const sha256 = createHash("sha256").update(webp).digest("hex");

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "netgrid-image-prune-"));
  writeCardAssetWorkspaceConfig({ root, mode: "git", profile: "full" });
  t.after(() => rm(root, { recursive: true, force: true }));
  execFileSync("git", ["init", "--quiet"], { cwd: root, windowsHide: true });
  const put = async (file, bytes) => {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), bytes);
  };
  const json = (file, value) => put(file, JSON.stringify(value));
  const current = `generated-example/printing-en-${sha256.slice(0, 16)}.webp`;
  const old = "generated-example/printing-en-0123456789abcdef.png";
  await json("scripts/card-image-manifests.json", {
    families: [
      {
        id: "example",
        exportName: "exampleCardImageData",
        schemaVersion: "generated-card-images-v1",
        cardCount: 1,
        languages: ["en"],
      },
    ],
  });
  await json("scripts/release-product-boundary.json", {
    classifications: [
      {
        id: "product_optional",
        patterns: ["data/card-assets/**", "data/local-assets/card-images/**"],
      },
    ],
  });
  await json("data/card-assets/localized/de/cards.de.json", { cards: [] });
  await json("data/card-assets/example/cards.images.json", {
    schemaVersion: "generated-card-images-v1",
    status: "complete",
    imageFormat: "full_card",
    assetDirectory: "generated-example",
    cards: [
      {
        cardId: 1,
        printingId: "printing",
        title: { en: "Card" },
        en: { file: current, sha256 },
      },
    ],
  });
  await put("data/local-assets/card-images/" + current, webp);
  await put(
    "data/local-assets/card-images/" + old,
    Buffer.from("replaced card"),
  );
  await put(
    "data/card-assets/example/art/original.png",
    Buffer.from("original illustration"),
  );
  await put(
    "data/local-assets/card-images/generated-example/pending.render.png",
    Buffer.from("ongoing render"),
  );
  await put("packages/runtime-data/src/display-assets.ts", "// current\n");
  await activateCardImageManifests({ root });
  return { root, current, old, put };
}

test("dry run measures replaced cards while retaining originals, live cards and unfinished renders", async (t) => {
  const f = await fixture(t);
  const result = await pruneCardImageDerivatives({ root: f.root });
  const replacedBytes = Buffer.byteLength("replaced card");
  assert.deepEqual(
    [
      result.images,
      result.bytes,
      result.removed.map(({ file, bytes }) => [file, bytes]),
    ],
    [
      1,
      replacedBytes,
      [["data/local-assets/card-images/" + f.old, replacedBytes]],
    ],
  );
  assert.equal(result.write, false);
  assert.equal(
    (
      await readFile(path.join(f.root, "data/local-assets/card-images", f.old))
    ).toString(),
    "replaced card",
  );
  await pruneCardImageDerivatives({ root: f.root, write: true });
  await assert.rejects(
    readFile(path.join(f.root, "data/local-assets/card-images", f.old)),
    { code: "ENOENT" },
  );
  assert.deepEqual(
    await readFile(
      path.join(f.root, "data/local-assets/card-images", f.current),
    ),
    webp,
  );
  assert.equal(
    (
      await readFile(
        path.join(f.root, "data/card-assets/example/art/original.png"),
      )
    ).toString(),
    "original illustration",
  );
  assert.equal(
    (
      await readFile(
        path.join(
          f.root,
          "data/local-assets/card-images/generated-example/pending.render.png",
        ),
      )
    ).toString(),
    "ongoing render",
  );
});

test("a remaining current consumer prevents deletion", async (t) => {
  const f = await fixture(t);
  await f.put(
    "gallery.html",
    `<img src="data/local-assets/card-images/${f.old}">`,
  );
  const result = await pruneCardImageDerivatives({ root: f.root, write: true });
  assert.equal(result.images, 0);
  assert.equal(result.retained[0].consumer, "gallery.html");
});

test("a broken active image blocks the whole cleanup before any old file is removed", async (t) => {
  const f = await fixture(t);
  await f.put(
    "data/local-assets/card-images/" + f.current,
    Buffer.from("interrupted render"),
  );
  await assert.rejects(
    pruneCardImageDerivatives({ root: f.root, write: true }),
    { code: "CARD_IMAGE_WEBP_INVALID" },
  );
  assert.equal(
    (
      await readFile(path.join(f.root, "data/local-assets/card-images", f.old))
    ).toString(),
    "replaced card",
  );
});
