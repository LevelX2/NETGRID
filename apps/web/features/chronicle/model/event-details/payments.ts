import type { PublicCreditGainWindow } from "@netgrid/shared";
import { INVESTMENT_FIRM_ID } from "../card-ids";
import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { publicCardTitle } from "../../../cards/public-card-presentation";
import { chronicleServerLabel } from "../chronicle-public-location";

export function hostedCreditWithdrawalDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { context, t, p } = facts;
  if (p.hostedCreditWithdrawal) {
    const { opened, resolved } = p.hostedCreditWithdrawal;
    const sourceName = (id: number) =>
      publicCardTitle(id, context.cardPresentationsById) ?? t("card.unknown");
    const parts: string[] = [];
    if (resolved)
      parts.push(
        t("details.hostedWithdrawalResolved", {
          source: sourceName(resolved.sourceDefinitionId),
          amount: resolved.amount,
          stored: resolved.storedCredits,
          pool: resolved.poolCredits,
        }),
      );
    for (const effect of p.resolvedEffects ?? []) {
      if (
        effect.kind === "trash_source_when_empty" &&
        effect.sourceDefinitionId
      )
        parts.push(
          t("details.hostedWithdrawalEmpty", {
            source: sourceName(effect.sourceDefinitionId),
          }),
        );
    }
    if (opened)
      parts.push(
        t("details.hostedWithdrawalOpened", {
          source: sourceName(opened.sourceDefinitionId),
          maximum: opened.maximum,
          stored: opened.storedCredits,
        }),
      );
    return { title: parts.join(" "), category: "card", visibility: "public" };
  }
}

export function agendaPointRezDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, action, ability, n, b, sourceId, source, say, detail } = facts;
  if (
    (action === "rez_card" || action === "rez_ice") &&
    (ability === "rez_with_agenda_point_cost" ||
      Object.hasOwn(p, "agendaPointCostPaid"))
  ) {
    const points = n("agendaPointCostPaid");
    if (
      !sourceId ||
      points === undefined ||
      !Number.isSafeInteger(points) ||
      points < 0
    )
      throw Error("chronicle_rez_agenda_point_cost_result_missing");
    const consequences: string[] = [];
    if (Object.hasOwn(p, "gainedCredits")) {
      const amount = n("gainedCredits");
      if (amount === undefined || !Number.isSafeInteger(amount) || amount < 0)
        throw Error("chronicle_rez_credit_gain_result_missing");
      consequences.push(detail("compactGain", { amount }));
    }
    if (b("selfTrashed") === true && b("sourceTrashed") !== true)
      consequences.push(detail("sourceTrashed", { source }));
    if (b("obligationDebtActive") === true) {
      const count = n("obligationDebtCountAfter");
      if (count === undefined || !Number.isSafeInteger(count) || count < 1)
        throw Error("chronicle_rez_payment_obligation_result_missing");
      consequences.push(detail("ongoingPaymentObligations", { count }));
    }
    const rez = say("rezWithAgendaPointCost", { points });
    return consequences.length
      ? {
          ...rez,
          title: detail("actionWithOutcomes", {
            action: rez.title!.replace(/\.$/u, ""),
            outcomes: consequences
              .map((result) => result.replace(/\.$/u, ""))
              .join(" · "),
          }),
        }
      : rez;
  }
}

export function rezStateCostsDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, n, s, d, b, name, say } = facts;
  if (b("iceRezDerezCostPaid")) {
    const sourceId = d("iceRezDerezSourceDefinitionId"),
      donorId = d("iceRezDerezDonorDefinitionId"),
      targetId = d("iceRezDerezTargetDefinitionId"),
      amount = n("iceRezDerezDiscountApplied"),
      paid = n("rezCostPaid"),
      position = n("iceRezDerezDonorPosition"),
      fort = s("iceRezDerezDonorServerId");
    if (
      !sourceId ||
      !donorId ||
      !targetId ||
      amount === undefined ||
      paid === undefined ||
      position === undefined ||
      !fort
    )
      throw Error("chronicle_rez_state_cost_binding_missing");
    return {
      reportedRezPayment: true,
      ...say(
        "iceRezStateCosts",
        {
          source: name(sourceId)!,
          donor: name(donorId)!,
          target: name(targetId)!,
          amount,
          credits: paid,
          position,
          donorServer: chronicleServerLabel(fort, t),
        },
        undefined,
        "run",
      ),
    };
  }
}

