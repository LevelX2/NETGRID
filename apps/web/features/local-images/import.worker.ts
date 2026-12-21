import { imageSize } from "image-size";
import type { CardImageCropPixels } from "@netgrid/card-images/csv";
import { ImportFailure, type Failure, type ImportMessage } from "./catalog";
import { openPackage } from "./pack-files";
import { validatePackage } from "./validate";
import { replacePackage, type Sizes } from "./storage";

async function resize(
  source: Blob,
  format: string,
  crop: CardImageCropPixels | undefined,
): Promise<Sizes> {
  const { type, width, height } = imageSize(
    new Uint8Array(await source.arrayBuffer()),
  );
  if (type !== format || width * height > 100_000_000)
    throw new ImportFailure("imageError");
  const bitmap = await createImageBitmap(source, {
    imageOrientation: "from-image",
  });
  try {
    const x = crop?.left ?? 0,
      y = crop?.top ?? 0;
    const w = bitmap.width - x - (crop?.right ?? 0),
      h = bitmap.height - y - (crop?.bottom ?? 0);
    if (w < 200 || h < 280 || w / h < 0.58 || w / h > 0.82)
      throw new ImportFailure("imageError");
    async function render(
      maxWidth: number,
      maxHeight: number,
      quality: number,
    ) {
      const ratio = Math.min(1, maxWidth / w, maxHeight / h);
      const canvas = new OffscreenCanvas(
        Math.round(w * ratio),
        Math.round(h * ratio),
      );
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new ImportFailure("imageError");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, x, y, w, h, 0, 0, canvas.width, canvas.height);
      const blob = await canvas.convertToBlob({ type: "image/webp", quality });
      if (blob.type !== "image/webp") throw new ImportFailure("imageError");
      return blob;
    }
    return {
      full: await render(1200, 1680, 0.92),
      preview: await render(480, 674, 0.88),
      thumb: await render(256, 358, 0.84),
    };
  } finally {
    bitmap.close();
  }
}
function send(message: ImportMessage) {
  self.postMessage(message);
}
self.onmessage = async ({
  data,
}: {
  data: { files: File[]; owner: string };
}) => {
  let phase: Failure = "invalid";
  try {
    const { id, cards } = await validatePackage(await openPackage(data.files));
    const total = cards.length;
    await new Promise<void>((resolve) => {
      self.onmessage = () => resolve();
      send({ type: "ready", id, total });
    });
    const result = new Map<string, Sizes>();
    let bytes = 0;
    for (const card of cards) {
      phase = "integrity";
      const source = await card.read();
      phase = "imageError";
      const variants = await resize(source, card.format, card.crop);
      for (const blob of Object.values(variants)) bytes += blob.size;
      if (bytes > 512 * 1024 ** 2) throw new ImportFailure("quota");
      result.set(card.key, variants);
      send({ type: "progress", done: result.size, total });
    }
    phase = "storageError";
    const revision = crypto.getRandomValues(new Uint32Array(4)).join("-");
    const summary = { id, count: total, bytes, revision };
    await replacePackage(data.owner, id, { summary, cards: result });
    send({ type: "complete", summary });
  } catch (error) {
    send({
      type: "failed",
      reason:
        error instanceof ImportFailure
          ? error.reason
          : error instanceof DOMException && error.name === "QuotaExceededError"
            ? "quota"
            : phase,
    });
  }
};
