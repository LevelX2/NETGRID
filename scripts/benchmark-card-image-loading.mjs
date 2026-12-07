import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { firefox } from "@playwright/test";

const root = fileURLToPath(new URL("../", import.meta.url));
const index = process.argv.indexOf("--reference-root");
if (index < 0 || !process.argv[index + 1])
  throw Error(
    "Expected --reference-root <checkout> with the comparison images.",
  );
const referenceRoot = path.resolve(process.argv[index + 1]);
const json = async (directory, file) =>
  JSON.parse(await readFile(path.join(directory, file), "utf8"));
const families = (await json(root, "scripts/card-image-manifests.json"))
  .families;
const samples = [];
for (const family of families) {
  const manifest = `data/card-assets/${family.id}/cards.images.json`;
  const current = await json(root, manifest);
  const reference = await json(referenceRoot, manifest);
  const card = current.cards[Math.floor(current.cards.length / 2)];
  const old = reference.cards.find(
    (item) => item.printingId === card.printingId,
  );
  assert(old, `Reference printing missing: ${card.printingId}`);
  const language = card.de ? "de" : "en";
  for (const [kind, directory, entry] of [
    ["reference", referenceRoot, old],
    ["current", root, card],
  ]) {
    const bytes = await readFile(
      path.join(
        directory,
        "data/local-assets/card-images",
        entry[language].file,
      ),
    );
    samples.push({
      family: family.id,
      kind,
      bytes: bytes.length,
      type: entry[language].file.endsWith(".webp") ? "image/webp" : "image/png",
      base64: bytes.toString("base64"),
    });
  }
}
const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setContent('<canvas width="756" height="1056"></canvas>');
  const measurements = await page.evaluate(async (samples) => {
    const canvas = document.querySelector("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const images = samples.map((sample) => ({
      ...sample,
      blob: new Blob(
        [Uint8Array.from(atob(sample.base64), (char) => char.charCodeAt(0))],
        { type: sample.type },
      ),
    }));
    const timings = { reference: [], current: [] };
    const pixels = new Map();
    let comparedPixels = 0;
    for (let repeat = 0; repeat < 12; repeat++) {
      for (const sample of repeat % 2 ? [...images].reverse() : images) {
        const url = URL.createObjectURL(sample.blob);
        const image = new Image();
        const start = performance.now();
        image.src = url;
        await image.decode();
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0);
        const duration = performance.now() - start;
        URL.revokeObjectURL(url);
        if (repeat === 0) {
          const value = context.getImageData(
            0,
            0,
            canvas.width,
            canvas.height,
          ).data;
          const previous = pixels.get(sample.family);
          if (previous) {
            if (
              value.length !== previous.length ||
              value.some((pixel, i) => pixel !== previous[i])
            )
              throw Error(`Firefox pixels changed: ${sample.family}`);
            comparedPixels += canvas.width * canvas.height;
          } else pixels.set(sample.family, value);
        }
        if (repeat > 1) timings[sample.kind].push(duration);
      }
    }
    return {
      comparedPixels,
      timings: Object.fromEntries(
        Object.entries(timings).map(([kind, values]) => {
          values.sort((a, b) => a - b);
          return [
            kind,
            {
              samples: values.length,
              meanMs:
                values.reduce((sum, value) => sum + value, 0) / values.length,
              medianMs: values[Math.floor(values.length / 2)],
              p90Ms: values[Math.floor(values.length * 0.9)],
            },
          ];
        }),
      ),
    };
  }, samples);
  const totals = (kind) =>
    samples
      .filter((sample) => sample.kind === kind)
      .reduce((sum, sample) => sum + sample.bytes, 0);
  process.stdout.write(
    JSON.stringify({
      browser: "firefox",
      version: browser.version(),
      families: families.length,
      referenceBytes: totals("reference"),
      currentBytes: totals("current"),
      ...measurements,
    }) + "\n",
  );
} finally {
  await browser.close();
}
