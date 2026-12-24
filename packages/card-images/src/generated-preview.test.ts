import { createHash } from "node:crypto";
import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { generatedCardImagePreview } from "./generated-preview";

async function withSource(
  run: (root: string, source: string) => Promise<void>,
) {
  const root = await mkdtemp(path.join(tmpdir(), "netgrid-card-preview-"));
  try {
    const source = path.join(root, "source.webp");
    await sharp({
      create: { width: 744, height: 1039, channels: 3, background: "#246" },
    })
      .webp()
      .toFile(source);
    await run(root, source);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function newProcessCache() {
  vi.resetModules();
  return (await import("./generated-preview")).generatedCardImagePreview;
}

describe("generated card image preview disk cache", () => {
  it("reuses a verified derivative after restart and replaces a corrupted entry", async () => {
    await withSource(async (root, source) => {
      const cache = path.join(root, "cache");
      const thumb = await generatedCardImagePreview(
        source,
        "revision-1",
        "thumb",
        cache,
      );
      const [file] = await readdir(cache);
      const slot = path.join(cache, file!);
      const saved = await readFile(slot);
      const sourceBytes = await readFile(source);
      await rm(source);
      let cold = await newProcessCache();
      expect(await cold(source, "revision-1", "thumb", cache)).toEqual(thumb);
      await writeFile(source, sourceBytes);
      const last = saved.length - 1;
      saved[last] = saved[last]! ^ 0x80;
      await writeFile(slot, saved);
      cold = await newProcessCache();
      expect(await cold(source, "revision-1", "thumb", cache)).toEqual(thumb);
      expect((await readFile(slot)).equals(saved)).toBe(false);
      expect(await readdir(cache)).toEqual([file]);
    });
  });

  it("rejects a wrong key in the same slot and bounds writes during a collision", async () => {
    await withSource(async (root, source) => {
      const cache = path.join(root, "cache");
      const other = path.join(root, "other.webp");
      await sharp({
        create: { width: 744, height: 1039, channels: 3, background: "#d42" },
      })
        .webp({ lossless: true })
        .toFile(other);
      const slot = (image: string, version: string, variant: string) =>
        createHash("sha256")
          .update(JSON.stringify([image, version, variant]))
          .digest()
          .readUInt16BE() % 512;
      const thumbSlot = slot(source, "thumb-version", "thumb");
      const previewVersion = Array.from(
        { length: 10_000 },
        (_, i) => `rev-${i}`,
      ).find((version) => slot(other, version, "preview") === thumbSlot)!;
      expect(previewVersion).toBeDefined();
      const first = await generatedCardImagePreview(
        source,
        "thumb-version",
        "thumb",
        cache,
      );
      let cold = await newProcessCache();
      const second = await cold(other, previewVersion, "preview", cache);
      // A correctly sized preview of another card is still a wrong result.
      for (const [image, expected] of [
        [first, [34, 68, 102]],
        [second, [221, 68, 34]],
      ] as const) {
        expect((await sharp(image).metadata()).format).toBe("webp");
        const rgb = await sharp(image)
          .resize(1, 1)
          .removeAlpha()
          .raw()
          .toBuffer();
        for (const [i, channel] of expected.entries()) {
          expect(Math.abs(rgb[i]! - channel)).toBeLessThanOrEqual(5);
        }
      }
      expect((await sharp(first).metadata()).width).toBe(256);
      expect((await sharp(second).metadata()).width).toBe(480);
      expect(await readdir(cache)).toHaveLength(1);
      const [entry] = await readdir(cache);
      expect((await stat(path.join(cache, entry!))).size).toBeLessThanOrEqual(
        128 * 1024,
      );
      cold = await newProcessCache();
      const [thumb, preview] = await Promise.all([
        cold(source, "thumb-version", "thumb", cache),
        cold(other, previewVersion, "preview", cache),
      ]);
      expect(thumb).toEqual(first);
      expect(preview).toEqual(second);
      expect(await readdir(cache)).toEqual([entry]);
    });
  });

  it("recovers a stale write without failing or growing the cache", async () => {
    await withSource(async (root, source) => {
      const cache = path.join(root, "cache");
      const thumb = await generatedCardImagePreview(
        source,
        "revision",
        "thumb",
        cache,
      );
      const [entry] = await readdir(cache);
      const final = path.join(cache, entry!);
      const temp = `${final}.tmp`;
      await rm(final);
      await writeFile(temp, "unfinished");
      const stale = new Date(Date.now() - 2 * 60 * 60 * 1000);
      await utimes(temp, stale, stale);
      let cold = await newProcessCache();
      expect(await cold(source, "revision", "thumb", cache)).toEqual(thumb);
      expect(await readdir(cache)).toEqual([]);
      cold = await newProcessCache();
      expect(await cold(source, "revision", "thumb", cache)).toEqual(thumb);
      expect(await readdir(cache)).toEqual([entry]);
    });
  });

  it("never persists an oversized derivative or fails on an unusable cache path", async () => {
    await withSource(async (root, source) => {
      const cache = path.join(root, "cache");
      const noisy = Buffer.alloc(480 * 674 * 3);
      let rng = 0xcafe;
      for (let i = 0; i < noisy.length; i++) {
        rng = (Math.imul(rng, 1664525) + 1013904223) | 0;
        noisy[i] = rng >>> 24;
      }
      await sharp(noisy, { raw: { width: 480, height: 674, channels: 3 } })
        .webp({ lossless: true })
        .toFile(source);
      const oversized = await generatedCardImagePreview(
        source,
        "noise",
        "preview",
        cache,
      );
      expect(oversized.length).toBeGreaterThan(128 * 1024);
      await expect(readdir(cache)).rejects.toMatchObject({ code: "ENOENT" });

      const blocked = path.join(root, "blocked");
      await writeFile(blocked, "");
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      try {
        for (const revision of ["a", "b"]) {
          const image = await generatedCardImagePreview(
            source,
            revision,
            "thumb",
            path.join(blocked, "cache"),
          );
          expect((await sharp(image).metadata()).format).toBe("webp");
        }
        expect(consoleError).toHaveBeenCalledExactlyOnceWith(
          "card_image_preview_cache_unavailable",
          "ENOTDIR",
        );
      } finally {
        consoleError.mockRestore();
      }
    });
  });
});
