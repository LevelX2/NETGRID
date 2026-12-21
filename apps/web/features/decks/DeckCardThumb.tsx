"use client";

import { type CardDefinitionId } from "@netgrid/shared";
import { useEffect, useState } from "react";

import { CatalogSetSymbol } from "../cards/CardSetSymbol";
import { CardImage } from "../cards/card-image-service";
import { CardTextPreview } from "../cards/CardTextPreview";
import type { CardTextPreviewDensity } from "../cards/CardTextPreview";
import {
  HardwareImageOverlay,
  OperationImageOverlay,
  hasGeneratedCardArt,
  isHardwareCardType,
  isOperationCardType,
} from "../cards/CardTextRendering";
import {
  useCardDisplayText,
  useCardImagePreference,
  usePreferredCardImageSource,
} from "../cards/card-display-settings";

export function DeckCardThumb({
  cardId,
  title: englishTitle,
  cardType,
  setId,
  subtypes,
  rulesText: englishRulesText,
  typeLine,
  metricLine,
  textDensity,
  installCost,
  cost,
  large = false,
  preview = false,
  table = false,
}: {
  cardId: CardDefinitionId;
  title: string;
  cardType?: string;
  setId?: string | undefined;
  subtypes?: readonly string[] | undefined;
  rulesText?: string;
  typeLine?: string;
  metricLine?: string;
  textDensity?: CardTextPreviewDensity;
  installCost?: number;
  cost?: number;
  large?: boolean;
  preview?: boolean;
  table?: boolean;
}) {
  const { cardLanguage } = useCardImagePreference();
  const { title, rulesText } = useCardDisplayText(
    cardId,
    englishTitle,
    englishRulesText ?? "",
    cardLanguage,
  );
  const imageSource = usePreferredCardImageSource(cardId);
  const [imageUnavailable, setImageUnavailable] = useState(false);

  useEffect(() => {
    setImageUnavailable(false);
  }, [cardId, imageSource.src]);

  const imageUrl = imageUnavailable ? undefined : imageSource.src;
  const hasGeneratedImage = hasGeneratedCardArt(cardId);
  const showHardwareOverlay =
    Boolean(imageUrl) && isHardwareCardType(cardType) && hasGeneratedImage;
  const showOperationOverlay =
    Boolean(imageUrl) && isOperationCardType(cardType) && hasGeneratedImage;
  return (
    <span
      className={`deckCardThumb ${large ? "large" : ""} ${preview ? "preview" : ""} ${table ? "table" : ""} ${imageUrl ? "hasImage" : ""}`}
      aria-hidden="true"
    >
      {imageUrl ? (
        <>
          <CardImage
            src={imageUrl}
            variant="thumb"
            decorative
            onUnavailable={() => setImageUnavailable(true)}
          />
          <CatalogSetSymbol
            cardId={cardId}
            setId={setId}
            type={cardType}
            subtypes={subtypes}
          />
          {showHardwareOverlay ? (
            <HardwareImageOverlay
              title={title}
              className={
                preview ? "deckHardwareOverlay preview" : "deckHardwareOverlay"
              }
              maxLines={preview ? 2 : 1}
              {...(rulesText ? { rulesText } : {})}
              {...(installCost !== undefined ? { installCost } : {})}
            />
          ) : showOperationOverlay ? (
            <OperationImageOverlay
              title={title}
              className={
                preview ? "deckHardwareOverlay preview" : "deckHardwareOverlay"
              }
              maxLines={preview ? 2 : 1}
              {...(rulesText ? { rulesText } : {})}
              {...(cost !== undefined ? { cost } : {})}
            />
          ) : null}
        </>
      ) : (
        <CardTextPreview
          title={title}
          density={
            textDensity ?? (preview ? "preview" : table ? "table" : "thumb")
          }
          {...(cardType ? { cardType } : {})}
          {...(typeLine ? { typeLine } : {})}
          {...(metricLine ? { metricLine } : {})}
          {...(rulesText ? { rulesText } : {})}
        />
      )}
    </span>
  );
}
