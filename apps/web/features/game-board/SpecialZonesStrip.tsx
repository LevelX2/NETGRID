import { type CardDefinitionId } from "@netgrid/shared";
import { attachedSpareParts } from "../../app/action-board-ui";
import { Layers3 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Side, VisibleCard } from "@netgrid/shared";
import { useBoardCardActionLabel } from "../cards/use-board-card-action-label";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { useTranslations } from "use-intl/react";

import { CardView } from "../cards/CardView";
import {
  enrichVisibleCard,
  type DisplayVisibleCard,
} from "../cards/card-view-model";
import {
  cardRowCount,
  largestFittingPercent,
  useScaleBounds,
} from "./card-row-fit";
import type { CardDisplayMode } from "../settings/settings-model";

const SPECIAL_ZONE_PREVIEW_LIMIT = 14;
const SPECIAL_ZONE_CARD_WIDTH_PREFERRED = 140;
const SPECIAL_ZONE_CARD_GAP = 6;

type SpecialZoneCatalogDetail = {
  catalogCardId: CardDefinitionId;
  title: string;
  side: Side;
  type: string;
  subtypes: string[];
  text: string;
  setId: string;
  setName: string;
  collectorNumber: string;
  numeric: Record<string, number | null | undefined>;
};

export function SpecialZonesStrip({
  view,
  cardDetailsById,
  displayMode,
  compact = false,
  onFocus,
  onAction,
  actionDisabled = false,
}: {
  view: PlayerView;
  cardDetailsById: Record<string, SpecialZoneCatalogDetail>;
  displayMode: CardDisplayMode;
  compact?: boolean;
  onAction?(action: LegalAction): void;
  actionDisabled?: boolean;
  onFocus?(card: DisplayVisibleCard, hiddenSide?: Side): void;
}) {
  const t = useTranslations("Board.specialZones");
  const actionLabelForAction = useBoardCardActionLabel(view);
  const actionsFor = (card: VisibleCard) =>
    view.legalActions.filter(
      (action) =>
        card.controller === view.side && action.source === card.instanceId,
    );
  const [selectedSourceId, setSelectedSourceId] = useState<string>();
  const cardActionContextFor = (card: VisibleCard) => {
    if (!onAction || actionDisabled || actionsFor(card).length === 0) return {};
    const toggle = () =>
      setSelectedSourceId((previous) =>
        previous === card.instanceId ? undefined : card.instanceId,
      );
    return {
      selected: selectedSourceId === card.instanceId,
      onSelect: toggle,
      onActionContextSelect: toggle,
    };
  };
  const actionProps = {
    actionsFor,
    cardActionContextFor,
    actionLabelForAction,
    actionDisabled: actionDisabled || !onAction,
    ...(onAction ? { onAction } : {}),
  };
  const zones = view.specialZones;
  if (!zones || (zones.setAsideCount === 0 && zones.removedFromGameCount === 0))
    return null;
  const attached = new Set(attachedSpareParts(view));
  const scored =
    view.side === "corp" ? view.own.scoreArea : view.opponent.scoreArea;
  const hosts = scored.flatMap((agenda) => {
    const cards = zones.setAside.filter(
      (card) => card.hostedOn === agenda.instanceId && !attached.has(card),
    );
    return cards.length
      ? [
          {
            key: `operations:${agenda.instanceId}`,
            label: t("hostedOperations", { host: agenda.title ?? "" }),
            count: cards.length,
            cards,
          },
        ]
      : [];
  });
  const unboundAside = zones.setAside.filter(
    (card) =>
      !attached.has(card) && !hosts.some((host) => host.cards.includes(card)),
  );
  const groups = [
    {
      key: "setAside",
      label: t("setAside"),
      count:
        zones.setAsideCount -
        attached.size -
        hosts.reduce((n, host) => n + host.cards.length, 0),
      cards: unboundAside,
    },
    ...hosts,
    {
      key: "removed",
      label: t("removed"),
      count: zones.removedFromGameCount,
      cards: zones.removedFromGame,
    },
  ].filter((group) => group.count > 0);
  if (!groups.length) return null;

  return (
    <section
      className={`specialZoneStrip${compact ? " compact" : ""}`}
      data-testid="special-zones"
    >
      <div className="sectionTitleLine">
        <h2>{t("title")}</h2>
        <Layers3 size={16} />
      </div>
      <div className="specialZoneGroups">
        {groups.map((group) => (
          <div className="specialZoneGroup" key={group.key}>
            <div className="specialZoneHead">
              <strong>{group.label}</strong>
              <span>{group.count}</span>
            </div>
            {compact ? (
              <SpecialZoneOverlapRow
                cards={group.cards}
                cardDetailsById={cardDetailsById}
                displayMode={displayMode}
                {...actionProps}
                {...(onFocus ? { onFocus } : {})}
              />
            ) : (
              <div className="cards miniCards">
                {group.cards.map((card) => {
                  const displayCard = enrichVisibleCard(card, cardDetailsById);
                  return (
                    <CardView
                      key={card.instanceId}
                      card={displayCard}
                      compact
                      displayMode={displayMode}
                      {...actionProps}
                      actions={actionsFor(card)}
                      {...cardActionContextFor(card)}
                      {...(onFocus ? { onFocus } : {})}
                    />
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function SpecialZoneOverlapRow({
  cards,
  cardDetailsById,
  displayMode,
  onFocus,
  actionsFor,
  cardActionContextFor,
  actionLabelForAction,
  actionDisabled,
  onAction,
}: {
  cards: VisibleCard[];
  cardDetailsById: Record<string, SpecialZoneCatalogDetail>;
  displayMode: CardDisplayMode;
  actionsFor(card: VisibleCard): LegalAction[];
  cardActionContextFor(card: VisibleCard): {
    selected?: boolean;
    onSelect?(): void;
    onActionContextSelect?(): void;
  };
  actionLabelForAction(action: LegalAction): string;
  actionDisabled: boolean;
  onAction?(action: LegalAction): void;
  onFocus?(card: DisplayVisibleCard, hiddenSide?: Side): void;
}) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const { min, max } = useScaleBounds("boardPercent");
  const previewCards = cards.slice(0, SPECIAL_ZONE_PREVIEW_LIMIT);
  const previewCount = Math.max(1, previewCards.length);
  const [cardWidth, setCardWidth] = useState(SPECIAL_ZONE_CARD_WIDTH_PREFERRED);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;

    const updateCardWidth = () => {
      const availableWidth = row.clientWidth;
      if (availableWidth <= 0) return;

      const widthAt = (percent: number) =>
        Math.round((SPECIAL_ZONE_CARD_WIDTH_PREFERRED * percent) / 100);
      const nextCardWidth = widthAt(
            largestFittingPercent(min, max, (percent) =>
              cardRowCount(
                availableWidth - parseFloat(getComputedStyle(row).paddingRight),
                widthAt(percent),
                SPECIAL_ZONE_CARD_GAP,
                previewCount,
              ),
            ),
          );
      setCardWidth((current) =>
        current === nextCardWidth ? current : nextCardWidth,
      );
    };

    updateCardWidth();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateCardWidth);
      observer.observe(row);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateCardWidth);
    return () => window.removeEventListener("resize", updateCardWidth);
  }, [previewCount, min, max]);

  const rowStyle = {
    "--special-zone-card-width": `${cardWidth}px`,
    "--special-zone-card-gap": `${SPECIAL_ZONE_CARD_GAP}px`,
  } as CSSProperties;

  return (
    <div ref={rowRef} className="specialZoneOverlapRow" style={rowStyle}>
      {previewCards.map((card) => {
        const displayCard = enrichVisibleCard(card, cardDetailsById);
        return (
          <CardView
            key={card.instanceId}
            card={displayCard}
            compact
            displayMode={displayMode}
            actions={actionsFor(card)}
            {...cardActionContextFor(card)}
            actionLabelForAction={actionLabelForAction}
            actionDisabled={actionDisabled}
            {...(onAction ? { onAction } : {})}
            {...(onFocus ? { onFocus } : {})}
          />
        );
      })}
      {cards.length > SPECIAL_ZONE_PREVIEW_LIMIT ? (
        <span className="archivesOverflowBadge">
          +{cards.length - SPECIAL_ZONE_PREVIEW_LIMIT}
        </span>
      ) : null}
    </div>
  );
}
