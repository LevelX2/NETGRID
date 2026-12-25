import { createHash } from "node:crypto";
import {
  closeSync,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  writeSync,
} from "node:fs";
import { crc32 } from "node:zlib";

export const archiveLimit = 2 ** 31;
export const entryName = (hash, kind = "game") =>
  "sha256/" + hash + (kind === "production" ? ".asset" : ".webp");

function hasImageHeader(bytes, size, kind) {
  return (
    hasCompleteWebpRiffHeader(bytes, size) ||
    (kind === "production" &&
      bytes.length >= 24 &&
      bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      bytes.readUInt32BE(8) === 13 &&
      bytes.toString("ascii", 12, 16) === "IHDR")
  );
}
const validHash = /^[a-f0-9]{64}$/;
const fixedDate = 33; // DOS 1980-01-01, 00:00:00.
const localLength = 30;
const centralLength = 46;
const endLength = 22;
const maxEntries = 65535 - 1;

export function hasCompleteWebpRiffHeader(bytes, size = bytes.length) {
  return (
    bytes.length >= 12 &&
    size >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP" &&
    bytes.readUInt32LE(4) === size - 8
  );
}

function fail(detail) {
  throw new Error("card_asset_zip_invalid:" + detail);
}
function written(fd, bytes) {
  for (let offset = 0; offset < bytes.length; ) {
    const n = writeSync(fd, bytes, offset, bytes.length - offset);
    if (!n) fail("short_write");
    offset += n;
  }
}
function readExactly(fd, length, offset) {
  const b = Buffer.alloc(length);
  for (let n = 0; n < length; ) {
    const count = readSync(fd, b, n, length - n, offset + n);
    if (!count) fail("unexpected_eof");
    n += count;
  }
  return b;
}

function localHeader(hash, size, crc, kind) {
  const name = Buffer.from(entryName(hash, kind), "ascii");
  const b = Buffer.alloc(localLength + name.length);
  b.writeUInt32LE(0x04034b50, 0);
  b.writeUInt16LE(20, 4);
  b.writeUInt16LE(fixedDate, 12);
  b.writeUInt32LE(crc, 14);
  b.writeUInt32LE(size, 18);
  b.writeUInt32LE(size, 22);
  b.writeUInt16LE(name.length, 26);
  name.copy(b, localLength);
  return b;
}

function centralHeader({ hash, size, crc, offset }, kind) {
  const name = Buffer.from(entryName(hash, kind), "ascii");
  const b = Buffer.alloc(centralLength + name.length);
  b.writeUInt32LE(0x02014b50, 0);
  b.writeUInt16LE(20, 4); // DOS version made by; no varying platform bits.
  b.writeUInt16LE(20, 6);
  b.writeUInt16LE(fixedDate, 14);
  b.writeUInt32LE(crc, 16);
  b.writeUInt32LE(size, 20);
  b.writeUInt32LE(size, 24);
  b.writeUInt16LE(name.length, 28);
  b.writeUInt32LE(offset, 42);
  name.copy(b, centralLength);
  return b;
}

function endRecord(count, offset, size) {
  const b = Buffer.alloc(endLength);
  b.writeUInt32LE(0x06054b50, 0);
  b.writeUInt16LE(count, 8);
  b.writeUInt16LE(count, 10);
  b.writeUInt32LE(size, 12);
  b.writeUInt32LE(offset, 16);
  return b;
}

function entrySize(entry, kind) {
  if (
    !validHash.test(entry.sha256) ||
    !Number.isSafeInteger(entry.byteSize) ||
    entry.byteSize <= 0 ||
    entry.byteSize >= archiveLimit
  )
    fail("entry_size_or_hash:" + entry.sha256);
  return (
    localLength +
    centralLength +
    2 * entryName(entry.sha256, kind).length +
    entry.byteSize
  );
}

export function planCardAssetZipParts(
  entries,
  limit = archiveLimit,
  kind = "game",
) {
  if (
    !["game", "production"].includes(kind) ||
    !Number.isSafeInteger(limit) ||
    limit <= endLength ||
    limit > archiveLimit
  )
    fail("archive_limit");
  const sorted = [...entries].sort((a, b) =>
    a.sha256 < b.sha256 ? -1 : a.sha256 > b.sha256 ? 1 : 0,
  );
  const parts = [];
  let current = { entries: [], byteSize: endLength };
  let previous;
  for (const e of sorted) {
    if (previous === e.sha256) fail("duplicate_hash:" + e.sha256);
    previous = e.sha256;
    const cost = entrySize(e, kind);
    if (endLength + cost >= limit)
      fail("single_entry_exceeds_limit:" + e.sha256);
    if (
      current.byteSize + cost >= limit ||
      current.entries.length === maxEntries
    ) {
      parts.push(current);
      current = { entries: [], byteSize: endLength };
    }
    current.entries.push(e);
    current.byteSize += cost;
  }
  if (current.entries.length) parts.push(current);
  return parts;
}

