// Static design documents keep their source paths. Rebase local links in
// disposable text previews, without staging any image under a Git path.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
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
for (const [collect, resolve] of [
  [collectProductionBindings, active.resolveProductionImage],
  [collectCardAssetBindings, active.resolveGameImage],
]) {
  const { bindings } = await collect({
    root,
    verifyFiles: false,
    requireComplete: true,
  });
  for (const binding of bindings)
    assets.set(binding.sourcePath, () => resolve(binding).absolutePath);
}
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
  const pattern = file.endsWith(".html")
    ? /(?:src|href)="([^"]+)"/g
    : /\]\(([^) \n]+)\)/g;
  for (const match of source.matchAll(pattern)) {
    const [url] = match[1].split(/[?#]/);
    if (!url || /^(?:[a-z]+:|\/)/i.test(url)) continue;
    const target = path.posix.join(
      path.posix.dirname(file),
      decodeURIComponent(url),
    );
    if (assets.has(target)) {
      if (!images.has(target)) images.set(target, assets.get(target)());
      links++;
    }
    const start = match.index + match[0].length - 1 - match[1].length;
    references.push({ target, start, end: start + url.length });
  }
  if (!references.some(({ target }) => images.has(target))) continue;
  // Galleries can also reference older faces still tracked in Git.
  // A sparse profile can omit these even after a full package selection.
  if (file.endsWith(".html"))
    for (const { target } of references)
      if (!images.has(target) && !existsSync(path.join(root, target)))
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
