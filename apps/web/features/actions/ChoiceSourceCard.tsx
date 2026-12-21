"use client";

import { useId } from "react";
import type { CardDefinitionId } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import { ChronicleCardTrigger } from "../chronicle/ChronicleCardTrigger";
import {
  ChronicleCardDetailContext,
  type ChronicleCardDetailRequests,
} from "../chronicle/chronicle-card-detail-context";
import {
  visibleCardFromCatalogDetail,
  type DisplayVisibleCard,
} from "../cards/card-view-model";
import type { CardDisplayMode } from "../settings/settings-model";

export type ChoiceCardPreview = {
  cardDetailsById: Record<
    string,
    Parameters<typeof visibleCardFromCatalogDetail>[0]
  >;
  cardDetailRequests?: ChronicleCardDetailRequests;
  displayMode: CardDisplayMode;
  onFocusCard(card: DisplayVisibleCard): void;
};

export function ChoiceSourceCard({
  definitionId,
  title,
  preview,
}: {
  definitionId: CardDefinitionId;
  title: string;
  preview: ChoiceCardPreview;
}) {
  const t = useTranslations("Actions.cardChoice");
  const sourceId = useId();
  const card = preview.cardDetailsById[definitionId] ?? null;
  return (
    <ChronicleCardDetailContext.Provider
      value={preview.cardDetailRequests ?? null}
    >
      <div
        className="decisionSourceCard"
        data-testid="choice-source-card"
        aria-label={t("sourceLabel")}
      >
        <ChronicleCardTrigger
          portalTooltip
          className="chronicleCardName decisionSourceCardLink"
          card={card}
          cardDefinitionId={definitionId}
          item={{ id: `choice-source-${sourceId}`, cardDetailLines: [] }}
          displayMode={preview.displayMode}
          disabled={!card && !preview.cardDetailRequests}
          title={title}
          ariaLabel={title}
          onClick={() => {
            if (card) preview.onFocusCard(visibleCardFromCatalogDetail(card));
          }}
        >
          {title}
        </ChronicleCardTrigger>
      </div>
    </ChronicleCardDetailContext.Provider>
  );
}
