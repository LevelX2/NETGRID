import { isRemoteServerId, type CardDefinitionId } from "@netgrid/shared";
import type { EventDetailContext } from "../event-detail-context";
import { hasBeforeAccessDecision } from "../resolved-choices";
import type { ChronicleDetail } from "../detail-types";
import { cardDefinitionIdValue, cardDefinitionIdsFromCsv } from "../../../cards/card-definition-id";
import { quantity, record, revealedCardTitles } from "../detail-payload";
import { cardRunOpening } from "../card-run-opening";
import { chronicleServerLabel, runTargetInHeading } from "../chronicle-public-location";
import { isRunCreditLossReplacementPayload } from "../../../actions/action-payload";

export function creditAccessReplacementDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, b, sourceId, name, say } = facts;
  if (
    b("creditAccessReplacementChoiceOpened") === true ||
    b("creditAccessReplacementDeclined") === true ||
    (s("accessReplacement") === "optional_runner_gain_credits" &&
      b("accessSkipped") === true)
  ) {
    const opened = b("creditAccessReplacementChoiceOpened") === true;
    const declined = b("creditAccessReplacementDeclined") === true;
    const amount = opened
      ? n("creditAccessReplacementAmount")
      : declined
        ? 0
        : n("gainedCredits");
    if (
      !sourceId ||
      !name(sourceId) ||
      !s("serverId") ||
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw Error("chronicle_credit_access_replacement_unbound");
    return say(
      opened
        ? "successfulRunCreditChoice"
        : declined
          ? "successfulRunCreditAccess"
          : "successfulRunCreditTaken",
      { amount },
      undefined,
      "run",
    );
  }
}

export function beforeAccessDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  if (!hasBeforeAccessDecision(facts.p)) return;
  const { t, n, s, d, b, name, detail, context } = facts;
  const tollStatus = s("tagTollStatus"), creditStatus = s("tagCreditStatus");
  const tollOffer = d("tagTollOpenedDefinitionId");
  const creditOffer = d("tagCreditOpenedSourceDefinitionId");

  // The settled choice owns the cue even when it opens another question.
  const parts: string[] = [];
  let primary: ChronicleDetail | undefined;
  function add(id: CardDefinitionId, card: string, category: "run" | "card", title: string) {
    primary ??= { cardDefinitionId: id, cardTitle: card, chips: [card], category, visibility: "public" };
    parts.push(title);
  }
  const atFort = (card: string, server: string) => server === context.runGroupServerId
    ? card : detail("cardAtFort", { card, server: chronicleServerLabel(server, t) });

  if (tollStatus) {
    const id = d("tagTollSourceDefinitionId"), card = name(id), server = s("tagTollServerId");
    const credits = n("tagTollCreditsPaid"), requested = n("tagTollTagsRequested");
    const tags = n("tagTollTagsAdded");
    if (!id || !card || !server || !["pay", "tag_pending", "tag"].includes(tollStatus) ||
        credits === undefined || requested === undefined || tags === undefined)
      throw Error("chronicle_tag_toll_result_missing");
    const key = tollStatus === "pay" ? "tagTollPaid"
      : tollStatus === "tag_pending" ? "tagTollPending" : "tagTollTags";
    add(id, card, "run", detail(key, {
      source: atFort(card, server), credits, tags, requested, avoided: requested - tags,
    }));
  }
  if (creditStatus) {
    const id = d("tagCreditSourceDefinitionId"), source = name(id);
    if (!id || !source || !["declined", "pending", "received", "avoided"].includes(creditStatus))
      throw Error("chronicle_tag_credit_result_missing");
    const key = `tagCredit_${creditStatus}`;
    if (creditStatus === "received" || creditStatus === "avoided") {
      const tags = n("tagCreditReceivedTags"), credits = n("tagCreditGainedCredits");
      if (tags === undefined || credits === undefined) throw Error("chronicle_tag_credit_amount_missing");
      add(id, source, "card", detail(key, { source, tags, credits }));
    } else add(id, source, "card", detail(key, { source }));
  }
  if (tollOffer) {
    const card = name(tollOffer), server = s("tagTollOpenedServerId");
    const credits = n("tagTollCreditCost"), tags = n("tagTollTagAmount");
    if (!card || !server || credits === undefined || tags === undefined)
      throw Error("chronicle_tag_toll_offer_missing");
    add(tollOffer, card, "run", detail("tagTollOpened", { source: atFort(card, server), credits, tags }));
  }
  if (creditOffer) {
    const source = name(creditOffer);
    const tags = n("tagCreditOfferedTags"), credits = n("tagCreditOfferedCredits");
    if (!source || tags === undefined || credits === undefined)
      throw Error("chronicle_tag_credit_offer_missing");
    add(creditOffer, source, "card", detail("tagCredit_opened", { source, tags, credits }));
  }
  const returned = b("corpRootToHqReturned");
  if (returned !== undefined) {
    const id = d("corpRootToHqSourceDefinitionId"), card = name(id);
    const credits = n("corpRootToHqCreditsPaid"), server = s("corpRootToHqServerId");
    const position = n("corpRootToHqTargetPosition");
    if (!id || !card || !server || credits === undefined) throw Error("chronicle_root_to_hq_result_missing");
    const source = atFort(card, server);
    if (returned) {
      if (position === undefined) throw Error("chronicle_root_to_hq_target_position_missing");
      add(id, card, "run", detail("corpRootToHqReturned", {
        source, position, credits, target: name(d("corpRootToHqTargetDefinitionId")) ?? t("card.unknown"),
      }));
    } else add(id, card, "run", detail("corpRootToHqDeclined", { source }));
  }
  const returnOffer = d("corpRootToHqOpenedDefinitionId");
  if (returnOffer) {
    const card = name(returnOffer), server = s("corpRootToHqOpenedServerId");
    if (!card || !server) throw Error("chronicle_root_to_hq_source_missing");
    add(returnOffer, card, "run", detail("corpRootToHqOpened", { source: atFort(card, server) }));
  }
  const limit = d("storedAccessLimitSourceDefinitionId");
  if (limit) {
    const card = name(limit), server = s("storedAccessLimitServerId");
    const maximum = n("storedAccessLimitMaximum");
    if (!card || !server || maximum === undefined)
      throw Error("chronicle_stored_access_limit_result_invalid");
    add(limit, card, "run", detail("storedAccessLimitApplied", { source: atFort(card, server), maximum }));
  }
  if (!primary) throw Error("chronicle_pre_access_decision_missing");
  return { ...primary, title: parts.join(" ") };
}

export function agendaSearchAccessReplacementDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, hidden, n, s, d, b, name, known, titles, say, detail } = facts;
  if (s("accessReplacement") === "reveal_rd_until_agenda_store_in_hq") {
    const revealedCards = revealedCardTitles(facts.p.publicRevealDefinitionIds, facts.p.publicRevealTitles, name);
    const revealed = revealedCards.join(", ");
    if (hidden === "gypsy_schedule_analyzer_reveal_choice_opened")
      return say("gypsyReady", {}, undefined, "run");
    if (hidden === "gypsy_schedule_analyzer_reveal_next")
      return say(
        "gypsyReveal",
        { card: revealedCards.at(-1) ?? t("card.unknown") },
        [detail("revealed", { cards: revealed }),
          detail(cardDefinitionIdsFromCsv(facts.p.revealedAgendaDefinitionIds).length > 0
            ? "gypsyAgendaPending" : "gypsyContinuePending")].join(" "),
        "run",
      );
    return say(
      b("agendaStoredInHq") === true ? "gypsyAgenda" : "gypsyNoAgenda",
      {
        agenda: name(d("storedAgendaDefinitionId")) ?? t("card.unknown"),
      },
      detail("gypsyRevealed", {
        cards: revealed,
        amount: known(n("shuffledIntoRdCount")),
      }),
      "run",
    );
  }
}

export function accessReplacementDecisionDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, s, name, say } = facts;
  if (s("accessReplacementDecision")) {
    const ids = cardDefinitionIdsFromCsv(
      p.accessReplacementSourceDefinitionIds,
    );
    const sources = ids.map(name);
    if (
      !ids.length ||
      sources.some((source) => !source) ||
      !["offered", "declined"].includes(s("accessReplacementDecision")!)
    )
      throw Error("chronicle_private_look_window_binding_missing");
    const located = p.passIceProgramTrash?.length || runTargetInHeading(facts.context.runGroupServerId, p);
    return say(
      s("accessReplacementDecision") === "offered"
        ? located ? "groupedPrivateLookReplacementOffered" : "privateLookReplacementOffered"
        : "privateLookReplacementDeclined",
      { source: sources.join(", ") },
      undefined,
      "run",
    );
  }
}

export function privateAccessLookDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, action, hidden, n, s, sourceId, name, known, say, detail } = facts;
  if (
    hidden === "p3_33_private_look" &&
    s("accessReplacement") === "private_look"
  ) {
    const count = n("privateLookCount");
    const zone = s("privateLookZone");
    if (
      !sourceId ||
      !name(sourceId) ||
      count === undefined ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      (zone !== "hq" && zone !== "rd")
    )
      throw Error("chronicle_private_look_result_binding_missing");
    return say(
      action === "resolve_choice" || count === 0
        ? "privateLookReplacementCompleted"
        : "privateLookReplacement",
      { count, zone: zone === "hq" ? "HQ" : t("server.rd") },
      undefined,
      "run",
    );
  }
  if (hidden === "p3_33_private_look")
    return say("privateLook", {
      count: known(n("privateLookCount")),
      zone:
        s("privateLookZone") === "rd"
          ? t("server.rd")
          : s("privateLookZone") === "hq"
            ? "HQ"
            : s("privateLookZone") === "runner_stack"
              ? detail("privateRunnerStack")
              : s("privateLookZone") === "runner_grip"
                ? detail("privateRunnerGrip")
                : detail("privateZone"),
    });
}

