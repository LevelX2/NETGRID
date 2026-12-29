import { writeCardAssetWorkspaceConfig } from "./lib/card-asset-workspace.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { processSetCovers } from "./lib/set-covers.mjs";
import { crc32, deflateSync } from "node:zlib";
import {
  activateCardImageManifests,
  retainFrenchEditions,
} from "./activate-card-image-manifests.mjs";
import { encodeFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";

const output = "packages/runtime-data/src/display-assets.ts";
const browserOutput = "data/card-assets/browser-display-assets.json";

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, crc]);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(756);
header.writeUInt32BE(1056, 4);
header[8] = 8;
header[9] = 6;
const png = Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"),
  pngChunk("IHDR", header),
  pngChunk("IDAT", deflateSync(Buffer.alloc((756 * 4 + 1) * 1056))),
  pngChunk("IEND", Buffer.alloc(0)),
]);
const webp = await encodeFullCardImage(png);

async function fixture(t) {
  const root = await mkdtemp(
    path.join(os.tmpdir(), "netgrid-manifest-activation-"),
  );
  writeCardAssetWorkspaceConfig({ root, mode: "git", profile: "full" });
  t.after(() => rm(root, { recursive: true, force: true }));
  async function put(file, content) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), content);
  }
  async function json(file, data) {
    await put(file, JSON.stringify(data));
  }
  const family = (id) => ({
    id,
    exportName: `${id}CardImageData`,
    schemaVersion: "generated-card-images-v1",
    cardCount: 1,
    languages: ["de", "en"],
  });
  const active = family("active");
  const pending = family("pending");
  const config = { families: [active] };
  await json("scripts/card-image-manifests.json", config);
  await json("scripts/release-product-boundary.json", {
    classifications: [
      {
        id: "product_optional",
        patterns: ["data/card-assets/**", "data/local-assets/card-images/**"],
      },
    ],
  });
  await json("data/card-assets/localized/de/cards.de.json", { cards: [] });
  await put(output, "// Existing live imports\n");
  async function manifest(family, cardId, bytes = webp) {
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const card = {
      cardId,
      printingId: family.id,
      title: { de: "Karte", en: "Card" },
    };
    for (const language of ["de", "en"]) {
      card[language] = {
        sha256,
        file: `generated-${family.id}/${family.id}-${language}-${sha256.slice(0, 16)}.webp`,
      };
      await put(`data/local-assets/card-images/${card[language].file}`, bytes);
    }
    const data = {
      schemaVersion: family.schemaVersion,
      status: "complete",
      imageFormat: "full_card",
      assetDirectory: `generated-${family.id}`,
      cards: [card],
    };
    await json(`data/card-assets/${family.id}/cards.images.json`, data);
    return data;
  }
  await manifest(active, 1);
  await activateCardImageManifests({ root });
  const liveSource = await readFile(path.join(root, output), "utf8");
  const liveBrowserSource = await readFile(
    path.join(root, browserOutput),
    "utf8",
  );
  config.families.push(pending);
  await json("scripts/card-image-manifests.json", config);
  return {
    root,
    json,
    put,
    config,
    pending,
    manifest,
    liveSource,
    liveBrowserSource,
  };
}

async function remainsLive(f, code) {
  await assert.rejects(activateCardImageManifests({ root: f.root }), { code });
  assert.equal(await readFile(path.join(f.root, output), "utf8"), f.liveSource);
  assert.equal(
    await readFile(path.join(f.root, browserOutput), "utf8"),
    f.liveBrowserSource,
  );
  assert.deepEqual(await readdir(path.dirname(path.join(f.root, output))), [
    "display-assets.ts",
  ]);
}

test("a declared family with no manifest leaves the live module untouched", async (t) => {
  const f = await fixture(t);
  await remainsLive(f, "CARD_IMAGE_FILE_UNAVAILABLE");
});

test("malformed manifest data reports a structured error without changing live imports", async (t) => {
  const f = await fixture(t);
  await f.put("data/card-assets/pending/cards.images.json", "null");
  await remainsLive(f, "CARD_IMAGE_JSON_INVALID");
});

