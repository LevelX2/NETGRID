import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { generatedCardImagePreview } from "@netgrid/card-images/generated-preview";
import { ManagedCardImageRuntimeError } from "@netgrid/card-images/runtime";
import { NextResponse } from "next/server";
import {
  CardImageSelectionError,
  GENERATED_PREVIEW_CACHE_DIR,
} from "../../../../server/card-image-runtime";
import { GENERATED_CARD_IMAGE_PREVIEW_VERSION } from "../../../card-image-manifest";
import {
  lookupCardImage,
  InvalidCardImageSourcePreferenceError,
  type CardImageLookupResult,
} from "../card-image-lookup";

const LOCAL_ONR_CACHE_CONTROL = "private, max-age=0, must-revalidate";
const VERSIONED_CACHE_CONTROL = "private, max-age=31536000, immutable";

export async function GET(
  request: Request,
  context: { params: Promise<{ cardId: string }> },
) {
  const { cardId } = await context.params;
  let image: CardImageLookupResult | null;
  try {
    image = await lookupCardImage(cardId, request.url);
  } catch (error) {
    if (error instanceof InvalidCardImageSourcePreferenceError)
      return safeImageError("card_image_source_invalid", error.message, 400);
    if (error instanceof CardImageSelectionError)
      return safeImageError("card_image_selection_invalid", error.message, 404);
    if (error instanceof ManagedCardImageRuntimeError) {
      if (error.code === "invalid_variant")
        return safeImageError("card_image_variant_invalid", error.message, 400);
      return safeImageError("personal_card_image_invalid", error.message, 404);
    }
    throw error;
  }
  if (!image)
    return safeImageError(
      "card_image_not_found",
      "Kartenbild wurde nicht gefunden.",
      404,
    );

  let fileStat: Awaited<ReturnType<typeof stat>> | undefined;
  try {
    if (!image.verifiedAsset) {
      fileStat = await stat(image.absolutePath);
      if (!fileStat.isFile())
        return safeImageError(
          "card_image_missing",
          "Kartenbilddatei fehlt lokal.",
          404,
        );
    }
  } catch {
    return safeImageError(
      "card_image_missing",
      "Kartenbilddatei fehlt lokal.",
      404,
    );
  }

  const previewVariant =
    image.kind !== "personal" &&
    (image.variant === "preview" || image.variant === "thumb")
      ? image.variant
      : null;
  const validators = imageValidators(image, fileStat, previewVariant);
  const headers = imageResponseHeaders(image, validators);
  if (clientHasFreshImage(request, validators))
    return new NextResponse(null, { status: 304, headers });

  try {
    const body = previewVariant
      ? await generatedCardImagePreview(
          image.absolutePath,
          validators.etag,
          previewVariant,
          GENERATED_PREVIEW_CACHE_DIR,
          image.verifiedAsset?.bytes,
        )
      : image.verifiedAsset
        ? Uint8Array.from(image.verifiedAsset.bytes)
        : await readFile(image.absolutePath);
    headers.set("Content-Length", String(body.byteLength));
    return new NextResponse(body, { status: 200, headers });
  } catch {
    return previewVariant
      ? safeImageError(
          "card_image_preview_invalid",
          "Die Kartenbildvorschau konnte nicht erzeugt werden.",
          500,
        )
      : safeImageError(
          "card_image_missing",
          "Kartenbilddatei fehlt lokal.",
          404,
        );
  }
}

function imageResponseHeaders(
  image: CardImageLookupResult,
  validators: { etag: string; lastModified?: string },
): Headers {
  const headers = new Headers({
    "Cache-Control": cacheControlForCardImage(image),
    "Content-Type": image.mediaType,
    ETag: validators.etag,
    "X-Content-Type-Options": "nosniff",
  });
  if (validators.lastModified)
    headers.set("Last-Modified", validators.lastModified);
  return headers;
}

function imageValidators(
  image: CardImageLookupResult,
  fileStat: Awaited<ReturnType<typeof stat>> | undefined,
  previewVariant: "thumb" | "preview" | null,
): { etag: string; lastModified?: string } {
  const fingerprint = image.verifiedAsset
    ? `${image.kind}:${image.printingId}:${image.verifiedAsset.versionKey}:${image.contentHash}`
    : `${image.kind}:${image.printingId}:${fileStat?.size}:${fileStat?.mtimeMs}`;
  const hash = createHash("sha256");
  if (previewVariant) {
    hash.update(
      `${previewVariant}:${GENERATED_CARD_IMAGE_PREVIEW_VERSION}:${fingerprint}:${image.contentHash ?? ""}`,
    );
  } else {
    hash.update(image.contentHash ?? fingerprint);
  }
  const etag = hash.digest("base64url").slice(0, 24);
  return {
    etag: `"${etag}"`,
    // A selected package is content-bound, not timestamp-bound.
    ...(fileStat ? { lastModified: fileStat.mtime.toUTCString() } : {}),
  };
}

export function cacheControlForCardImage(
  image: Pick<CardImageLookupResult, "kind" | "versioned">,
): string {
  return image.versioned ? VERSIONED_CACHE_CONTROL : LOCAL_ONR_CACHE_CONTROL;
}

export function clientHasFreshImage(
  request: Request,
  validators: { etag: string; lastModified?: string },
): boolean {
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch)
    return ifNoneMatch
      .split(",")
      .map((value) => value.trim())
      .some((value) => value === "*" || value === validators.etag);

  const ifModifiedSince = request.headers.get("if-modified-since");
  if (!ifModifiedSince || !validators.lastModified) return false;
  const sinceMs = Date.parse(ifModifiedSince);
  const lastModifiedMs = Date.parse(validators.lastModified);
  return (
    Number.isFinite(sinceMs) &&
    Number.isFinite(lastModifiedMs) &&
    lastModifiedMs <= sinceMs
  );
}

function safeImageError(
  code: string,
  message: string,
  status: 400 | 403 | 404 | 500,
): NextResponse {
  return NextResponse.json(
    { error: { code, message } },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
