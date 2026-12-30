import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleItem } from "../types";
import { type ChronicleDetail } from "../detail-types";
import { chronicleServerLabel } from "../chronicle-public-location";
import {
  advancementPlacementDetails,
  isAdvancementPlacementEffect,
  isPaidPlacement,
  reportedAdvancementEffect,
} from "../chronicle-advancement-placement";
import { revealedCardTitles } from "../detail-payload";

function basicAdvanceDiscount(
  facts: EventDetailContext,
): (ChronicleDetail & Pick<ChronicleItem, "title">) | undefined {
  const { action, n, titles, say } = facts;
  if (
    (action === "advance_card" ||
      facts.event.choiceSummary?.kind === "normalAdvance") &&
    (n("basicAdvanceDiscount") ?? 0) > 0
  ) {
    const sources = titles("basicAdvanceDiscountSourceDefinitionIds");
    if (!sources.length || n("basicAdvanceCreditCost") === undefined)
      throw Error("chronicle_basic_advance_discount_missing");
    const result = say(
      "basicAdvanceDiscount",
      {
        sources: sources.join(", "),
        credits: n("basicAdvanceCreditCost")!,
        discount: n("basicAdvanceDiscount")!,
      },
      undefined,
      "agenda",
    );
    return result;
  }
}

export function standaloneAdvanceDiscountDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const result = basicAdvanceDiscount(facts);
  if (
    !facts.d("normalAdvanceOpenedSourceDefinitionId") &&
    facts.p.normalAdvanceOutcomes === undefined
  )
    return result;
}

export function advancementChoiceOpenedDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, n, b, sourceId, source, say, detail } = facts;
  if (
    action === "activated_card_ability" &&
    b("advancementCounterChoiceOpened") === true
  ) {
    if (!sourceId || n("advancementCounterAmount") === undefined)
      throw Error("chronicle_advancement_choice_missing");
    return say(
      "advancementChoiceOpened",
      {
        amount: n("advancementCounterAmount")!,
        overload:
          b("advancementSourceOverloaded") === true
            ? detail("advancementSourceOverloaded", { source })
            : "",
      },
      undefined,
      "agenda",
    );
  }
}

export function normalAdvanceDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { context, subject, t, p, action, n, s, d, name, titles } = facts;
  if (
    d("normalAdvanceOpenedSourceDefinitionId") ||
    p.normalAdvanceOutcomes !== undefined
  ) {
    const basicAdvanceDiscountDetail = basicAdvanceDiscount(facts);
    const openedId = d("normalAdvanceOpenedSourceDefinitionId");
    const summary = facts.event.choiceSummary;
    const deferred = summary?.kind === "normalAdvance";
    const steps = deferred ? [...summary.earlier, p] : [p];
    let resultId: number | undefined;
    const targetServer = s("normalAdvanceServerId");
    const position = n("normalAdvanceRootPosition");
    if (!targetServer || position === undefined)
      throw Error("chronicle_normal_advance_target_missing");
    const target = t("details.normalAdvanceTarget", {
      card:
        name(d("normalAdvanceTargetDefinitionId")) ??
        t("details.advancementHiddenTarget"),
      server: chronicleServerLabel(targetServer, t),
      position,
    });
    const parts: string[] = [];
    const compact = deferred || (action === "advance_card" && !openedId);
    let basicCost = 0;
    let bonusAmount = 0;
    let bonusCost = 0;
    const paidSources = new Set<string>();
    const declinedSources = new Set<string>();
    if (action === "advance_card" || deferred) {
      const cost = n("basicAdvanceCreditCost");
      if (cost === undefined || !Number.isSafeInteger(cost) || cost < 0)
        throw Error("chronicle_normal_advance_basic_cost_missing");
      basicCost = cost;
      if (!compact)
        parts.push(
          basicAdvanceDiscountDetail
            ? basicAdvanceDiscountDetail.title
            : t("details.normalAdvanceBasic", {
                subject,
                target,
                cost,
              }),
        );
    }
    for (const step of steps) {
      const placementIds = new Set<number>();
      if (
        step.normalAdvanceOutcomes !== undefined &&
        !Array.isArray(step.normalAdvanceOutcomes)
      )
        throw Error("chronicle_normal_advance_outcomes_invalid");
      const outcomes: readonly unknown[] = step.normalAdvanceOutcomes ?? [];
      for (const outcome of outcomes) {
        if (
          !outcome ||
          typeof outcome !== "object" ||
          !("sourceDefinitionId" in outcome) ||
          typeof outcome.sourceDefinitionId !== "number" ||
          !("status" in outcome) ||
          !["paid", "declined"].includes(String(outcome.status)) ||
          !("paidCredits" in outcome) ||
          typeof outcome.paidCredits !== "number"
        )
          throw Error("chronicle_normal_advance_result_missing");
        resultId ??= outcome.sourceDefinitionId;
        const source = name(outcome.sourceDefinitionId),
          cost = outcome.paidCredits,
          status = outcome.status;
        const effects = step.resolvedEffects?.filter(effect => isPaidPlacement(effect, outcome));
        const placements = advancementPlacementDetails(
          effects,
          context.cardPresentationsById,
          t,
        );
        if (status === "paid" && placements.length !== 1)
          throw Error("chronicle_normal_advance_placement_missing");
        if (
          !source ||
          !Number.isSafeInteger(cost) ||
          cost < 0 ||
          !["paid", "declined"].includes(String(status))
        )
          throw Error("chronicle_normal_advance_result_missing");
        if (compact) {
          if (status === "paid") {
            const effect = effects!.find(isAdvancementPlacementEffect)!;
            const mutation = effect.counterMutation!;
            const scope = mutation.scope;
            if (
              placementIds.has(effect.effectId) ||
              scope.kind !== "installed_corp_card" ||
              scope.serverId !== targetServer ||
              scope.positionKey !== `root:${position - 1}`
            )
              throw Error("chronicle_normal_advance_placement_target_invalid");
            placementIds.add(effect.effectId);
            bonusAmount += mutation.amount;
            bonusCost += cost;
            paidSources.add(source);
          } else declinedSources.add(source);
        } else
          parts.push(
            t(
              status === "paid"
                ? "details.normalAdvancePaid"
                : "details.normalAdvanceDeclined",
              { source, target, placements: placements.join("; "), cost },
            ),
          );
      }
    }
    if (compact) {
      parts.push(
        t("details.normalAdvanceSummary", {
          subject,
          target,
          amount: 1 + bonusAmount,
          cost: basicCost + bonusCost,
          bonus: bonusAmount,
          sources: [...paidSources].join(", "),
        }),
      );
      if (declinedSources.size)
        parts.push(
          t("details.normalAdvanceSummaryDeclined", {
            sources: [...declinedSources].join(", "),
          }),
        );
      if (basicAdvanceDiscountDetail)
        parts.push(
          t("details.normalAdvanceSummaryDiscount", {
            sources: titles("basicAdvanceDiscountSourceDefinitionIds").join(
              ", ",
            ),
            discount: n("basicAdvanceDiscount")!,
          }),
        );
    }
    if (openedId) {
      const source = name(openedId),
        amount = n("normalAdvanceOfferedAmount"),
        cost = n("normalAdvanceCreditCost");
      if (!source || amount === undefined || cost === undefined)
        throw Error("chronicle_normal_advance_offer_missing");
      parts.push(
        t("details.normalAdvanceOpened", { source, target, amount, cost }),
      );
    }
    const id = resultId ?? openedId!;
    return {
      title: parts.join(" "),
      category: "agenda",
      visibility: "public",
      cardDefinitionId: id,
      cardTitle: name(id)!,
      chips: [name(id)!, target],
    };
  }
}