for (const [label, change, code] of [
  [
    "pending generation",
    (data) => {
      data.status = "generating";
    },
    "CARD_IMAGE_MANIFEST_INCOMPLETE",
  ],
  [
    "missing cards",
    (data) => {
      data.cards = [];
    },
    "CARD_IMAGE_MANIFEST_INCOMPLETE",
  ],
  [
    "missing language",
    (data) => {
      delete data.cards[0].de;
    },
    "CARD_IMAGE_EDITION_INCOMPLETE",
  ],
  [
    "duplicate card ID",
    (data) => {
      data.cards[0].cardId = 1;
    },
    "CARD_IMAGE_ID_INVALID",
  ],
  [
    "wrong asset directory",
    (data) => {
      data.assetDirectory = "generated-other";
    },
    "CARD_IMAGE_MANIFEST_INCOMPLETE",
  ],
]) {
  test(`${label} cannot activate a new family`, async (t) => {
    const f = await fixture(t);
    const data = await f.manifest(f.pending, 2);
    change(data);
    await f.json("data/card-assets/pending/cards.images.json", data);
    await remainsLive(f, code);
  });
}

test("a complete manifest with an absent image cannot be activated", async (t) => {
  const f = await fixture(t);
  const data = await f.manifest(f.pending, 2);
  await rm(
    path.join(f.root, "data/local-assets/card-images", data.cards[0].en.file),
  );
  await remainsLive(f, "CARD_IMAGE_FILE_UNAVAILABLE");
});

test("bound byte lengths and fixed-file hashes must match before publishing browser metadata", async (t) => {
  const f = await fixture(t);
  const data = await f.manifest(f.pending, 2);
  data.cards[0].en.byteSize = webp.length + 1;
  await f.json("data/card-assets/pending/cards.images.json", data);
  await remainsLive(f, "CARD_IMAGE_SIZE_MISMATCH");
  data.cards[0].en.byteSize = webp.length;
  await f.json("data/card-assets/pending/cards.images.json", data);
  const sha256 = createHash("sha256").update(webp).digest("hex");
  const fixed = {
    cardId: 3,
    printingId: "fixed",
    localizedTitle: "Fest",
    displayOnly: true,
    rendered: {
      full: "rendered/full/fixed.webp",
      fullByteSize: webp.length,
      fullSha256: sha256,
    },
  };
  await f.json("data/card-assets/localized/de/cards.de.json", {
    cards: [fixed],
  });
  await f.put("data/card-assets/localized/de/rendered/full/fixed.webp", webp);
  f.config.systemIdentities = [
    {
      cardId: 4,
      printingId: "identity",
      file: "generated-identities/identity.webp",
      byteSize: webp.length,
      sha256,
    },
  ];
  await f.json("scripts/card-image-manifests.json", f.config);
  await f.put(
    "data/local-assets/card-images/generated-identities/identity.webp",
    webp,
  );
  await activateCardImageManifests({ root: f.root });
  const browser = JSON.parse(
    await readFile(path.join(f.root, browserOutput), "utf8"),
  );
  assert.equal(
    browser.localizedDeCardSkinData.cards[0].rendered.fullSha256,
    sha256,
  );
  assert.equal(browser.systemIdentities[0].byteSize, webp.length);
  assert.equal(
    browser.fullCardImageCollections[1].data.cards[0].en.byteSize,
    webp.length,
  );
  const before = await readFile(path.join(f.root, browserOutput), "utf8");
  await f.put(
    "data/local-assets/card-images/generated-identities/identity.webp",
    Buffer.alloc(webp.length),
  );
  await assert.rejects(activateCardImageManifests({ root: f.root }), {
    code: "CARD_IMAGE_WEBP_INVALID",
  });
  assert.equal(
    await readFile(path.join(f.root, browserOutput), "utf8"),
    before,
  );
});

test("a verified decode is reused only after reading and hashing every edition again", async (t) => {
  const f = await fixture(t);
  const data = await f.manifest(f.pending, 2);
  const options = {
    root: f.root,
    onValidation: (report) =>
      assert.deepEqual(report, { files: 4, decoded: 0 }),
  };
  await activateCardImageManifests(options);
  await f.put(
    `data/local-assets/card-images/${data.cards[0].en.file}`,
    Buffer.from("changed"),
  );
  await assert.rejects(activateCardImageManifests(options), {
    code: "CARD_IMAGE_WEBP_INVALID",
  });
});

