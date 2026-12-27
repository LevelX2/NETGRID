"use client";

import { type CardDefinitionId } from "@netgrid/shared";
import { Trash2 } from "lucide-react";
import type { CSSProperties } from "react";
import { useLocale, useTranslations } from "use-intl/react";

import { cardMetricLine, formatCardTypeLine } from "../cards/card-text-lines";
import { DeckCardThumb } from "./DeckCardThumb";
import { DeckCardTooltipTrigger } from "./DeckCardTooltipTrigger";
import { useCardDisplayText } from "../cards/card-display-settings";

type PoolOrigin = { quantity: number; booster: number; vital: number };

function PoolCount({
  quantity,
  origin,
}: {
  quantity: number;
  origin: PoolOrigin;
}) {
  const t = useTranslations("Sealed");
  return (
    <small className="meta" data-testid="sealed-pool-origin">
      {t("ownCount", {
        count: quantity,
        total: origin.quantity,
        booster: origin.booster,
        vital: origin.vital,
      })}
    </small>
  );
}

type DeckBuilderCard = {
  setId?: string;
  catalogCardId: CardDefinitionId;
  title: string;
  type: string;
  subtypes: string[];
  unique?: boolean;
};

type DeckBuilderDetail = DeckBuilderCard & {
  text: string;
  numeric: Record<string, number | null | undefined>;
  side: string;
  setId: string;
  setName: string;
  collectorNumber: string;
  definitionId?: CardDefinitionId;
};

export function DeckTableLibraryCard({
  card,
  detail,
  overlapped,
  quantity,
  poolOrigin,
  selected,
  readOnly = false,
  stackIndex,
  onSelect,
}: {
  card: DeckBuilderCard;
  detail: DeckBuilderDetail | undefined;
  overlapped: boolean;
  quantity: number;
  poolOrigin?: PoolOrigin | undefined;
  selected: boolean;
  readOnly?: boolean;
  stackIndex: number;
  onSelect(): void;
}) {
  const { title } = useCardDisplayText(card.catalogCardId, card.title, "");
  const classification = useTranslations("Cards.classification");
  const locale = useLocale();
  const typeLine = formatCardTypeLine(card, classification, locale);
  return (
    <DeckCardTooltipTrigger
      card={card}
      detail={detail}
      cardId={card.catalogCardId}
      className={`deckTableLibraryCard ${overlapped ? "overlapped" : ""} ${quantity > 0 ? "inDeck" : ""} ${selected ? "selected" : ""}`}
      onSelect={onSelect}
      style={{ "--deck-table-card-z": stackIndex } as CSSProperties}
    >
      <div
        draggable={!readOnly}
        onDragStart={(event) => {
          if (readOnly) {
            event.preventDefault();
            return;
          }
          event.dataTransfer.setData(
            "application/x-netgrid-card",
            JSON.stringify({ cardId: card.catalogCardId }),
          );
          event.dataTransfer.effectAllowed = "copy";
        }}
      >
        <DeckCardThumb
          cardId={card.catalogCardId}
          title={card.title}
          cardType={card.type}
          setId={card.setId ?? detail?.setId}
          subtypes={card.subtypes}
          typeLine={typeLine}
          metricLine={cardMetricLine(detail)}
          textDensity="table"
          {...(detail?.text ? { rulesText: detail.text } : {})}
          {...(detail?.numeric.installCost !== null &&
          detail?.numeric.installCost !== undefined
            ? { installCost: detail.numeric.installCost }
            : {})}
          {...(detail?.numeric.cost !== null &&
          detail?.numeric.cost !== undefined
            ? { cost: detail.numeric.cost }
            : {})}
        />
        <strong>{title}</strong>
        <span>{typeLine}</span>
        {poolOrigin ? (
          <PoolCount quantity={quantity} origin={poolOrigin} />
        ) : quantity > 0 ? (
          <b>x{quantity}</b>
        ) : null}
      </div>
    </DeckCardTooltipTrigger>
  );
}

