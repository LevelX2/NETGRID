import { crc32 } from "node:zlib";
import { ensure } from "./studio-error.ts";

export function validateArtworkPng(bytes: Buffer): void {
  ensure(
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    "ART_PNG_INVALID",
    "Gebundene Bilddatei ist kein PNG.",
    422,
  );
  let offset = 8;
  let chunks = 0;
  let data = false;
  let end = false;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    ensure(
      length <= bytes.length - offset - 12,
      "ART_PNG_INVALID",
      "PNG enthält unvollständige Bilddaten.",
      422,
    );
    const kind = bytes.toString("ascii", offset + 4, offset + 8);
    ensure(
      crc32(bytes.subarray(offset + 4, offset + 8 + length)) ===
        bytes.readUInt32BE(offset + 8 + length),
      "ART_PNG_INVALID",
      "PNG-Prüfsumme ist ungültig.",
      422,
    );
    if (chunks++ === 0) {
      ensure(
        kind === "IHDR" && length === 13,
        "ART_PNG_INVALID",
        "PNG-Bildheader fehlt.",
        422,
      );
      const width = bytes.readUInt32BE(offset + 8);
      const height = bytes.readUInt32BE(offset + 12);
      ensure(
        width > 0 && height > 0 && width <= 8192 && height <= 8192,
        "ART_PNG_INVALID",
        "PNG-Bildmaße sind unzulässig.",
        422,
      );
    } else
      ensure(
        kind !== "IHDR",
        "ART_PNG_INVALID",
        "PNG enthält doppelte Bildheader.",
        422,
      );
    if (kind === "IDAT") data = true;
    offset += length + 12;
    if (kind === "IEND") {
      ensure(
        length === 0 && data && offset === bytes.length,
        "ART_PNG_INVALID",
        "PNG-Bildabschluss ist ungültig.",
        422,
      );
      end = true;
      break;
    }
  }
  ensure(end, "ART_PNG_INVALID", "PNG-Bildabschluss fehlt.", 422);
}