test("new identical editions share one successful decode in a parallel batch", async (t) => {
  const f = await fixture(t);
  const pixels = Buffer.alloc((756 * 4 + 1) * 1056);
  pixels[4] = 255;
  const bytes = await encodeFullCardImage(
    Buffer.concat([
      png.subarray(0, 33),
      pngChunk("IDAT", deflateSync(pixels)),
      pngChunk("IEND", Buffer.alloc(0)),
    ]),
  );
  await f.manifest(f.pending, 2, bytes);
  await activateCardImageManifests({
    root: f.root,
    onValidation: (report) =>
      assert.deepEqual(report, { files: 4, decoded: 1 }),
  });
});

test("parallel decodes report the first invalid edition and never cache a failed decode", async (t) => {
  const f = await fixture(t);
  const broken = Buffer.from(webp);
  broken[20] ^= 0xff; // Corrupt the image payload while retaining the complete RIFF container.
  const data = await f.manifest(f.pending, 2, broken);
  const later = Buffer.from("truncated");
  const sha256 = createHash("sha256").update(later).digest("hex");
  const file = `generated-pending/pending-en-${sha256.slice(0, 16)}.webp`;
  data.cards[0].en = { file, sha256 };
  await f.put("data/local-assets/card-images/" + file, later);
  await f.json("data/card-assets/pending/cards.images.json", data);
  for (let attempt = 0; attempt < 2; attempt++)
    await assert.rejects(activateCardImageManifests({ root: f.root }), {
      code: "CARD_IMAGE_WEBP_INVALID",
      file: "data/local-assets/card-images/" + data.cards[0].de.file,
    });
  assert.equal(await readFile(path.join(f.root, output), "utf8"), f.liveSource);
  assert.equal(
    await readFile(path.join(f.root, browserOutput), "utf8"),
    f.liveBrowserSource,
  );
});

test("a changed image cannot be activated under the old hash", async (t) => {
  const f = await fixture(t);
  const data = await f.manifest(f.pending, 2);
  await f.put(
    `data/local-assets/card-images/${data.cards[0].en.file}`,
    Buffer.from("interrupted render"),
  );
  await remainsLive(f, "CARD_IMAGE_WEBP_INVALID");
});

test("a correctly hashed but truncated WebP cannot be activated", async (t) => {
  const f = await fixture(t);
  await f.manifest(f.pending, 2, webp.subarray(0, -12));
  await remainsLive(f, "CARD_IMAGE_WEBP_INVALID");
});

test("a missing product classification prevents activation", async (t) => {
  const f = await fixture(t);
  await f.manifest(f.pending, 2);
  await f.json("scripts/release-product-boundary.json", {
    classifications: [],
  });
  await remainsLive(f, "CARD_IMAGE_CLASSIFICATION_MISSING");
});

test("check mode detects early edits without rewriting the live module", async (t) => {
  const f = await fixture(t);
  await f.manifest(f.pending, 2);
  await assert.rejects(
    activateCardImageManifests({ root: f.root, check: true }),
    { code: "CARD_IMAGE_IMPORTS_STALE" },
  );
  assert.equal(await readFile(path.join(f.root, output), "utf8"), f.liveSource);
});

test("only complete families are registered, and reruns preserve the generated module", async (t) => {
  const f = await fixture(t);
  await f.manifest(f.pending, 2);
  assert.deepEqual(await activateCardImageManifests({ root: f.root }), {
    families: 2,
    cards: 2,
  });
  const activated = await readFile(path.join(f.root, output), "utf8");
  assert.match(activated, /import pendingCardImageData from/);
  assert.match(activated, /export const fullCardImageCollections =/);
  await activateCardImageManifests({ root: f.root, check: true });
  await activateCardImageManifests({ root: f.root });
  assert.equal(await readFile(path.join(f.root, output), "utf8"), activated);
});

