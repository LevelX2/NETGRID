import { isPublicResolvedGameEffectId, isCardDefinitionId, type PublicGameEvent, type PublicResolvedGameEffect } from "@netgrid/shared";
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

/** The existing ordered turn-end receipts are independent from the handoff.
 * Their actor comes from the actual receipt, never from the closing action. */
export function readTurnEndTagResult(
  event: PublicGameEvent,
  effect: Partial<PublicResolvedGameEffect>,
) {
  const p = event.publicPayload;
  const boundAnswer = p.actionType === "resolve_choice" && p.abilityFamily === "trace-tags" && p.abilityId === "end_turn_tag_if_runner_received_tag";
  const turnEnd =
    p.actionType === "end_turn" ||
    event.type === "end_turn" ||
    // The final paid answer may carry only the separate one-shot receipt.
    // The existing public ability identity retains the end-turn owner.
    boundAnswer ||
    p.resolvedEffects?.some(
      (e) =>
        e?.reason === "end_of_turn" &&
        (e.kind === "add_tags" || e.kind === "tag_prevention"),
    );
  if (!turnEnd || effect.visibility !== "public") return;
  if (effect.kind === "add_tags" && effect.reason === "end_of_turn") {
    if (
      effect.side !== "runner" ||
      !isCardDefinitionId(effect.sourceDefinitionId) ||
      typeof effect.amount !== "number" ||
      !Number.isSafeInteger(effect.amount) ||
      effect.amount <= 0
    )
      throw Error("chronicle_turn_end_tag_unbound");
    return { actor: "runner" as const, automatic: false, gained: true };
  }
  if (effect.kind !== "tag_prevention") return;
  if (isOneShotTagAvoidance(effect)) {
    const receipt = readOneShotTagAvoidance(
      event,
      effect as PublicResolvedGameEffect,
    );
    if (receipt?.kind === "one_shot_consumed") {
      if(boundAnswer && (!isCardDefinitionId(p.eventModificationCauseDefinitionId) || receipt.causeDefinitionId !== p.eventModificationCauseDefinitionId))
        throw Error("chronicle_turn_end_tag_unbound");
      return { actor: "runner" as const, automatic: true, gained: false };
    }
    return;
  }
  if (effect.reason !== "end_of_turn") return;
  const kind = effect.tagPrevention?.kind;
  if (kind === "corp_choice")
    return { actor: "corp" as const, automatic: false, gained: false };
  if (kind === "runner_choice" || kind === "automatic")
    return {
      actor: "runner" as const,
      automatic: kind === "automatic",
      gained: false,
    };
  throw Error("chronicle_tag_prevention_unbound");
}

/** Validate the same public identities before any generic effect filtering. */
export function turnEndTagResults(event: PublicGameEvent) {
  const receipts = new Map<string, NonNullable<ReturnType<typeof readTurnEndTagResult>>>();
  const effects = event.publicPayload.resolvedEffects;
  if (!Array.isArray(effects)) return receipts;
  for (const effect of effects) {
    if (!effect) continue;
    const result = readTurnEndTagResult(event, effect);
    if (!result) continue;
    if (!isPublicResolvedGameEffectId(effect.effectId) || effects.filter(candidate=>candidate?.effectId===effect.effectId).length!==1)
      throw Error("chronicle_turn_end_tag_effect_id_invalid");
    receipts.set(`${event.eventId}:effect:${effect.effectId}`,result);
  }
  return receipts;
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
