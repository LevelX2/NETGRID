// Resolve the current card editions and rebase local links in offline text previews.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { currentGalleryPaths } from "./lib/card-gallery-images.mjs";
import { collectCardAssetBindings } from "./lib/card-asset-bindings.mjs";
import { collectProductionBindings } from "./lib/card-production-bindings.mjs";
import {
  readCardAssetWorkspace,
  workspaceLocalTextPath,
} from "./lib/card-asset-workspace.mjs";

const root = path.resolve(import.meta.dirname, "..");
const active = readCardAssetWorkspace({ root });
if (!active.gameVersion || !active.productionVersion)
  throw Error("CARD_ASSET_DOCS_FULL_REQUIRED");

const assets = new Map();
const options = { root, verifyFiles: false, requireComplete: true };
const { bindings: production } = await collectProductionBindings(options);
const { bindings: game } = await collectCardAssetBindings(options);
for (const b of production)
  assets.set(b.sourcePath, () => active.resolveProductionImage(b).absolutePath);
for (const b of game)
  assets.set(b.sourcePath, () => active.resolveGameImage(b).absolutePath);
const currentFace = currentGalleryPaths(game);
const files = execFileSync(
  "git",
  ["ls-files", "-z", "--", "docs/*.md", "docs/*.html", "data/card-assets/*.md"],
  { cwd: root, encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
const previews = new Map();
const images = new Map();
let links = 0;
for (const file of files) {
  const source = readFileSync(path.join(root, file), "utf8");
  const references = [];
  const gallery =
    file.endsWith("/gallery.html") || file.startsWith("docs/set-design/");
  // Markdown galleries also embed original artwork with <a> and <img>.
  const pattern = file.endsWith(".html")
    ? /(?:src|href)="([^"]+)"/g
    : /\]\(([^) \n]+)\)|<(?:a|img)\b[^>]*?\b(?:src|href)="([^"]+)"/gi;
  for (const match of source.matchAll(pattern)) {
    const ref = match[1] ?? match[2];
    const [url] = ref.split(/[?#]/);
    if (!url || /^(?:[a-z]+:|\/)/i.test(url)) continue;
    const original = path.posix.join(
      path.posix.dirname(file),
      decodeURIComponent(url),
    );
    const target = gallery ? currentFace(original) : original;
    if (assets.has(target)) {
      if (!images.has(target)) images.set(target, assets.get(target)());
      links++;
    }
    const start = match.index + match[0].length - 1 - ref.length;
    references.push({ target, start, end: start + url.length });
  }
  if (!references.some(({ target }) => images.has(target))) continue;
  if (gallery)
    for (const { target } of references)
      if (
        !images.has(target) &&
        (file.endsWith(".html") || /\.(?:webp|png)$/i.test(target)) &&
        !existsSync(path.join(root, target))
      )
        throw Error("CARD_ASSET_DOCS_CHECKOUT_INCOMPLETE:" + target);
  previews.set(file, {
    output: workspaceLocalTextPath(root, "output/card-asset-docs/" + file),
    source,
    references,
  });
}
for (const { output, source, references } of previews.values()) {
  let text = source;
  for (const { target, start, end } of references.reverse()) {
    const dest =
      images.get(target) ??
      previews.get(target)?.output ??
      path.join(root, target);
    const url = path
      .relative(path.dirname(output), dest)
      .split(path.sep)
      .map(encodeURIComponent)
      .join("/");
    text = text.slice(0, start) + url + text.slice(end);
  }
  mkdirSync(path.dirname(output), { recursive: true });
  writeFileSync(output, text);
}
console.log(
  JSON.stringify({ documents: previews.size, images: images.size, links }),
);
