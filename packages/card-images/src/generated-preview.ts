import { createHash } from "node:crypto";
import { mkdir, open, readFile, rename, stat, unlink } from "node:fs/promises";
import path from "node:path";
import type { CardImageVariantKind } from "./store";

type PreviewVariant = Extract<CardImageVariantKind, "thumb" | "preview">;
const MAX_CACHED_IMAGES = 192;
const DISK_SLOT_COUNT = 512;
const DISK_SLOT_BYTES = 128 * 1024;
const STALE_TEMP_MS = 60 * 60 * 1000;
const ENTRY_MAGIC = Buffer.from("NGP1");
const HASH_BYTES = 32;
const HEADER_BYTES = ENTRY_MAGIC.length + 2 * HASH_BYTES;
let reportedCacheFailure = false;
const previews = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

export function generatedCardImagePreview(
  source: string,
  sourceFingerprint: string,
  variant: PreviewVariant,
  cacheDirectory?: string,
  verifiedBytes?: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>> {
  const identity = JSON.stringify([source, sourceFingerprint, variant]);
  const key = JSON.stringify([cacheDirectory, identity]);
  const existing = previews.get(key);
  if (existing) {
    previews.delete(key);
    previews.set(key, existing);
    return existing;
  }

  const create = () => render(source, variant, verifiedBytes);
  const preview = (
    cacheDirectory ? storedPreview(cacheDirectory, identity, create) : create()
  ).catch((error: unknown) => {
    if (previews.get(key) === preview) previews.delete(key);
    throw error;
  });
  previews.set(key, preview);
  if (previews.size > MAX_CACHED_IMAGES) {
    const oldest = previews.keys().next();
    if (!oldest.done) previews.delete(oldest.value);
  }
  return preview;
}

function digest(value: string | Uint8Array): Buffer {
  return createHash("sha256").update(value).digest();
}

async function storedPreview(
  directory: string,
  identity: string,
  create: () => Promise<Uint8Array<ArrayBuffer>>,
): Promise<Uint8Array<ArrayBuffer>> {
  const keyHash = digest(identity);
  const slot = keyHash.readUInt16BE() % DISK_SLOT_COUNT;
  // Fixed slots bound both bytes and inode count without scanning the directory.
  const destination = path.join(directory, `preview-${slot}.cache`);
  try {
    const cached = await readEntry(destination, keyHash);
    if (cached) return cached;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT")
      reportCacheFailure(error);
  }
  const content = await create();
  if (HEADER_BYTES + content.length <= DISK_SLOT_BYTES) {
    try {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeEntry(destination, keyHash, content);
    } catch (error) {
      reportCacheFailure(error);
    }
  }
  return content;
}

async function readEntry(
  file: string,
  keyHash: Buffer,
): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const handle = await open(file, "r");
  try {
    const info = await handle.stat();
    if (
      !info.isFile() ||
      info.size <= HEADER_BYTES ||
      info.size > DISK_SLOT_BYTES
    )
      return;
    const entry = Buffer.alloc(info.size);
    const { bytesRead } = await handle.read(entry, 0, entry.length, 0);
    if (
      bytesRead !== entry.length ||
      !entry.subarray(0, ENTRY_MAGIC.length).equals(ENTRY_MAGIC) ||
      !entry
        .subarray(ENTRY_MAGIC.length, ENTRY_MAGIC.length + HASH_BYTES)
        .equals(keyHash)
    )
      return;
    const content = entry.subarray(HEADER_BYTES);
    const storedHash = entry.subarray(
      ENTRY_MAGIC.length + HASH_BYTES,
      HEADER_BYTES,
    );
    if (digest(content).equals(storedHash)) return Uint8Array.from(content);
  } finally {
    await handle.close();
  }
}

async function writeEntry(
  destination: string,
  keyHash: Buffer,
  content: Uint8Array,
) {
  const temporary = `${destination}.tmp`;
  let handle;
  try {
    handle = await open(temporary, "wx", 0o600);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    // A competing writer does not block the valid response. Recover abandoned
    // temporaries after a crash only when this slot is needed again.
    const existing = await stat(temporary).catch(() => undefined);
    if (existing && Date.now() - existing.mtimeMs > STALE_TEMP_MS) {
      await unlink(temporary).catch(() => undefined);
    }
    return;
  }
  const owner = await handle.stat();
  const ownsTemporary = async () => {
    const current = await stat(temporary).catch(() => undefined);
    return current?.dev === owner.dev && current.ino === owner.ino;
  };
  try {
    await handle.writeFile(
      Buffer.concat([ENTRY_MAGIC, keyHash, digest(content), content]),
    );
    await handle.close();
    if (await ownsTemporary()) await rename(temporary, destination);
  } finally {
    await handle.close().catch(() => undefined);
    if (await ownsTemporary()) await unlink(temporary).catch(() => undefined);
  }
}

function reportCacheFailure(error: unknown): void {
  if (reportedCacheFailure) return;
  reportedCacheFailure = true;
  console.error(
    "card_image_preview_cache_unavailable",
    (error as NodeJS.ErrnoException).code ?? "unknown",
  );
}

async function render(
  source: string,
  variant: PreviewVariant,
  verifiedBytes?: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>> {
  const [{ renderCardImageDerivative }, bytes] = await Promise.all([
    import("./normalizer"),
    verifiedBytes ? Buffer.from(verifiedBytes) : readFile(source),
  ]);
  return Uint8Array.from(
    (
      await renderCardImageDerivative(variant, bytes, {
        effort: 2,
        smartSubsample: false,
      })
    ).content,
  );
}
