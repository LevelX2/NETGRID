import { actionWithOutcomes } from "../wording";
import { runTargetInHeading, chronicleServerLabel } from "../chronicle-public-location";
import { jackOutProgramOutcome, postPassPayment, runCauses, runCreditPaymentText } from "../run-credit-payment";
import { runnerReservePaymentSources } from "../credit-payment";
import { rezPayment } from "../rez-payment";
import { cardDefinitionIdsFromCsv } from "../../../cards/card-definition-id";
import { FORGED_ACTIVATION_ORDERS_ID } from "../card-ids";
import type { EventDetailContext } from "../event-detail-context";
import { type CardDefinitionId } from "@netgrid/shared";
import { type ChronicleDetail } from "../detail-types";
import { publicCardPresentation } from "../../../cards/public-card-presentation";
import { rigCardNames, rigLossText } from "../access-rig-trash";

export function postPassDerezDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, action, n, s, d, b, sourceId, name, say } = facts;
  if (
    action === "trigger_ability" &&
    s("runnerUtilityAbility") === "derez_fully_broken_passed_ice"
  ) {
    const ice = d("targetIceDefinitionId", "targetCardDefinitionId");
    const trashed = b("sourceTrashed") === true;
    const amount = n("paidCredits");
    if (
      !sourceId ||
      !ice ||
      n("derezzedCount") !== 1 ||
      (trashed
        ? b("enteredMaintenance") === true
        : b("enteredMaintenance") !== true ||
          amount === undefined ||
          !Number.isSafeInteger(amount) ||
          amount < 0)
    )
      throw Error("chronicle_post_pass_derez_result_missing");
    return say(
      trashed ? "postPassDerezTrashed" : "postPassDerezMaintained",
      {
        target: name(ice) ?? t("card.unknown"),
        ...(trashed ? {} : { amount: amount! }),
      },
      undefined,
      "run",
    );
  }
}

export function rezSubtypeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { context, subject, action, s, d, b, name, say, detail } = facts;
  if (b("rezSubtypeChosen") === true || b("rezSubtypeChoiceOpened") === true) {
    const openedId = d("rezSubtypeChoiceCardDefinitionId");
    const openedSource = name(openedId);
    if (b("rezSubtypeChoiceOpened") === true && (!openedId || !openedSource))
      throw new Error("chronicle_rez_subtype_choice_binding_missing");
    const choiceSubtype = (
      id: CardDefinitionId | undefined,
      subtype: string,
    ) => {
      const setId = publicCardPresentation(
        id,
        context.cardPresentationsById,
      )?.setId;
      return detail(
        setId === "maintenance-window"
          ? `maintenance_subtype_${subtype}`
          : `subtype_${subtype}`,
      );
    };
    const choiceValues = {
      source: openedSource!,
      wall: choiceSubtype(openedId, "wall"),
      sentry: choiceSubtype(openedId, "sentry"),
      codeGate: choiceSubtype(openedId, "code_gate"),
    };
    const opened = openedSource
      ? detail("rezSubtypeChoiceOpened", { subject, ...choiceValues })
      : undefined;
    if (b("rezSubtypeChosen") === true) {
      const selectedId = d("selectedSubtypeCardDefinitionId");
      const selectedSource = name(selectedId);
      const subtype = s("selectedSubtype");
      if (
        !selectedId ||
        !selectedSource ||
        !subtype ||
        !["wall", "sentry", "code_gate"].includes(subtype)
      )
        throw new Error("chronicle_rez_subtype_result_binding_missing");
      const label = choiceSubtype(selectedId, subtype);
      return {
        ...say(
          action === "rez_card" ? "rezSubtypeRezzed" : "rezSubtypeChosen",
          { source: selectedSource, subtype: label },
          opened,
        ),
        cardDefinitionId: selectedId,
        cardTitle: selectedSource,
        chips: [selectedSource, label],
      };
    }
    return {
      ...say("rezSubtypeChoiceOpened", choiceValues),
      cardDefinitionId: openedId!,
      cardTitle: openedSource!,
      chips: [openedSource!],
    };
  }
}

