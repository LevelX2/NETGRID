import { isCardDefinitionId, type CardDefinitionId } from "@netgrid/shared";
import path from "node:path";
import {
  CardImageStore,
  type CardImageMediaType,
  type CardImageVariantKind,
  parseCardImageVariant,
  resolveManagedCardImage,
  resolveNetgridCardImageRoot,
  resolveNetgridRepositoryRoot,
} from "@netgrid/card-images/runtime";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  GENERATED_CARD_IMAGES,
  localizedDeCardImagePath,
  fullCardImageAsset,
  isFullCardImageId,
  hasFullCardImageEdition,
  cardImageLanguage,
} from "../../card-image-manifest";
import { PERSONAL_CARD_IMAGE_STORE } from "../../../server/card-image-runtime";

const REPO_ROOT = resolveNetgridRepositoryRoot();
// Catalog identity is fixed for this runtime; personal bindings remain live below.
const PRINTING_IDS_BY_CARD_ID = new Map(
  Object.values(createRuntimeCardsById()).map((card) => [
    card.catalogCardId,
    card.printingId,
  ]),
);
const IMAGE_DIR = resolveNetgridCardImageRoot({ repositoryRoot: REPO_ROOT });
const LOCALIZED_DE_IMAGE_DIR = path.join(
  REPO_ROOT,
  "data",
  "card-assets",
  "localized",
  "de",
);
export type CardImageLookupResult = {
  cardId: CardDefinitionId;
  printingId: string;
  kind: "personal" | "generated" | "localized_de";
  relativePath: string;
  absolutePath: string;
  mediaType: CardImageMediaType;
  contentHash?: string;
  variant?: CardImageVariantKind;
  collectionRevision?: number;
  versioned: boolean;
};

export type CardImageLookupOptions = {
  personalStore?: CardImageStore;
};

export class InvalidCardImageSourcePreferenceError extends Error {
  constructor() {
    super("Die bevorzugte Kartenbildquelle ist ungültig.");
    this.name = "InvalidCardImageSourcePreferenceError";
  }
}

export async function lookupCardImage(
  cardIdParam: string,
  requestUrl: string,
  options: CardImageLookupOptions = {},
): Promise<CardImageLookupResult | null> {
  const cardId = Number(cardIdParam);
  if (!isCardDefinitionId(cardId) || String(cardId) !== cardIdParam)
    return null;
  const printingId = PRINTING_IDS_BY_CARD_ID.get(cardId);
  if (printingId === undefined) return null;
  const request = safeRequestUrl(requestUrl);
  const variant = parseCardImageVariant(request?.searchParams.get("variant"));
  const sourcePreference = request?.searchParams.get("source") ?? "netgrid";
  if (sourcePreference !== "netgrid" && sourcePreference !== "personal")
    throw new InvalidCardImageSourcePreferenceError();
  const skin = request?.searchParams.get("skin");
  const language = cardImageLanguage(
    cardId,
    skin === "de" || skin === "fr" ? skin : "en",
  );
  // A requested, available edition wins over the personal English base image.
  if (language !== "en") {
    if (hasFullCardImageEdition(cardId, language)) {
      const asset = fullCardImageAsset(cardId, language);
      if (!asset || asset.printingId !== printingId) return null;
      return imageResult(
        cardId,
        printingId,
        "generated",
        asset.file,
        request?.searchParams.get("v") === asset.sha256,
        asset.sha256,
      );
    }
    const localizedPath = localizedDeCardImagePath(printingId);
    return localizedPath
      ? imageResult(
          cardId,
          printingId,
          "localized_de",
          localizedPath,
          request?.searchParams.has("v") ?? false,
        )
      : null;
  }
  const hasNetgridImage =
    isFullCardImageId(cardId) ||
    GENERATED_CARD_IMAGES[printingId] !== undefined;
  if (sourcePreference === "netgrid" && hasNetgridImage)
    return lookupEnglishNetgridImage(cardId, printingId, requestUrl);

  // Personal imports currently contain English faces. A requested NETGRID
  // language edition above therefore wins under either source preference.
  const personalImage = await resolveManagedCardImage(
    options.personalStore ?? PERSONAL_CARD_IMAGE_STORE,
    printingId,
    variant,
  );
  if (personalImage)
    return {
      cardId,
      printingId,
      kind: "personal",
      relativePath: personalImage.relativePath,
      absolutePath: personalImage.absolutePath,
      mediaType: personalImage.mediaType,
      contentHash: personalImage.blobHash,
      variant: personalImage.variant,
      collectionRevision: personalImage.collectionRevision,
      versioned:
        request?.searchParams.get("collectionRevision") ===
        String(personalImage.collectionRevision),
    };
  const netgridImage = lookupEnglishNetgridImage(
    cardId,
    printingId,
    requestUrl,
  );
  // A later import can change the selected source at this URL. Do not cache
  // the absence of a preferred personal image as immutable.
  if (netgridImage && sourcePreference === "personal")
    netgridImage.versioned = false;
  return netgridImage;
}

function lookupEnglishNetgridImage(
  cardId: CardDefinitionId,
  printingId: string,
  requestUrl: string,
): CardImageLookupResult | null {
  const request = safeRequestUrl(requestUrl);
  if (isFullCardImageId(cardId)) {
    const asset = fullCardImageAsset(cardId, "en");
    if (!asset || asset.printingId !== printingId) return null;
    return imageResult(
      cardId,
      printingId,
      "generated",
      asset.file,
      request?.searchParams.get("v") === asset.sha256,
      asset.sha256,
    );
  }
  const generatedPath = GENERATED_CARD_IMAGES[printingId];
  if (!generatedPath) return null;
  return imageResult(
    cardId,
    printingId,
    "generated",
    generatedPath,
    hasVersionParam(requestUrl),
  );
}

export function imageDir(): string {
  return IMAGE_DIR;
}

function imageResult(
  cardId: CardDefinitionId,
  printingId: string,
  kind: "generated" | "localized_de",
  relativePath: string,
  versioned: boolean,
  contentHash?: string,
): CardImageLookupResult | null {
  if (!isSafeLocalImagePath(relativePath, kind)) return null;
  const baseDir = kind === "localized_de" ? LOCALIZED_DE_IMAGE_DIR : IMAGE_DIR;
  const absolutePath = path.resolve(baseDir, relativePath);
  if (!absolutePath.startsWith(`${baseDir}${path.sep}`)) return null;
  return {
    cardId,
    printingId,
    kind,
    relativePath,
    absolutePath,
    mediaType: "image/webp",
    versioned,
    ...(contentHash ? { contentHash } : {}),
  };
}

function hasVersionParam(requestUrl: string): boolean {
  const request = safeRequestUrl(requestUrl);
  return request?.searchParams.has("v") ?? false;
}

function safeRequestUrl(requestUrl: string): URL | null {
  try {
    return new URL(requestUrl);
  } catch {
    return null;
  }
}

function isSafeLocalImagePath(
  value: string | undefined,
  kind: "generated" | "localized_de",
): value is string {
  if (
    !value ||
    !value.endsWith(".webp") ||
    value.includes("..") ||
    path.isAbsolute(value)
  )
    return false;
  return kind === "localized_de"
    ? value.startsWith("rendered/full/")
    : value.startsWith("generated-");
}
