import path from "node:path";
import {
  resolveNetgridDataRoot,
  resolveNetgridCardImageRoot,
  resolveNetgridRepositoryRoot,
} from "@netgrid/card-images/paths";

export const IMAGE_DIR = resolveNetgridCardImageRoot();
export const LOCALIZED_DE_IMAGE_DIR = path.join(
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