function breakTargets(
  { name }: EventDetailContext,
  breaker: string,
  result: {
    iceDefinitionId: CardDefinitionId;
    subroutineIndexes: readonly number[];
  },
) {
  const ice = name(result.iceDefinitionId);
  const indexes = result.subroutineIndexes;
  if (!ice || !indexes.length)
    throw Error("chronicle_breaker_continuation_target_missing");
  return {
    breaker,
    ice,
    count: indexes.length,
    numbers: indexes.map((index) => index + 1).join(", "),
  };
}

function canceledBreakerDetail(facts: EventDetailContext): ChronicleDetail {
  const { event, p, sourceId, name, d, b, n, say, detail } = facts;
  const result = p.canceledBreaker;
  const payment = rezPayment(event);
  if (
    !result ||
    !payment ||
    p.actor !== "corp" ||
    facts.action !== "resolve_choice" ||
    !sourceId ||
    !name(sourceId) ||
    d("publicRevealDefinitionId") !== sourceId
  )
    throw Error("chronicle_breaker_rez_missing");
  const breaker = name(result.breakerDefinitionId);
  if (!breaker) throw Error("chronicle_breaker_continuation_source_missing");
  const rez = say(
    "breakerReactionRez",
    { amount: payment.total },
    undefined,
    "run",
  );
  const attempt =
    result.kind === "strength"
      ? detail("canceledStrength", { breaker })
      : detail("canceledBreak", breakTargets(facts, breaker, result));
  const pending = b("eventModificationWindowOpened") === true;
  if (
    pending
      ? p.imminentEventType !== "runner_installed_trash" ||
        d("trashPreventionCauseDefinitionId") !== sourceId ||
        !cardDefinitionIdsFromCsv(
          p.trashPreventionTargetDefinitionIds,
        ).includes(result.breakerDefinitionId) ||
        n("trashedCount") !== undefined
      : n("trashedCount") !== 1 ||
        d("trashedCardDefinitionId") !== result.breakerDefinitionId
  )
    throw Error("chronicle_breaker_trash_unbound");
  return {
    ...rez,
    title: `${rez.title} ${attempt} ${detail(pending ? "breakerTrashPending" : "breakerLost")}`,
    reportedRezPayment: true,
    importance: "important",
    replaceCardContext: true,
  };
}

function resumedBreakerDetail(facts: EventDetailContext): ChronicleDetail {
  const { p, name, say, detail } = facts;
  const result = p.resumedBreaker;
  if (!result || p.actor !== "corp" || facts.action !== "resolve_choice")
    throw Error("chronicle_breaker_continuation_missing");
  const breaker = name(result.breakerDefinitionId);
  if (!breaker) throw Error("chronicle_breaker_continuation_source_missing");
  const decision = say("breakerReactionDeclined", {}, undefined, "run");
  let outcome: string;
  if (result.kind === "strength") {
    outcome = detail("resumedBreakerStrength", {
      breaker,
      change: `${result.amount > 0 ? "+" : ""}${result.amount}`,
      duration: result.duration,
      after: result.strengthAfter,
    });
  } else {
    outcome = detail(
      result.kind === "broken"
        ? "resumedBreakerBreak"
        : "anotherBreakerReaction",
      breakTargets(facts, breaker, result),
    );
  }
  return {
    ...decision,
    title: `${decision.title} ${outcome}`,
    replaceCardContext: true,
    cardDefinitionId: result.breakerDefinitionId,
    cardTitle: breaker,
  };
}

export function rezAndTrashDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    server,
    ability,
    hidden,
    n,
    s,
    d,
    sourceId,
    name,
    target,
    known,
    say,
  } = facts;
  if (ability === "force_rez_or_trash_ice") {
    const source = name(FORGED_ACTIVATION_ORDERS_ID);
    if (!source) throw Error("chronicle_forced_rez_source_unbound");
    const decision = s("corpDecision");
    const result = say(
      decision === "rez_ice"
        ? "forcedRez"
        : decision === "trash_ice"
          ? "forcedTrash"
          : "forcedRezTarget",
      {
        source,
        location: s("targetIcePositionLabel", "targetServerLabel") ?? server,
        amount: known(n("rezCostPaid")),
      },
    );
    return decision === "rez_ice"
      ? { ...result, reportedRezPayment: true }
      : result;
  }
  if (hidden === "breaker_reaction_declined")
    return resumedBreakerDetail(facts);
  if (hidden === "aardvark_rez_trash_worm") return canceledBreakerDetail(facts);
  if (hidden === "v162_priority_requisition_free_rez") {
    const id = d("priorityRequisitionTargetDefinitionId"), card = name(id);
    if (!id || !card) throw Error("chronicle_priority_rez_target_unbound");
    return { ...say("priorityRez", { target: card, amount: known(n("rezCostPaid")) }),
      replaceCardContext: true, cardDefinitionId: id, cardTitle: card };
  }
  if (ability === "successful_hq_run_pay_rez_cost_trash_rezzed_ice")
    return say(
      sourceId === undefined ? "paidIceTrashTarget" : "paidIceTrash",
      {
        amount: known(n("rezCostPaid")),
        location: chronicleServerLabel(s("targetServerLabel"), facts.t),
      },
      undefined,
      "run",
    );
}

