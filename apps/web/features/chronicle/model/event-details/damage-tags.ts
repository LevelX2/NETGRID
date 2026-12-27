import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { chronicleServerLabel } from "../chronicle-public-location";

export function tagTollDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, n, s, d, name, detail } = facts;
  if (d("tagTollOpenedDefinitionId") || s("tagTollStatus")) {
    const opened = d("tagTollOpenedDefinitionId"),
      result = d("tagTollSourceDefinitionId");
    const parts: string[] = [];
    const status = s("tagTollStatus");
    if (status) {
      if (
        !name(result) ||
        !["pay", "tag_pending", "tag"].includes(status) ||
        n("tagTollCreditsPaid") === undefined ||
        n("tagTollTagsRequested") === undefined ||
        n("tagTollTagsAdded") === undefined ||
        !s("tagTollServerId")
      )
        throw Error("chronicle_tag_toll_result_missing");
      parts.push(
        detail(
          status === "pay"
            ? "tagTollPaid"
            : status === "tag_pending"
              ? "tagTollPending"
              : "tagTollTags",
          {
            source: name(result)!,
            server: chronicleServerLabel(s("tagTollServerId"), t),
            credits: n("tagTollCreditsPaid")!,
            tags: n("tagTollTagsAdded")!,
            requested: n("tagTollTagsRequested")!,
            avoided: n("tagTollTagsRequested")! - n("tagTollTagsAdded")!,
          },
        ),
      );
    }
    if (opened) {
      if (
        !name(opened) ||
        n("tagTollCreditCost") === undefined ||
        n("tagTollTagAmount") === undefined ||
        !s("tagTollOpenedServerId")
      )
        throw Error("chronicle_tag_toll_offer_missing");
      parts.push(
        detail("tagTollOpened", {
          source: name(opened)!,
          server: chronicleServerLabel(s("tagTollOpenedServerId"), t),
          credits: n("tagTollCreditCost")!,
          tags: n("tagTollTagAmount")!,
        }),
      );
    }
    const cardDefinitionId = result ?? opened!;
    return {
      title: parts.join(" "),
      category: "run",
      visibility: "public",
      cardDefinitionId,
      cardTitle: name(cardDefinitionId)!,
      chips: [name(cardDefinitionId)!],
    };
  }
}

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

export function tagCreditDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, n, s, d, name } = facts;
  if (d("tagCreditOpenedSourceDefinitionId") || s("tagCreditStatus")) {
    const opened = d("tagCreditOpenedSourceDefinitionId");
    const result = d("tagCreditSourceDefinitionId");
    const status = s("tagCreditStatus");
    const parts: string[] = [];
    if (status) {
      const source = name(result);
      if (
        !source ||
        !["declined", "pending", "received", "avoided"].includes(status)
      )
        throw Error("chronicle_tag_credit_result_missing");
      if (status === "received" || status === "avoided") {
        const tags = n("tagCreditReceivedTags"),
          credits = n("tagCreditGainedCredits");
        if (tags === undefined || credits === undefined)
          throw Error("chronicle_tag_credit_amount_missing");
        parts.push(t(`details.tagCredit_${status}`, { source, tags, credits }));
      } else parts.push(t(`details.tagCredit_${status}`, { source }));
    }
    if (opened) {
      const source = name(opened),
        tags = n("tagCreditOfferedTags"),
        credits = n("tagCreditOfferedCredits");
      if (!source || tags === undefined || credits === undefined)
        throw Error("chronicle_tag_credit_offer_missing");
      parts.push(t("details.tagCredit_opened", { source, tags, credits }));
    }
    const cardDefinitionId = result ?? opened!;
    return {
      title: parts.join(" "),
      category: "card",
      visibility: "public",
      cardDefinitionId,
      cardTitle: name(cardDefinitionId)!,
      chips: [name(cardDefinitionId)!],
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

export function drawTaxDetail(facts: EventDetailContext) {
  if (facts.action === "resolve_choice") return drawTaxReceipt(facts);
}

export function drawTaxReceipt(facts: EventDetailContext, source = facts.source) {
  const { n, s, known, say } = facts;
  if (!s("drawTaxDecision")) return;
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
