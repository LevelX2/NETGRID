import { isCardDefinitionId, type CardDefinitionId } from "@netgrid/shared";
import path from "node:path";
import { resolveNetgridDataRoot } from "@netgrid/card-images/paths";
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

// Catalog identity is fixed for this runtime; personal bindings remain live below.
const PRINTING_IDS_BY_CARD_ID = new Map(
  Object.values(createRuntimeCardsById()).map((card) => [
    card.catalogCardId,
    card.printingId,
  ]),
);
const IMAGE_DIR = resolveNetgridCardImageRoot();
const LOCALIZED_DE_IMAGE_DIR = path.join(
  process.env.NETGRID_RUNTIME_PROFILE === "release"
    ? resolveNetgridDataRoot()
    : path.join(resolveNetgridRepositoryRoot(), "data"),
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
        variant,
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
          variant,
        )
      : null;
  }
  const hasNetgridImage =
    isFullCardImageId(cardId) ||
    GENERATED_CARD_IMAGES[printingId] !== undefined;
  if (sourcePreference === "netgrid" && hasNetgridImage)
    return lookupEnglishNetgridImage(cardId, printingId, request, variant);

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
    request,
    variant,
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
  request: URL | null,
  variant: CardImageVariantKind,
): CardImageLookupResult | null {
  if (isFullCardImageId(cardId)) {
    const asset = fullCardImageAsset(cardId, "en");
    if (!asset || asset.printingId !== printingId) return null;
    return imageResult(
      cardId,
      printingId,
      "generated",
      asset.file,
      request?.searchParams.get("v") === asset.sha256,
      variant,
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
    request?.searchParams.has("v") ?? false,
    variant,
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
  variant: CardImageVariantKind,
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
    variant,
    ...(contentHash ? { contentHash } : {}),
  };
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