export function runReplacementAndStartDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, p, action, n, s, b, source, known, say, detail } = facts;
  if (
    s("accessReplacement") === "corp_lose_credits" &&
    b("runSuccessful") === true &&
    b("accessSkipped") === true
  ) {
    const sourceId = cardDefinitionIdValue(p.sourceDefinitionId);
    const sourceTitle = facts.name(sourceId) ?? s("sourceTitle");
    const fort = p.serverId;
    const amounts = record(p.amounts);
    const invalidExtra = [p.gainedCredits, p.corpDrawnCount, amounts?.gainedCredits, amounts?.corpDrawnCount]
      .some(value => value !== undefined && !quantity(value));
    const amount = n("creditLoss");
    if (sourceId === undefined || !sourceTitle ||
        !(fort === "hq" || fort === "rd" || fort === "archives" || isRemoteServerId(fort)) ||
        amount === undefined || !Number.isSafeInteger(amount) || amount < 0 || invalidExtra)
      return {
        title: t("panel.sequenceInvalid", { eventId: facts.event.eventId }),
        category: "system", importance: "important", visibility: "redacted",
        diagnostic: "access-replacement-invalid", hasProjectedOutcome: true,
        groupLabel: t("category.system"), chips: [], replaceCardContext: true,
      };
    const server = chronicleServerLabel(fort, t);
    const result = say("weatherPipe", { source: sourceTitle, server, amount }, detail("accessReplaced"), "economy");
    const gain = n("gainedCredits");
    const draw = n("corpDrawnCount");
    const actualPositive = (value: number | undefined): value is number =>
      value !== undefined && Number.isSafeInteger(value) && value > 0;
    // The same native completion can pay the Runner as well. Tags already
    // have a separate actual-effect owner; do not narrate them twice here.
    const extra = [
      ...(actualPositive(gain) ? [t("effect.creditsGained", {
        subject: t(facts.side === "runner" ? "actor.you" : "actor.runner"), source: sourceTitle, amount: gain,
      })] : []),
      ...(actualPositive(draw) ? [t("effect.cardsDrawn", {
        subject: t(facts.side === "corp" ? "actor.you" : "actor.corp"), source: sourceTitle, count: draw,
      })] : []),
    ];
    return {
      ...result,
      title: [result.title, ...extra].join(" "),
      importance: "important",
      cardDefinitionId: sourceId,
      cardTitle: sourceTitle,
      groupLabel: t("group.run", { server }),
      chips: [sourceTitle, t("category.run"), detail("accessReplacedChip"), `${t("side.corp")} -${amount}`,
        ...(actualPositive(gain) ? [`${t("side.runner")} +${gain}`] : [])],
      replaceCardContext: true,
    };
  }
  function eventRun() {
    const declared = cardRunOpening(facts.event)?.redirectedFrom;
    const grouped = p.serverId !== undefined && p.serverId === facts.context.runGroupServerId;
    const key = declared ? "eventRunDeclared" : grouped ? "groupedEventRun" : "eventRun";
    return say(key, declared ? { server: chronicleServerLabel(declared, t) } : {}, undefined, "run");
  }
  if (isRunCreditLossReplacementPayload(p)) {
    if (action === "play_event" && b("runnerEventRun") === true) return eventRun();
    if (action === "resolve_choice" && s("choiceVisibility") === "public") {
      const paid = n("runnerPaidAmount");
      const lost = n("corpLostCredits");
      return paid === undefined || lost === undefined
        ? say(
            "runCreditLossReplacementAmountsMissing",
            {},
            detail("accessReplaced"),
            "run",
          )
        : say(
            "runCreditLossReplacement",
            { paid, lost },
            detail("accessReplaced"),
            "run",
          );
    }
  }
  if (action === "play_event" && s("accessReplacement")) {
    const clauses: string[] = [];
    for (const [field, key, recipient] of [
      ["creditLoss", "mergedLose", "corp"],
      ["corpDrawnCount", "mergedDraw", "corp"],
      ["gainedCredits", "mergedGain", "runner"],
      ["tagsAdded", "mergedTags", "runner"],
    ] as const) {
      if (n(field) !== undefined)
        clauses.push(
          detail(key, {
            subject: t(`side.${recipient}`),
            source,
            amount: n(field)!,
          }),
        );
    }
    return say(
      "accessReplacementFacts",
      { facts: clauses.join(" ") },
      detail("accessReplaced"),
      "run",
    );
  }
  if (action === "play_event" && b("runnerEventRun") === true)
    return eventRun();
}
