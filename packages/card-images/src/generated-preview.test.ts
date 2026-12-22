import {
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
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
    await writeFile(
      source,
      await sharp({
        create: { width: 744, height: 1039, channels: 3, background: "#246" },
      })
        .webp()
        .toBuffer(),
    );
    await run(root, source);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

describe("generated card image previews", () => {
  it("reuses stored derivatives and keeps variants and source revisions apart", async () => {
    await withSource(async (root, source) => {
      const cache = path.join(root, "cache", "previews");
      const thumb = await generatedCardImagePreview(
        source,
        "revision-1",
        "thumb",
        cache,
      );
      const [file, ...others] = await readdir(cache);
      expect(others).toEqual([]);
      expect(file).toMatch(/^[a-f0-9]{64}\.webp$/);
      expect(
        Buffer.compare(await readFile(path.join(cache, file!)), thumb),
      ).toBe(0);

      await generatedCardImagePreview(source, "revision-1", "preview", cache);
      await generatedCardImagePreview(source, "revision-2", "thumb", cache);
      expect(await readdir(cache)).toHaveLength(3);

      // A new process starts without the in-memory cache. The source is gone,
      // so only the stored derivative can answer.
      vi.resetModules();
      await rm(source);
      const restarted = await import("./generated-preview");
      expect(
        Buffer.compare(
          await restarted.generatedCardImagePreview(
            source,
            "revision-1",
            "thumb",
            cache,
          ),
          thumb,
        ),
      ).toBe(0);
    });
  });

  it("serves the image and names the cause once when the cache is not writable", async () => {
    await withSource(async (root, source) => {
      const blocked = path.join(root, "not-a-directory");
      await writeFile(blocked, "");
      const report = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        for (const variant of ["thumb", "preview"] as const) {
          const image = await generatedCardImagePreview(
            source,
            "revision-1",
            variant,
            path.join(blocked, "previews"),
          );
          expect((await sharp(image).metadata()).format).toBe("webp");
        }
        expect(report).toHaveBeenCalledTimes(1);
        expect((await stat(blocked)).isFile()).toBe(true);
      } finally {
        report.mockRestore();
      }
    });
  });
});