export function creditGainReplacementDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { subject, t, p, action, hidden, n, name, known, say, detail } = facts;
  if (
    facts.event.invalidCreditGain &&
    (action === "resolve_choice" ||
      action === "gain_credit" ||
      action === "gain_credits" ||
      action === "corp_gain_credit")
  )
    return {
      title: t("panel.receiptInvalid"),
      category: "system",
      visibility: "system",
      chips: [],
      replaceCardContext: true,
    };
  const replacement = p.creditGainReplacement;
  if (replacement) {
    const { resolved } = replacement;
    const opened = facts.event.settledCreditGain
      ? undefined
      : replacement.opened;
    if (!opened && !resolved && facts.event.settledCreditGain) {
      if (hidden === "draw_discard")
        return say("corpDiscardAllocated", { count: known(n("movedCount")) });
      if (
        action === "gain_credit" ||
        action === "corp_gain_credit" ||
        action === "gain_credits"
      )
        return say("creditAllocationAction", {}, undefined, "economy");
      return;
    }
    const describeSource = (gain: PublicCreditGainWindow) => {
      const card = name(gain.sourceDefinitionId);
      if (gain.sourceDefinitionId !== undefined && !card?.trim())
        throw Error("chronicle_credit_gain_source_unbound");
      const fort = gain.serverId ?? gain.serverLabel;
      const source = [card, fort ? chronicleServerLabel(fort, t) : undefined]
        .filter(Boolean)
        .join(" · ");
      return { source, sourceKnown: source ? "yes" : "no" };
    };
    const primary = resolved ?? opened;
    const gainSourceId = primary?.sourceDefinitionId;
    const gainTitle = name(gainSourceId);
    let opening: string | undefined;
    if (opened) {
      const target = name(INVESTMENT_FIRM_ID);
      if (!target?.trim()) throw Error("chronicle_credit_gain_target_unbound");
      opening = detail(
        action === "play_operation" && opened.sourceDefinitionId !== undefined
          ? "creditGainChoicePlayed"
          : "creditGainChoiceOpened",
        {
          subject:
            p.actor === "corp" && opened.reason !== "unsuccessful_run"
              ? subject
              : t("side.corp"),
          ...describeSource(opened),
          target,
          amount: opened.requestedCredits,
        },
      );
    }
    const destination =
      resolved &&
      name(
        resolved.redirectedCredits === 0
          ? INVESTMENT_FIRM_ID
          : resolved.targetDefinitionId,
      );
    if (resolved && !destination?.trim())
      throw Error("chronicle_credit_gain_target_unbound");
    const completion = resolved
      ? detail(
          resolved.redirectedCredits > 0
            ? "creditGainRedirected"
            : "creditGainKept",
          {
            subject: p.actor === "corp" ? subject : t("side.corp"),
            ...describeSource(resolved),
            pool: resolved.poolCredits,
            redirected: resolved.redirectedCredits,
            hosted: resolved.hostedCredits,
            ...(destination ? { target: destination } : {}),
          },
        )
      : undefined;
    if (!opening && !completion)
      throw Error("chronicle_credit_gain_window_missing");
    return {
      visibility: "public",
      groupLabel: t("group.economy"),
      title: [
        opened && hidden === "draw_discard"
          ? say("corpDiscardGainPending", { count: known(n("movedCount")) })
              .title
          : undefined,
        completion,
        resolved?.interceptedCredits
          ? detail("creditGainIntercepted", {
              amount: resolved.interceptedCredits,
            })
          : undefined,
        opening,
      ]
        .filter(Boolean)
        .join(" · "),
      category: "economy",
      replaceCardContext: true,
      ...(action === "jack_out" || action === "score_agenda"
        ? { includeActionTitle: true as const }
        : {}),
      chips: gainTitle ? [gainTitle] : [],
      ...(gainSourceId && gainTitle
        ? { cardDefinitionId: gainSourceId, cardTitle: gainTitle }
        : {}),
    };
  }
}

