import path from "node:path";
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

export const IMAGE_DIR = windowsRelease
  ? path.resolve(process.cwd(), "../../netgrid-images")
  : resolveNetgridCardImageRoot();
export const LOCALIZED_DE_IMAGE_DIR = windowsRelease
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

/** Only a developer workspace uses explicit package/draft selection. The
 * installed product has its own existing image root and no workspace receipt. */
export function resolveSelectedCardImage(query: {
  logicalPath: string;
  printingId: string;
  language: "en" | "de" | "fr" | "identity";
  sha256: string | undefined;
  byteSize: number | undefined;
}) {
  if (process.env.NETGRID_RUNTIME_PROFILE === "release") return undefined;
  try {
    const selection = readCardAssetWorkspace({
      root: resolveNetgridRepositoryRoot(),
    });
    if (selection.mode === "git") return undefined;
    if (!query.sha256 || !query.byteSize) throw new CardImageSelectionError();
    return selection.resolveGameImage({
      ...query,
      sha256: query.sha256,
      byteSize: query.byteSize,
    });
  } catch {
    throw new CardImageSelectionError();
  }
}
