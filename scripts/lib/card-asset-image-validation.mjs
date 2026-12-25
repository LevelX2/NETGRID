import { createRequire } from "node:module";
import { hasCompleteWebpRiffHeader } from "./card-asset-zip.mjs";

// Use the existing card-images package's pinned decoder, not a second image
// library or an external executable. Decoding applies to the actual bound bytes.
const require = createRequire(
  new URL("../../packages/card-images/package.json", import.meta.url),
);
const sharp = require("sharp");
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export async function validateAssetImage(
  bytes,
  { format, width, height, sourcePath = "asset" },
) {
  if (
    !Buffer.isBuffer(bytes) ||
    (format === "webp"
      ? !hasCompleteWebpRiffHeader(bytes)
      : format === "png"
        ? !bytes.subarray(0, 8).equals(pngSignature)
        : true)
  )
    throw Error("card_asset_image_format:" + sourcePath);
  try {
    const image = sharp(bytes, {
      failOn: "warning",
      limitInputPixels: 64 * 1024 * 1024,
    });
    const data = await image.metadata();
    if (
      data.format !== format ||
      !data.width ||
      !data.height ||
      (data.pages ?? 1) !== 1 ||
      (width != null && data.width !== width) ||
      (height != null && data.height !== height)
    )
      throw Error(
        "format_or_dimensions:" +
          data.format +
          ":" +
          data.width +
          "x" +
          data.height,
      );
    const decoded = await image.raw().toBuffer({ resolveWithObject: true });
    if (
      decoded.info.width !== data.width ||
      decoded.info.height !== data.height ||
      decoded.data.length !==
        decoded.info.width * decoded.info.height * decoded.info.channels
    )
      throw Error("decode_size");
    return { format: data.format, width: data.width, height: data.height };
  } catch (error) {
    throw Error("card_asset_image_decode:" + sourcePath + ":" + error.message, {
      cause: error,
    });
  }
}
