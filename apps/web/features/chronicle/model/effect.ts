import type { RunPaymentScope } from "./run-credit-payment";
import { isTurnStartTagRollEffect } from "./chronicle-turn-start-order";
import type { PublicGameEvent, PublicResolvedGameEffect } from "@netgrid/shared";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { isNegativeBreakerTrash, negativeBreakerTrashText } from "./accessed-ice-installation";
import { deflectionItem } from "./deflection";
import { chronicleEffectDetail } from "./effect-detail";
import { formatSemanticChronicleEffect } from "./localized-effect";
import type { ChronicleItem, ChronicleTranslate, ChronicleViewer } from "./types";

export function formatChronicleEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  side: ChronicleViewer,
  t: ChronicleTranslate,
  cards?: PublicCardPresentationsById,
  runGroupServerId?: string | null,
  runPayments?: RunPaymentScope,
): ChronicleItem {
  if (isNegativeBreakerTrash(effect)) {
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "card", importance: "normal", visibility: "public",
      ...negativeBreakerTrashText(effect, cards, t),
      chips: [], cardDetailLines: [], groupLabel: t("group.card"),
    };
  }
  if (effect.kind === "resolve_subroutine" && effect.subroutineType === "deflect_run" &&
      effect.visibility === "public")
    return deflectionItem(event, effect, side, cards, t, runGroupServerId);
  const item = formatSemanticChronicleEffect(event, effect, side, t, cards, runGroupServerId, runPayments);
  if (isTurnStartTagRollEffect(effect)) return item;
  return { ...item, ...chronicleEffectDetail(event, effect, item, side, t, cards, runGroupServerId) };
}