// Passing ICE can resolve a loss just before an unrelated choice opens.
export function passIceProgramTrashDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  const { p, context, name, t, detail, action, say, server } = facts;
  const steps = p.passIceProgramTrash;
  if (!steps?.length) return;
  const card = rigCardNames(context.cardPresentationsById, t);
  const outcomes: string[] = [];
  const empty: CardDefinitionId[] = [];
  const loss = "lost" in steps[0]!;
  for (const step of steps) {
    const source = card(step.sourceDefinitionId);
    if ("lost" in step) {
      const cause = runTargetInHeading(context.runGroupServerId, p)
        ? source : detail("cardAtFort", { card: source, server });
      outcomes.push(rigLossText(step.lost, cause, card, t, "details.passProgramTrashed"));
    } else if (step.candidateCount)
      outcomes.push(detail("passProgramTrashChoice", { source, count: step.candidateCount }));
    else empty.push(step.sourceDefinitionId);
  }
  // With no programs left, all remaining triggers end without a choice.
  if (empty.length)
    outcomes.push(detail("passProgramTrashEmpty", { source: runCauses(empty, name) }));
  const result = outcomes.join(" ");
  return {
    ...say("compactForSide", { result }, undefined, loss ? "danger" : "run"),
    ...(action === "continue_run" && { title: result, includeActionTitle: true as const }),
    importance: loss || !empty.length ? "critical" : "normal",
  };
}

// A bound payment decision is the primary outcome even when run-end
// cleanup opens a separate prevention window in the same event.
export function postPassDecisionDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  const { context, name, say, t } = facts;
  const postPass = postPassPayment(facts.event, context.runPayments);
  if (postPass) {
    const { decision, debit } = postPass;
    const source = runCauses(decision.causeDefinitionIds, name);
    const key = decision.outcome === "pending" ? "postPassFunding"
      : decision.kind === "postPassFortTax"
        ? decision.outcome === "continued" ? "fortPassPaid" : decision.outcome === "ending" ? "fortPassEnding" : "fortPassEnded"
        : decision.outcome === "prevented" ? "futureStrengthPrevented" : "futureStrengthAllowed";
    const { cardDefinitionId: _id, cardTitle: _title, ...result } = say(key, { source, amount: decision.paidCredits,
      ...("strength" in decision && { strength: decision.strength }) }, undefined, "run");
    if (debit && debit.total !== debit.poolCredits)
      result.title = result.title.replace(/\.$/, "") + " (" + runnerReservePaymentSources(debit, name, t).join(", ") + ").";
    const first = decision.causeDefinitionIds[0]!;
    return { ...result, replaceCardContext: true, chips: [source],
      ...(decision.causeDefinitionIds.every(id => id === first) && { cardDefinitionId: first, cardTitle: name(first)! }) };
  }
}

