import { subroutinePaymentFunding } from "../run-credit-payment";
import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { chronicleRandomBreakOutcome } from "../chronicle-random-break";

export function encounterAndSubroutineDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { t, p, n, s, d, b, sourceId, name, titles, say, detail } = facts;
  const encounterAgendaCount = n("encounterAgendaSubroutineCount");
  const encounterAgendaDetail = () => {
    const sources = titles("encounterAgendaSourceDefinitionIds");
    const target = name(d("encounterAgendaTargetDefinitionId"));
    if (!target || sources.length !== encounterAgendaCount || !sources.length)
      throw Error("chronicle_scored_encounter_subroutine_binding_missing");
    return t("details.encounterAgendaSubroutines", {
      source: sources.join(", "),
      target,
      amount: sources.length,
    });
  };
  const encounterInstalledCardValue = n("encounterInstalledCardValue");
  if (encounterInstalledCardValue !== undefined) {
    const source = name(d("encounterInstalledCardSourceDefinitionId"));
    const count = n("encounterInstalledCardCount");
    if (!source || count === undefined)
      throw Error("chronicle_encounter_installed_card_snapshot_missing");
    return {
      title:
        t("details.encounterInstalledCardSnapshot", {
          source,
          count,
          value: encounterInstalledCardValue,
        }) +
        (b("secretSpendGuessRunAutoPassedIce") === true
          ? " " + t("details.encounterAutoPassed", { source })
          : "") +
        (encounterAgendaCount !== undefined
          ? " " + encounterAgendaDetail()
          : ""),
      category: "run",
      visibility: "public",
    };
  }
  if (
    encounterAgendaCount !== undefined &&
    b("encounterAugmentationAccepted") === undefined
  )
    return {
      title: encounterAgendaDetail(),
      category: "run",
      visibility: "public",
    };
  if (
    b("encounterAugmentationOpened") === true ||
    b("encounterAugmentationAccepted") !== undefined
  ) {
    if (!d("encounterAugmentationSourceDefinitionId") || !name(sourceId))
      throw Error("chronicle_encounter_augmentation_source_missing");
    if (
      s("encounterAugmentationKind") ===
      "optional_strength_with_encounter_end_counter"
    ) {
      const strength = n("encounterAugmentationStrength");
      const amount = n("encounterAugmentationDelayedCounterAmount");
      if (strength === undefined || amount === undefined)
        throw Error("chronicle_encounter_strength_result_missing");
      const result = say(
        b("encounterAugmentationOpened") === true
          ? "encounterStrengthOpened"
          : b("encounterAugmentationAccepted") === true
            ? "encounterStrengthAccepted"
            : "encounterStrengthDeclined",
        { strength, amount },
        undefined,
        "run",
      );
      if (encounterAgendaCount !== undefined)
        result.title += " " + encounterAgendaDetail();
      return result;
    }
    if (b("encounterAugmentationOpened") === true)
      return say("encounterAugmentationOpened", {}, undefined, "run");
    if (
      n("encounterAugmentationCounterAmount") === undefined ||
      n("encounterAugmentationCounterTotal") === undefined
    )
      throw Error("chronicle_encounter_augmentation_result_missing");
    const result = say(
      b("encounterAugmentationAccepted") === true
        ? "encounterAugmentationAccepted"
        : "encounterAugmentationDeclined",
      {
        amount: n("encounterAugmentationCounterAmount")!,
        total: n("encounterAugmentationCounterTotal")!,
      },
      undefined,
      "run",
    );
    if (encounterAgendaCount !== undefined)
      result.title += " " + encounterAgendaDetail();
    return result;
  }
  if (b("subroutineModeChoiceOpened") === true) {
    if (!sourceId || n("subroutineIndex") === undefined)
      throw new Error("chronicle_subroutine_mode_binding_missing");
    return say(
      "subroutineModeChoiceOpened",
      { number: n("subroutineIndex")! + 1 },
      undefined,
      "run",
    );
  }
  if (s("subroutineModeSelected") !== undefined) {
    if (!sourceId || n("subroutineIndex") === undefined)
      throw new Error("chronicle_subroutine_mode_binding_missing");
    let outcome: string;
    const requiredPayment = n("subroutinePaymentRequired");
    const effect = (p.resolvedEffects ?? []).find(
      (effect) =>
        effect.kind === "resolve_subroutine" &&
        effect.visibility === "public" &&
        effect.sourceDefinitionId === sourceId &&
        effect.subroutineIndex === n("subroutineIndex"),
    );
    if (
      b("traceStarted") === true &&
      n("effectiveTraceLimit", "traceLimit") !== undefined
    )
      outcome = detail("modeTraceStarted", {
        strength: n("effectiveTraceLimit", "traceLimit")!,
      });
    else if (requiredPayment !== undefined)
      outcome = detail("modePaymentRequired", { amount: requiredPayment });
    else if (
      effect?.subroutineType === "runner_lose_credits" &&
      typeof effect.amount === "number"
    )
      outcome = detail("modeCreditsLost", { amount: effect.amount });
    else if (
      effect?.subroutineType === "runner_lose_actions" &&
      typeof effect.amount === "number"
    )
      outcome = detail("modeActionsLost", { amount: effect.amount });
    else if (
      effect?.subroutineType === "end_the_run" &&
      effect.endedRun === true
    )
      outcome = detail("modeRunEnded");
    else throw new Error("chronicle_subroutine_mode_result_missing");
    return say(
      b("enteredMaintenance") === true
        ? "subroutineOverloadChosen"
        : "subroutineNormalChosen",
      { outcome },
      undefined,
      "run",
    );
  }
  if (n("payOrEndRunSubroutinePayment") !== undefined) {
    if (!sourceId || b("endedRun") === undefined)
      throw new Error("chronicle_subroutine_payment_result_missing");
    const paymentSource = d("sourceDefinitionId"), index = n("subroutineIndex");
    const paymentSourceTitle = name(paymentSource);
    if (!paymentSource || !paymentSourceTitle || index === undefined)
      throw Error("chronicle_subroutine_payment_result_missing");
    const result = say(
      b("endedRun") === true ? "modePaymentDeclined" : "modePaymentPaid",
      { amount: n("payOrEndRunSubroutinePayment")!,
        source: `${paymentSourceTitle} (${t("effect.numberedSubroutineChip",{number:index+1})})` },
      undefined,
      "run",
    );
    if (b("endedRun") === false)
      result.title += subroutinePaymentFunding(facts.event,paymentSource,index,name,t,facts.context.runPayments);
    return { ...result, cardDefinitionId:paymentSource, cardTitle:paymentSourceTitle,
      chips:[paymentSourceTitle] };
  }
}

