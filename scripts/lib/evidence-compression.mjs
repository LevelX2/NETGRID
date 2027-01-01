import { createHash } from "node:crypto";
import { zstdCompressSync, zstdDecompressSync } from "node:zlib";

// Versioned TEXT keeps the SQLite column types and older plain rows readable.
const prefix = "netgrid-zstd-1:";
const checksum = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function packEvidence(text) {
  const bytes = Buffer.from(text);
  if (bytes.length > 512 * 1024 * 1024) throw Error("evidence_text_too_large");
  const payload = zstdCompressSync(bytes).toString("base64");
  return prefix + checksum(bytes) + ":" + payload;
}

export function unpackEvidence(text) {
  if (!text.startsWith("netgrid-zstd-")) return text;
  if (!text.startsWith(prefix) || text[prefix.length + 64] !== ":")
    throw Error("evidence_encoding_invalid");
  const payload = text.slice(prefix.length + 65);
  const packed = Buffer.from(payload, "base64");
  if (packed.toString("base64") !== payload)
    throw Error("evidence_payload_invalid");
  const bytes = zstdDecompressSync(packed, {
    maxOutputLength: 512 * 1024 * 1024,
  });
  if (checksum(bytes) !== text.slice(prefix.length, prefix.length + 64))
    throw Error("evidence_checksum_invalid");
  return bytes.toString("utf8");
}