export function diceChoiceDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, ability, n, s, b, known, say, detail, roll } = facts;
  if (
    ability === "random_dice_loop" ||
    s("v1921RunnerEventAbility") === "random_dice_loop"
  ) {
    const rolls = s("randomDiceLoopRolls") ?? "";
    const remaining = n(
      "randomDiceLoopRemainingDice",
      "randomDiceLoopQueuedAfterRolls",
    );
    const complete = b("randomDiceLoopComplete");
    return say(
      action === "resolve_choice" ? "diceChoice" : "dicePlayed",
      {
        roll: known(roll),
        amount: known(n("randomDiceSplitGainedCredits")),
        aside: known(n("randomDiceSplitSetAsideDice")),
      },
      [
        rolls ? detail("diceRolls", { rolls }) : "",
        complete === true
          ? detail("diceComplete")
          : remaining !== undefined
            ? detail("diceRemaining", { amount: remaining })
            : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
  }
}

export function secretSpendDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, b, known, say, detail } = facts;
  if (b("secretSpendRevealed") === true) {
    return say(
      "secretSpend",
      {
        corp: known(n("secretSpendCorp")),
        runner: known(n("secretSpendRunner")),
        outcome: detail(
          b("tooManyDoorsEndRun") === true ? "runEnded" : "runContinues",
        ),
      },
      n("corpCreditsAfter") !== undefined &&
        n("runnerCreditsAfter") !== undefined
        ? detail("creditsAfter", {
            corp: n("corpCreditsAfter")!,
            runner: n("runnerCreditsAfter")!,
          })
        : undefined,
      "run",
    );
  }
}

export function cardSaleDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, b, known, say } = facts;
  if (b("smithsPawnshopTriggered") !== undefined) {
    return say(
      b("smithsPawnshopTriggered") ? "pawnshopUsed" : "pawnshopDeclined",
      { amount: known(n("creditsGained", "gainedCredits")) },
      undefined,
      b("smithsPawnshopTriggered") ? "economy" : "card",
    );
  }
}

export function dieProbeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { ability, known, say, roll } = facts;
  if (ability === "deterministic_die_probe")
    return say("dieProbe", { roll: known(roll) });
}

export function creditReserveDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, known, say } = facts;
  if (s("resourceAbility") === "broker_load_credits")
    return say(
      "brokerLoad",
      {
        amount: known(n("addedCounterAmount")),
        remaining: known(n("remainingCounters")),
      },
      undefined,
      "economy",
    );
  if (
    s("resourceAbility") === "broker_take_credits" ||
    s("resourceAbility") === "short_term_contract_take_credits"
  )
    return say(
      "brokerTake",
      {
        amount: known(n("gainedCredits")),
        remaining: known(n("remainingCounters")),
      },
      undefined,
      "economy",
    );
}

export function accessPaymentDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, action, n, d, b, name, source, known, say } = facts;
  if (
    action === "access_card" &&
    ((b("ambushPaymentChoiceOpened") === true &&
      n("ambushPaymentAmount") !== undefined) ||
      b("ambushPaymentAvailable") === false)
  ) {
    const accessSourceId = d(
      "ambushDefinitionId",
      "accessEffectSourceDefinitionId",
    );
    if (!accessSourceId || n("ambushPaymentAmount") === undefined)
      throw Error("chronicle_access_payment_binding_missing");
    return say(
      b("ambushPaymentAvailable") === false
        ? "ambushPaymentUnavailable"
        : b("ambushPaymentScaled") === true
          ? "ambushDamagePackagesOffered"
          : "ambushPaymentOffered",
      {
        source: name(accessSourceId) ?? source,
        corp: t("side.corp"),
        amount: n("ambushPaymentAmount")!,
      },
      undefined,
      "run",
    );
  }
  if (
    action === "resolve_choice" &&
    (d("ambushDefinitionId", "accessEffectSourceDefinitionId") ||
      n("ambushPaidCost") !== undefined)
  )
    return say(
      b("ambushPaymentDeclined") === true
        ? "ambushDeclined"
        : n("ambushPaidDamage") !== undefined
          ? "ambushDamagePackagesPaid"
          : "ambushPaid",
      {
        source:
          name(d("ambushDefinitionId", "accessEffectSourceDefinitionId")) ??
          source,
        amount: known(n("ambushPaidCost")),
        damage: known(n("ambushPaidDamage")),
      },
      undefined,
      "run",
    );
}

export function rolledCreditGainDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, ability, n, s, known, say } = facts;
  if (action === "play_event" && ability === "three_dice_gain_credits")
    return say(
      "findersKeepers",
      {
        rolls: s("randomDiceLoopRolls") ?? "",
        amount: known(n("gainedCredits")),
      },
      undefined,
      "economy",
    );
}
