import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const workspace = vi.hoisted(() => ({ root: "" }));
vi.mock("@netgrid/card-images/paths", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@netgrid/card-images/paths")>();
  return {
    ...actual,
    // Isolate only the workspace location; selection, index and byte checks are real.
    resolveNetgridRepositoryRoot: () =>
      workspace.root || actual.resolveNetgridRepositoryRoot(),
  };
});
import {
  fullCardImageCollections,
  localizedDeCardSkinData,
  systemIdentities,
} from "@netgrid/runtime-data/browser-display-assets";
import { GET } from "./route";
import * as manifest from "../../../../features/cards/card-image-manifest";
import {
  localCardImageUrl,
  withCardImageVariant,
} from "../../../../features/cards/card-image-service";

const basis = "a".repeat(40);
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const source = (logicalPath: string) =>
  logicalPath.startsWith("de/")
    ? `data/card-assets/localized/${logicalPath}`
    : `data/local-assets/card-images/${logicalPath}`;
const color = (background: string) =>
  sharp({ create: { width: 756, height: 1056, channels: 3, background } })
    .webp({ lossless: true })
    .toBuffer();
type Face = {
  printingId: string;
  language: "en" | "de" | "fr" | "identity";
  logicalPath: string;
  bytes: Buffer;
};
const undo: (() => void)[] = [];

