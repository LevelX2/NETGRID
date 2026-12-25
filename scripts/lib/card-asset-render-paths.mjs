import path from "node:path";
import { readFile } from "node:fs/promises";
import {
  readCardAssetWorkspace,
  workspaceLocalTextPath,
} from "./card-asset-workspace.mjs";

export function cardAssetRenderAccess(root, { write = false } = {}) {
  root = path.resolve(root);
  const workspace = readCardAssetWorkspace({ root });
  if (write && workspace.mode === "packages")
    throw Error("CARD_ASSET_DRAFT_REQUIRED_FOR_RENDER");
  const relative = (file) => {
    const rel = path
      .relative(root, path.resolve(file))
      .split(path.sep)
      .join("/");
    if (!rel || rel === ".." || rel.startsWith("../") || path.isAbsolute(rel))
      throw Error("CARD_ASSET_RENDER_PATH:" + rel);
    return rel;
  };
  return {
    workspace,
    output(relativePath) {
      if (workspace.mode === "git") return path.join(root, relativePath);
      if (workspace.mode !== "draft")
        throw Error("CARD_ASSET_DRAFT_REQUIRED_FOR_RENDER");
      return workspace.draftOutputPath(relativePath);
    },
    textOutput(relativePath) {
      return workspace.mode === "git"
        ? path.join(root, relativePath)
        : workspaceLocalTextPath(root, relativePath);
    },
    async readArt(file, digest, byteSize, printingId, role) {
      if (workspace.mode === "git") return readFile(file);
      return workspace.resolveProductionImage({
        sourcePath: relative(file),
        sha256: digest,
        byteSize,
        printingId,
        role,
      }).bytes;
    },
    async readGame(file, digest, byteSize, printingId, language) {
      if (workspace.mode === "git") return readFile(file);
      const source = relative(file);
      const logical = source.startsWith("data/local-assets/card-images/")
        ? source.slice("data/local-assets/card-images/".length)
        : source.startsWith("data/card-assets/localized/de/rendered/full/")
          ? "de/" + source.slice("data/card-assets/localized/de/".length)
          : null;
      if (!logical) throw Error("CARD_ASSET_GAME_SOURCE_PATH:" + source);
      return workspace.resolveGameImage({
        logicalPath: logical,
        sha256: digest,
        byteSize,
        printingId,
        language,
      }).bytes;
    },
  };
}