export function agendaRevealIncomeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, hidden, n, known, name, say, detail } = facts;
  const revealed = facts.ability === "scored_subtype_reveal"
    ? n("revealedCount")
    : undefined;
  const activated = facts.action === "gain_credit" &&
    facts.ability === "scored_agenda_credit_until_install_or_rez";
  if (activated || revealed !== undefined) {
    const amount = n("gainedCredits");
    // The allocation window has its own receipt. Keep the public reveal
    // visible even after the allocation question has been grouped away.
    const gain = amount === undefined
      ? undefined
      : say("mergedGain", { amount }, undefined, "economy");
    if (revealed === undefined) return gain;
    const shown = say("revealedCount", { count: revealed }, undefined, "agenda");
    return { ...shown, title: [gain ? gain.title : facts.source, shown.title].join(" · ") };
  }
  if (
    hidden === "corp_hq_agenda_reveal" ||
    hidden === "v1917_corporate_negotiating_center_hq_agenda_reveal"
  ) {
    const cards = revealedCardTitles(p.publicRevealDefinitionIds, p.publicRevealTitles, name).join(", ");
    return say(
      "agendaReveal",
      { count: known(n("revealedCount")), amount: known(n("gainedCredits")) },
      cards ? detail("revealed", { cards }) : undefined,
      "agenda",
    );
  }
  if (hidden === "scored_agenda_hq_agenda_shuffle_credits") {
    const cards = revealedCardTitles(p.publicRevealDefinitionIds, p.publicRevealTitles, name).join(", ");
    return say(
      "downsizing",
      {
        count: known(n("shownCount")),
        moved: known(n("shuffledIntoRndCount")),
        amount: known(n("gainedCredits")),
        points: known(n("combinedAgendaPoints")),
      },
      cards ? detail("revealed", { cards }) : undefined,
      "agenda",
    );
  }
  if (
    hidden === "superior_net_barriers_reveal_walls" ||
    hidden === "encryption_breakthrough_reveal_code_gates"
  )
    return say(
      "iceRevealIncome",
      {
        count: known(n("revealedCount")),
        rezzed: known(n("rezzedMatchingIceCount")),
        counted: known(n("countedMatchingIceCount")),
        amount: known(n("gainedCredits")),
      },
      undefined,
      "agenda",
    );
}

