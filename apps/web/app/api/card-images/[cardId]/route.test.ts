import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ManagedCardImageRuntimeError } from "@netgrid/card-images";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { lookupCardImage } = vi.hoisted(() => ({ lookupCardImage: vi.fn() }));
vi.mock("../card-image-lookup", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../card-image-lookup")>()),
  lookupCardImage,
}));

import { GET, cacheControlForCardImage, clientHasFreshImage } from "./route";
import { fullCardImageAsset } from "../../../card-image-manifest";
import { InvalidCardImageSourcePreferenceError } from "../card-image-lookup";

let temporaryDirectory = "";
let imagePath = "";

beforeAll(async () => {
  temporaryDirectory = await mkdtemp(
    path.join(tmpdir(), "netgrid-card-route-"),
  );
  imagePath = path.join(temporaryDirectory, "test-card.png");
  await writeFile(imagePath, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
});

afterAll(async () => {
  await rm(temporaryDirectory, { recursive: true, force: true });
});

beforeEach(() => {
  lookupCardImage.mockReset();
  lookupCardImage.mockResolvedValue({
    cardId: "test_card",
    printingId: "test_card_printing",
    kind: "generated",
    relativePath: "generated-test-card.png",
    absolutePath: imagePath,
    mediaType: "image/webp",
    versioned: true,
  });
});

describe("card image route cache contract", () => {
  it("rejects an invalid image source without returning filesystem details", async () => {
    lookupCardImage.mockRejectedValueOnce(
      new InvalidCardImageSourcePreferenceError(),
    );
    const attemptedPath = path.join(temporaryDirectory, "private-image.webp");
    const response = await GET(
      new Request(`http://netgrid.local/api/card-images/622?source=${encodeURIComponent(attemptedPath)}`),
      { params: Promise.resolve({ cardId: "622" }) },
    );
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.text();
    expect(JSON.parse(body).error.code).toBe("card_image_source_invalid");
    expect(body).not.toContain(temporaryDirectory);
    expect(body).not.toContain("private-image.webp");
  });
  it("uses the chosen full-card language's content hash for ETags even with equal file timestamps", async () => {
    const tags: string[] = [];
    for (const language of ["en", "de"] as const) {
      const asset = fullCardImageAsset(622, language)!;
      lookupCardImage.mockResolvedValueOnce({
        cardId: 622,
        printingId: asset.printingId,
        kind: "generated",
        relativePath: asset.file,
        absolutePath: imagePath,
        mediaType: "image/webp",
        contentHash: asset.sha256,
        versioned: true,
      });
      const response = await GET(
        new Request(
          `http://netgrid.local/api/card-images/622?${language === "de" ? "skin=de&" : ""}v=${asset.sha256}`,
          tags[0] ? { headers: { "If-None-Match": tags[0] } } : undefined,
        ),
        { params: Promise.resolve({ cardId: "622" }) },
      );
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe(
        "private, max-age=31536000, immutable",
      );
      tags.push(response.headers.get("etag")!);
    }
    expect(tags[0]).not.toBe(tags[1]);
  });
  it("uses immutable private caching only for versioned image URLs", () => {
    expect(
      cacheControlForCardImage({ kind: "generated", versioned: true }),
    ).toBe("private, max-age=31536000, immutable");
    expect(
      cacheControlForCardImage({ kind: "generated", versioned: false }),
    ).toBe("private, max-age=0, must-revalidate");
    expect(
      cacheControlForCardImage({ kind: "localized_de", versioned: true }),
    ).toBe("private, max-age=31536000, immutable");
    expect(
      cacheControlForCardImage({ kind: "localized_de", versioned: false }),
    ).toBe("private, max-age=0, must-revalidate");
    expect(
      cacheControlForCardImage({ kind: "personal", versioned: false }),
    ).toBe("private, max-age=0, must-revalidate");
    expect(
      cacheControlForCardImage({ kind: "personal", versioned: true }),
    ).toBe("private, max-age=31536000, immutable");
  });

  it.each(["personal", "generated", "localized_de"] as const)(
    "serves %s WebP bytes with content-hash validation and immutable caching",
    async (kind) => {
      lookupCardImage.mockResolvedValueOnce({
        cardId: "test_card",
        printingId: "test_card_printing",
        kind,
        relativePath: "blobs/sha256/ab/test.webp",
        absolutePath: imagePath,
        mediaType: "image/webp",
        contentHash: "a".repeat(64),
        variant: kind === "personal" ? "preview" : "full",
        collectionRevision: 12,
        versioned: true,
      });
      const response = await GET(
        new Request(
          `http://netgrid.local/api/card-images/test_card?variant=${kind === "personal" ? "preview" : "full"}&collectionRevision=12`,
        ),
        {
          params: Promise.resolve({ cardId: "test_card" }),
        },
      );
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/webp");
      expect(response.headers.get("cache-control")).toBe(
        "private, max-age=31536000, immutable",
      );
      expect(Buffer.from(await response.arrayBuffer())).toEqual(
        await readFile(imagePath),
      );
    },
  );

  it("serves a smaller generated preview with its own ETag and revalidates it without a body", async () => {
    const asset = fullCardImageAsset(674, "de")!;
    const context = { params: Promise.resolve({ cardId: "674" }) };
    const source = `http://netgrid.local/api/card-images/674?skin=de&v=${asset.sha256}`;
    // Use the real bound lookup, including the configured package selection
    // when CI has no materialized Git image files. No alternate source lookup.
    const realLookup = await vi.importActual<
      typeof import("../card-image-lookup")
    >("../card-image-lookup");
    const resolved = await realLookup.lookupCardImage("674", source);
    expect(resolved).toMatchObject({
      kind: "generated",
      printingId: asset.printingId,
      relativePath: asset.file,
      contentHash: asset.sha256,
      versioned: true,
    });
    if (!resolved) throw Error("Missing bound card image 674");
    lookupCardImage.mockResolvedValueOnce({ ...resolved, variant: "full" });
    const full = await GET(new Request(`${source}&variant=full`), context);
    expect(full.status).toBe(200);
    const fullBytes = Buffer.from(await full.arrayBuffer());
    const sourceBytes = await readFile(resolved.absolutePath);
    // Compare the entire WebP without Vitest traversing each byte as an object entry.
    expect(
      fullBytes.equals(sourceBytes),
      "full response matches the source WebP byte for byte",
    ).toBe(true);

    lookupCardImage.mockResolvedValue({ ...resolved, variant: "preview" });
    const previewUrl = `${source}&variant=preview&previewVersion=1`;
    const preview = await GET(new Request(previewUrl), context);
    expect(preview.status).toBe(200);
    expect(preview.headers.get("content-type")).toBe("image/webp");
    const bytes = Buffer.from(await preview.arrayBuffer());
    expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
    expect(bytes.byteLength).toBeLessThan(
      Number(full.headers.get("content-length")) / 2,
    );
    expect(preview.headers.get("content-length")).toBe(
      String(bytes.byteLength),
    );

    const etag = preview.headers.get("etag")!;
    expect(etag).not.toBe(full.headers.get("etag"));
    const revalidated = await GET(
      new Request(previewUrl, {
        headers: { "If-None-Match": etag },
      }),
      context,
    );
    expect(revalidated.status).toBe(304);
    expect(revalidated.headers.get("etag")).toBe(etag);
    expect(revalidated.headers.get("content-length")).toBeNull();
    expect(await revalidated.text()).toBe("");
  });

  it("caches only generated derivatives in the release data root and never replaces lookup or source validation", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "netgrid-release-preview-"));
    const source = path.join(root, "source.png");
    const cache = path.join(root, "runtime", "card-image-previews");
    const bytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAABAAAAAWCAIAAABGyIsrAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAHElEQVQ4jWNQckkjCTGManAZDSWl0aSRNoLzAwBeyBiQDhkU4wAAAABJRU5ErkJggg==",
      "base64",
    );
    await writeFile(source, bytes);
    vi.stubEnv("NETGRID_RUNTIME_PROFILE", "release");
    vi.stubEnv("NETGRID_DATA_ROOT", root);
    vi.resetModules();
    try {
      const { GET: releaseGet } = await import("./route");
      const request = new Request(
        "http://netgrid.local/api/card-images/test_card?variant=thumb",
      );
      const context = { params: Promise.resolve({ cardId: "test_card" }) };
      const resolved = {
        cardId: "test_card",
        printingId: "test_card_printing",
        relativePath: "source.png",
        absolutePath: source,
        mediaType: "image/png",
        versioned: false,
        variant: "thumb",
      };
      lookupCardImage.mockResolvedValueOnce({ ...resolved, kind: "personal" });
      const personal = await releaseGet(request, context);
      expect(Buffer.from(await personal.arrayBuffer()).equals(bytes)).toBe(
        true,
      );
      await expect(readdir(cache)).rejects.toMatchObject({ code: "ENOENT" });
      lookupCardImage.mockResolvedValue({
        ...resolved,
        kind: "generated",
        mediaType: "image/webp",
      });
      const generated = await releaseGet(request, context);
      expect(generated.status).toBe(200);
      expect(
        Buffer.from(await generated.arrayBuffer()).toString("ascii", 8, 12),
      ).toBe("WEBP");
      expect(await readdir(cache)).toHaveLength(1);
      lookupCardImage.mockResolvedValueOnce(null);
      expect((await releaseGet(request, context)).status).toBe(404);
      await rm(source);
      expect((await releaseGet(request, context)).status).toBe(404);
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
      await rm(root, { recursive: true, force: true });
    }
  });

  it("returns path-free diagnostics for invalid variants and personal assets", async () => {
    lookupCardImage.mockRejectedValueOnce(
      new ManagedCardImageRuntimeError(
        "invalid_variant",
        "Die angeforderte Kartenbildvariante ist ungültig.",
      ),
    );
    const invalidVariant = await GET(
      new Request(
        "http://netgrid.local/api/card-images/test_card?variant=secret",
      ),
      {
        params: Promise.resolve({ cardId: "test_card" }),
      },
    );
    expect(invalidVariant.status).toBe(400);
    expect(await invalidVariant.json()).toEqual({
      error: {
        code: "card_image_variant_invalid",
        message: "Die angeforderte Kartenbildvariante ist ungültig.",
      },
    });

    lookupCardImage.mockRejectedValueOnce(
      new ManagedCardImageRuntimeError(
        "personal_image_invalid",
        "Das persönliche Kartenbild ist unvollständig oder beschädigt.",
      ),
    );
    const invalidAsset = await GET(
      new Request("http://netgrid.local/api/card-images/test_card"),
      {
        params: Promise.resolve({ cardId: "test_card" }),
      },
    );
    const body = await invalidAsset.text();
    expect(invalidAsset.status).toBe(404);
    expect(body).not.toContain(temporaryDirectory);
    expect(JSON.parse(body).error.code).toBe("personal_card_image_invalid");
  });

  it("honors ETag and Last-Modified revalidation without exposing file paths", () => {
    const validators = {
      etag: '"abc123"',
      lastModified: "Fri, 15 May 2026 10:00:00 GMT",
    };

    expect(
      clientHasFreshImage(
        new Request("http://netgrid.local/api/card-images/simple_agenda", {
          headers: { "If-None-Match": '"abc123"' },
        }),
        validators,
      ),
    ).toBe(true);
    expect(
      clientHasFreshImage(
        new Request("http://netgrid.local/api/card-images/simple_agenda", {
          headers: { "If-None-Match": '"different"' },
        }),
        validators,
      ),
    ).toBe(false);
    expect(
      clientHasFreshImage(
        new Request("http://netgrid.local/api/card-images/onr_v1_001_afreet", {
          headers: { "If-Modified-Since": "Fri, 15 May 2026 10:00:00 GMT" },
        }),
        validators,
      ),
    ).toBe(true);
  });

  it("serves the resolved image through the exported GET handler with production headers", async () => {
    const response = await GET(
      new Request("http://netgrid.local/api/card-images/test_card?v=realism"),
      {
        params: Promise.resolve({ cardId: "test_card" }),
      },
    );

    expect(lookupCardImage).toHaveBeenCalledWith(
      "test_card",
      "http://netgrid.local/api/card-images/test_card?v=realism",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/webp");
    const expectedBytes = await readFile(imagePath);
    expect(response.headers.get("content-length")).toBe(String(expectedBytes.byteLength));
    expect(response.headers.get("cache-control")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("etag")).toMatch(/^"[^"]+"$/);
    expect(Buffer.from(await response.arrayBuffer()).equals(expectedBytes)).toBe(true);
  });

  it("returns a bodyless 304 through GET when the live ETag matches", async () => {
    const first = await GET(
      new Request("http://netgrid.local/api/card-images/test_card?v=realism"),
      {
        params: Promise.resolve({ cardId: "test_card" }),
      },
    );
    const etag = first.headers.get("etag");
    expect(etag).toBeTruthy();

    const response = await GET(
      new Request("http://netgrid.local/api/card-images/test_card?v=realism", {
        headers: { "If-None-Match": etag! },
      }),
      { params: Promise.resolve({ cardId: "test_card" }) },
    );

    expect(response.status).toBe(304);
    expect(await response.text()).toBe("");
    expect(response.headers.get("etag")).toBe(etag);
  });

  it("keeps missing-image GET errors path-free and non-cacheable", async () => {
    lookupCardImage.mockResolvedValueOnce({
      cardId: "missing_card",
      printingId: "missing_card_printing",
      kind: "generated",
      relativePath: "generated-missing-card.png",
      absolutePath: path.join(
        temporaryDirectory,
        "private",
        "missing-card.png",
      ),
      mediaType: "image/webp",
      versioned: true,
    });

    const response = await GET(
      new Request("http://netgrid.local/api/card-images/missing_card"),
      {
        params: Promise.resolve({ cardId: "missing_card" }),
      },
    );
    const body = await response.text();

    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(JSON.parse(body)).toEqual({
      error: {
        code: "card_image_missing",
        message: "Kartenbilddatei fehlt lokal.",
      },
    });
    expect(body).not.toContain(temporaryDirectory);
    expect(body).not.toContain("missing-card.png");
  });
});
