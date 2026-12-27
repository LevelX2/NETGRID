import { isCardDefinitionId, type CardDefinitionId } from "@netgrid/shared";
import path from "node:path";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  CardImageStore,
  type CardImageMediaType,
  type CardImageVariantKind,
  parseCardImageVariant,
  resolveManagedCardImage,
} from "@netgrid/card-images/runtime";
import {
  IMAGE_DIR,
  LOCALIZED_DE_IMAGE_DIR,
  resolveSelectedCardImage,
} from "../../../server/card-image-runtime";
import {
  GENERATED_CARD_IMAGES,
  localizedDeCardImageAsset,
  systemIdentityAsset,
  testCardImageAsset,
  fullCardImageBinding,
  isFullCardImageId,
  hasFullCardImageEdition,
  cardImageLanguage,
} from "../../card-image-manifest";

const PRINTINGS_BY_CARD_ID = new Map(
  Object.values(createRuntimeCardsById()).map((card) => [
    card.catalogCardId,
    { printingId: card.printingId, setId: card.setId },
  ]),
);

export type CardImageLookupResult = {
  cardId: CardDefinitionId;
  printingId: string;
  kind: "personal" | "generated" | "localized_de";
  relativePath: string;
  absolutePath: string;
  mediaType: CardImageMediaType;
  contentHash?: string;
  verifiedAsset?: { bytes: Buffer; versionKey: string };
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
  const printingId = PRINTINGS_BY_CARD_ID.get(cardId)?.printingId;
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
      const asset = fullCardImageBinding(cardId, language);
      if (!asset || asset.printingId !== printingId) return null;
      return imageResult(
        cardId,
        printingId,
        "generated",
        asset.file,
        request?.searchParams.get("v") === asset.sha256,
        variant,
        asset.sha256,
        asset.byteSize,
        language,
      );
    }
    const localized = localizedDeCardImageAsset(cardId);
    return localized && localized.printingId === printingId
      ? imageResult(
          cardId,
          printingId,
          "localized_de",
          localized.file,
          localized.sha256 !== undefined &&
            request?.searchParams.get("v") === localized.sha256,
          variant,
          localized.sha256,
          localized.byteSize,
          "de",
        )
      : null;
  }
  const hasNetgridImage =
    isFullCardImageId(cardId) ||
    GENERATED_CARD_IMAGES[printingId] !== undefined;
  // HTTP requests never receive a filesystem collection. Only explicit offline lookups can use one.
  if (
    !options.personalStore ||
    (sourcePreference === "netgrid" && hasNetgridImage)
  )
    return lookupEnglishNetgridImage(cardId, printingId, request, variant);

  // Personal imports currently contain English faces. A requested NETGRID
  // language edition above therefore wins under either source preference.
  const personalImage = await resolveManagedCardImage(
    options.personalStore,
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
    const asset = fullCardImageBinding(cardId, "en");
    if (!asset || asset.printingId !== printingId) return null;
    return imageResult(
      cardId,
      printingId,
      "generated",
      asset.file,
      request?.searchParams.get("v") === asset.sha256,
      variant,
      asset.sha256,
      asset.byteSize,
      "en",
    );
  }
  const testCard = PRINTINGS_BY_CARD_ID.get(cardId)?.setId === "testset";
  if (testCard && process.env.NETGRID_RUNTIME_PROFILE === "release")
    return null;
  const asset = testCard
    ? testCardImageAsset(cardId)
    : systemIdentityAsset(cardId);
  if (!asset || asset.printingId !== printingId) return null;
  return imageResult(
    cardId,
    printingId,
    "generated",
    asset.file,
    asset.sha256 !== undefined &&
      request?.searchParams.get("v") === asset.sha256,
    variant,
    asset.sha256,
    asset.byteSize,
    testCard ? "test" : "identity",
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
  byteSize?: number,
  edition: "de" | "en" | "fr" | "identity" | "test" = "en",
): CardImageLookupResult | null {
  if (!isSafeLocalImagePath(relativePath, kind)) return null;
  const baseDir = kind === "localized_de" ? LOCALIZED_DE_IMAGE_DIR : IMAGE_DIR;
  const absolutePath = path.resolve(baseDir, relativePath);
  if (!absolutePath.startsWith(`${baseDir}${path.sep}`)) return null;
  const selected = resolveSelectedCardImage({
    logicalPath: kind === "localized_de" ? `de/${relativePath}` : relativePath,
    printingId,
    edition,
    sha256: contentHash,
    byteSize,
  });
  return {
    cardId,
    printingId,
    kind,
    relativePath,
    absolutePath: selected?.absolutePath ?? absolutePath,
    ...(selected
      ? {
          verifiedAsset: {
            bytes: selected.bytes,
            versionKey: selected.versionKey,
          },
        }
      : {}),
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
