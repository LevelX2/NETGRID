import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const workspace = await vi.hoisted(async () => {
  const fs = await import("node:fs/promises");
  const os = await import("node:os");
  const path = await import("node:path");
  const root = await fs.mkdtemp(
    path.join(os.tmpdir(), "netgrid-linux-web-test-"),
  );
  const index = "a".repeat(64);
  vi.stubEnv("NETGRID_RUNTIME_PROFILE", "release");
  vi.stubEnv("NETGRID_DATA_ROOT", root);
  vi.stubEnv(
    "NETGRID_LINUX_GAME_ASSET_ROOT",
    path.join(root, "game-assets/game", index),
  );
  vi.stubEnv("NETGRID_LINUX_GAME_ASSET_INDEX_SHA", index);
  return { root, index };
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
});
afterEach(async () => {
  while (undo.length) undo.pop()!();
  await rm(workspace.root, { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe.runIf(process.platform === "linux")(
  "installed Linux signed selection route, offline",
  () => {
    it("serves DE/EN/FR, fixed German and both identities only from the selected root, without a legacy fallback", async () => {
      type Edition = { file: string; sha256: string; byteSize: number };
      const cards: {
        cardId: number;
        printingId: string;
        en: Edition;
        de?: Edition;
        fr: Edition;
      }[] = fullCardImageCollections.flatMap(({ data }) => data.cards);
      const card = cards.find((c) => c.cardId === 622);
      if (!card) throw Error("Linux image fixture card is missing");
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
          throw Error("Linux image fixture edition is missing: " + lang);
        const file =
          path.posix.dirname(edition.file) +
          `/${card.printingId}-${lang}-${sha(bytes).slice(0, 16)}.webp`;
        replace(edition, "file", file);
        replace(edition, "sha256", sha(bytes));
        replace(edition, "byteSize", bytes.length);
        cases.push({ id: card.cardId, lang, file, bytes });
      }
      const fixed = localizedDeCardSkinData.cards.find(
        (c) => c.cardId === 400,
      )!;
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
        await write(
          "game-assets/game/" + workspace.index + "/" + face.file,
          face.bytes,
        );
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
      const missingFile = path.join(
        workspace.root,
        "game-assets/game",
        workspace.index,
        missing.file,
      );
      await write("data/card-images/" + missing.file, missing.bytes);
      await writeFile(missingFile, Buffer.alloc(missing.bytes.length));
      const corrupt = await request(missing.id, missing.lang, "full");
      expect(corrupt.status).toBe(404);
      expect(await corrupt.text()).toContain("card_image_selection_invalid");
      await rm(missingFile);
      const failed = await request(missing.id, missing.lang, "full");
      expect(failed.status).toBe(404);
      expect(await failed.text()).not.toContain(workspace.root);
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });
  },
);
