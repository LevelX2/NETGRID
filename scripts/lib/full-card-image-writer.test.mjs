import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import {
  encodeFullCardImage,
  validateFullCardImage,
} from "../../packages/card-images/src/full-card-encoding.ts";
import { writeCardFace } from "./corp-card-renderer.mjs";

test("the shared writer publishes lossless WebP while review PNG output stays available", async () => {
  const directory = await mkdtemp(
    path.join(os.tmpdir(), "netgrid-card-writer-"),
  );
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const face = {
      width: 756,
      height: 1056,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="756" height="1056"><rect x="20" y="20" width="716" height="1016" rx="25" fill="#fcf4dc"/><text x="45" y="85" font-size="36">Kartenbild: ÄÖÜ ß / 123</text></svg>',
    };
    const pngFile = path.join(directory, "review.png"),
      webpFile = path.join(directory, "full.webp");
    await writeCardFace(page, face, pngFile);
    await writeCardFace(page, face, webpFile);
    const png = await readFile(pngFile),
      webp = await readFile(webpFile);
    await validateFullCardImage(webp);
    assert.deepEqual(webp, await encodeFullCardImage(png));
    assert.deepEqual(await writeCardFace(page, face, undefined), png);
    await assert.rejects(
      writeCardFace(page, face, path.join(directory, "unsupported.jpg")),
      /Unsupported/,
    );
    assert.deepEqual((await readdir(directory)).sort(), [
      "full.webp",
      "review.png",
    ]);
  } finally {
    await browser.close();
    await rm(directory, { recursive: true, force: true });
  }
});