export function passAndRunContinuationDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    context,
    subject,
    server,
    t,
    action,
    ability,
    n,
    s,
    d,
    b,
    sourceId,
    name,
    source,
    target,
    known,
    say,
    detail,
    roll,
  } = facts;
  if (s("corpPostPassIceAbility") === "return_passed_ice_to_hq")
    return say(
      s("decision") === "return_to_hq"
        ? "postPassReturned"
        : s("decision") === "pay"
          ? "postPassPaid"
          : "postPassLeft",
      { amount: known(n("paidCredits", "paymentAmount")) },
      undefined,
      "run",
    );
  if (b("temporaryEncounterTrashed") === true)
    return say(
      b("deflectedRun") === true
        ? "temporaryEncounterDeflected"
        : b("successfulRunFinalizedAfterIntervention") === true
          ? "temporaryEncounterFinished"
          : "temporaryEncounterRunEnded",
      { ice: name(d("temporaryIceDefinitionId")) ?? target },
      undefined,
      "run",
    );
  if (
    action === "continue_run" &&
    (b("socialEngineeringAutoPassedIce") === true ||
      (b("autoPassChosenIce") === true && sourceId === 323))
  )
    return say(
      "socialAutoPass",
      {
        number:
          n("chosenIcePosition") === undefined
            ? known(undefined)
            : n("chosenIcePosition")! + 1,
      },
      undefined,
      "run",
    );
  if (action === "jack_out") {
    const grouped = runTargetInHeading(context.runGroupServerId, facts.p);
    const payments = runCreditPaymentText(facts.event, name, t, facts.context.runPayments);
    const avoided = jackOutProgramOutcome(facts.event, name, t);
    if (avoided) payments.push(avoided.outcome);
    if (b("runnerCostPenaltySupportWindowOpened") === true)
      return {
        title: t(grouped ? "event.groupedJackOutFunding" : "event.jackOutFunding", {
          subject,
          server,
          amount: known(n("jackOutAdditionalCost")),
        }),
        category: "run",
      };
    const number = n("jackOutIcePosition");
    const titleKey =
      number !== undefined
        ? grouped ? "event.groupedJackOutBeforeIce" : "event.runJackedOutBeforeIce"
        : b("jackOutBeforeAccess") === true
          ? grouped ? "event.groupedJackOutBeforeAccess" : "event.runJackedOutBeforeAccess"
          : grouped ? "event.groupedJackOut" : "event.runJackedOut";
    const title = t(titleKey, { subject, server, number: known(number) });
    return {
      ...avoided?.card,
      title: payments.length
        ? actionWithOutcomes(t, title, payments)
        : title,
      description: detail(grouped ? "groupedJackOutNoAccess" : "jackOutNoAccess", { server }),
    };
  }
  if (ability === "rio_de_janeiro_passed_ice") {
    const ice = name(d("passedIceDefinitionId"));
    const number = n("passedIcePosition");
    const location =
      number === undefined
        ? (ice ?? t("card.unknown"))
        : ice
          ? t("details.numberedNamedIce", { number, ice })
          : t("details.numberedIce", { number });
    const ended = b("rioRunEnded") === true;
    return {
      ...say(
        "rio",
        {
          ice: location,
          roll: known(roll),
          outcome: detail(ended ? "runEnded" : "runContinues"),
        },
        undefined,
        "run",
      ),
      importance: ended ? "critical" : "important",
    };
  }
  if (ability === "startup_immolator_trash_ice")
    return say(
      "startupImmolator",
      {
        ice:
          name(d("targetIceDefinitionId", "trashedCardDefinitionId")) ?? target,
        amount: known(n("rezCostPaid")),
      },
      undefined,
      "run",
    );
  if (s("runnerUtilityAbility") === "i_spy_put_spy_counter")
    return say("iSpy", {}, detail("iSpyVisibility", { server }), "run");
  if (action === "rez_ice" && b("oliviaSalazarTemporaryDerez") === true)
    return {
      reportedRezPayment: true,
      ...say(
        "oliviaRez",
        {
          card: context.cardTitle ?? s("title") ?? source,
          amount: known(n("rezCostPaid")),
          cost: known(n("oliviaSalazarRezCostBase")),
        },
        undefined,
        "run",
      ),
    };
  if (action === "rez_ice" && s("selectedSubtypesAfterRez"))
    return {
      reportedRezPayment: true,
      ...say(
        "variableRez",
        {
          card: context.cardTitle ?? s("title") ?? source,
          amount: known(n("rezCostPaid")),
          extra: known(n("variableRezAdditionalCost")),
          subtype: s("selectedSubtypesAfterRez")!
            .split(",")
            .map((v) => t(`details.subtype_${v}`))
            .join(" / "),
        },
        undefined,
        "run",
      ),
    };
}
