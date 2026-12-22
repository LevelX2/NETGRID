import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CardImageVariantKind } from "./store";

type PreviewVariant = Extract<CardImageVariantKind, "thumb" | "preview">;
type Preview = Uint8Array<ArrayBuffer>;
const MAX_CACHED_IMAGES = 192;
const previews = new Map<string, Promise<Preview>>();
let reportedCacheFailure = false;

/** `cacheDirectory` keeps finished derivatives across restarts and beyond the
 * in-memory limit. Its files are reproducible and may be deleted at any time. */
export function generatedCardImagePreview(
  source: string,
  sourceFingerprint: string,
  variant: PreviewVariant,
  cacheDirectory?: string,
): Promise<Preview> {
  const key = JSON.stringify([source, sourceFingerprint, variant]);
  const existing = previews.get(key);
  if (existing) {
    previews.delete(key);
    previews.set(key, existing);
    return existing;
  }

  const preview = (
    cacheDirectory
      ? storedPreview(cacheDirectory, key, () => render(source, variant))
      : render(source, variant)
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

async function storedPreview(
  directory: string,
  key: string,
  create: () => Promise<Preview>,
): Promise<Preview> {
  const file = path.join(
    directory,
    `${createHash("sha256").update(key).digest("hex")}.webp`,
  );
  try {
    return Uint8Array.from(await readFile(file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT")
      reportCacheFailure(error);
  }
  const content = await create();
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(temporary, content, { flag: "wx" });
    // Readers in other processes see either no file or the complete image.
    await rename(temporary, file);
  } catch (error) {
    reportCacheFailure(error);
    await rm(temporary, { force: true }).catch(() => undefined);
  }
  return content;
}

// The image itself is valid without the cache. Name the cause once so that a
// missing write permission does not stay hidden behind slower responses.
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
): Promise<Preview> {
  const [{ renderCardImageDerivative }, bytes] = await Promise.all([
    import("./normalizer"),
    readFile(source),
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
