import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, readFile, readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateFullCardImage } from "../packages/card-images/src/full-card-encoding.ts";
import { activateCardImageManifests } from "./activate-card-image-manifests.mjs";
import { cardAssetRenderAccess } from "./lib/card-asset-render-paths.mjs";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const json = async (root, file) =>
  JSON.parse(await readFile(path.join(root, file), "utf8"));

async function referencedImages(root) {
  const files = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: root, encoding: "utf8", maxBuffer: 16_000_000, windowsHide: true },
  )
    .split("\0")
    .filter(Boolean);
  const references = new Map();
  for (const file of new Set(files)) {
    // This historical, explicit deletion list is not a consumer of its targets.
    if (file === "scripts/cleanup-netgrid-obsolete.plan.json") continue;
    if (
      !/\.(?:md|json|mjs|js|ts|tsx|html|css|svg|txt|ps1|yml|yaml)$/.test(file)
    )
      continue;
    let text;
    try {
      text = await readFile(path.join(root, file), "utf8");
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    for (const match of text.matchAll(
      /(?:generated-[a-z0-9-]+\/|rendered\/full\/)[a-z0-9_-]+\.(?:png|webp)|[a-z0-9_-]+-(?:de|en|fr)-[a-f0-9]{16}\.(?:png|webp)/g,
    )) {
      references.set(match[0], file);
      if (match[0].startsWith("generated-"))
        references.set(path.posix.basename(match[0]), file);
    }
  }
  return references;
}

/** Only complete card derivatives in explicit runtime directories are candidates. */
export async function pruneCardImageDerivatives({
  root = repositoryRoot,
  write = false,
  familyIds,
} = {}) {
  root = path.resolve(root);
  const access = cardAssetRenderAccess(root, { write });
  await activateCardImageManifests({ root, check: true });
  if (access.workspace.mode === "packages")
    return { write, images: 0, bytes: 0, removed: [], retained: [] };
  const { families } = await json(root, "scripts/card-image-manifests.json");
  if (familyIds?.some((id) => !families.some((family) => family.id === id)))
    throw Error("Unknown image family requested for cleanup.");
  const directories = [];
  for (const family of families) {
    if (familyIds && !familyIds.includes(family.id)) continue;
    const manifest = await json(
      root,
      `data/card-assets/${family.id}/cards.images.json`,
    );
    directories.push({
      directory: `data/local-assets/card-images/generated-${family.id}`,
      current: new Set(
        manifest.cards.flatMap((card) =>
          ["de", "en", "fr"]
            .filter((lang) => card[lang])
            .map((lang) => path.posix.basename(card[lang].file)),
        ),
      ),
      printings: new Set(manifest.cards.map((card) => card.printingId)),
      generated: true,
    });
  }
  if (!familyIds) {
    const localized = await json(
      root,
      "data/card-assets/localized/de/cards.de.json",
    );
    for (const card of localized.cards) {
      if (card.rendered?.full !== `rendered/full/${card.printingId}.webp`)
        throw Error(`Invalid localized full-image binding: ${card.printingId}`);
      const file = `data/card-assets/localized/de/${card.rendered.full}`;
      await validateFullCardImage(
        await access.readGame(
          path.join(root, file),
          card.rendered.fullSha256,
          card.rendered.fullByteSize,
          card.printingId,
          "de",
        ),
        file,
      );
    }
    if (localized.cards.length)
      directories.push({
        directory: "data/card-assets/localized/de/rendered/full",
        current: new Set(
          localized.cards.map((card) =>
            path.posix.basename(card.rendered.full),
          ),
        ),
        printings: new Set(localized.cards.map((card) => card.printingId)),
        generated: false,
      });
  }
  const references = await referencedImages(root);
  const removed = [],
    retained = [];
  for (const group of directories) {
    const directory = access.output(group.directory);
    if (access.workspace.mode === "draft") {
      try {
        await lstat(directory);
      } catch (error) {
        if (error.code === "ENOENT") continue;
        throw error;
      }
    }
    if (
      !directory.startsWith(root + path.sep) ||
      (await lstat(directory)).isSymbolicLink()
    )
      throw Error(`Unsafe card-image directory: ${group.directory}`);
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (!entry.isFile() || group.current.has(entry.name)) continue;
      const match = group.generated
        ? /^([a-z0-9_-]+)-(de|en|fr)-[a-f0-9]{16}\.(?:png|webp)$/.exec(
            entry.name,
          )
        : /^([a-z0-9_-]+)\.(?:png|webp)$/.exec(entry.name);
      if (!match || !group.printings.has(match[1])) continue;
      const key = group.generated
        ? `${path.basename(directory)}/${entry.name}`
        : `rendered/full/${entry.name}`;
      const consumer =
        references.get(key) ??
        (group.generated ? references.get(entry.name) : undefined);
      const file = path.join(directory, entry.name);
      if (consumer) {
        retained.push({ file: `${group.directory}/${entry.name}`, consumer });
        continue;
      }
      const bytes = await readFile(file);
      const fingerprint = hash(bytes);
      if (write) {
        // Do not remove a file that changed after its candidate was inspected.
        if (hash(await readFile(file)) !== fingerprint)
          throw Error(`Card image changed during cleanup: ${file}`);
        await unlink(file);
      }
      removed.push({
        file: `${group.directory}/${entry.name}`,
        bytes: bytes.length,
      });
    }
  }
  return {
    write,
    images: removed.length,
    bytes: removed.reduce((sum, item) => sum + item.bytes, 0),
    removed,
    retained,
  };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--write")) throw Error("Expected [--write].");
  pruneCardImageDerivatives({ write: args.includes("--write") })
    .then((result) => {
      process.stdout.write(
        JSON.stringify({ ...result, removed: undefined }) + "\n",
      );
    })
    .catch((error) => {
      process.stderr.write(
        JSON.stringify({
          code: error.code,
          file: error.file,
          message: error.message,
        }) + "\n",
      );
      process.exitCode = 1;
    });
}
