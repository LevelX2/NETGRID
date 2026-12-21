import type { CardInstance, Side } from "@netgrid/shared";

export const NEGOTIATED_EXCHANGE_TARGETS =
  "card_effect.negotiated_exchange.targets";

export function negotiatedTargetKnownTo(
  card: CardInstance,
  side: Side,
): boolean {
  return (
    card.owner === side ||
    card.controller === side ||
    card.faceup ||
    card.rezzed ||
    card.publiclyKnownInstallation === true
  );
}
