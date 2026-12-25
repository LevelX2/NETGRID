import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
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
// The actual Windows launcher sets cwd to app/apps/web. Redirect only its
// installed image and writable preview locations into this Linux fixture.
// The release resolver, request routing, byte reads, and preview decoder are real.
vi.mock("../../../../server/card-image-runtime", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../../../../server/card-image-runtime")
    >();
  return {
    ...actual,
    get IMAGE_DIR() {
      return path.resolve(
        workspace.root,
        "app/apps/web",
        "../../netgrid-images",
      );
    },
    get LOCALIZED_DE_IMAGE_DIR() {
      return path.resolve(
        workspace.root,
        "app/apps/web",
        "../../netgrid-images/de",
      );
    },
    get GENERATED_PREVIEW_CACHE_DIR() {
      return path.join(workspace.root, "mutable", "previews");
    },
  };
});
import {
  fullCardImageCollections,
  localizedDeCardSkinData,
  systemIdentities,
} from "@netgrid/runtime-data/browser-display-assets";
import { GET } from "./route";
import {
  localCardImageUrl,
  withCardImageVariant,
} from "../../../../features/cards/card-image-service";

const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const color = (background: string) =>
  sharp({ create: { width: 756, height: 1056, channels: 3, background } })
    .webp({ lossless: true })
    .toBuffer();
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
  vi.stubEnv("NETGRID_RUNTIME_PROFILE", "release");
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw Error("offline fixture made a network request");
    }),
  );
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
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("simulated installed Windows image layout, offline", () => {
  it("serves installed DE/EN/FR editions, fixed German path and both identities without package cache", async () => {
    type Edition = { file: string; sha256: string; byteSize: number };
    const cards: {
      cardId: number;
      printingId: string;
      en: Edition;
      de?: Edition;
      fr: Edition;
    }[] = fullCardImageCollections.flatMap(({ data }) => data.cards);
    const card = cards.find((c) => c.cardId === 622);
    if (!card) throw Error("Windows image fixture card is missing");
    const cases: {
      id: number;
      lang: "de" | "en" | "fr";
      file: string;
      bytes: Buffer;
    }[] = [];
    for (const [lang, background] of [
      ["en", "red"],
      ["de", "green"],
      ["fr", "blue"],
    ] as const) {
      const edition = card[lang],
        bytes = await color(background);
      if (!edition)
        throw Error("Windows image fixture edition is missing: " + lang);
      const file =
        path.posix.dirname(edition.file) +
        `/${card.printingId}-${lang}-${sha(bytes).slice(0, 16)}.webp`;
      replace(edition, "file", file);
      replace(edition, "sha256", sha(bytes));
      replace(edition, "byteSize", bytes.length);
      cases.push({ id: card.cardId, lang, file, bytes });
    }
    const fixed = localizedDeCardSkinData.cards.find((c) => c.cardId === 400)!;
    const fixedBytes = await color("purple");
    replace(fixed.rendered, "fullSha256", sha(fixedBytes));
    replace(fixed.rendered, "fullByteSize", fixedBytes.length);
    cases.push({
      id: fixed.cardId,
      lang: "de",
      file: "de/" + fixed.rendered.full,
      bytes: fixedBytes,
    });
    expect(systemIdentities.length).toBe(2);
    for (const identity of systemIdentities) {
      const bytes = await color(identity.cardId === 3 ? "yellow" : "orange");
      replace(identity, "sha256", sha(bytes));
      replace(identity, "byteSize", bytes.length);
      cases.push({
        id: identity.cardId,
        lang: "en",
        file: identity.file,
        bytes,
      });
    }
    for (const face of cases) {
      await write("app/netgrid-images/" + face.file, face.bytes);
      const full = await request(face.id, face.lang, "full");
      expect(full.status).toBe(200);
      expect(Buffer.from(await full.arrayBuffer())).toEqual(face.bytes);
      for (const variant of ["thumb", "preview"] as const) {
        const response = await request(face.id, face.lang, variant);
        expect(response.status).toBe(200);
        const metadata = await sharp(
          Buffer.from(await response.arrayBuffer()),
        ).metadata();
        expect(metadata.width).toBeLessThan(756);
        expect(metadata.height).toBeLessThan(1056);
      }
    }
    const missing = cases.find((face) => face.id === fixed.cardId)!;
    await rm(path.join(workspace.root, "app/netgrid-images", missing.file));
    const failed = await request(missing.id, missing.lang, "full");
    expect(failed.status).toBe(404);
    expect(await failed.text()).not.toContain(workspace.root);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