export function iceStrengthChangeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, say } = facts;
  const strengthChange = n("iceStrengthBonusApplied");
  if (strengthChange !== undefined)
    return say(
      strengthChange > 0
        ? "activatedIceStrengthRaised"
        : "activatedIceStrengthLowered",
      { amount: Math.abs(strengthChange) },
      undefined,
      "run",
    );
}

export function breakerOutcomeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    t,
    p,
    action,
    ability,
    n,
    s,
    d,
    b,
    name,
    target,
    say,
    detail,
  } = facts;
  if (action === "break_subroutine" && b("breakerEndsRunAfterBreak") === true)
    return say(
      "breakEndsRun",
      {
        ice: name(d("targetIceDefinitionId")) ?? s("targetIceTitle") ?? target,
      },
      detail("iceNotPassed"),
      "run",
    );
  if (
    ability === "boost_icebreaker_for_run" &&
    n("strengthBonusApplied") !== undefined
  ) {
    const mode = s("strengthBoostMode");
    const duration = s("strengthBoostDuration");
    const amount = n("strengthBonusApplied");
    const roll = n("strengthBoostDieRoll");
    const source = name(d("sourceCardDefinitionId"));
    const target = name(d("targetCardDefinitionId"));
    if (
      !source ||
      !target ||
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      !["safe", "die"].includes(mode ?? "") ||
      !["current_run", "current_encounter"].includes(duration ?? "") ||
      (mode === "die" &&
        (roll === undefined ||
          !Number.isSafeInteger(roll) ||
          roll < 1 ||
          roll > 6))
    )
      throw Error("chronicle_strength_support_result_invalid");
    return say(
      mode === "die" ? "strengthSupportDie" : "strengthSupportSafe",
      {
        source,
        target,
        amount,
        roll: roll ?? "",
        duration: detail(
          duration === "current_run"
            ? "strengthSupportRun"
            : "strengthSupportEncounter",
        ),
      },
      b("selfTrashed") ? detail("sourceTrashed", { source }) : undefined,
      "run",
    );
  }
  const randomBreak =
    action === "break_subroutine" ? chronicleRandomBreakOutcome(p) : undefined;
  if (randomBreak) {
    const result = say(
      randomBreak.success ? "randomBreakSuccess" : "randomBreakFailure",
      {
        roll: randomBreak.roll,
        number: randomBreak.subroutineIndex + 1,
        ice:
          name(d("targetIceDefinitionId")) ??
          s("targetIceTitle") ??
          t("card.unknown"),
      },
      randomBreak.success
        ? undefined
        : detail("randomBreakTrashed", { count: randomBreak.cardsTrashed }),
      "run",
    );
    return {
      ...result,
      title: randomBreak.success
        ? result.title
        : `${result.title} ${detail("randomBreakDamage", { amount: randomBreak.damageAmount })}`,
      importance: randomBreak.success ? "normal" : "critical",
    };
  }
}
