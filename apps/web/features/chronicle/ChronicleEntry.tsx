"use client";

import {
  Activity,
  Award,
  CopyX,
  Eye,
  Layers3,
  PanelRightOpen,
  Plus,
  Route,
  X,
} from "lucide-react";
import { useTranslations } from "use-intl/react";
import { useContext, type ReactNode } from "react";

import {
  type ChronicleCategory,
  type ChronicleIcon as ChronicleIconKind,
  type ChronicleItem,
} from "./chronicle";
import { TurnActionBadge } from "../actions/TurnActionBadge";
import { CreditText } from "../credits/CreditAmount";
import {
  visibleCardFromCatalogDetail,
  type DisplayVisibleCard,
} from "../cards/card-view-model";
import {
  type CardDisplayMode,
  type ChronicleDetailMode,
} from "../settings/settings-model";
import { ChronicleCardTrigger } from "./ChronicleCardTrigger";
import { ChronicleCardDetailContext } from "./chronicle-card-detail-context";
import {
  chronicleCardTextSegments,
  type ChronicleCardTextReference,
} from "./chronicle-card-references";

type ChronicleEntryCard = Parameters<typeof visibleCardFromCatalogDetail>[0];
export type ChronicleEntryCardReference = ChronicleCardTextReference & {
  card: ChronicleEntryCard | null;
  cardDetailLines: string[];
};
export type ChronicleGroupKind =
  | "corp"
  | "runner"
  | "run"
  | "system"
  | "neutral";

export function ChronicleEntry({
  item,
  card,
  cardReferences = [],
  displayMode,
  detailMode,
  groupKind,
  onFocusCard,
  details,
}: {
  item: ChronicleItem;
  card: ChronicleEntryCard | null;
  cardReferences?: readonly ChronicleEntryCardReference[];
  displayMode: CardDisplayMode;
  detailMode: ChronicleDetailMode;
  groupKind: ChronicleGroupKind;
  onFocusCard(card: DisplayVisibleCard): void;
  details?: ReactNode;
}) {
  const t = useTranslations("Chronicle.entry");
  const cardDetailRequests = useContext(ChronicleCardDetailContext);
  const titleContainsCard = Boolean(
    item.cardTitle && item.title.includes(item.cardTitle),
  );
  const previewCard = card ? visibleCardFromCatalogDetail(card) : null;
  const primaryDefinitionId = item.cardDefinitionId ?? card?.catalogCardId;
  const references: ChronicleEntryCardReference[] =
    item.visibility === "redacted"
      ? []
      : [
          ...(primaryDefinitionId && item.cardTitle
            ? [
                {
                  cardDefinitionId: primaryDefinitionId,
                  title: item.cardTitle,
                  card,
                  cardDetailLines: item.cardDetailLines,
                },
              ]
            : []),
          ...cardReferences,
        ];
  const publicSource = item.publicTitleSource;
  const titleReferences: ChronicleEntryCardReference[] = publicSource
    ? [{
        ...publicSource,
        card: card?.catalogCardId === publicSource.cardDefinitionId ? card : null,
        cardDetailLines: [],
      }]
    : item.resultLines?.some(line=>!line.diagnostic)
      ? references.filter(reference => reference.cardDefinitionId === item.cardDefinitionId)
      : references;
  const showSupportingText = detailMode !== "simple";
  const showChips = detailMode !== "simple";
  const showRuleText = detailMode === "full";
  return (
    <article
      {...(item.diagnostic && {
        role: "alert",
        "data-chronicle-diagnostic": item.diagnostic,
      })}
      className={`chronicleEntry chronicle-${item.category} importance-${item.importance} visibility-${item.visibility} detail-${detailMode} group-${groupKind}`}
    >
      <div className="chronicleRail" aria-hidden={!item.actionUse}>
        <span className="chronicleRailIcon">
          <ChronicleIcon category={item.category} icon={item.icon} />
        </span>
        {item.actionUse ? (
          <TurnActionBadge
            actionUse={item.actionUse}
            side={item.actor}
            showTooltip
          />
        ) : null}
      </div>
      <div className="chronicleContent" data-read-key={item.id}>
        <div className="chronicleTopLine">
          <strong>
            <ChronicleText
              text={item.title}
              itemId={item.id}
              cardReferences={titleReferences}
              displayMode={displayMode}
              onFocusCard={onFocusCard}
            />
          </strong>
          {detailMode !== "simple" ? (
            <span className="chronicleCategory">
              {t(`category.${item.category}`)}
            </span>
          ) : null}
        </div>
        {item.resultLines?.length ? (
          <ul className="chronicleResultList">
            {item.resultLines.map(line=>(
              <li key={line.key} data-result-status={line.diagnostic ? "diagnostic" : line.pending ? "open" : "result"}
                {...(line.diagnostic && { role: "alert", "data-chronicle-diagnostic": line.diagnostic })}>
                <ChronicleText text={line.text} itemId={`${item.id}:${line.key}`}
                  cardReferences={references.filter(reference=>line.cardDefinitionIds.includes(reference.cardDefinitionId))}
                  displayMode={displayMode} onFocusCard={onFocusCard} />
              </li>
            ))}
          </ul>
        ) : null}
        {(showSupportingText || details) && item.description ? (
          <p className="chronicleDescription">
            <ChronicleText
              text={item.description}
              itemId={`${item.id}-description`}
              cardReferences={references}
              displayMode={displayMode}
              onFocusCard={onFocusCard}
            />
          </p>
        ) : null}
        {showChips && item.chips.length > 0 ? (
          <div className="chronicleChips">
            {item.chips.map((chip) => (
              <span key={chip}>
                <CreditText text={chip} />
              </span>
            ))}
          </div>
        ) : null}
        {showSupportingText && item.cardTitle && !titleContainsCard ? (
          <ChronicleCardTrigger
            className="chronicleCardLine"
            card={card}
            {...(primaryDefinitionId !== undefined
              ? { cardDefinitionId: primaryDefinitionId }
              : {})}
            item={item}
            displayMode={displayMode}
            disabled={
              !previewCard && !(primaryDefinitionId && cardDetailRequests)
            }
            title={item.cardTitle}
            onClick={() => previewCard && onFocusCard(previewCard)}
          >
            {t("card", { title: item.cardTitle })}
          </ChronicleCardTrigger>
        ) : null}
        {showRuleText && item.cardText ? (
          <p className="chronicleEffect">
            <ChronicleText
              text={t("effect", { text: item.cardText })}
              itemId={`${item.id}-effect`}
              cardReferences={references}
              displayMode={displayMode}
              onFocusCard={onFocusCard}
            />
          </p>
        ) : null}
        {details}
      </div>
    </article>
  );
}

