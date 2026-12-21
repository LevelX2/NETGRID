import type { ReactNode } from "react";
import type { VisibleCard } from "@netgrid/shared";
import { useTranslations } from "use-intl/react";
import { CardView } from "../cards/CardView";
import type { DisplayVisibleCard } from "../cards/card-view-model";
import type { CardDisplayMode } from "../settings/settings-model";

export function IceReserveGroup({
  source,
  parts,
  children,
  enrichCard,
  displayMode,
  onFocus,
}: {
  source: VisibleCard;
  parts: VisibleCard[];
  children: ReactNode;
  enrichCard(card: VisibleCard): DisplayVisibleCard;
  displayMode: CardDisplayMode;
  onFocus?: ((card: DisplayVisibleCard) => void) | undefined;
}) {
  const t = useTranslations("Board.hosted");
  const attached = parts.filter(
    (card) => card.iceReserve?.sourceCardId === source.instanceId,
  );
  if (!attached.length) return <>{children}</>;
  return (
    <div
      className="cardSlot iceReserveGroup"
      data-host-card-id={source.instanceId}
    >
      {children}
      <span className="iceReserveBadge">
        ↓ {t("spareParts", { count: attached.length })}
      </span>
      {attached.map((card) => (
        <CardView
          key={card.instanceId}
          compact
          card={enrichCard(card)}
          displayMode={displayMode}
          {...(onFocus ? { onFocus } : {})}
        />
      ))}
    </div>
  );
}
