import path from "node:path";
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
