import { createHash } from "node:crypto";
import { mkdir, readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { writeCardImageAtomically } from "../../packages/card-images/src/full-card-encoding.ts";
import { GENERATED_CARD_SET_METADATA } from "../../packages/shared/src/generated/card-set-metadata.ts";

const sharp = createRequire(
  new URL("../../apps/web/package.json", import.meta.url),
)("sharp");
const ids = GENERATED_CARD_SET_METADATA.filter(
  (set) => set.cardPoolRole !== "internal",
)
  .map((set) => set.setId)
  .sort();

function verify(ok, file, code) {
  if (!ok) throw Object.assign(new Error(`${code}: ${file}`), { code, file });
}

// The crimp and reflections are baked into the pack, so all pickers use the same print.
const foil =
  Buffer.from(`<svg width="384" height="624" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="gloss">
      <stop stop-color="#000" stop-opacity=".85"/>
      <stop offset=".04" stop-color="#fff" stop-opacity=".28"/>
      <stop offset=".08" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".89" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".96" stop-color="#fff" stop-opacity=".3"/>
      <stop offset="1" stop-color="#000" stop-opacity=".8"/>
    </linearGradient>
    <pattern id="crimp" width="8" height="24" patternUnits="userSpaceOnUse">
      <path fill="#43505d" d="M0 0h8v24H0z"/>
      <path fill="#b9c9d4" d="M1 0h3v24H1z"/>
      <path fill="#1e2833" d="M6 0h2v24H6z"/>
    </pattern>
  </defs>
  <path fill="url(#crimp)" d="M0 0h384v24H0z M0 600h384v24H0z"/>
  <path fill="url(#gloss)" d="M0 0h384v624H0z"/>
  <path stroke="#fff" opacity=".55" stroke-width="2" d="M0 23h384M0 601h384"/>
</svg>`);

export async function processSetCovers(root, family, render) {
  const sources = family?.artSHA256;
  verify(
    family?.id === "set-covers" &&
      sources &&
      isDeepStrictEqual(Object.keys(sources).sort(), ids) &&
      new Set(Object.values(sources)).size === ids.length,
    "scripts/card-image-manifests.json",
    "SET_COVER_BINDINGS_INVALID",
  );
  const web = path.join(root, "apps/web");
  const target = path.join(web, "public/set-covers");
  const { wordmark } = JSON.parse(
    await readFile(path.join(web, "lib/shell-images.json"), "utf8"),
  );
  const logo = await sharp(path.join(web, "public", wordmark))
    .resize(320)
    .png()
    .toBuffer();
  const packs = new Map();
  for (const id of ids) {
    const file = path.join(
      root,
      "data/card-assets/set-covers/art",
      id + ".png",
    );
    const art = await readFile(file);
    verify(
      createHash("sha256").update(art).digest("hex") === sources[id],
      file,
      "SET_COVER_SOURCE_CHANGED",
    );
    const { width, height, format } = await sharp(art).metadata();
    verify(
      format === "png" && width === 1024 && height === 1536,
      file,
      "SET_COVER_FORMAT_INVALID",
    );
    const output = path.join(target, id + ".webp");
    const pack = await sharp(art)
      .resize(384, 576)
      .extend({ top: 24, bottom: 24, left: 0, right: 0 })
      .composite([{ input: logo, left: 32, top: 48 }, { input: foil }])
      .webp({ lossless: true })
      .toBuffer();
    packs.set(output, pack);
  }
  // Validate every source before replacing any published cover.
  if (render) await mkdir(target, { recursive: true });
  for (const [output, pack] of packs) {
    if (render) await writeCardImageAtomically(output, pack);
    verify(pack.equals(await readFile(output)), output, "SET_COVER_OUTDATED");
  }
  verify(
    isDeepStrictEqual(
      (await readdir(target)).sort(),
      ids.map((id) => id + ".webp").sort(),
    ),
    target,
    "SET_COVER_FILES_INVALID",
  );
  return ids.length;
}