export function agendaAccessOutcomeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, b, source, known, say, detail } = facts;
  if (
    s("agendaAccessReplacement") === "install_as_runner_program" &&
    b("installedAsRunnerProgram") === true
  ) {
    const memory = n("installedRunnerProgramMemoryCost");
    if (memory === undefined || !Number.isSafeInteger(memory) || memory < 0)
      throw Error("chronicle_agenda_program_memory_binding_invalid");
    return say("agendaInstalledAsProgram", { memory }, undefined, "card");
  }
  if (b("scoredSourceAsAgenda") === true)
    return say(
      "sourceScoredAsAgenda",
      { amount: known(n("scoredAgendaPointValue")) },
      undefined,
      "agenda",
    );
  if (b("delayedAgendaAccessScoreScheduled") !== true) return;
  const description = detail("agendaStealDelayedDescription");
  if (s("agendaAccessReplacement") === "declined_install_as_runner_program")
    return say("agendaProgramDeclinedDelayed", {}, description, "agenda");
  const effect = facts.name(facts.d("delayedAgendaAccessSourceDefinitionId"));
  if (!effect) throw Error("chronicle_delayed_agenda_source_unbound");
  return say("agendaStealDelayed", { card: source, effect }, description, "agenda");
}

export function advancementPlacementDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { context, t, p, ability, n, s, b, known, titles, say, detail } = facts;
  if (b("advancementCounterChoiceOpened") === true)
    return say(
      "advancementDistributionOpened",
      {
        amount: known(n("advancementCounterAmount")),
      },
      undefined,
      "agenda",
    );
  const overload = facts.action === "resolve_choice" && b("corpStartOverloadAdvancePaid") === true;
  if (overload || b("advancementCounterChoiceResolved") === true) {
    const effects = p.resolvedEffects?.filter(effect => reportedAdvancementEffect(p, effect));
    const placements = advancementPlacementDetails(effects, context.cardPresentationsById, t);
    if (overload) {
      const forgo = effects?.filter(effect => effect.kind === "lose_actions");
      const credits = n("paidCredits");
      if (
        !facts.sourceId ||
        placements.length !== 1 ||
        forgo?.length !== 1 ||
        credits === undefined ||
        !Number.isSafeInteger(credits) ||
        credits < 0
      )
        throw Error("chronicle_corp_start_overload_result_invalid");
      return say(
        "corpStartAdvancementOverload",
        { placements: placements[0]!, credits },
        undefined,
        "agenda",
      );
    }
    if (!placements.length) {
      if (n("addedAdvancementCounters") !== 0)
        throw Error("chronicle_advancement_result_missing");
      return say("advancementDistributionDeclined", {}, undefined, "agenda");
    }
    return say(
      facts.event.choiceSummary?.kind === "overload"
        ? "advancementOverloadCompleted"
        : "advancementDistributionCompleted",
      { placements: placements.join("; ") },
      undefined,
      "agenda",
    );
  }
  if (
    ability === "add_advancement_counters" &&
    n("targetCount") === 1 &&
    s("advancementTargetServerIds")
  )
    return say(
      "advancementSingleTarget",
      {
        amount: known(n("addedAdvancementCounters")),
        forts: s("advancementTargetServerIds")!
          .split(",")
          .map((id) => chronicleServerLabel(id, t))
          .join(", "),
      },
      undefined,
      "agenda",
    );
  if (ability === "add_advancement_counters")
    return say(
      "advancementDistributed",
      {
        amount: known(n("addedAdvancementCounters")),
        count: known(n("targetCount")),
        cards: titles("targetCardDefinitionIds").join(", "),
        hidden:
          n("hiddenTargetCount") ??
          Math.max(
            0,
            (n("targetCount") ?? 0) - titles("targetCardDefinitionIds").length,
          ),
      },
      s("advancementTargetServerIds")
        ?.split(",")
        .map((id) =>
          detail("selectedServer", { server: chronicleServerLabel(id, t) }),
        )
        .join(" "),
      "agenda",
    );
}


export function scoredTitleDifficultyDetail(
  { action, b, d, n, name, titles, say }: EventDetailContext,
): ChronicleDetail | undefined {
  const prior = b("sameTitleScorePreviouslyScored");
  if (action !== "score_agenda" || prior === undefined) return;
  const sources = titles("sameTitleScoreDifficultySourceDefinitionIds");
  const amount = n("sameTitleScoreDifficultyIncrease");
  const requirement = n("sameTitleScoreActualRequirement");
  const agenda = name(d("cardDefinitionId"));
  if (!sources.length || !agenda || amount === undefined || requirement === undefined)
    throw Error("chronicle_same_title_score_difficulty_receipt_invalid");
  return say(
    prior ? "scoreWithPreviouslyScoredTitleDifficulty" : "scoreStartsSameTitleDifficulty",
    { agenda, sources: sources.join(", "), amount, requirement },
    undefined,
    "agenda",
  );
}