function ChronicleText({
  text,
  itemId,
  cardReferences,
  displayMode,
  onFocusCard,
}: {
  text: string;
  itemId: string;
  cardReferences: readonly ChronicleEntryCardReference[];
  displayMode: CardDisplayMode;
  onFocusCard(card: DisplayVisibleCard): void;
}) {
  const cardDetailRequests = useContext(ChronicleCardDetailContext);
  return (
    <>
      {chronicleCardTextSegments(text, cardReferences).map((segment, index) => {
        const reference = segment.reference;
        if (!reference) return <CreditText key={index} text={segment.text} />;
        const previewCard = reference.card
          ? visibleCardFromCatalogDetail(reference.card)
          : null;
        return (
          <ChronicleCardTrigger
            key={index}
            className={`chronicleCardName ${previewCard ? "hasDetail" : ""}`}
            card={reference.card}
            cardDefinitionId={reference.cardDefinitionId}
            item={{
              id: `${itemId}-reference-${index}`,
              cardDetailLines: reference.cardDetailLines,
            }}
            displayMode={displayMode}
            disabled={!previewCard && !cardDetailRequests}
            title={reference.title}
            onClick={() => previewCard && onFocusCard(previewCard)}
          >
            {segment.text}
          </ChronicleCardTrigger>
        );
      })}
    </>
  );
}

function ChronicleIcon({
  category,
  icon,
}: {
  category: ChronicleCategory;
  icon: ChronicleIconKind | undefined;
}) {
  if (icon === "discard") return <CopyX size={15} />;
  switch (category) {
    case "turn":
      return <Activity size={15} />;
    case "economy":
      return <Plus size={15} />;
    case "card":
      return <Layers3 size={15} />;
    case "run":
      return <Route size={15} />;
    case "agenda":
      return <Award size={15} />;
    case "danger":
      return <X size={15} />;
    case "hidden":
      return <Eye size={15} />;
    case "system":
    default:
      return <PanelRightOpen size={15} />;
  }
}
