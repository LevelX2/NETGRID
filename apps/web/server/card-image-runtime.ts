import path from "node:path";
import { createHash } from "node:crypto";
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  realpathSync,
} from "node:fs";
import { readCardAssetWorkspace } from "../../../scripts/lib/card-asset-workspace.mjs";
import {
  resolveNetgridDataRoot,
  resolveNetgridCardImageRoot,
  resolveNetgridRepositoryRoot,
} from "@netgrid/card-images/paths";

// The Windows launcher and the standalone Next server both set cwd to
// app/apps/web. The MSI owns the adjacent product data on every upgrade.
const windowsRelease =
  process.env.NETGRID_RUNTIME_PROFILE === "release" &&
  process.platform === "win32";

const linuxRelease =
  process.env.NETGRID_RUNTIME_PROFILE === "release" &&
  process.platform === "linux";
const linuxSelectionRoot = linuxRelease
  ? process.env.NETGRID_LINUX_GAME_ASSET_ROOT
  : undefined;
const linuxSelectionSha = linuxRelease
  ? process.env.NETGRID_LINUX_GAME_ASSET_INDEX_SHA
  : undefined;

export const IMAGE_DIR = windowsRelease
  ? path.resolve(process.cwd(), "../../netgrid-images")
  : (linuxSelectionRoot ?? resolveNetgridCardImageRoot());
export const LOCALIZED_DE_IMAGE_DIR =
  windowsRelease || linuxSelectionRoot
    ? path.join(IMAGE_DIR, "de")
    : path.join(
        process.env.NETGRID_RUNTIME_PROFILE === "release"
          ? resolveNetgridDataRoot()
          : path.join(resolveNetgridRepositoryRoot(), "data"),
        "card-assets",
        "localized",
        "de",
      );

// The release keeps only bounded, reproducible non-personal derivatives.
export const GENERATED_PREVIEW_CACHE_DIR =
  process.env.NETGRID_RUNTIME_PROFILE === "release"
    ? path.join(resolveNetgridDataRoot(), "runtime", "card-image-previews")
    : undefined;

export class CardImageSelectionError extends Error {
  constructor() {
    super(
      "Die ausgewählten Kartenbilddaten sind nicht verfügbar oder ungültig.",
    );
    this.name = "CardImageSelectionError";
  }
}

/** The launched Linux release receives only the exact root-owned game
 * selection derived from its signed build/index. The route independently
 * checks the browser-manifest byte binding; never fall back to legacy data
 * folders when a required selected image is absent or corrupted. */
function resolveLinuxReleaseImage(query: {
  logicalPath: string;
  sha256: string | undefined;
  byteSize: number | undefined;
}) {
  if (
    !linuxSelectionRoot ||
    !path.isAbsolute(linuxSelectionRoot) ||
    !/^[a-f0-9]{64}$/.test(linuxSelectionSha ?? "") ||
    path.basename(linuxSelectionRoot) !== linuxSelectionSha ||
    !/^(?:generated-[a-z0-9-]+\/[a-z0-9_-]+\.webp|de\/rendered\/full\/[a-z0-9_-]+\.webp)$/.test(
      query.logicalPath,
    ) ||
    !/^[a-f0-9]{64}$/.test(query.sha256 ?? "") ||
    !Number.isSafeInteger(query.byteSize) ||
    query.byteSize! < 1 ||
    query.byteSize! >= 2 ** 31
  )
    throw new CardImageSelectionError();
  const base = path.resolve(linuxSelectionRoot);
  if (realpathSync(base) !== base) throw new CardImageSelectionError();
  const absolutePath = path.resolve(base, query.logicalPath);
  if (
    !absolutePath.startsWith(base + path.sep) ||
    realpathSync(absolutePath) !== absolutePath
  )
    throw new CardImageSelectionError();
  const st = lstatSync(absolutePath);
  if (!st.isFile() || st.isSymbolicLink() || st.size !== query.byteSize)
    throw new CardImageSelectionError();
  const fd = openSync(
    absolutePath,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const held = fstatSync(fd);
    if (
      !held.isFile() ||
      held.size !== query.byteSize ||
      held.dev !== st.dev ||
      held.ino !== st.ino
    )
      throw new CardImageSelectionError();
    const bytes = readFileSync(fd);
    if (
      bytes.length !== query.byteSize ||
      createHash("sha256").update(bytes).digest("hex") !== query.sha256
    )
      throw new CardImageSelectionError();
    return {
      absolutePath,
      bytes,
      versionKey: linuxSelectionSha + ":" + query.sha256,
    };
  } finally {
    closeSync(fd);
  }
}

/** Developer workspaces and installed Linux use separate verified selections;
 * Windows retains its existing installer-owned local paths. */
export function resolveSelectedCardImage(query: {
  logicalPath: string;
  printingId: string;
  edition: "en" | "de" | "fr" | "identity" | "test";
  sha256: string | undefined;
  byteSize: number | undefined;
}) {
  if (
    query.edition === "test" &&
    process.env.NETGRID_RUNTIME_PROFILE === "release"
  )
    throw new CardImageSelectionError();
  if (windowsRelease) return undefined;
  try {
    if (linuxRelease) return resolveLinuxReleaseImage(query);
    if (process.env.NETGRID_RUNTIME_PROFILE === "release") return undefined;
    const selection = readCardAssetWorkspace({
      root: resolveNetgridRepositoryRoot(),
    });
    if (selection.mode === "git") return undefined;
    if (!query.sha256 || !query.byteSize) throw new CardImageSelectionError();
    if (query.edition === "test")
      return selection.resolveTestImage({
        logicalPath: query.logicalPath,
        printingId: query.printingId,
        sha256: query.sha256,
        byteSize: query.byteSize,
      });
    return selection.resolveGameImage({
      logicalPath: query.logicalPath,
      printingId: query.printingId,
      language: query.edition,
      sha256: query.sha256,
      byteSize: query.byteSize,
    });
  } catch {
    throw new CardImageSelectionError();
  }
}
