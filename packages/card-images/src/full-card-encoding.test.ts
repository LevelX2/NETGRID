import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  encodeFullCardImage,
  encodeTitledCard,
  validateFullCardImage,
  writeCardImageAtomically,
} from "./full-card-encoding";

async function sourcePng(width = 756, height = 1056) {
  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const pixel = i / 4;
    pixels[i] = pixel % 251;
    pixels[i + 1] = Math.floor(pixel / width) % 253;
    pixels[i + 2] = pixel % 127;
    pixels[i + 3] = pixel % 3 === 0 ? 0 : pixel % 3 === 1 ? 128 : 255;
  }
  return sharp(pixels, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
}

describe("build-time full-card encoding", () => {
  it("keeps visible pixels, partial transparency and dimensions losslessly", async () => {
    const png = await sourcePng();
    const webp = await encodeFullCardImage(png);
    await expect(validateFullCardImage(webp)).resolves.toBeUndefined();
    const before = await sharp(png).ensureAlpha().raw().toBuffer();
    const after = await sharp(webp).ensureAlpha().raw().toBuffer();
    for (const pixels of [before, after])
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i + 3] === 0) pixels.fill(0, i, i + 3);
    expect(after.equals(before)).toBe(true);
    expect(webp.length).toBeLessThan(png.length);
  });

  it("keeps translucent shell edges and rejects alterations outside the title", async () => {
    const source = await sourcePng();
    const pixels = await sharp(source).raw().toBuffer();
    const png = () =>
      sharp(pixels, { raw: { width: 756, height: 1056, channels: 4 } })
        .png()
        .toBuffer();
    const title = (60 * 756 + 62) * 4;
    pixels[title] = 255;
    pixels[4] = 42;
    const face = await encodeTitledCard(source, await png());
    const result = await sharp(face).raw().toBuffer();
    expect(result[4]).toBe(1);
    expect(result[title]).toBe(255);
    pixels[8] = 42;
    await expect(encodeTitledCard(source, await png())).rejects.toThrow(
      "CARD_TITLE_OUT_OF_BOUNDS",
    );
    await expect(encodeTitledCard(source, source)).rejects.toThrow(
      "CARD_TITLE_MISSING",
    );
  });

  it("rejects wrong dimensions rather than resizing a card", async () => {
    await expect(
      encodeFullCardImage(await sourcePng(75, 105)),
    ).rejects.toMatchObject({
      code: "CARD_IMAGE_SOURCE_DIMENSIONS_INVALID",
    });
  });

  it("rejects truncated images even when their declared RIFF size is adjusted", async () => {
    const webp = await encodeFullCardImage(await sourcePng());
    const truncated = Buffer.from(webp.subarray(0, webp.length - 32));
    truncated.writeUInt32LE(truncated.length - 8, 4);
    await expect(
      validateFullCardImage(truncated, "broken.webp"),
    ).rejects.toMatchObject({
      code: "CARD_IMAGE_WEBP_INVALID",
      file: "broken.webp",
    });
    await expect(
      validateFullCardImage(await sourcePng()),
    ).rejects.toMatchObject({
      code: "CARD_IMAGE_WEBP_INVALID",
    });
    const lossy = await sharp(await sourcePng())
      .webp({ quality: 95 })
      .toBuffer();
    await expect(validateFullCardImage(lossy)).rejects.toMatchObject({
      code: "CARD_IMAGE_WEBP_INVALID",
    });
  });

  it("replaces a complete file atomically and leaves no intermediate file", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "netgrid-card-encoding-"));
    try {
      const file = path.join(dir, "card.webp");
      const webp = await encodeFullCardImage(await sourcePng());
      await writeCardImageAtomically(file, webp);
      expect(await readFile(file)).toEqual(webp);
      const nextPng = await sharp({
        create: {
          width: 756,
          height: 1056,
          channels: 3,
          background: "#1584a3",
        },
      })
        .png()
        .toBuffer();
      const replacement = await encodeFullCardImage(nextPng);
      expect(replacement.equals(webp)).toBe(false);
      await writeCardImageAtomically(file, replacement);
      const persisted = await readFile(file);
      expect(persisted.equals(replacement)).toBe(true);
      await expect(validateFullCardImage(persisted)).resolves.toBeUndefined();
      expect(
        (await sharp(persisted).ensureAlpha().raw().toBuffer()).equals(
          await sharp(nextPng).ensureAlpha().raw().toBuffer(),
        ),
      ).toBe(true);
      expect(await readdir(dir)).toEqual(["card.webp"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
