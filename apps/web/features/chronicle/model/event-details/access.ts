import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { cardDefinitionIdsFromCsv } from "../../../cards/card-definition-id";
import { cardRunOpening } from "../card-run-opening";
import { chronicleServerLabel } from "../chronicle-public-location";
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

export function storedAccessLimitDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, n, s, d, name, detail } = facts;
  const limitSource = d("storedAccessLimitSourceDefinitionId");
  if (limitSource) {
    const cardDefinitionId = limitSource;
    if (
      !name(cardDefinitionId) ||
      !s("storedAccessLimitServerId") ||
      n("storedAccessLimitMaximum") === undefined
    )
      throw Error("chronicle_stored_access_limit_result_invalid");
    const title = detail("storedAccessLimitApplied", {
      source: name(cardDefinitionId)!,
      server: chronicleServerLabel(s("storedAccessLimitServerId"), t),
      maximum: n("storedAccessLimitMaximum")!,
    });
    return {
      title,
      category: "run",
      visibility: "public",
      cardDefinitionId,
      cardTitle: name(cardDefinitionId)!,
      chips: [name(cardDefinitionId)!],
    };
  }
}

export function agendaSearchAccessReplacementDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, hidden, n, s, d, b, name, known, titles, say, detail } = facts;
  if (s("accessReplacement") === "reveal_rd_until_agenda_store_in_hq") {
    const revealed =
      titles("publicRevealDefinitionIds").join(", ") ||
      s("publicRevealTitles")?.split("||").join(", ") ||
      "";
    if (hidden === "gypsy_schedule_analyzer_reveal_choice_opened")
      return say("gypsyReady", {}, undefined, "run");
    if (hidden === "gypsy_schedule_analyzer_reveal_next")
      return say(
        "gypsyReveal",
        { card: revealed.split(", ").at(-1) ?? t("card.unknown") },
        detail("revealed", { cards: revealed }),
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
    return say(
      s("accessReplacementDecision") === "offered"
        ? "privateLookReplacementOffered"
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
  )
    return say(
      "weatherPipe",
      { amount: known(n("creditLoss")) },
      detail("accessReplaced"),
      "run",
    );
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
