"use client";

import { type CardDefinitionId } from "@netgrid/shared";
import { Trash2 } from "lucide-react";
import { memo, type CSSProperties } from "react";
import { useLocale, useTranslations } from "use-intl/react";

import { cardMetricLine, formatCardTypeLine } from "../cards/card-text-lines";
import { sealedRemainingCopies } from "./sealed-restbestand";
import { DeckCardThumb } from "./DeckCardThumb";
import { useCardSetRarityLabel } from "../cards/CardSetSymbol";
import { DeckCardTooltipTrigger } from "./DeckCardTooltipTrigger";
import { useCardDisplayText } from "../cards/card-display-settings";

type PoolOrigin = { quantity: number; booster: number; vital: number };

function PoolCount({
  quantity,
  origin,
  remaining = false,
  compact = false,
}: {
  quantity: number;
  origin: PoolOrigin;
  remaining?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations("Sealed");
  const count = remaining
    ? sealedRemainingCopies(origin.quantity, quantity)
    : quantity;
  const label = compact
    ? `${count}/${origin.quantity}`
    : t("ownQuantity", { count, total: origin.quantity });
  return (
    <small
      className={`sealedPoolCount${remaining ? " sealedPoolRemaining" : ""}`}
      data-testid="sealed-pool-origin"
    >
      {remaining ? (
        <>
          <span aria-hidden="true">{label}</span>
          <span className="srOnly">
            {t("availableQuantity", { count, total: origin.quantity })}
          </span>
        </>
      ) : (
        label
      )}
    </small>
  );
}

function PoolDetails({ origin }: { origin: PoolOrigin }) {
  const t = useTranslations("Sealed");
  return (
    <p className="sealedOriginDetails">
      {t("ownOrigin", { booster: origin.booster, vital: origin.vital })}
    </p>
  );
}

type DeckBuilderCard = {
  setId?: string;
  rarity?: { code: string };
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

// Changing the grid width only changes overlap for cards crossing the first row.
export const DeckTableLibraryCard = memo(function DeckTableLibraryCard({
  card,
  detail,
  overlapped,
  quantity,
  poolOrigin,
  selected,
  readOnly: compositionReadOnly = false,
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
  onSelect(cardId: CardDefinitionId): void;
}) {
  const { title } = useCardDisplayText(card.catalogCardId, card.title, "");
  const classification = useTranslations("Cards.classification");
  const locale = useLocale();
  const typeLine = formatCardTypeLine(card, classification, locale);
  const exhausted =
    poolOrigin !== undefined &&
    sealedRemainingCopies(poolOrigin.quantity, quantity) === 0;
  const readOnly = compositionReadOnly || exhausted;
  return (
    <DeckCardTooltipTrigger
      card={card}
      detail={detail}
      cardId={card.catalogCardId}
      poolOrigin={poolOrigin}
      className={`deckTableLibraryCard ${overlapped ? "overlapped" : ""} ${quantity > 0 ? "inDeck" : ""} ${selected ? "selected" : ""} ${exhausted ? "sealedPoolExhausted" : ""}`}
      onSelect={() => onSelect(card.catalogCardId)}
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
          rarity={card.rarity?.code}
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
          <PoolCount quantity={quantity} origin={poolOrigin} remaining compact />
        ) : quantity > 0 ? (
          <b>x{quantity}</b>
        ) : null}
      </div>
    </DeckCardTooltipTrigger>
  );
});

