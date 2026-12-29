import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  createRipPreviewDirectory,
  parseRipPreview,
  ripPreviewGallery,
} from "./rip-untitled-preview.mjs";

test("the untitled export cannot be mixed with production options", () => {
  const target = path.resolve("new-output");
  assert.equal(parseRipPreview(["--check"]), undefined);
  assert.equal(parseRipPreview(["--untitled-preview", target]), target);
  assert.throws(() =>
    parseRipPreview(["--untitled-preview", target, "--check"]),
  );
  assert.throws(() => parseRipPreview(["--only-new", "--untitled-preview"]));
  assert.throws(() => parseRipPreview(["--untitled-preview", "relative"]));
});

test("preview output is exclusively new and outside the real checkout", async () => {
  const fixture = await mkdtemp(path.join(os.tmpdir(), "rip-preview-test-"));
  const repository = path.join(fixture, "repo");
  try {
    await mkdir(repository);
    const alias = path.join(fixture, "repo-alias");
    await symlink(repository, alias, "junction");
    await assert.rejects(
      createRipPreviewDirectory(repository, path.join(alias, "preview")),
      /outside the repository/,
    );
    const output = path.join(fixture, "preview");
    assert.equal(await createRipPreviewDirectory(repository, output), output);
    await assert.rejects(createRipPreviewDirectory(repository, output), {
      code: "EEXIST",
    });
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test("gallery keeps titles outside the images and escapes labels", () => {
  const markup = ripPreviewGallery([
    {
      printingId: "repeat_intrusion_patterns_rip-c001",
      title: { de: "A & B", en: "<script>" },
      de: { file: "cards/rip-c001-de-untitled-preview.webp" },
      en: { file: "cards/rip-c001-en-untitled-preview.webp" },
    },
  ]);
  assert.match(markup, /<figcaption lang="de">DE · A &amp; B<\/figcaption>/);
  assert.match(
    markup,
    /<figcaption lang="en">EN · &lt;script&gt;<\/figcaption>/,
  );
  const figures = [...markup.matchAll(/<figure>(.*?)<\/figure>/gu)].flatMap(
    ([, figure]) => {
      const lang = /<figcaption lang="([^"]+)"/u.exec(figure)?.[1];
      return [...figure.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(
        ([, file]) => [lang, file],
      );
    },
  );
  assert.deepEqual(
    [
      (markup.match(/<img /g) ?? []).length,
      figures.sort(([a], [b]) => a.localeCompare(b)),
    ],
    [
      2,
      [
        ["de", "cards/rip-c001-de-untitled-preview.webp"],
        ["en", "cards/rip-c001-en-untitled-preview.webp"],
      ],
    ],
  );
});
