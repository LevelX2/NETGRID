import type { PublicGameEvent } from "@netgrid/shared";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import { requirePublicCardTitle } from "../../cards/public-card-presentation";
import type { cardRunOpening } from "./card-run-opening";
import { chronicleServerLabel } from "./chronicle-public-location";
import { germanChronicleTranslate } from "./german-chronicle";
import type { ChronicleContext, ChronicleItem, ChronicleTranslate } from "./types";

export function temporaryRunGrant(
  event: PublicGameEvent,
  opening: ReturnType<typeof cardRunOpening>,
  cards: ChronicleContext["cardPresentationsById"],
  t: ChronicleTranslate,
) {
  const p = event.publicPayload;
  if (!opening || p.actionType !== "play_event") return;
  const amount = p.amounts?.temporaryRunCredits;
  const damage = p.amounts?.afterRunUnpreventableCoreDamage;
  if (amount === undefined && damage === undefined && p.abilityId !== "run_temporary_credits") return;
  if (amount === undefined) throw Error("chronicle_temporary_run_grant_missing");
  const parts = [t("details.runTemporaryGrant", { amount })];
  const bonus = p.creditGainBonusAmount;
  if (bonus !== undefined || p.creditGainModifierSourceDefinitionIds !== undefined) {
    const ids = cardDefinitionIdsFromCsv(p.creditGainModifierSourceDefinitionIds);
    if (!ids.length || typeof bonus !== "number") throw Error("chronicle_temporary_run_bonus_unbound");
    const source = ids.map(id => requirePublicCardTitle(id, cards)).join(" + ");
    parts.push(t("details.runTemporaryBonus", { amount: bonus, source }));
  }
  if (!opening.ended && damage !== undefined)
    parts.push(t("details.runEndCoreDue", { amount: damage }));
  return parts;
}

/** Show only the public grant and the amount actually returned. */
export function appendCorpRunTemporaryCreditOutcomes(
  parts: string[],
  p: PublicGameEvent["publicPayload"],
  t: ChronicleTranslate,
): void {
  if (p.actor === "corp" && p.actionType === "activated_card_ability") {
    const granted = p.amounts?.temporaryRunCredits;
    const remaining = p.amounts?.temporaryRunCreditsRemaining;
    if (
      granted !== undefined && Number.isSafeInteger(granted) && granted > 0 &&
      remaining !== undefined && Number.isSafeInteger(remaining) && remaining >= granted
    )
      parts.push(t("details.corpRunTemporaryGrant", { amount: granted }));
  }
  const returned = p.corpTemporaryRunCreditsReturned;
  if (
    typeof returned === "number" && Number.isSafeInteger(returned) && returned >= 0 &&
    p.corpTemporaryRunCreditsRemaining === 0 &&
    (p.amounts?.corpTemporaryRunCreditsReturned === undefined || p.amounts.corpTemporaryRunCreditsReturned === returned) &&
    (p.amounts?.corpTemporaryRunCreditsRemaining === undefined || p.amounts.corpTemporaryRunCreditsRemaining === 0)
  )
    parts.push(t("details.corpRunTemporaryReturn", { amount: returned }));
}

export function runEndCoreDamageItem(
  event: PublicGameEvent,
  cards: ChronicleContext["cardPresentationsById"],
  t: ChronicleTranslate = germanChronicleTranslate,
  groupServerId?: string | null,
) {
  const hit = event.publicPayload.runEndCoreDamage;
  if (!hit) return;
  const { sourceDefinitionId, serverId, amount, returnedCredits, flatline } = hit;
  const cardTitle = requirePublicCardTitle(sourceDefinitionId, cards);
  const source = groupServerId === serverId ? cardTitle
    : t("details.sourceAtRunEnd", { source: cardTitle, fort: chronicleServerLabel(serverId, t) });
  const parts = [t("details.runEndCoreHit", { source, amount })];
  if (returnedCredits !== undefined)
    parts.push(t("details.runTemporaryReturn", { amount: returnedCredits }));
  if (flatline) parts.push(t("effect.flatline"));
  return {
    id: `${event.eventId}:run-end-core`,
    title: parts.join(" "), cardTitle, cardDefinitionId: sourceDefinitionId,
    category: "run", importance: "normal", visibility: "public",
    chips: [], cardDetailLines: [], groupLabel: t("category.run"),
  } satisfies ChronicleItem;
}