test("the browser index includes every edition and title without production evidence", async (t) => {
  const f = await fixture(t);
  const data = await f.manifest(f.pending, 2);
  data.cards[0].artPrompt = "Production-only illustration instructions";
  data.cards[0].en.layout = { ruleFont: 36 };
  data.cards[0].title.fr = "Carte";
  data.cards[0].fr = {
    ...data.cards[0].en,
    file: data.cards[0].en.file.replace("-en-", "-fr-"),
  };
  await f.put(`data/local-assets/card-images/${data.cards[0].fr.file}`, webp);
  await f.json("data/card-assets/pending/cards.images.json", data);
  await f.json("data/card-assets/localized/de/cards.de.json", {
    cards: [
      {
        cardId: 3,
        printingId: "german_card",
        displayOnly: true,
        localizedTitle: "Deutsche Karte",
        artPrompt: "Production-only German illustration instructions",
        rendered: { full: "rendered/full/german_card.webp" },
      },
    ],
  });
  await activateCardImageManifests({ root: f.root });
  const index = JSON.parse(
    await readFile(path.join(f.root, browserOutput), "utf8"),
  );
  const projected = index.fullCardImageCollections
    .filter((collection) => collection.assetDirectory === data.assetDirectory)
    .flatMap((collection) => collection.data.cards);
  assert.deepEqual(projected, [
    {
      cardId: 2,
      printingId: "pending",
      title: { de: "Karte", en: "Card", fr: "Carte" },
      en: { file: data.cards[0].en.file, sha256: data.cards[0].en.sha256 },
      de: data.cards[0].de,
      fr: { file: data.cards[0].fr.file, sha256: data.cards[0].fr.sha256 },
    },
  ]);
  assert.deepEqual(index.localizedDeCardSkinData.cards, [
    {
      cardId: 3,
      printingId: "german_card",
      displayOnly: true,
      localizedTitle: "Deutsche Karte",
      rendered: { full: "rendered/full/german_card.webp" },
    },
  ]);
  await activateCardImageManifests({ root: f.root, check: true });
});

test("check mode detects a stale browser projection even when imports are current", async (t) => {
  const f = await fixture(t);
  await f.manifest(f.pending, 2);
  await activateCardImageManifests({ root: f.root });
  await f.put(browserOutput, f.liveBrowserSource);
  await assert.rejects(
    activateCardImageManifests({ root: f.root, check: true }),
    {
      code: "CARD_IMAGE_BROWSER_INDEX_STALE",
      file: browserOutput,
    },
  );
  assert.equal(
    await readFile(path.join(f.root, browserOutput), "utf8"),
    f.liveBrowserSource,
  );
});

test("an invalid localized display binding cannot publish either output", async (t) => {
  const f = await fixture(t);
  await f.manifest(f.pending, 2);
  await f.json("data/card-assets/localized/de/cards.de.json", {
    cards: [
      {
        cardId: 3,
        printingId: "broken",
        displayOnly: true,
        localizedTitle: "Broken",
        rendered: {},
      },
    ],
  });
  await remainsLive(f, "CARD_IMAGE_LOCALIZED_INDEX_INVALID");
});

test("family render retains the separately verified French edition only for the same printing and source", () => {
  const card = {
    cardId: 18,
    printingId: "trapdoor",
    title: { en: "Trapdoor" },
    printedSpecSHA256: "a".repeat(64),
  };
  const previous = {
    cards: [
      {
        ...card,
        title: { ...card.title, fr: "Trapdoor" },
        fr: { file: "trapdoor-fr.webp" },
      },
    ],
  };
  const rendered = { cards: [structuredClone(card)], languages: ["en"] };
  assert.deepEqual(retainFrenchEditions(previous, rendered, "test"), {
    ...previous,
    languages: ["en", "fr"],
  });
  for (const change of [
    { cardId: 19 },
    { printingId: "other" },
    { printedSpecSHA256: "b".repeat(64) },
  ]) {
    assert.throws(
      () =>
        retainFrenchEditions(
          previous,
          { cards: [{ ...card, ...change }] },
          "test",
        ),
      { code: "CARD_IMAGE_FRENCH_SOURCE_CHANGED" },
    );
  }
});

test("each selectable set has its own verified pack and source", async () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const { setCovers } = JSON.parse(
    await readFile(
      path.join(root, "scripts/card-image-manifests.json"),
      "utf8",
    ),
  );
  const hashes = setCovers.artSHA256;
  const [first, second] = Object.keys(hashes);
  await processSetCovers(root, setCovers, false);
  await assert.rejects(
    processSetCovers(root, { ...setCovers, artSHA256: {} }, false),
    { code: "SET_COVER_BINDINGS_INVALID" },
  );
  hashes[first] = hashes[second];
  await assert.rejects(processSetCovers(root, setCovers, false), {
    code: "SET_COVER_BINDINGS_INVALID",
  });
  hashes[first] = "0".repeat(64);
  await assert.rejects(processSetCovers(root, setCovers, false), {
    code: "SET_COVER_SOURCE_CHANGED",
  });
});