async function write(relative: string, bytes: Buffer | string) {
  const file = path.join(workspace.root, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
  return file;
}
function replace<T extends object, K extends keyof T>(
  obj: T,
  key: K,
  value: T[K],
) {
  const old = obj[key];
  undo.push(() => {
    obj[key] = old;
  });
  obj[key] = value;
}
async function select(faces: Face[], mode: "packages" | "draft" = "packages") {
  const index = Buffer.from(
    JSON.stringify({
      schemaVersion: "netgrid-card-asset-package-index-v1",
      status: "draft-local",
      basisCommit: basis,
      releaseTag: "synthetic-web",
      bindings: faces.map((face) => ({
        logicalPath: face.logicalPath,
        sourcePath: source(face.logicalPath),
        printingId: face.printingId,
        language: face.language,
        sha256: sha(face.bytes),
        byteSize: face.bytes.length,
      })),
    }),
  );
  const indexSha = sha(index);
  const indexFile = await write("output/synthetic-web.index.json", index);
  const target = path.join(workspace.root, "output/selected");
  for (const face of faces)
    await write(
      `output/selected/game/${indexSha}/${face.logicalPath}`,
      face.bytes,
    );
  await write(
    "output/card-asset-workspace.json",
    JSON.stringify({
      schemaVersion: "netgrid-card-asset-workspace-v1",
      workspaceRoot: workspace.root,
      game: { indexFile, indexSha, basis, target },
      production: null,
      profile: "full",
      mode,
    }),
  );
  return `output/selected/game/${indexSha}`;
}
function request(
  cardId: number,
  language: "de" | "en" | "fr",
  variant: "full" | "preview" | "thumb",
  headers?: HeadersInit,
) {
  const url = withCardImageVariant(
    localCardImageUrl(cardId, { language }),
    variant,
  );
  return GET(
    new Request(
      "http://netgrid.local" + url,
      headers ? { headers } : undefined,
    ),
    {
      params: Promise.resolve({ cardId: String(cardId) }),
    },
  );
}
beforeEach(async () => {
  workspace.root = await mkdtemp(path.join(tmpdir(), "netgrid-web-assets-"));
  await write("package.json", "{}");
  await mkdir(path.join(workspace.root, "data/card-import"), {
    recursive: true,
  });
});
afterEach(async () => {
  while (undo.length) undo.pop()!();
  await rm(workspace.root, { recursive: true, force: true });
  workspace.root = "";
});

describe("explicit workspace selection with synthetic WebP files", () => {
  it.each(["packages", "draft"] as const)(
    "serves only the bound local test face in %s, even when a package offers that path",
    async (mode) => {
      const binding = manifest.testCardImageAsset(588)!;
      const bytes = await color("blue");
      const other = await color("red");
      const spy = vi.spyOn(manifest, "testCardImageAsset").mockReturnValue({
        ...binding,
        sha256: sha(bytes),
        byteSize: bytes.length,
      });
      undo.push(() => spy.mockRestore());
      await select(
        [
          {
            printingId: binding.printingId,
            logicalPath: binding.file,
            language: "en",
            bytes: other,
          },
        ],
        mode,
      );
      const file = source(binding.file);
      expect((await request(588, "en", "full")).status).toBe(404);
      await write(file, bytes);
      const full = await request(588, "en", "full");
      expect(full.status).toBe(200);
      expect(Buffer.from(await full.arrayBuffer())).toEqual(bytes);
      expect((await request(588, "de", "thumb")).status).toBe(200);
      const corrupt = Buffer.from(bytes);
      corrupt[0] = corrupt[0]! ^ 1;
      await write(file, corrupt);
      const failure = await request(588, "en", "full", {
        "If-None-Match": full.headers.get("etag")!,
      });
      expect(failure.status).toBe(404);
      expect(await failure.json()).toMatchObject({
        error: { code: "card_image_selection_invalid" },
      });
    },
  );

  it("does not deliver development cards in a release", async () => {
    vi.stubEnv("NETGRID_RUNTIME_PROFILE", "release");
    try {
      const response = await request(588, "en", "full");
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({
        error: { code: "card_image_not_found" },
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("serves full, preview and thumb from the actual checked package for every language", async () => {
    const card = fullCardImageCollections
      .flatMap(({ data }) => data.cards)
      .find((c) => c.cardId === 622)! as {
      cardId: number;
      printingId: string;
    } & Partial<
      Record<
        "de" | "en" | "fr",
        { file: string; sha256: string; byteSize: number }
      >
    >;
    const faces: Face[] = [];
    for (const [language, background] of [
      ["en", "red"],
      ["de", "green"],
      ["fr", "blue"],
    ] as const) {
      const edition = card[language]!;
      const bytes = await color(background);
      const logicalPath =
        path.posix.dirname(edition.file) +
        `/${card.printingId}-${language}-${sha(bytes).slice(0, 16)}.webp`;
      replace(edition, "file", logicalPath);
      replace(edition, "sha256", sha(bytes));
      replace(edition, "byteSize", bytes.length);
      faces.push({ printingId: card.printingId, language, bytes, logicalPath });
    }
    await select(faces);
    for (const face of faces) {
      const language = face.language as "en" | "de" | "fr";
      const full = await request(card.cardId, language, "full");
      expect(full.status).toBe(200);
      expect(Buffer.from(await full.arrayBuffer())).toEqual(face.bytes);
      for (const variant of ["thumb", "preview"] as const) {
        const response = await request(card.cardId, language, variant);
        expect(response.status).toBe(200);
        const result = await sharp(Buffer.from(await response.arrayBuffer()))
          .raw()
          .toBuffer({ resolveWithObject: true });
        const original = await sharp(face.bytes).raw().toBuffer();
        expect(result.info.width).toBeLessThan(756);
        expect(result.info.height).toBeLessThan(1056);
        for (let channel = 0; channel < 3; channel++)
          expect(
            Math.abs(result.data[channel]! - original[channel]!),
          ).toBeLessThan(8);
        expect(
          (
            await request(card.cardId, language, variant, {
              "If-None-Match": response.headers.get("etag")!,
            })
          ).status,
        ).toBe(304);
      }
    }
  });

  it("changes same-path German derivatives and validators without timestamp reliance; corruption cannot fall back", async () => {
    const card = localizedDeCardSkinData.cards.find((c) => c.cardId === 400)!;
    const old = await color("red");
    const fresh = await color("blue");
    const logicalPath = "de/" + card.rendered.full;
    replace(card.rendered, "fullSha256", sha(old));
    replace(card.rendered, "fullByteSize", old.length);
    const face: Face = {
      printingId: card.printingId,
      language: "de",
      logicalPath,
      bytes: old,
    };
    await select([face], "draft");
    const first = await request(card.cardId, "de", "preview");
    expect(first.status).toBe(200);
    const oldBody = Buffer.from(await first.arrayBuffer());
    const draftFile = await write(
      "output/card-asset-draft/" + source(logicalPath),
      fresh,
    );
    await utimes(draftFile, 0, 0);
    replace(card.rendered, "fullSha256", sha(fresh));
    replace(card.rendered, "fullByteSize", fresh.length);
    const second = await request(card.cardId, "de", "preview", {
      "If-None-Match": first.headers.get("etag")!,
    });
    expect(second.status).toBe(200);
    expect(second.headers.get("etag")).not.toBe(first.headers.get("etag"));
    expect(Buffer.from(await second.arrayBuffer())).not.toEqual(oldBody);
    expect(
      (
        await request(card.cardId, "de", "full", {
          "If-Modified-Since": new Date().toUTCString(),
        })
      ).status,
    ).toBe(200);
    // Keep an otherwise readable old package and Git file; neither may substitute the selected draft.
    await write(source(logicalPath), old);
    await rm(draftFile);
    const failed = await request(card.cardId, "de", "full");
    expect(failed.status).toBe(404);
    expect(failed.headers.get("cache-control")).toContain("no-store");
    expect(await failed.text()).not.toContain(workspace.root);
  });

  it("binds the fixed-path system identity and refuses a corrupted selected package even on conditional GET", async () => {
    const identity = systemIdentities.find((i) => i.cardId === 3)!;
    const bytes = await color("green");
    replace(identity, "sha256", sha(bytes));
    replace(identity, "byteSize", bytes.length);
    const selected = await select([
      {
        printingId: identity.printingId,
        logicalPath: identity.file,
        language: "identity",
        bytes,
      },
    ]);
    const good = await request(identity.cardId, "en", "full");
    expect(good.status).toBe(200);
    expect(Buffer.from(await good.arrayBuffer())).toEqual(bytes);
    await write(`${selected}/${identity.file}`, await color("red"));
    await write(source(identity.file), bytes);
    const failure = await request(identity.cardId, "en", "full", {
      "If-None-Match": good.headers.get("etag")!,
    });
    expect(failure.status).toBe(404);
    expect(failure.headers.get("cache-control")).toContain("no-store");
    expect(await failure.json()).toMatchObject({
      error: { code: "card_image_selection_invalid" },
    });
  });
});
