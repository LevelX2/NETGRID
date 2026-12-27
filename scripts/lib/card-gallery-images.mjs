import path from "node:path";
import { collectCardAssetBindings } from "./card-asset-bindings.mjs";
import { readCardAssetWorkspace } from "./card-asset-workspace.mjs";

// Only the HTML source is tracked. Playwright creates the output directory.
export function gallerySheetDirectory(root, directory) {
  return path.join(root, "output/card-gallery-sheets", path.basename(directory));
}

// A gallery shows the current edition. Its source URL can predate a render.
// Only generated game faces have this format. Keep family, printing and language.
const generated =
  /^(data\/local-assets\/card-images\/generated-[a-z0-9-]+\/[a-z0-9_-]+-(?:de|en|fr))-[a-f0-9]{16}\.webp$/;

export function currentGalleryPaths(bindings) {
  const paths = new Map();
  for (const { sourcePath } of bindings) {
    const key = generated.exec(sourcePath)?.[1];
    if (!key) continue;
    if (paths.has(key)) throw Error("CARD_GALLERY_AMBIGUOUS:" + key);
    paths.set(key, sourcePath);
  }
  return (sourcePath) => {
    const key = generated.exec(sourcePath)?.[1];
    if (!key) return sourcePath;
    const current = paths.get(key);
    if (!current) throw Error("CARD_GALLERY_UNBOUND:" + sourcePath);
    return current;
  };
}

// Gallery generators take paths from the current manifests. Require that exact
// binding for both the HTML gallery and the corresponding review sheets.
export async function galleryImageReader(root) {
  const active = readCardAssetWorkspace({ root });
  const { bindings } = await collectCardAssetBindings({
    root,
    verifyFiles: false,
  });
  const images = new Map(bindings.map((b) => [b.sourcePath, b]));
  return (file) => {
    const source = path.relative(root, file).split(path.sep).join("/");
    const binding = images.get(source);
    if (!binding) throw Error("CARD_GALLERY_UNBOUND:" + source);
    return active.resolveGameImage(binding).bytes;
  };
}
