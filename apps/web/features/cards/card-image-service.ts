"use client";

import { isCardDefinitionId, type CardDefinitionId } from "@netgrid/shared";
import {
  createContext,
  createElement,
  useContext,
  type ImgHTMLAttributes,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import {
  isGeneratedCardImageId,
  cardImageLanguage,
  LOCAL_CARD_IMAGE_VERSION,
  LOCALIZED_DE_CARD_IMAGE_VERSION,
  fullCardImageAsset,
  isFullCardImageId,
} from "../../app/card-image-manifest";
import type { CardLanguage } from "../settings/settings-model";

type CardImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "src" | "loading" | "decoding" | "alt"
> & {
  src: string | undefined;
  alt?: string;
  decorative?: boolean;
  fallbackSrc?: string | undefined;
  onUnavailable?: (event: SyntheticEvent<HTMLImageElement>) => void;
  priority?: boolean;
  variant?: "thumb" | "preview" | "full" | "master";
};

const CardImageCollectionRevisionContext = createContext<number | undefined>(
  undefined,
);

export function CardImageCollectionRevisionProvider({
  children,
  revision,
}: {
  children: ReactNode;
  revision: number | undefined;
}) {
  return createElement(
    CardImageCollectionRevisionContext.Provider,
    { value: revision },
    children,
  );
}

export function localCardImageUrl(
  cardId: CardDefinitionId | undefined | null,
  options: { language?: CardLanguage } = {},
): string | undefined {
  if (!isCardDefinitionId(cardId)) return undefined;
  const encodedCardId = encodeURIComponent(cardId);
  const language = cardImageLanguage(cardId, options.language ?? "en");
  if (isFullCardImageId(cardId)) {
    const asset = fullCardImageAsset(cardId, language);
    return asset
      ? `/api/card-images/${encodedCardId}?${language !== "en" ? `skin=${language}&` : ""}v=${asset.sha256}`
      : undefined;
  }
  if (language === "de")
    return `/api/card-images/${encodedCardId}?skin=de&v=${LOCALIZED_DE_CARD_IMAGE_VERSION}`;
  return `/api/card-images/${encodedCardId}?v=${LOCAL_CARD_IMAGE_VERSION}`;
}

export function withCardImageVariant(
  src: string | undefined,
  variant: CardImageProps["variant"],
): string | undefined {
  if (!src || !variant || !src.startsWith("/api/card-images/")) return src;
  const url = new URL(src, "http://netgrid.local");
  url.searchParams.set("variant", variant);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function withCardImageCollectionRevision(
  src: string | undefined,
  revision: number | undefined,
): string | undefined {
  if (
    !src ||
    !Number.isSafeInteger(revision) ||
    revision === undefined ||
    revision < 0 ||
    !src.startsWith("/api/card-images/")
  )
    return src;
  const url = new URL(src, "http://netgrid.local");
  url.searchParams.set("collectionRevision", String(revision));
  return `${url.pathname}${url.search}${url.hash}`;
}

export function CardImage({
  src,
  alt = "",
  decorative = false,
  fallbackSrc,
  onUnavailable,
  priority = false,
  variant = "full",
  onError,
  ...props
}: CardImageProps) {
  const collectionRevision = useContext(CardImageCollectionRevisionContext);
  if (!src) return null;
  const variantSrc = withCardImageCollectionRevision(
    withCardImageVariant(src, variant),
    collectionRevision,
  );
  const variantFallbackSrc = withCardImageCollectionRevision(
    withCardImageVariant(fallbackSrc, variant),
    collectionRevision,
  );
  return createElement("img", {
    ...props,
    key: variantSrc,
    src: variantSrc,
    alt: decorative ? "" : alt,
    "aria-hidden": decorative ? "true" : props["aria-hidden"],
    loading: priority ? "eager" : "lazy",
    fetchPriority: priority ? "high" : props.fetchPriority,
    decoding: "async",
    onError: (event: SyntheticEvent<HTMLImageElement>) => {
      const target = event.currentTarget;
      if (variantFallbackSrc && target.dataset.fallbackApplied !== "true") {
        target.dataset.fallbackApplied = "true";
        target.src = variantFallbackSrc;
      } else {
        onUnavailable?.(event);
      }
      onError?.(event);
    },
  });
}

export { isGeneratedCardImageId };
