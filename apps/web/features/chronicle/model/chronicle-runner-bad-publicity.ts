import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import type { ChronicleContext, ChronicleItem, ChronicleTranslate } from "./types";
import { numberValue } from "./payload";
import { ownOutcomes } from "./resolved-choices";

/** A settled exchange is an outcome of its own even if the opening question is folded away. */
export function publicityTradeItem(
  event: PublicGameEvent, cards: ChronicleContext["cardPresentationsById"], t: ChronicleTranslate,
) {
  const p = ownOutcomes(event);
  if (p.badPublicityTradeResolved !== true) return;
  const cardDefinitionId = cardDefinitionIdValue(p.badPublicityTradeSourceDefinitionId);
  const source = publicCardTitle(cardDefinitionId, cards);
  const amount = numberValue(p.badPublicityTradeRemoved);
  const paid = numberValue(p.badPublicityTradeAgendaPaid);
  const gained = numberValue(p.badPublicityTradeCreditsGained);
  const corp = p.badPublicityTradeMode === "corp_agenda_points";
  if (!cardDefinitionId || !source || amount === undefined || paid === undefined || gained === undefined ||
      ![amount, paid, gained].every(n => Number.isSafeInteger(n) && n >= 0) ||
      (!corp && p.badPublicityTradeMode !== "runner_gain_credits"))
    throw Error("chronicle_publicity_trade_unbound");
  const category = corp ? "agenda" : "economy";
  return {
    id: `${event.eventId}:publicity-trade`, category, visibility: "public", importance: "normal",
    actor: corp ? "corp" : "runner", cardDefinitionId, cardTitle: source,
    title: corp ? t("details.corpBadPublicityPointSwap", { source, amount, paid })
      : t("details.runnerBadPublicityCreditSwap", { source, amount, gained }),
    chips: [], cardDetailLines: [], groupLabel: t(`group.${category}`),
  } satisfies ChronicleItem;
}

export function runnerBadPublicityChronicle(
  event: PublicGameEvent,
  context: Omit<ChronicleContext, "side">,
): string | undefined {
  const { translate: t } = context;
  if (!t) return;
  const p = event.publicPayload;
  const label = (id: unknown) =>
    publicCardTitle(cardDefinitionIdValue(id), context.cardPresentationsById);
  const prevented = numberValue(p.badPublicityPreventedByResponse);
  const rez = numberValue(p.badPublicityResponseRezCredits);
  const offered = numberValue(p.runnerBadPublicityResponseOffered);
  let title: string | undefined;
  if (rez !== undefined) {
    const source = label(p.badPublicityResponseRezDefinitionId);
    if (!source) throw Error("chronicle_bad_publicity_rez_source_missing");
    title = t("event.badPublicityResponseRez", { source, credits: rez });
  }
  if (prevented !== undefined) {
    const source = label(p.badPublicityPreventionDefinitionId);
    const sysop = label(p.badPublicityPreventionSysopDefinitionId);
    const credits = numberValue(p.badPublicityPreventionCredits);
    if (!source || !sysop || credits === undefined)
      throw Error("chronicle_bad_publicity_prevention_binding_missing");
    title = t("event.badPublicityResponsePrevent", {
      source,
      sysop,
      credits,
      amount: prevented,
    });
  }
  const applied = numberValue(p.runnerBadPublicityApplied);
  if (applied !== undefined && (!title || applied > 0)) {
    const actual = t("event.badPublicityResponseApplied", {
      amount: applied,
      after: numberValue(p.corpBadPublicityAfter) ?? applied,
    });
    title = title ? title + " " + actual : actual;
  }
  if (offered !== undefined && !title)
    title = t("event.badPublicityResponseOffered", { amount: offered });
  return title;
}
