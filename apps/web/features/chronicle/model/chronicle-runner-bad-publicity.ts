import type { PublicGameEvent } from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import type { ChronicleContext } from "./types";
import { numberValue } from "./payload";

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