export function DeckLibraryCard({
  card,
  detail,
  quantity,
  poolOrigin,
  selected,
  onAdd,
  onRemove,
  onSelect,
}: {
  card: DeckBuilderCard;
  detail: DeckBuilderDetail | undefined;
  quantity: number;
  poolOrigin?: PoolOrigin | undefined;
  selected: boolean;
  onAdd(): void;
  onRemove(): void;
  onSelect(): void;
}) {
  const t = useTranslations("Decks.cards");
  const { title, rulesText } = useCardDisplayText(
    card.catalogCardId,
    card.title,
    detail?.text ?? "",
  );
  const metrics = cardMetricLine(detail);
  const classification = useTranslations("Cards.classification");
  const locale = useLocale();
  const typeLine = formatCardTypeLine(card, classification, locale);
  return (
    <DeckCardTooltipTrigger
      card={card}
      detail={detail}
      cardId={card.catalogCardId}
      className={`deckLibraryCard ${quantity > 0 ? "inDeck" : ""} ${selected ? "selected" : ""}`}
      onSelect={onSelect}
    >
      <DeckCardThumb
        cardId={card.catalogCardId}
        title={card.title}
        cardType={card.type}
        setId={card.setId ?? detail?.setId}
        subtypes={card.subtypes}
        typeLine={typeLine}
        metricLine={metrics}
        {...(detail?.text ? { rulesText: detail.text } : {})}
        {...(detail?.numeric.installCost !== null &&
        detail?.numeric.installCost !== undefined
          ? { installCost: detail.numeric.installCost }
          : {})}
        {...(detail?.numeric.cost !== null && detail?.numeric.cost !== undefined
          ? { cost: detail.numeric.cost }
          : {})}
      />
      <div className="deckBuilderCardText">
        <strong>{title}</strong>
        <span>{typeLine}</span>
        {metrics ? <small>{metrics}</small> : null}
        {rulesText ? <p>{rulesText}</p> : null}
      </div>
      <div
        className="deckQuantityControls"
        aria-label={t("quantity", { title })}
      >
        <button
          className="deckQtyButton"
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          disabled={quantity <= 0}
          type="button"
          aria-label={t("remove", { title })}
        >
          -
        </button>
        <output>{quantity}</output>
        {poolOrigin ? (
          <PoolCount quantity={quantity} origin={poolOrigin} />
        ) : null}
        <button
          className="deckQtyButton"
          onClick={(event) => {
            event.stopPropagation();
            onAdd();
          }}
          disabled={poolOrigin !== undefined && quantity >= poolOrigin.quantity}
          type="button"
          aria-label={t("add", { title })}
        >
          +
        </button>
      </div>
    </DeckCardTooltipTrigger>
  );
}

export function DeckBuilderPreview({
  card,
  detail,
  quantity,
  poolOrigin,
  onAdd,
  onRemove,
}: {
  card: DeckBuilderCard;
  detail: DeckBuilderDetail | undefined;
  quantity: number;
  poolOrigin?: PoolOrigin | undefined;
  onAdd(): void;
  onRemove(): void;
}) {
  const t = useTranslations("Decks.cards");
  const { title, rulesText } = useCardDisplayText(
    card.catalogCardId,
    card.title,
    detail?.text ?? "",
  );
  const metrics = cardMetricLine(detail);
  const classification = useTranslations("Cards.classification");
  const locale = useLocale();
  const typeLine = formatCardTypeLine(card, classification, locale);
  return (
    <section className="deckBuilderPreview" aria-label={t("preview")}>
      <DeckCardThumb
        cardId={card.catalogCardId}
        title={card.title}
        cardType={card.type}
        setId={card.setId ?? detail?.setId}
        subtypes={card.subtypes}
        typeLine={typeLine}
        metricLine={metrics}
        preview
        {...(detail?.text ? { rulesText: detail.text } : {})}
        {...(detail?.numeric.installCost !== null &&
        detail?.numeric.installCost !== undefined
          ? { installCost: detail.numeric.installCost }
          : {})}
        {...(detail?.numeric.cost !== null && detail?.numeric.cost !== undefined
          ? { cost: detail.numeric.cost }
          : {})}
      />
      <div className="deckBuilderPreviewText">
        <strong>{title}</strong>
        <small>{typeLine}</small>
        {metrics ? <small>{metrics}</small> : null}
        <p>{detail ? rulesText : t("textLoading")}</p>
      </div>
      <div className="deckQuantityControls preview">
        <button
          className="deckQtyButton"
          onClick={onRemove}
          disabled={quantity <= 0}
          type="button"
          aria-label={t("remove", { title })}
        >
          -
        </button>
        <output>{quantity}</output>
        {poolOrigin ? (
          <PoolCount quantity={quantity} origin={poolOrigin} />
        ) : null}
        <button
          className="deckQtyButton"
          onClick={onAdd}
          disabled={poolOrigin !== undefined && quantity >= poolOrigin.quantity}
          type="button"
          aria-label={t("add", { title })}
        >
          +
        </button>
      </div>
    </section>
  );
}

