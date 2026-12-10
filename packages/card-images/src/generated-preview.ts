import { readFile } from "node:fs/promises";
import type { CardImageVariantKind } from "./store";

type PreviewVariant = Extract<CardImageVariantKind, "thumb" | "preview">;
const MAX_CACHED_IMAGES = 192;
const previews = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

export function generatedCardImagePreview(
  source: string,
  sourceFingerprint: string,
  variant: PreviewVariant,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = JSON.stringify([source, sourceFingerprint, variant]);
  const existing = previews.get(key);
  if (existing) {
    previews.delete(key);
    previews.set(key, existing);
    return existing;
  }

  const preview = render(source, variant).catch((error: unknown) => {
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

async function render(
  source: string,
  variant: PreviewVariant,
): Promise<Uint8Array<ArrayBuffer>> {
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