// Each entry is held only for its own checked write. Store already compressed WebP
// bytes: the deterministic ZIP32 size is exact without recompressing images.
export function writeCardAssetZip(
  file,
  part,
  readAsset,
  limit = archiveLimit,
  kind = "game",
) {
  const checked = planCardAssetZipParts(part.entries, limit, kind);
  if (
    checked.length !== 1 ||
    checked[0].byteSize !== part.byteSize ||
    checked[0].entries.some((e, i) => e.sha256 !== part.entries[i].sha256)
  )
    fail("invalid_part_plan");
  const fd = openSync(file, "wx");
  const records = [];
  let offset = 0;
  try {
    for (const e of part.entries) {
      const bytes = readAsset(e);
      if (
        !Buffer.isBuffer(bytes) ||
        bytes.length !== e.byteSize ||
        createHash("sha256").update(bytes).digest("hex") !== e.sha256
      )
        fail("source_changed:" + e.sha256);
      if (!hasImageHeader(bytes, bytes.length, kind))
        fail("not_webp_riff_or_png:" + e.sha256);
      const rec = {
        hash: e.sha256,
        size: bytes.length,
        crc: crc32(bytes),
        offset,
      };
      const h = localHeader(rec.hash, rec.size, rec.crc, kind);
      written(fd, h);
      written(fd, bytes);
      offset += h.length + bytes.length;
      records.push(rec);
    }
    const centralStart = offset;
    for (const rec of records) {
      const h = centralHeader(rec, kind);
      written(fd, h);
      offset += h.length;
    }
    const end = endRecord(records.length, centralStart, offset - centralStart);
    written(fd, end);
    offset += end.length;
    if (
      offset !== part.byteSize ||
      offset >= limit ||
      fstatSync(fd).size !== offset
    )
      fail("zip_size");
  } finally {
    closeSync(fd);
  }
  return verifyCardAssetZip(
    file,
    part.entries.map((e) => e.sha256),
    limit,
    kind,
  );
}

// Verify exact canonical headers, complete payload SHA and CRC, central directory,
// entry order/count and no extras/trailing bytes. No extraction to the filesystem.
export function verifyCardAssetZip(
  file,
  hashes,
  limit = archiveLimit,
  kind = "game",
  selected = null,
  onEntry = null,
) {
  if (!["game", "production"].includes(kind)) fail("kind");
  const stat = lstatSync(file);
  if (
    !stat.isFile() ||
    stat.isSymbolicLink() ||
    stat.size >= limit ||
    stat.size >= archiveLimit ||
    !hashes.length ||
    hashes.length > maxEntries
  )
    fail("file_or_size:" + file);
  if (
    hashes.some(
      (hash, i) => !validHash.test(hash) || (i > 0 && hashes[i - 1] >= hash),
    )
  )
    fail("hash_list:" + file);
  const fd = openSync(file, "r");
  let offset = 0;
  const digest = createHash("sha256");
  const entries = [];
  function read(length) {
    if (
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > stat.size - offset
    )
      fail("entry_bounds");
    const b = readExactly(fd, length, offset);
    offset += length;
    digest.update(b);
    return b;
  }
  try {
    if (fstatSync(fd).size !== stat.size) fail("file_changed");
    for (const hash of hashes) {
      const start = offset;
      const header = read(localLength + entryName(hash, kind).length);
      const size = header.readUInt32LE(18);
      const crc = header.readUInt32LE(14);
      if (size <= 0 || !header.equals(localHeader(hash, size, crc, kind)))
        fail("local_header:" + hash);
      // Bound the verification buffer to chunks even for malicious previous ZIPs.
      const contentDigest = createHash("sha256");
      let actualCrc = 0;
      if (
        selected instanceof Map &&
        selected.has(hash) &&
        selected.get(hash) !== size
      )
        fail("selected_entry_size:" + hash);
      const chunks = selected?.has(hash) ? [] : null;
      for (let remaining = size; remaining > 0; ) {
        const chunk = read(Math.min(remaining, 1024 * 1024));
        if (remaining === size && !hasImageHeader(chunk, size, kind))
          fail("not_webp_riff:" + hash);
        contentDigest.update(chunk);
        chunks?.push(chunk);
        actualCrc = crc32(chunk, actualCrc);
        remaining -= chunk.length;
      }
      if (contentDigest.digest("hex") !== hash || actualCrc !== crc)
        fail("entry_digest:" + hash);
      if (chunks) onEntry(hash, Buffer.concat(chunks, size)); // caller stages, never publishes before full proof
      entries.push({ hash, size, crc, offset: start });
    }
    const centralStart = offset;
    for (const rec of entries) {
      const expected = centralHeader(rec, kind);
      if (!read(expected.length).equals(expected))
        fail("central_header:" + rec.hash);
    }
    const end = endRecord(entries.length, centralStart, offset - centralStart);
    if (
      !read(end.length).equals(end) ||
      offset !== stat.size ||
      fstatSync(fd).size !== stat.size
    )
      fail("end_or_unexpected_entry");
    return {
      byteSize: offset,
      sha256: digest.digest("hex"),
      containedHashes: [...hashes],
      entryByteSizes: Object.fromEntries(entries.map((e) => [e.hash, e.size])),
    };
  } finally {
    closeSync(fd);
  }
}
