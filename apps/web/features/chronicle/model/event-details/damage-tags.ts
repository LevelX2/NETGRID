import type { EventDetailContext } from "../event-detail-context";
import type { ChronicleDetail } from "../detail-types";

export function tagRemovalDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, d, name, say } = facts;
  if (s("tagRemovalStatus") === "resolved") {
    const sourceId = d("tagRemovalSourceDefinitionId");
    const source = name(sourceId);
    const amount = n("removedTags"),
      remaining = n("runnerTagsAfter");
    if (!sourceId || !source || amount === undefined || remaining === undefined)
      throw Error("chronicle_on_play_tag_result_missing");
    return {
      ...say(amount === 0 ? "onPlayTagsDeclined" : "onPlayTagsRemoved", {
        source,
        amount,
        remaining,
      }),
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [source],
    };
  }
}

export function postMeatDamageDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, d, n, name, detail } = facts;
  if (p.hiddenResourcePostMeatDamageDecision !== "apply") return;
  const id = d("sourceDefinitionId");
  const source = name(id);
  const count = n("discardedHqCount");
  if (!id || !source || count === undefined)
    throw Error("chronicle_post_meat_damage_receipt_missing");
  return {
    title: detail("postMeatDamageDiscard", { source, count }),
    category: "card",
    visibility: "public",
    cardDefinitionId: id,
    cardTitle: source,
    chips: [source],
  };
}

export function tagThresholdDamageDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { ability, n, b, known, say, detail, roll } = facts;
  if (ability === "schlaghund_tag_damage") {
    const activation = say(
      "schlaghund",
      { roll: known(roll), tags: known(n("runnerTags")) },
      undefined,
      "danger",
    );
    const outcome = detail(
      !b("tagThresholdMet")
        ? "schlaghundNoDamage"
        : !b("damageResolved")
          ? "schlaghundPending"
          : b("selfTrashed")
            ? "schlaghundDamage"
            : "schlaghundDamageOnly",
      { amount: known(n("damageAmount")) },
    );
    return {
      ...activation,
      title: `${activation.title} ${outcome}`,
      importance: b("tagThresholdMet") ? "critical" : "normal",
    };
  }
}

export function drawTaxPrevention(p: EventDetailContext["p"]) {
  return p.drawTaxDecision === "tag" && (
    p.tagShieldWindowDefinitionId !== undefined || p.tagShieldDefinitionId !== undefined ||
    (p.imminentEventType === "add_tag" &&
      (p.eventModificationWindowOpened === true || p.eventModificationDecision !== undefined))
  );
}

export function drawTaxDetail(facts: EventDetailContext) {
  if (facts.action === "resolve_choice") return drawTaxReceipt(facts);
}

export function drawTaxReceipt(facts: EventDetailContext, source = facts.source) {
  const { n, s, known, say } = facts;
  if (!s("drawTaxDecision") || drawTaxPrevention(facts.p)) return;
  return {
    ...say("drawTaxChoice", {
      source,
      credits: known(n("drawTaxCreditsPaid")),
      tags: known(n("drawTaxTagsAdded")),
    }, undefined, "danger"),
    reportedDrawTax: true as const,
  };
}

export function damageForCreditsDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, known, say } = facts;
  if (
    s("runnerEventAbility") ===
    "do_the_drine_unpreventable_core_damage_for_credits"
  )
    return say(
      "drine",
      {
        damage: known(n("damageAmount", "xValue")),
        amount: known(n("gainedCredits")),
        trashed: known(n("cardsTrashed")),
        hand: known(n("runnerMaxHandSizeAfter")),
      },
      undefined,
      "danger",
    );
}
