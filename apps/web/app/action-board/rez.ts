import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import type { VisibleCard } from "@netgrid/shared";
import { visibleActionCards } from "./references";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../public-card-presentation";
import type { AppLocale } from "../../i18n/locale";
import { actionPresentationText } from "../../i18n/action-presentation";
import { localizedServerDisplayLabel } from "./servers";

export function rezCardForAction(
  view: PlayerView,
  action: LegalAction,
): VisibleCard | undefined {
  if (action.type !== "rez_card" && action.type !== "rez_ice") return undefined;
  return visibleActionCards(view).find(
    (card) => card.instanceId === action.payload?.cardId,
  );
}

export function visibleRezCardTitle(
  action: LegalAction,
  card?: VisibleCard,
  cardPresentationsById?: PublicCardPresentationsById,
): string | null {
  if (
    (action.type !== "rez_card" && action.type !== "rez_ice") ||
    !card?.known ||
    card.instanceId !== action.payload?.cardId
  )
    return null;
  return (
    publicCardTitle(card.definitionId, cardPresentationsById) ??
    card.title ??
    null
  );
}

export function rezActionLabel(
  action: LegalAction,
  locale: AppLocale,
  title?: string,
): string {
  const payload = action.payload;
  const variant = payload?.variableRezKind;
  const amount = payload?.variableRezValue;
  const values = title ? { card: title } : {};
  if (
    variant === "x_strength" ||
    variant === "x_counters" ||
    variant === "paid_end_the_run_subroutines"
  ) {
    if (
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw new Error(
        "rez_action_presentation_invalid: missing variant amount",
      );
    return actionPresentationText(
      locale,
      variant === "x_strength" || variant === "x_counters"
        ? title
          ? "choiceRezCardWithX"
          : "actionRezWithX"
        : title
          ? "choiceRezCardWithEtr"
          : "actionRezWithEtr",
      { ...values, amount },
    );
  } else if (variant === "alternate_subtype") {
    const subtypes = payload?.selectedSubtypesAfterRez;
    if (typeof subtypes !== "string" || !subtypes)
      throw new Error("rez_action_presentation_invalid: missing rez subtypes");
    return actionPresentationText(
      locale,
      title ? "choiceRezCardAsSubtype" : "actionRezAsSubtype",
      {
        ...values,
        subtypes: subtypes.replaceAll(",", "/"),
      },
    );
  } else if (variant !== undefined) {
    throw new Error("rez_action_presentation_invalid: unknown rez variant");
  }
  return title
    ? actionPresentationText(locale, "actionRezCard", values)
    : actionPresentationText(locale, "actionRez");
}

export function viewRezActionLabel(
  view: PlayerView,
  action: LegalAction,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  locale: AppLocale,
  title?: string,
): string {
  const payload = action.payload;
  let label = rezActionLabel(action, locale, title);
  const visibleTitle = (instanceId: unknown): string => {
    const card = visibleActionCards(view).find(
      (candidate) => candidate.instanceId === instanceId && candidate.known,
    );
    const name = card
      ? (publicCardTitle(card.definitionId, cardPresentationsById) ??
        card.title)
      : undefined;
    if (!name)
      throw new Error(
        "rez_action_presentation_invalid: missing visible source",
      );
    return name;
  };
  const donorId = payload?.iceRezDerezDonorIceId;
  if (donorId !== undefined) {
    const server = view.servers.find((candidate) =>
      candidate.ice.some((ice) => ice.instanceId === donorId),
    );
    if (!server)
      throw new Error("rez_action_presentation_invalid: missing donor server");
    const donor = `${visibleTitle(donorId)} (${localizedServerDisplayLabel(server.id, locale)})`;
    label = `${actionPresentationText(locale, "choiceDerezCard", { card: donor })}, ${label}`;
  }
  const sourceId =
    payload?.iceRezDerezSourceCardId ?? payload?.discountedRezSourceCardId;
  return sourceId === undefined ? label : `${visibleTitle(sourceId)}: ${label}`;
}
