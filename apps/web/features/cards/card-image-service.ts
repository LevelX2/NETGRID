"use client";

import { isCardDefinitionId, type CardDefinitionId } from "@netgrid/shared";
import {
  createContext,
  createElement,
  Fragment,
  useContext,
  useEffect,
  useState,
  type ImgHTMLAttributes,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import {
  GENERATED_CARD_IMAGE_PREVIEW_VERSION,
  isGeneratedCardImageId,
  cardImageLanguage,
  LOCAL_CARD_IMAGE_VERSION,
  LOCALIZED_DE_CARD_IMAGE_VERSION,
  fullCardImageAsset,
  hasFullCardImageEdition,
} from "./card-image-manifest";
import type {
  CardImageSourcePreference,
  CardLanguage,
} from "../settings/settings-model";

type CardImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "src" | "loading" | "decoding" | "alt"
> & {
  src: string | undefined;
  alt?: string;
  decorative?: boolean;
  onUnavailable?: (event: SyntheticEvent<HTMLImageElement>) => void;
  priority?: boolean;
  loadingTitle?: string;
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
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    // Next compiles the dynamic route on demand. OPTIONS loads the module
    // without looking up a card, reading a private image or rendering a variant.
    const timer = window.setTimeout(() => {
      void fetch("/api/card-images/warmup", { method: "OPTIONS" })
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));
        })
        .catch((error: unknown) => {
          console.error("NETGRID card image route warmup failed", error);
        });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  return createElement(
    CardImageCollectionRevisionContext.Provider,
    { value: revision },
    children,
  );
}

export function localCardImageUrl(
  cardId: CardDefinitionId | undefined | null,
  options: {
    language?: CardLanguage;
    sourcePreference?: CardImageSourcePreference;
  } = {},
): string | undefined {
  if (!isCardDefinitionId(cardId)) return undefined;
  const encodedCardId = encodeURIComponent(cardId);
  const language = cardImageLanguage(cardId, options.language ?? "en");
  const source = options.sourcePreference ?? "netgrid";
  if (hasFullCardImageEdition(cardId, language)) {
    const asset = fullCardImageAsset(cardId, language);
    return asset
      ? `/api/card-images/${encodedCardId}?${language !== "en" ? `skin=${language}&` : ""}v=${asset.sha256}&source=${source}`
      : undefined;
  }
  if (language === "de")
    return `/api/card-images/${encodedCardId}?skin=de&v=${LOCALIZED_DE_CARD_IMAGE_VERSION}&source=${source}`;
  return `/api/card-images/${encodedCardId}?v=${LOCAL_CARD_IMAGE_VERSION}&source=${source}`;
}

export function withCardImageVariant(
  src: string | undefined,
  variant: CardImageProps["variant"],
): string | undefined {
  if (!src || !variant || !src.startsWith("/api/card-images/")) return src;
  const url = new URL(src, "http://netgrid.local");
  url.searchParams.set("variant", variant);
  if (variant === "preview" || variant === "thumb")
    url.searchParams.set(
      "previewVersion",
      GENERATED_CARD_IMAGE_PREVIEW_VERSION,
    );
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
  onUnavailable,
  priority = false,
  loadingTitle,
  onLoad,
  variant = "full",
  onError,
  ...props
}: CardImageProps) {
  const collectionRevision = useContext(CardImageCollectionRevisionContext);
  const [loaded, setLoaded] = useState<string>();
  if (!src) return null;
  const variantSrc = withCardImageCollectionRevision(
    withCardImageVariant(src, variant),
    collectionRevision,
  );
  const image = createElement("img", {
    ...props,
    key: variantSrc,
    src: variantSrc,
    alt: decorative ? "" : alt,
    "aria-hidden": decorative ? "true" : props["aria-hidden"],
    loading: priority ? "eager" : "lazy",
    fetchPriority: priority ? "high" : props.fetchPriority,
    decoding: "async",
    onLoad: (event: SyntheticEvent<HTMLImageElement>) => {
      if (loadingTitle) setLoaded(variantSrc);
      onLoad?.(event);
    },
    onError: (event: SyntheticEvent<HTMLImageElement>) => {
      onUnavailable?.(event);
      onError?.(event);
    },
  });
  if (!loadingTitle) return image;
  return createElement(
    Fragment,
    null,
    image,
    loaded !== variantSrc
      ? createElement(
          "span",
          { className: "cardImagePending", "aria-hidden": true },
          loadingTitle,
        )
      : null,
  );
}

export { isGeneratedCardImageId };
