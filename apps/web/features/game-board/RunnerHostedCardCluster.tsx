import { Fragment, type ReactNode } from "react";
import { Cog, Plug } from "lucide-react";
import { runnerHostedCardsForHost } from "../../app/action-board-ui";
import type { VisibleCard } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";

export function RunnerHostedCardCluster({
  hostCard,
  rig,
  spareParts = [],
  renderCard,
}: {
  hostCard: VisibleCard;
  rig: VisibleCard[];
  spareParts?: VisibleCard[];
  renderCard(card: VisibleCard): ReactNode;
}) {
  const t = useTranslations("Board.hosted");
  const hostedCards = runnerHostedCardsForHost(rig, hostCard.instanceId);
  const attached = spareParts.filter(
    (card) => card.programReserve?.sourceCardId === hostCard.instanceId,
  );
  const orderedPrograms = hostCard.orderedHostedPrograms ?? [];
  if (
    hostedCards.length === 0 &&
    attached.length === 0 &&
    orderedPrograms.length === 0 &&
    !hostCard.deckHost
  )
    return <>{renderCard(hostCard)}</>;

  const hostLabel =
    hostCard.title ?? hostedCards[0]?.hostedOnLabel ?? t("runnerHost");

  return (
    <div
      className="runnerHostedCardCluster"
      data-host-card-id={hostCard.instanceId}
    >
      {renderCard(hostCard)}
      {hostedCards.length + attached.length > 0 && (
        <span className="rigModuleCounts" aria-hidden="true">
          {hostedCards.length > 0 && (
            <span>
              <Plug size={12} />
              {hostedCards.length}
            </span>
          )}
          {attached.length > 0 && (
            <span className="spare">
              <Cog size={12} />
              {attached.length}
            </span>
          )}
        </span>
      )}
      {orderedPrograms.length > 0 && (
        <ol
          aria-label={t("orderedProgramList")}
          className="runnerHostedCardLane"
        >
          {orderedPrograms.map((entry) => (
            <li key={entry.instanceId}>
              {t(
                entry.inPlay
                  ? "orderedProgramActive"
                  : "orderedProgramInactive",
                { program: entry.title },
              )}
            </li>
          ))}
        </ol>
      )}
      {hostCard.deckHost && (
        <span className="runnerHostedCardBadge" data-testid="deck-host-slots">
          {t("deckHostSlots", {
            active: hostCard.deckHost.activeDeckCount,
            parked: hostCard.deckHost.parkedDeckCount,
            capacity: hostCard.deckHost.capacity,
          })}
        </span>
      )}
      {attached.length > 0 && (
        <>
          <span className="runnerHostedCardConnector spare" aria-hidden="true">
            →
          </span>
          <div
            className="runnerHostedCardLane sparePartLane"
            role="group"
            aria-label={t("sparePartsFor", { host: hostLabel })}
          >
            <span className="runnerHostedCardBadge">
              {t("spareParts", { count: attached.length })}
            </span>
            <div className="runnerHostedCardLaneCards">
              {attached.map((card) => (
                <Fragment key={card.instanceId}>{renderCard(card)}</Fragment>
              ))}
            </div>
          </div>
        </>
      )}
      {hostedCards.length > 0 && (
        <>
          <span className="runnerHostedCardConnector" aria-hidden="true">
            →
          </span>
          <div
            className="runnerHostedCardLane"
            aria-label={t("ariaLabel", { host: hostLabel })}
          >
            <span className="runnerHostedCardBadge">{t("badge")}</span>
            <div className="runnerHostedCardLaneCards">
              {hostedCards.map((card) => (
                <RunnerHostedCardCluster
                  key={card.instanceId}
                  hostCard={card}
                  rig={rig}
                  spareParts={spareParts}
                  renderCard={renderCard}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
