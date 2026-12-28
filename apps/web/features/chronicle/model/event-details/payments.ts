import { accessPaymentDecision } from "../access-payment";
import { actionWithOutcomes } from "../wording";
import type { ChronicleReceipt, PublicCreditGainWindow } from "@netgrid/shared";
import { INVESTMENT_FIRM_ID } from "../card-ids";
import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { publicCardTitle } from "../../../cards/public-card-presentation";
import { chronicleServerLabel } from "../chronicle-public-location";
import { withdrawalQuestion } from "../chronicle-turn-start-order";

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
          title: actionWithOutcomes(facts.t, rez.title!, consequences),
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

/** Same-event receipts keep their published order. A slot supplies text only
 * from its own public facts. The first payout retains its own card context. */
export function creditDecisionDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  const { event, subject, t, p, action, name, say, detail } = facts;
  const gain = p.creditGainReplacement;
  const withdrawal = p.hostedCreditWithdrawal;
  if (!gain && !withdrawal && !event.creditGainState) return;

  const titles = new Map<ChronicleReceipt["kind"], string>();
  let fields: ChronicleDetail = { category: "card", visibility: "public" };
  if (withdrawal) {
    const { resolved } = withdrawal;
    if (resolved) {
      const source = publicCardTitle(resolved.sourceDefinitionId, facts.context.cardPresentationsById);
      if (!source) throw Error("chronicle_withdrawal_source_missing");
      titles.set("withdrawalResolved", detail("hostedWithdrawalResolved", {
        source, amount: resolved.amount, stored: resolved.storedCredits, pool: resolved.poolCredits,
      }));
    }
    if (p.nextTurnSide !== "corp") {
      const question = withdrawalQuestion(event, t, facts.context.cardPresentationsById);
      if (question) titles.set("withdrawalOpened", question.title);
    }
  }
  const creditAction = action === "gain_credit" || action === "gain_credits" || action === "corp_gain_credit";
  if (event.creditGainState === "invalid" && (creditAction || action === "resolve_choice")) {
    titles.set("creditGainResolved", t("panel.receiptInvalid"));
    if (!withdrawal) fields = { category: "system", visibility: "system", chips: [], replaceCardContext: true };
  } else if (event.creditGainState === "settled" && creditAction) {
    titles.set("creditGainOpened", say("creditAllocationAction", {}, undefined, "economy").title);
    fields.category = "economy";
  }
  if (gain) {
    const { opened, resolved } = gain;
    if (!opened && !resolved) throw Error("chronicle_credit_gain_window_missing");
    const describeSource = (receipt: PublicCreditGainWindow) => {
      const card = name(receipt.sourceDefinitionId);
      if (receipt.sourceDefinitionId !== undefined && !card?.trim())
        throw Error("chronicle_credit_gain_source_unbound");
      const fort = receipt.serverId ?? receipt.serverLabel;
      const source = [card, fort ? chronicleServerLabel(fort, t) : undefined].filter(Boolean).join(" · ");
      return { source, sourceKnown: source ? "yes" : "no" };
    };
    if (resolved) {
      const target = name(resolved.redirectedCredits === 0 ? INVESTMENT_FIRM_ID : resolved.targetDefinitionId);
      if (!target?.trim()) throw Error("chronicle_credit_gain_target_unbound");
      const receipt = detail(resolved.redirectedCredits > 0 ? "creditGainRedirected" : "creditGainKept", {
        subject: p.actor === "corp" ? subject : t("side.corp"),
        ...describeSource(resolved), target, pool: resolved.poolCredits,
        redirected: resolved.redirectedCredits, hosted: resolved.hostedCredits,
      });
      titles.set("creditGainResolved", resolved.interceptedCredits
        ? receipt + " · " + detail("creditGainIntercepted", { amount: resolved.interceptedCredits })
        : receipt);
    }
    if (opened) {
      const target = name(INVESTMENT_FIRM_ID);
      if (!target?.trim()) throw Error("chronicle_credit_gain_target_unbound");
      const amount = opened.requestedCredits;
      const subjectName = p.actor === "corp" && opened.reason !== "unsuccessful_run" ? subject : t("side.corp");
      const source = describeSource(opened);
      const played = action === "play_operation" && opened.sourceDefinitionId !== undefined &&
        opened.sourceDefinitionId === p.cardDefinitionId;
      const question = event.choiceSummary?.kind === "discard"
        ? detail("discardAllocation", { target, amount })
        : detail("creditGainChoiceOpened", {
            subject: subjectName, ...source, ...(played && { sourceKnown: "no" }), target, amount,
          });
      if (played) fields.operationAllocation = question;
      else titles.set("creditGainOpened", question);
    }
    const id = (resolved ?? opened)!.sourceDefinitionId;
    const card = name(id);
    fields = {
      ...fields,
      visibility: "public", category: "economy", groupLabel: t("group.economy"),
      replaceCardContext: true, chips: card ? [card] : [],
      ...(action === "score_agenda" ? { includeActionTitle: true as const } : {}),
      ...(id && card ? { cardDefinitionId: id, cardTitle: card } : {}),
    };
  }
  if (!titles.size) return fields.operationAllocation ? fields : undefined;
  const order = event.receiptOrder ?? (Array.isArray(p.chronicleParts)
    ? p.chronicleParts.map(part => part?.receipt?.kind) : []);
  const slots = new Set([...order, ...titles.keys()]);
  return { ...fields, title: [...slots].map(kind => titles.get(kind)).filter(Boolean).join(" · ") };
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
        rolls ? detail("diceQueuedRolls", {
          rolls, rolled: known(n("randomDiceLoopRolledDice")),
          queued: known(n("randomDiceLoopQueuedBeforeRolls")),
        }) : "",
        b("randomDiceSplitChoiceOpened") === true ? detail("diceChoiceOpened") : "",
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
  const payment = accessPaymentDecision(facts.p);
  if (payment && "count" in payment)
    return say(payment.kind, {
      source: name(payment.source) ?? source,
      count: payment.count,
      ...(payment.kind === "accessAdvancementPaid" ? { loss: payment.loss } : {}),
    }, undefined, "run");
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
  if (action !== "resolve_choice") return;
  if (payment)
    return say(
      payment.kind === "declined"
        ? "ambushDeclined"
        : n("ambushPaidDamage") !== undefined
          ? "ambushDamagePackagesPaid"
          : "ambushPaid",
      {
        source:
          name(d("ambushDefinitionId", "accessEffectSourceDefinitionId")) ??
          source,
        amount: payment.kind === "declined" ? 0 : payment.amount,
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
