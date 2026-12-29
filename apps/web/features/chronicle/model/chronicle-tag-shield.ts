import { isCardDefinitionId, type PublicGameEvent, type PublicResolvedGameEffect } from "@netgrid/shared";
import type { ChronicleDetail } from "./detail-types";
import type { EventDetailContext } from "./event-detail-context";

/** The public window metadata still describes the initial offer. Render it at its effect position. */
export function orderedTagOffer(p: EventDetailContext["p"]) {
  return p.resolvedEffects?.some(effect =>
    effect.kind === "tag_prevention" && effect.visibility === "public" &&
    effect.sourceDefinitionId === p.eventModificationCauseDefinitionId &&
    (effect.tagPrevention?.kind === "runner_choice" || effect.tagPrevention?.kind === "corp_choice"));
}

/** Recognize the existing tag-prevention receipt before generic effect parsing. */
export function isOneShotTagAvoidance(effect: Partial<PublicResolvedGameEffect>) {
  return effect.reason === "tag_avoidance_grant" ||
    effect.reason === "tag_avoidance_consumed" ||
    effect.tagPrevention?.kind === "one_shot_granted" ||
    effect.tagPrevention?.kind === "one_shot_consumed";
}

export function readOneShotTagAvoidance(event: PublicGameEvent, effect: PublicResolvedGameEffect) {
  if (!isOneShotTagAvoidance(effect)) return;
  const receipt = effect.tagPrevention;
  const fail = (): never => { throw Error("chronicle_tag_avoidance_unbound"); };
  if (
    effect.kind !== "tag_prevention" ||
    effect.visibility !== "public" ||
    effect.side !== "runner" ||
    effect.amount !== 1 ||
    !receipt ||
    (receipt.kind !== "one_shot_granted" && receipt.kind !== "one_shot_consumed") ||
    typeof receipt.grantId !== "string" ||
    !Number.isSafeInteger(receipt.remaining) ||
    receipt.remaining < 0
  ) return fail();
  const key = /^tag_avoidance:(0|[1-9]\d*):([1-9]\d*)$/.exec(receipt.grantId);
  const grantedAt = Number(key?.[1]), ordinal = Number(key?.[2]);
  if (
    !key || !Number.isSafeInteger(grantedAt) || !Number.isSafeInteger(ordinal) ||
    grantedAt > event.stateVersionBefore
  ) return fail();
  if (receipt.kind === "one_shot_granted") {
    if (
      effect.reason !== "tag_avoidance_grant" || grantedAt !== event.stateVersionBefore ||
      receipt.remaining < 1 || receipt.remaining > ordinal || !isCardDefinitionId(effect.sourceDefinitionId)
    ) return fail();
    return { kind: receipt.kind, grantId: receipt.grantId, remaining: receipt.remaining,
      sourceDefinitionId: effect.sourceDefinitionId } as const;
  }
  if (
    effect.reason !== "tag_avoidance_consumed" ||
    !isCardDefinitionId(receipt.shieldDefinitionId) ||
    (effect.sourceDefinitionId !== undefined && !isCardDefinitionId(effect.sourceDefinitionId))
  ) return fail();
  return { kind: receipt.kind, grantId: receipt.grantId, remaining: receipt.remaining,
    sourceDefinitionId: receipt.shieldDefinitionId, causeDefinitionId: effect.sourceDefinitionId } as const;
}

export function tagShieldAndConnectionPreventionDetail(
  f: EventDetailContext,
): ChronicleDetail | undefined {
  const { d, n, name, say, source, t } = f;
  const opened = d("tagShieldWindowDefinitionId");
  const shield = d("tagShieldDefinitionId");
  const tap = d("damagePreventionCostSourceDefinitionId");
  const integer = (key: string) => {
    const value = n(key);
    if (value === undefined || !Number.isSafeInteger(value) || value < 0)
      throw Error(`chronicle_tag_shield_invalid_number:${key}`);
    return value;
  };
  if (opened !== undefined && shield === undefined && orderedTagOffer(f.p)) return;
  if (shield !== undefined || opened !== undefined) {
    const outcome = shield !== undefined
      ? say("tagShieldResolved", {
          source: name(shield) ?? source,
          paid: integer("tagShieldCreditsPaid"),
          passed: integer("tagShieldPassed"),
          avoided: integer("tagShieldAvoided"),
        })
      : say("tagShieldOpened", {
          source: name(opened) ?? source,
          incoming: integer("tagShieldIncoming"),
          price: integer("tagShieldCostPerTag"),
        });
    // Only the Runner's subsequent tag offer already names the cause.
    const nextWindow = f.b("eventModificationWindowOpened") && f.s("imminentEventType");
    if (shield !== undefined && nextWindow === "add_tag") return outcome;
    // A follow-up damage window owns its own cause. The paid draw tax has a separate receipt.
    const tax = f.s("drawTaxDecision") === "tag";
    if (!tax && nextWindow && nextWindow !== "add_tag") return outcome;
    const cause = name(d(tax ? "sourceDefinitionId" : "eventModificationCauseDefinitionId"));
    return cause ? { ...outcome, title: `${cause} · ${outcome.title}` } : outcome;
  }
  if (tap !== undefined) {
    const target = d("damagePreventionCostTargetDefinitionId");
    if (target === undefined)
      throw Error("chronicle_prevention_connection_receipt_unbound");
    return say("connectionDamagePreventionPaid", {
      source: name(tap) ?? source,
      target: name(target) ?? t("card.unknown"),
      position: integer("damagePreventionCostTargetPosition"),
      prevented: integer("damagePreventionCostPrevented"),
    });
  }
}