export function DeckListCard({
  card,
  cardId,
  detail,
  quantity,
  poolOrigin,
  selected,
  onIncrement,
  onDecrement,
  onRemove,
  onSelect,
}: {
  card: DeckBuilderCard | null;
  cardId: CardDefinitionId;
  detail: DeckBuilderDetail | undefined;
  quantity: number;
  poolOrigin?: PoolOrigin | undefined;
  selected: boolean;
  onIncrement(): void;
  onDecrement(): void;
  onRemove(): void;
  onSelect(): void;
}) {
  const t = useTranslations("Decks.cards");
  const { title } = useCardDisplayText(
    card?.catalogCardId ?? cardId,
    card?.title ?? String(cardId),
    "",
  );
  const metrics = cardMetricLine(detail);
  const classification = useTranslations("Cards.classification");
  const locale = useLocale();
  const typeLine = card
    ? formatCardTypeLine(card, classification, locale)
    : null;
  return (
    <DeckCardTooltipTrigger
      card={card}
      detail={detail}
      cardId={cardId}
      className={`deckListCard ${selected ? "selected" : ""}`}
      onSelect={onSelect}
    >
      <DeckCardThumb
        cardId={card?.catalogCardId ?? cardId}
        title={card?.title ?? String(cardId)}
        setId={card?.setId ?? detail?.setId}
        subtypes={card?.subtypes}
        {...(card?.type ? { cardType: card.type } : {})}
        {...(typeLine ? { typeLine } : {})}
        {...(metrics ? { metricLine: metrics } : {})}
        {...(detail?.text ? { rulesText: detail.text } : {})}
        {...(detail?.numeric.installCost !== null &&
        detail?.numeric.installCost !== undefined
          ? { installCost: detail.numeric.installCost }
          : {})}
        {...(detail?.numeric.cost !== null && detail?.numeric.cost !== undefined
          ? { cost: detail.numeric.cost }
          : {})}
      />
      <div className="deckBuilderCardText">
        <strong>{title}</strong>
        <span>{typeLine ?? t("outsidePool")}</span>
        {metrics ? <small>{metrics}</small> : null}
      </div>
      <div className="deckQuantityControls">
        <button
          className="deckQtyButton"
          onClick={(event) => {
            event.stopPropagation();
            onDecrement();
          }}
          type="button"
          aria-label={t("decrease", { title })}
        >
          -
        </button>
        <output>{quantity}</output>
        {poolOrigin ? (
          <PoolCount quantity={quantity} origin={poolOrigin} />
        ) : null}
        <button
          className="deckQtyButton"
          onClick={(event) => {
            event.stopPropagation();
            onIncrement();
          }}
          disabled={poolOrigin !== undefined && quantity >= poolOrigin.quantity}
          type="button"
          aria-label={t("increase", { title })}
        >
          +
        </button>
        <button
          className="deckQtyButton remove"
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          type="button"
          aria-label={t("remove", { title })}
        >
          <Trash2 size={13} />
        </button>
      </div>
    </DeckCardTooltipTrigger>
  );
}