export function DeckLibraryCard({
  card,
  detail,
  quantity,
  poolOrigin,
  readOnly = false,
  selected,
  onAdd,
  onRemove,
  onSelect,
}: {
  card: DeckBuilderCard;
  detail: DeckBuilderDetail | undefined;
  quantity: number;
  poolOrigin?: PoolOrigin | undefined;
  readOnly?: boolean;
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
  const exhausted =
    poolOrigin !== undefined &&
    sealedRemainingCopies(poolOrigin.quantity, quantity) === 0;
  return (
    <DeckCardTooltipTrigger
      card={card}
      detail={detail}
      cardId={card.catalogCardId}
      poolOrigin={poolOrigin}
      className={`deckLibraryCard ${quantity > 0 ? "inDeck" : ""} ${selected ? "selected" : ""} ${exhausted ? "sealedPoolExhausted" : ""}`}
      onSelect={onSelect}
    >
      <DeckCardThumb
        cardId={card.catalogCardId}
        title={card.title}
        cardType={card.type}
        setId={card.setId ?? detail?.setId}
          rarity={card.rarity?.code}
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
          disabled={readOnly || quantity <= 0}
          type="button"
          aria-label={t("remove", { title })}
        >
          -
        </button>
        <output className={poolOrigin ? "sealedQuantityOutput" : undefined}>
          {poolOrigin ? (
            <PoolCount quantity={quantity} origin={poolOrigin} remaining />
          ) : (
            quantity
          )}
        </output>
        <button
          className="deckQtyButton"
          onClick={(event) => {
            event.stopPropagation();
            onAdd();
          }}
          disabled={readOnly || exhausted}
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
  readOnly = false,
  onAdd,
  onRemove,
}: {
  card: DeckBuilderCard;
  detail: DeckBuilderDetail | undefined;
  quantity: number;
  poolOrigin?: PoolOrigin | undefined;
  readOnly?: boolean;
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
  const rarityLabel = useCardSetRarityLabel(card.catalogCardId, card.setId ?? detail?.setId, card.rarity?.code);
  return (
    <section className="deckBuilderPreview" aria-label={[t("preview"), rarityLabel].filter(Boolean).join(", ")}>
      <DeckCardThumb
        cardId={card.catalogCardId}
        title={card.title}
        cardType={card.type}
        setId={card.setId ?? detail?.setId}
          rarity={card.rarity?.code}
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
        {rarityLabel ? <small>{rarityLabel}</small> : null}
        <p>{detail ? rulesText : t("textLoading")}</p>
        {poolOrigin ? <PoolDetails origin={poolOrigin} /> : null}
      </div>
      <div className="deckQuantityControls preview">
        <button
          className="deckQtyButton"
          onClick={onRemove}
          disabled={readOnly || quantity <= 0}
          type="button"
          aria-label={t("remove", { title })}
        >
          -
        </button>
        <output className={poolOrigin ? "sealedQuantityOutput" : undefined}>
          {poolOrigin ? (
            <PoolCount quantity={quantity} origin={poolOrigin} />
          ) : (
            quantity
          )}
        </output>
        <button
          className="deckQtyButton"
          onClick={onAdd}
          disabled={
            readOnly ||
            (poolOrigin !== undefined && quantity >= poolOrigin.quantity)
          }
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
  readOnly = false,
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
  readOnly?: boolean;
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
      poolOrigin={poolOrigin}
      className={`deckListCard ${selected ? "selected" : ""}`}
      onSelect={onSelect}
    >
      <DeckCardThumb
        cardId={card?.catalogCardId ?? cardId}
        title={card?.title ?? String(cardId)}
        setId={card?.setId ?? detail?.setId}
        rarity={card?.rarity?.code}
        showSetSymbol={Boolean(card)}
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
          disabled={readOnly}
          aria-label={t("decrease", { title })}
        >
          -
        </button>
        <output className={poolOrigin ? "sealedQuantityOutput" : undefined}>
          {poolOrigin ? (
            <PoolCount quantity={quantity} origin={poolOrigin} />
          ) : (
            quantity
          )}
        </output>
        <button
          className="deckQtyButton"
          onClick={(event) => {
            event.stopPropagation();
            onIncrement();
          }}
          disabled={
            readOnly ||
            (poolOrigin !== undefined && quantity >= poolOrigin.quantity)
          }
          type="button"
          aria-label={t("increase", { title })}
        >
          +
        </button>
        <button
          className="deckQtyButton remove"
          disabled={readOnly}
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
