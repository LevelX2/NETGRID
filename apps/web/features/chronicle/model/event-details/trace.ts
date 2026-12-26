import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";

export function traceBoostDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { subject, t, n, s, d, name, detail } = facts;
  const traceBoostDecision = s("traceBoostDecision");
  const offeredBoost = d("traceBoostOfferedSourceDefinitionId");
  if (traceBoostDecision || offeredBoost) {
    const traceSource = name(d("traceBoostTraceSourceDefinitionId"));
    if (!traceSource) throw Error("chronicle_trace_boost_trace_source_missing");
    const parts: string[] = [];
    const usedSource = d("traceBoostSourceDefinitionId");
    if (traceBoostDecision) {
      const boostSource = name(usedSource);
      const amount = n("traceBoostAmount"),
        before = n("traceBoostBaseBefore"),
        after = n("traceBoostBaseAfter");
      if (
        !boostSource ||
        amount === undefined ||
        before === undefined ||
        after === undefined ||
        !["used", "declined"].includes(traceBoostDecision)
      )
        throw Error("chronicle_trace_boost_result_missing");
      parts.push(
        detail(
          traceBoostDecision === "used"
            ? "traceBoostUsed"
            : "traceBoostDeclined",
          {
            subject,
            source: boostSource,
            target: traceSource,
            amount,
            before,
            after,
          },
        ),
      );
    }
    if (offeredBoost) {
      const boostSource = name(offeredBoost),
        amount = n("traceBoostOfferedAmount");
      if (!boostSource || amount === undefined)
        throw Error("chronicle_trace_boost_offer_missing");
      parts.push(
        detail("traceBoostOffered", {
          source: boostSource,
          target: traceSource,
          amount,
        }),
      );
    }
    const cardId = usedSource ?? offeredBoost!;
    return {
      title: parts.join(" "),
      category: "card",
      visibility: "public",
      groupLabel: t("group.card"),
      cardDefinitionId: cardId,
      cardTitle: name(cardId)!,
      chips: [name(cardId)!, traceSource],
    };
  }
}

export function traceStartReactionDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, d, b, name, say } = facts;
  if (n("traceStartLinkAmount") !== undefined) {
    const sourceId = d("traceStartLinkSourceDefinitionId");
    const source = name(sourceId);
    const target = name(d("traceReactionTargetDefinitionId"));
    if (!sourceId || !source || !target)
      throw Error("chronicle_trace_link_source_missing");
    return {
      ...say(
        "traceStartLink",
        {
          source,
          target,
          amount: n("traceStartLinkAmount")!,
          total: n("traceStartLinkTotal")!,
        },
        undefined,
        "run",
      ),
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [source, target],
    };
  }
  if (b("traceStartReactionPassed") === true) {
    const target = name(d("traceReactionTargetDefinitionId"));
    if (!target) throw Error("chronicle_trace_reaction_target_missing");
    return say("traceStartPassed", { target }, undefined, "run");
  }
  if (b("traceResolvedBeforePayments") === true) {
    const sourceId = d("traceFinalFailureSourceDefinitionId");
    const source = name(sourceId);
    if (!sourceId || !source)
      throw new Error("chronicle_trace_failure_source_missing");
    const target = name(d("traceReactionTargetDefinitionId"));
    if (!target || b("sourceTrashed") !== true)
      throw new Error("chronicle_trace_failure_result_missing");
    return {
      ...say("traceFinalFailure", { source, target }, undefined, "run"),
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [source, target],
    };
  }
}

export function tracePaymentAndStartDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, action, n, s, d, b, name, known, say } = facts;
  const tracePaymentVisible =
    b("traceBidsRevealed") !== false ||
    s("traceRulesProfile") === "modern_open";
  if (tracePaymentVisible && b("traceLinkPaymentChoiceOpened") === true)
    return say(
      "traceLinkPaymentOpened",
      {
        source:
          name(d("traceLinkPaymentSourceDefinitionId")) ?? t("card.unknown"),
      },
      undefined,
      "danger",
    );
  if (
    tracePaymentVisible &&
    s("traceStep") === "runner_bid_payment" &&
    facts.event.publicPayload.traceLinkCreditPayments === undefined
  )
    return say(
      "traceLinkPaymentAllocated",
      {
        source:
          name(d("traceLinkPaymentSourceDefinitionId")) ?? t("card.unknown"),
        amount: known(n("traceLinkPaymentAmount")),
      },
      undefined,
      "danger",
    );
  if (
    s("traceStep") === "post_bid_link" &&
    n("postBidTraceLinkDelta") !== undefined &&
    b("traceSuccessful") === undefined
  )
    return say(
      "tracePostBidLinkPaid",
      {
        source:
          name(d("postBidTraceLinkSourceDefinitionId")) ?? t("card.unknown"),
        amount: n("postBidTraceLinkDelta")!,
        paid: known(n("postBidTraceLinkCostPaid")),
      },
      undefined,
      "danger",
    );
  if (action === "resolve_choice" && s("traceStep") === "base_link")
    return say(
      b("baseLinkUsed") === true ? "baseLinkUsed" : "baseLinkDeclined",
      {
        card: name(d("traceBaseLinkSourceDefinitionId")) ?? t("card.unknown"),
        link: known(n("baseLinkValue")),
        total: known(n("runnerLink")),
        paid: known(n("traceBaseLinkCostPaid")),
      },
      undefined,
      "danger",
    );
  if (s("optionalTraceDecision") === "decline")
    return say("optionalTraceDeclined", {}, undefined, "danger");
  if (b("optionalTraceOffered") === true)
    return say(
      "optionalTraceOffered",
      { strength: known(n("traceLimit")) },
      undefined,
      "danger",
    );
  if (b("traceStarted") === true)
    return say(
      b("traceStartReactionOpened") === true
        ? "traceStartedWithReaction"
        : "traceStarted",
      { strength: known(n("traceLimit", "traceValue")) },
      undefined,
      "danger",
    );
}
