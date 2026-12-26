import { leavePlayPayment } from "./leave-play-payment";
import { chronicleOrderedProgramHostOutcome } from "./ordered-program-host-outcome";
import { encounterRdExchangeChronicleText } from "./encounter-rd-exchange-receipt";
import { fortTrashProtectionChronicleText } from "./fort-trash-protection-receipt";
import { fortLastIceLoopChronicleText } from "./fort-last-ice-loop-receipt";
import { cyberPsychosisChronicleText } from "./cyber-psychosis-receipt";
import { centralPileShuntChronicleText } from "./central-pile-shunt-receipt";
import { localInstallDieChronicleText } from "./local-install-die-receipt";
import { resourceControlChronicleText } from "./resource-control-receipt";
import { murphyChronicleText } from "./murphy-receipt";
import { softwareMarkerChronicleText } from "./software-marker-receipt";
import { ripCounterSinkChronicleText } from "./rip-counter-sink-receipt";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import { chronicleServerLabel } from "./chronicle-public-location";
import { semanticChronicleSubject } from "./wording";
import {
  type PublicGameEvent,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../../cards/public-card-presentation";
import {
  type ChronicleItem,
  type ChronicleTranslate,
  type ChronicleViewer,
} from "./types";
import {
  firstDefinitionId,
  firstString,
  firstNumber,
  boolean,
} from "./detail-payload";
import { chronicleCounterMutationResult, counterTitle } from "./counter-detail";

export function chronicleEffectDetail(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  base: ChronicleItem,
  side: ChronicleViewer,
  t: ChronicleTranslate,
  catalog?: PublicCardPresentationsById,
  runGroupServerId?: string | null,
): Partial<ChronicleItem> | undefined {
  if (
    base.visibility === "public" &&
    ["restricted_run_hardware_cost", "restricted_run_nontrace_damage_started", "runner_own_departure_damage"].includes(effect.reason ?? "")
  ) {
    const source = publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
    if (!source) throw Error("chronicle_hardware_run_or_departure_source_missing");
    if (effect.reason === "restricted_run_hardware_cost") {
      const hardware = publicCardTitle(effect.targetCardDefinitionId, catalog) ?? effect.cardTitle;
      if (!hardware || effect.amount !== 1) throw Error("chronicle_hardware_run_cost_missing");
      return { title: t("details.hardwareTrashRunBanked", { source, hardware }), category: "run" };
    }
    if (effect.reason === "restricted_run_nontrace_damage_started") {
      if (!effect.serverId) throw Error("chronicle_hardware_run_fort_missing");
      return {
        title: t("details.hardwareTrashRunStarted", { source, server: chronicleServerLabel(effect.serverId, t) }),
        category: "run",
      };
    }
    if (!effect.damageType || typeof effect.amount !== "number" || !Number.isSafeInteger(effect.amount) || effect.amount < 0)
      throw Error("chronicle_runner_departure_damage_amount_missing");
    const damage = t(`damageType.${effect.damageType}`);
    return {
      title: effect.amount === 0
        ? t("details.runnerDepartureDamagePrevented", { source, damage })
        : t("details.runnerDepartureDamageResolved", { source, damage, amount: effect.amount }),
      category: "danger",
    };
  }
  const orderedProgram = chronicleOrderedProgramHostOutcome(effect, t, catalog);
  if (orderedProgram) return { title: orderedProgram, category: "card" };
  const software = softwareMarkerChronicleText(effect, catalog, t);
  if (software) return { title: software, category: "card" };
  const rdExchange = encounterRdExchangeChronicleText(effect, catalog, t);
  if (rdExchange) return { title: rdExchange, category: "run" };
  const fortTrashProtection = fortTrashProtectionChronicleText(effect, catalog, t);
  if (fortTrashProtection) return { title: fortTrashProtection, category: "run" };
  const fortLastIceLoop = fortLastIceLoopChronicleText(effect, catalog, t, runGroupServerId);
  if (fortLastIceLoop) return { title: fortLastIceLoop, category: "run" };
  const cyberPsychosis = cyberPsychosisChronicleText(effect, catalog, t);
  if (cyberPsychosis) return { title: cyberPsychosis, category: "run" };
  const centralPileShunt = centralPileShuntChronicleText(effect, catalog, t);
  if (centralPileShunt) return { title: centralPileShunt, category: "run" };
  const localInstallDie = localInstallDieChronicleText(effect, catalog, t);
  if (localInstallDie) return { title: localInstallDie, category: "card" };
  const resourceControl = resourceControlChronicleText(effect, catalog, t);
  if (resourceControl) return { title: resourceControl, category: "card" };
  const murphy = murphyChronicleText(effect, catalog, t);
  if (murphy) return { title: murphy, category: "card" };
  const ripSink = ripCounterSinkChronicleText(effect, catalog, t);
  if (ripSink) return { title: ripSink, category: "card" };
  if (
    base.visibility === "public" &&
    effect.kind === "gain_credits" &&
    (effect.reason === "run_crew_ap_encounter" ||
      effect.reason === "run_crew_ambush_access")
  ) {
    const source =
      publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
    const count = effect.crewResourceCount;
    const amount = effect.amount;
    if (
      !source ||
      count === undefined ||
      !Number.isSafeInteger(count) ||
      count <= 0 ||
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw Error("chronicle_run_crew_payout_receipt_invalid");
    return {
      title: t(
        effect.reason === "run_crew_ap_encounter"
          ? "details.runCrewApEncounterPayout"
          : "details.runCrewAmbushAccessPayout",
        { source, count, amount },
      ),
      category: "economy",
      chips: [source],
    };
  }
  if (
    base.visibility === "public" &&
    effect.kind === "counter_change" &&
    effect.counterType === "ldl"
  ) {
    const source =
      publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
    const added = effect.addedCounterAmount;
    const remaining = effect.remainingCounters;
    if (added === undefined || remaining === undefined || !source)
      throw Error("chronicle_ldl_run_counter_receipt_invalid");
    return {
      title: t("details.ldlCounterFromRun", { source, added, remaining }),
      category: "economy",
      chips: [source],
    };
  }
  if (
    base.visibility === "public" &&
    effect.kind === "counter_change" &&
    effect.counterType === "quality"
  ) {
    const source =
      publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
    const added = effect.addedCounterAmount;
    const remaining = effect.remainingCounters;
    if (added === undefined || remaining === undefined || !source)
      throw Error("chronicle_quality_counter_supply_receipt_invalid");
    return {
      title: t(
        effect.reason === "start_of_turn"
          ? "details.qualityCounterRefilled"
          : "details.qualityCounterPlaced",
        { source, added, remaining },
      ),
      category: "economy",
      chips: [source],
    };
  }
  if (
    effect.kind === "lose_credits" &&
    effect.reason === "corp_operation_surcharge"
  ) {
    return {
      title: t("details.corpOperationSurcharge", {
        source:
          publicCardTitle(effect.sourceDefinitionId, catalog) ??
          t("card.unknown"),
        amount: effect.amount ?? 0,
      }),
    };
  }
  if (
    effect.kind === "counter_change" &&
    (effect.reason === "rip_access_no_targets" ||
      effect.reason === "rip_access_choice_opened")
  ) {
    const source =
      publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
    return {
      title: t(
        effect.reason === "rip_access_choice_opened"
          ? "details.ripAccessChooseTarget"
          : "details.ripAccessNoTargets",
        {
          source: source ?? t("card.unknown"),
          amount: effect.amount || 1,
        },
      ),
    };
  }
  if (effect.kind === "damage_pending" && effect.reason === "run_start_marker_order")
    return { title: t("details.runStartMarkerOrder"), category: "run" };
  if (effect.kind === "damage_pending" && effect.reason === "pdca_marker_choice") {
    const source = publicCardTitle(effect.sourceDefinitionId, catalog);
    const marker = publicCardTitle(effect.markerSourceDefinitionId, catalog);
    if (!source || !marker || !effect.amount || !effect.damageType)
      throw Error("chronicle_pdca_marker_binding_missing");
    return {
      title: t("details.pdcaMarkerChoice", {
        source, marker, amount: effect.amount, damage: t(`damageType.${effect.damageType}`),
      }),
      category: "danger",
    };
  }
  // Scored agenda reactions are public even when the triggering tag source is private.
  if (
    (effect.kind === "damage" || effect.kind === "damage_pending") &&
    (effect.reason === "first_runner_tag_damage" ||
      effect.reason === "first_runner_tag_damage_replaced" ||
      effect.reason === "first_runner_tag_damage_pending")
  ) {
    const source = publicCardTitle(effect.sourceDefinitionId, catalog);
    if (!source || effect.amount === undefined || !effect.damageType)
      throw Error("chronicle_tag_damage_binding_missing");
    return {
      title: t(
        effect.reason === "first_runner_tag_damage_pending"
          ? "details.tagDamagePending"
          : effect.reason === "first_runner_tag_damage_replaced"
            ? "details.tagDamageReplaced"
            : effect.amount === 0
              ? "details.tagDamagePrevented"
              : "details.tagDamageResolved",
        {
          source,
          amount: effect.amount,
          damage: t(`damageType.${effect.damageType}`),
        },
      ),
      category: "danger",
      ...(effect.cardsTrashed !== undefined
        ? {
            description: t("details.damageCardsTrashed", {
              count: effect.cardsTrashed,
            }),
          }
        : {}),
    };
  }
  // Only these public access consequences cross a hidden-information barrier.
  const access = effect.reason === "access_effect";
  const ambush = firstDefinitionId(event.publicPayload, [
    "ambushDefinitionId",
    "accessEffectSourceDefinitionId",
  ]);
  const sourceDefinitionId = firstDefinitionId(
    effect as Record<string, unknown>,
    ["sourceDefinitionId"],
  );
  // The detail formatter may retain an already public source, or expose an
  // access consequence bound to the explicit public ambush receipt. Its
  // reason alone does not authorize another hidden source.
  const publicAccess =
    effect.visibility === "hidden_info_barrier" &&
    (base.visibility === "public" ||
      (sourceDefinitionId !== undefined && sourceDefinitionId === ambush)) &&
    ((access &&
      ["damage", "trash_card", "counter_change"].includes(effect.kind)) ||
      (effect.kind === "counter_change" && ambush !== undefined));
  if (base.visibility === "redacted" && !publicAccess) {
    const amount = firstNumber(effect as Record<string, unknown>, ["amount"]);
    if (effect.kind === "draw_cards" && amount !== undefined)
      return {
        title: t("details.hiddenDraw", {
          amount,
          subject: effect.side ? t(`side.${effect.side}`) : t("actor.game"),
        }),
        category: "hidden",
      };
    if (effect.kind === "damage" && amount !== undefined)
      return {
        title: t("details.hiddenDamage", {
          amount,
          subject: effect.side ? t(`side.${effect.side}`) : t("actor.game"),
        }),
        category: "danger",
      };
    if (effect.kind === "trash_card")
      return {
        title: t(
          effect.redactedKind === "region_replacement"
            ? "details.hiddenRegionReplaced"
            : "details.hiddenTrash",
        ),
        category: "hidden",
      };
    return undefined;
  }
  const p = effect as Record<string, unknown>;
  const d = (...keys: string[]) => firstDefinitionId(p, keys);
  const n = (...keys: string[]) => firstNumber(p, keys);
  const s = (...keys: string[]) => firstString(p, keys);
  const known = (v: number | undefined) => v ?? t("details.unknown");
  const sourceId = d("sourceDefinitionId") ?? ambush;
  const source =
    publicCardTitle(sourceId, catalog) ?? s("sourceTitle") ?? t("card.unknown");
  const subject = t(
    base.actor === side
      ? "actor.you"
      : base.actor === "corp"
        ? "actor.corp"
        : "actor.runner",
  );
  const amount = known(n("amount"));
  const say = (
    key: string,
    values: Record<string, string | number> = {},
    category = base.category,
  ): Partial<ChronicleItem> => ({
    title: t(`details.${key}`, { source, subject, amount, ...values }),
    category,
    groupLabel: t(
      category === "run"
        ? "group.run"
        : category === "turn"
          ? "group.turn"
          : category === "economy"
            ? "group.economy"
            : "group.card",
      {
        server: s("serverLabel") ?? t("server.newRemote"),
        number: "",
        side: base.actor ? t(`side.${base.actor}`) : "",
      },
    ),
    ...(publicAccess
      ? {
          visibility: "public",
          cardTitle: source,
          ...(sourceId ? { cardDefinitionId: sourceId } : {}),
        }
      : {}),
  });
  if (
    effect.kind === "counter_change" &&
    (effect.reason === "ice_stealth_source_loss" ||
      effect.reason === "breaker_stealth_source_drain")
  ) {
    const target = publicCardTitle(d("cardDefinitionId"), catalog);
    const mutation = effect.counterMutation;
    if (!sourceId || !target || !mutation || mutation.operation !== "remove")
      throw Error("chronicle_stealth_source_loss_unbound");
    return say(
      "stealthSourceCreditLoss",
      { target, amount: mutation.amount, remaining: mutation.after },
      "run",
    );
  }
  if (
    effect.kind === "resolve_subroutine" &&
    effect.subroutineType === "runner_lose_stealth_credits_from_each_source"
  ) {
    const amount = n("amount");
    if (
      !sourceId ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw Error("chronicle_stealth_loss_total_unbound");
    return say(
      amount === 0 ? "stealthSourceLossNone" : "stealthSourceLossTotal",
      { amount },
      "run",
    );
  }
  if (
    effect.kind === "resolve_subroutine" &&
    effect.reason === "rip_run_jack_out_cost"
  ) {
    const amount = n("amount");
    if (
      !sourceId ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw Error("chronicle_rip_jack_out_cost_unbound");
    return say("ripRunJackOutCost", { amount }, "run");
  }
  if (effect.kind === "look_top_stack_take_matching") {
    if (!sourceId || !Number.isSafeInteger(n("amount")) || n("amount")! < 0)
      throw Error("chronicle_automatic_stack_inspection_binding_missing");
    return say("stackInspectionOpened", { count: n("amount")! }, "card");
  }
  if (
    effect.kind === "counter_change" &&
    effect.reason === "installed_breaker_counter_choice"
  ) {
    if (!sourceId || !Number.isSafeInteger(n("amount")) || n("amount")! <= 0)
      throw Error("chronicle_breaker_counter_choice_binding_missing");
    return say(
      effect.counterType === "rip"
        ? "breakerRipCounterChoice"
        : "breakerCounterChoice",
      {},
      "run",
    );
  }
  if (
    effect.kind === "counter_change" &&
    effect.reason === "installed_breaker_counter_result"
  ) {
    const target = publicCardTitle(d("cardDefinitionId"), catalog);
    const mutation = effect.counterMutation;
    if (
      !sourceId ||
      !target ||
      !mutation ||
      (mutation.counterType !== "breaker_strength_penalty" &&
        mutation.counterType !== "rip") ||
      mutation.operation !== "add"
    )
      throw Error("chronicle_breaker_counter_result_binding_missing");
    return say(
      mutation.counterType === "rip"
        ? "breakerRipCounterResult"
        : "breakerCounterResult",
      { target, amount: mutation.amount, total: mutation.after },
      "run",
    );
  }
  if (
    effect.kind === "resolve_subroutine" &&
    effect.subroutineType ===
      "add_icebreaker_counter_if_runner_icebreaker_counter"
  ) {
    if (!sourceId || n("amount") !== 0)
      throw Error("chronicle_breaker_rip_counter_empty_result_missing");
    return say("breakerRipCounterNotPlaced", {}, "run");
  }
  if (
    effect.kind === "resolve_subroutine" &&
    effect.subroutineType === "add_icebreaker_strength_penalty"
  ) {
    if (!sourceId || n("amount") !== 0)
      throw Error("chronicle_breaker_counter_empty_result_missing");
    return say("breakerCounterNoTarget", {}, "run");
  }
  if (
    effect.kind === "counter_change" &&
    effect.reason === "encounter_strength_expired"
  ) {
    const target = publicCardTitle(d("cardDefinitionId"), catalog);
    const mutation = effect.counterMutation;
    const strength = n("amount");
    if (
      !sourceId ||
      !target ||
      !mutation ||
      mutation.counterType !== "strain" ||
      mutation.operation !== "add" ||
      strength === undefined
    )
      throw Error("chronicle_encounter_strength_expiry_binding_missing");
    return say(
      "encounterStrengthEnded",
      {
        target,
        strength,
        amount: mutation.amount,
        total: mutation.after,
      },
      "run",
    );
  }
  const ep = event.publicPayload;
  if (effect.kind === "draw_cards" && ep.printedSubroutineDrawDeclined === true)
    return say("subroutineDrawDeclined", {}, "run");
  const en = (...keys: string[]) => firstNumber(ep, keys);
  if (
    publicAccess &&
    base.visibility === "redacted" &&
    effect.kind === "damage"
  )
    return {
      ...say(
        "accessDamage",
        { damage: t(`damageType.${s("damageType") ?? "unknown"}`) },
        "danger",
      ),
      importance: "critical",
      ...(n("cardsTrashed") !== undefined
        ? {
            description: t("details.damageCardsTrashed", {
              count: n("cardsTrashed")!,
            }),
          }
        : {}),
    };
  if (effect.kind === "trash_card" && n("paidCredits") !== undefined) {
    const price = n("paidCredits")!;
    const card =
      publicCardTitle(d("cardDefinitionId"), catalog) ?? s("cardTitle");
    if (!sourceId || !card || !Number.isSafeInteger(price) || price < 0)
      throw Error("chronicle_installed_card_cost_binding_missing");
    if (effect.side === "runner" && !effect.serverId)
      return say(
        "installedRunnerResourceSacrificePaid",
        { card, amount: price },
        "card",
      );
    if (!effect.serverId)
      throw Error("chronicle_installed_card_cost_binding_missing");
    return say(
      "installedCardSacrificePaid",
      { card, amount: price, server: chronicleServerLabel(effect.serverId, t) },
      "card",
    );
  }
  if (access && effect.kind === "trash_card")
    return say(
      "accessTrash",
      {
        count: known(en("trashedCount") ?? n("amount")),
        counters: known(en("advancementCounterCount", "targetTrashCount")),
        cards: (ep.trashedCardDefinitionIds
          ? cardDefinitionIdsFromCsv(ep.trashedCardDefinitionIds)
          : [d("cardDefinitionId")]
        )
          .map((id) => publicCardTitle(id, catalog))
          .filter(Boolean)
          .join(", "),
      },
      "run",
    );
  if (effect.kind === "negotiated_exchange") {
    const source =
      publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
    const amount = effect.amount;
    if (!source || amount === undefined)
      throw Error("negotiation_event_unbound");
    if (effect.negotiationUnit === "scored_point") {
      if (effect.negotiationStage === "offered")
        return say("negotiationScoredOffered", { amount }, "card");
      if (effect.negotiationStage === "declined")
        return say("negotiationScoredDeclined", {}, "card");
      const corp = effect.negotiationPayeeAgendaPointsAfter;
      const runner = effect.negotiationPayerAgendaPointsAfter;
      const count = effect.negotiationFacedownTrashCount;
      if (
        effect.negotiationStage !== "accepted" ||
        corp === undefined ||
        runner === undefined ||
        count === undefined
      )
        throw Error("negotiation_scored_result_unbound");
      return say(
        "negotiationScoredAccepted",
        { amount, count, corp, runner },
        "card",
      );
    }
    if (effect.negotiationUnit === "publicity") {
      if (effect.negotiationStage === "offered")
        return say("negotiationPublicityOffered", { amount }, "card");
      if (effect.negotiationStage === "declined")
        return say("negotiationPublicityDeclined", {}, "card");
      if (effect.negotiationStage === "unavailable")
        return say("negotiationPublicityUnavailable", {}, "card");
      const corp = effect.negotiationPayerCreditsAfter;
      const runner = effect.negotiationPayeeCreditsAfter;
      const publicity = effect.corpBadPublicityAfter;
      if (
        effect.negotiationStage !== "accepted" ||
        corp === undefined ||
        runner === undefined ||
        publicity === undefined ||
        effect.negotiationRemovedBadPublicity !== 1
      )
        throw Error("negotiation_publicity_result_unbound");
      return say(
        "negotiationPublicityAccepted",
        { amount, publicity, corp, runner },
        "card",
      );
    }
    if (effect.negotiationUnit === "virus") {
      const count = effect.negotiationTargetCount ?? 0;
      if (effect.negotiationStage === "offered")
        return say("negotiationVirusOffered", { count, amount }, "card");
      if (effect.negotiationStage === "declined")
        return say("negotiationVirusDeclined", {}, "card");
      const corp = effect.negotiationPayerCreditsAfter;
      const runner = effect.negotiationPayeeCreditsAfter;
      if (
        effect.negotiationStage !== "accepted" ||
        corp === undefined ||
        runner === undefined ||
        effect.negotiationRemovedCounterCount !== count
      )
        throw Error("negotiation_virus_result_unbound");
      return say(
        "negotiationVirusAccepted",
        { count, amount, corp, runner },
        "card",
      );
    }
    if (effect.negotiationUnit === "exposure") {
      const count = effect.negotiationTargetCount ?? 0;
      if (effect.negotiationStage === "offered")
        return say("negotiationExposureOffered", { count, amount }, "card");
      if (effect.negotiationStage === "declined")
        return say("negotiationExposureDeclined", {}, "card");
      const cards = effect.negotiationExposedDefinitionIds?.map((id) =>
        publicCardTitle(id, catalog),
      );
      const gained = effect.negotiationCreditsGained;
      const base = effect.negotiationBaseCredits;
      const credits = effect.negotiationCreditsAfter;
      if (
        effect.negotiationStage !== "accepted" ||
        !cards ||
        cards.some((card) => !card) ||
        gained === undefined ||
        base === undefined ||
        credits === undefined
      )
        throw Error("negotiation_exposure_result_unbound");
      return cards.length
        ? say(
            "negotiationExposureAccepted",
            { cards: cards.join(", "), base, gained, credits },
            "card",
          )
        : say("negotiationExposureAcceptedNone", {}, "card");
    }
    if (effect.negotiationUnit === "agenda_point") {
      const count = effect.negotiationTargetCount ?? 0;
      if (effect.negotiationStage === "offered")
        return say("negotiationAgendaOffered", { count }, "card");
      if (effect.negotiationStage === "declined")
        return say("negotiationAgendaDeclined", {}, "card");
      if (effect.negotiationStage === "unavailable")
        return say("negotiationAgendaUnavailable", {}, "card");
      const ids = effect.negotiationExposedDefinitionIds;
      const corp = effect.negotiationPayerAgendaPointsAfter;
      const runner = effect.negotiationPayeeAgendaPointsAfter;
      const cards = ids?.map((id) => publicCardTitle(id, catalog));
      if (
        effect.negotiationStage !== "accepted" ||
        corp === undefined ||
        runner === undefined ||
        !cards ||
        cards.length !== count ||
        cards.some((card) => !card)
      )
        throw Error("negotiation_agenda_result_unbound");
      return cards.length
        ? say(
            "negotiationAgendaAcceptedWithCards",
            { corp, runner, cards: cards.join(", ") },
            "card",
          )
        : say("negotiationAgendaAccepted", { corp, runner }, "card");
    }
    if (effect.negotiationStage === "offered")
      return say("negotiationOffered", { amount }, "card");
    if (effect.negotiationStage === "declined")
      return say("negotiationDeclined", { amount }, "card");
    if (effect.negotiationStage === "unavailable")
      return say("negotiationUnavailable", {}, "card");
    const target = publicCardTitle(effect.targetCardDefinitionId, catalog);
    if (
      effect.negotiationStage !== "accepted" ||
      !target ||
      effect.negotiationPayerCreditsAfter === undefined ||
      effect.negotiationPayeeCreditsAfter === undefined
    )
      throw Error("negotiation_result_unbound");
    return say(
      "negotiationAccepted",
      {
        amount,
        card: target,
        payerCredits: effect.negotiationPayerCreditsAfter,
        payeeCredits: effect.negotiationPayeeCreditsAfter,
      },
      "card",
    );
  }
  if (effect.kind === "matched_hand_discard")
    return say(
      effect.reason === "corp_discarded"
        ? "matchedCorpDiscardDone"
        : effect.reason === "runner_discarded"
          ? "matchedRunnerDiscardDone"
          : "matchedHandDiscardDeclined",
      {
        count: known(n("amount")),
        matched: known(n("requiredMatchingDiscard")),
      },
      "card",
    );
  if (effect.kind === "runner_run_ice_rez_lock")
    return say(
      "runnerRunIceRezLock",
      {
        server: s("serverLabel") ?? s("serverId") ?? t("card.unknown"),
        position: known(n("icePosition")),
        paid: known(n("paidCredits")),
      },
      "run",
    );
  if (effect.kind === "prevent_ice_subroutine")
    return say(
      "preventIceSubroutine",
      {
        target: publicCardTitle(d("targetCardDefinitionId"), catalog) ?? t("card.unknown"),
        position: known((n("subroutineIndex") ?? -1) + 1),
        paid: known(n("paidCredits")),
      },
      "run",
    );
  if (effect.kind === "runner_strength_bound_ice_trash")
    return say(
      "runnerStrengthBoundIceTrash",
      {
        target:
          publicCardTitle(d("cardDefinitionId"), catalog) ?? t("card.unknown"),
        cost:
          publicCardTitle(d("paidCardDefinitionId"), catalog) ??
          t("card.unknown"),
        strength: known(n("amount")),
        paid: known(n("paidCredits")),
      },
      "run",
    );
  if (effect.kind === "runner_breaker_stealth_drain")
    return say(
      "runnerBreakerStealthDrain",
      {
        target:
          publicCardTitle(d("cardDefinitionId"), catalog) ?? t("card.unknown"),
        amount: known(n("amount")),
      },
      "run",
    );
  if (effect.kind === "runner_strength_bound_bypass" &&
      (effect.reason === "rifle_die_pass" || effect.reason === "rifle_die_backfire" ||
        effect.reason === "rifle_strength_boost"))
    return say(
      effect.reason === "rifle_die_pass" ? "riflePass"
        : effect.reason === "rifle_die_backfire" ? "rifleBackfire" : "rifleBoost",
      {
        target: publicCardTitle(d("cardDefinitionId"), catalog) ?? t("card.unknown"),
        die: known(n("dieRoll")),
        amount: known(n("amount")),
        paid: known(n("paidCredits")),
      },
      "run",
    );
  if (effect.kind === "runner_strength_bound_bypass")
    return say(
      effect.reason === "stealth_ice_pass"
        ? "runnerStealthPassedIce"
        : "runnerStealthBoostedForPass",
      {
        target:
          publicCardTitle(d("cardDefinitionId"), catalog) ?? t("card.unknown"),
        amount: known(n("amount")),
        paid: known(n("paidCredits")),
      },
      "run",
    );
  if (effect.kind === "fort_trash_damage")
    return say(
      effect.reason === "offered" ? "fortTrashDamageOffered" :
        effect.reason === "paid" ? "fortTrashDamagePaid" : "fortTrashDamageDeclined",
      { amount: known(n("amount")), credits: known(n("paidCredits")) },
      "run",
    );
  if (effect.kind === "corp_root_departure")
    return say(
      effect.reason === "overwrite"
        ? "corpRootDepartureDraw"
        : effect.reason === "discard_offered"
          ? "corpRootDepartureDiscardOffered"
          : "corpRootDepartureDiscardDone",
      {
        markers: known(effect.advancementCounterCount),
        amount: known(n("amount")),
      },
      "run",
    );
  if (effect.kind === "run_unbroken_subroutine_damage")
    return say(
      effect.reason === "damage_window_opened"
        ? "unbrokenRoutineDamageOffered"
        : "unbrokenRoutineDamageApplied",
      {
        target:
          publicCardTitle(d("cardDefinitionId"), catalog) ?? t("card.unknown"),
        number: known(
          n("subroutineIndex") === undefined
            ? undefined
            : n("subroutineIndex")! + 1,
        ),
        amount: known(n("amount")),
        trashed: known(n("cardsTrashed")),
      },
      "danger",
    );
  if (effect.kind === "ice_strength_copy" && effect.reason === "profile_copy_offered")
    return say("encounterProfileCopyOffered", {}, "run");
  if (effect.kind === "ice_strength_copy" && effect.reason === "profile_copy_declined")
    return say("encounterProfileCopyDeclined", {}, "run");
  if (effect.kind === "ice_strength_copy" && effect.reason === "profile_copy_resolved")
    return say("encounterProfileCopied", {
      target: publicCardTitle(d("cardDefinitionId"), catalog) ?? t("card.unknown"),
      paid: known(n("paidCredits")),
    }, "run");
  if (effect.kind === "ice_strength_copy" && effect.reason === "copy_offered")
    return say("encounterStrengthCopyOffered", {}, "run");
  if (effect.kind === "ice_strength_copy" && effect.reason === "copy_declined")
    return say("encounterStrengthCopyDeclined", {}, "run");
  if (effect.kind === "ice_strength_copy")
    return say(
      "encounterStrengthCopied",
      {
        target: publicCardTitle(d("cardDefinitionId"), catalog) ?? "",
        paid: known(n("paidCredits")),
      },
      "run",
    );
  if (
    effect.kind === "lose_credits" &&
    effect.reason === "damage_prevention_surcharge_paid"
  )
    return say(
      "paidPreventionSurcharge",
      { total: known(n("paidCredits")) },
      "danger",
    );
  if (effect.kind === "gain_credits" && effect.reason === "agenda_not_stolen")
    return say("agendaNotStolenCredits", {}, "economy");
  if (
    (effect.kind === "gain_credits" || effect.kind === "take_hosted_credits") &&
    effect.reason === "start_of_turn" &&
    effect.serverId
  ) {
    if (!sourceId || !s("serverLabel") || n("amount") === undefined)
      throw Error("chronicle_fort_turn_income_binding_missing");
    const income = say(
      "fortTurnIncome",
      { server: s("serverLabel")! },
      "economy",
    );
    const remaining = n("remainingCounters");
    if (effect.kind === "take_hosted_credits" && remaining !== undefined)
      income.description = t("details.hostedRemaining", { amount: remaining });
    return income;
  }
  const outcome = s("randomEffectOutcome");
  if (effect.reason === "start_of_turn" && outcome) {
    const damageType = outcome.endsWith("_damage")
      ? outcome.slice(0, -7)
      : undefined;
    if (outcome === "no_effect")
      return say("randomNoEffect", { roll: known(n("v1921DieRoll")) }, "card");
    if (outcome === "permanent_action")
      return {
        ...say(
          "randomPermanentAction",
          { roll: known(n("v1921DieRoll")) },
          "turn",
        ),
        description: t("details.permanentActionDescription", { source }),
        importance: "important",
      };
    if (damageType === "net" || damageType === "meat" || damageType === "core")
      return {
        ...say(
          "randomDamage",
          {
            roll: known(n("v1921DieRoll")),
            damage: t(`damageType.${damageType}`),
          },
          "danger",
        ),
        ...(p.damageCannotBePrevented === true
          ? { description: t("details.damageUnpreventable", { source }) }
          : {}),
        importance: "critical",
      };
  }
  if (effect.kind === "gain_actions" && s("restrictedActionFamily"))
    return say(
      "forcedAction",
      {
        roll: known(n("dieRoll")),
        action: t(`details.forced_${s("restrictedActionFamily")}`, {
          server: s("serverLabel", "serverId") ?? t("server.newRemote"),
        }),
      },
      "turn",
    );
  if (effect.kind === "draw_cards" && d("sourceDefinitionId") === 276)
    return {
      ...say("skivviss"),
      description: t("details.skivvissCounters", { amount }),
    };
  if (
    effect.kind === "rez_card" ||
    effect.kind === "score_agenda" ||
    effect.kind === "steal_agenda"
  ) {
    const card =
      publicCardTitle(d("cardDefinitionId"), catalog) ??
      s("cardTitle") ??
      t("card.unknown");
    if (effect.kind === "rez_card") {
      if (n("paidCredits") !== undefined) {
        if (!s("serverId")) throw Error("automatic_rez_fort_missing");
        return say("automaticRezPaid", {
          source: card,
          amount: n("paidCredits")!,
          server: chronicleServerLabel(s("serverId")!, t),
        });
      }
      return say("automaticRez", { source: card });
    }
    return {
      ...say(
        effect.kind === "score_agenda" ? "automaticScore" : "automaticSteal",
        { card },
        "agenda",
      ),
      importance: "critical",
    };
  }
  if (effect.kind === "add_hosted_credits") {
    if (effect.reason === "central_run_credit_bank_filled") return undefined;
    return say("hostedAdded", {}, "economy");
  }
  if (
    effect.kind === "take_hosted_credits" &&
    n("remainingCounters") !== undefined
  )
    return {
      description: t("details.hostedRemaining", {
        amount: n("remainingCounters")!,
      }),
    };
  if (
    effect.visibility === "public" &&
    effect.kind === "trash_source_when_empty" &&
    effect.reason === "empty_credit_reserve"
  ) {
    const source = publicCardTitle(effect.sourceDefinitionId, catalog);
    if (!source) throw Error("chronicle_empty_credit_reserve_source_missing");
    return { title: t("details.hostedWithdrawalEmpty", { source }) };
  }
  if (
    effect.kind === "trash_source_when_empty" ||
    effect.kind === "trash_source"
  )
    return say(
      effect.reason === "run_start"
        ? "sourceTrashedRunStart"
        : effect.reason === "tagged_end_turn_unpreventable_self_trash"
          ? "sourceTrashedTaggedTurnEndUnpreventably"
          : "sourceTrashed",
    );
  if (effect.kind === "pay_credits_or_lose_game") {
    const payment = leavePlayPayment(effect);
    return {
      ...say(
        payment.lost ? "leavePlayLost" : "leavePlayPaid",
        { amount: payment.amount, paid: payment.paid },
        payment.lost ? "danger" : "economy",
      ),
      importance: payment.lost ? "critical" : "important",
    };
  }
  if (
    effect.kind === "counter_change" &&
    effect.reason === "damage_control_virus_counter_removed"
  ) {
    return say(
      "damageControlVirusRemoved",
      {
        source,
        counter: effect.counterType ?? "virus",
        paid: effect.paidCredits ?? 2,
        remaining: effect.remainingCounters ?? 0,
      },
      "turn",
    );
  }
  if (effect.kind === "prevent_runner_ice_trash") {
    const target = publicCardTitle(effect.targetCardDefinitionId, catalog);
    return say(
      target ? "damageControlIceSaved" : "damageControlHiddenIceSaved",
      {
        source,
        ...(target ? { target } : {}),
        amount: effect.amount ?? 4,
      },
      "danger",
    );
  }
  if (effect.kind === "return_installed_hardware_instead_of_trash") {
    const target = publicCardTitle(effect.targetCardDefinitionId, catalog);
    return say(
      target ? "licenseHardwareReturned" : "licenseHiddenHardwareReturned",
      { source, ...(target ? { target } : {}) },
      "economy",
    );
  }
  if (effect.kind === "prohibit_installed_runner_trash") {
    const target = publicCardTitle(effect.targetCardDefinitionId, catalog);
    return say(
      target ? "installedTrashProhibited" : "hiddenInstalledTrashProhibited",
      { source, ...(target ? { target } : {}) },
      "danger",
    );
  }
  if (effect.kind === "corp_hq_install_sequence") {
    return say(
      "corpHqInstallSequence",
      { index: effect.amount ?? 0, credits: effect.paidCredits ?? 0 },
      "economy",
    );
  }
  if (
    effect.kind === "remove_bad_publicity" &&
    effect.reason === "runner_trashed_damage_control"
  ) {
    return say(
      "damageControlPublicityRemoved",
      {
        amount: effect.amount ?? 0,
        remaining: effect.corpBadPublicityAfter ?? 0,
      },
      "danger",
    );
  }
  if (effect.kind === "runner_stack_recall") {
    const stack = effect.amount;
    const installed = effect.runnerRecallInstalledTrashed;
    const survived = effect.runnerRecallInstalledNotTrashed;
    if (
      stack === undefined ||
      installed === undefined ||
      survived === undefined
    )
      throw Error("chronicle_stack_recall_receipt_unbound");
    const target = publicCardTitle(effect.targetCardDefinitionId, catalog);
    if (!target && stack !== 0)
      throw Error("chronicle_stack_recall_target_unbound");
    return target
      ? say(
          "runnerStackRecall",
          { target, stack, installed, survived },
          "danger",
        )
      : say("runnerStackRecallEmpty", {}, "danger");
  }
  if (effect.kind === "prevent_scored_agenda_bonus") {
    const agenda = publicCardTitle(effect.targetCardDefinitionId, catalog);
    if (!agenda || effect.amount !== 6)
      throw Error("chronicle_scored_bonus_receipt_invalid");
    return say(
      "scoredBonusPrevented",
      { source, agenda, amount: effect.amount },
      "agenda",
    );
  }
  if (effect.kind === "gain_actions") return say("actionsGained", {}, "turn");
  if (effect.kind === "lose_actions") return say("actionsLost", {}, "turn");
  if (
    effect.kind === "counter_change" &&
    effect.counterType === "franchise" &&
    [
      "mandatory_draw_skip_funded",
      "mandatory_draw_skipped",
      "mandatory_draw_skip_declined",
    ].includes(effect.reason ?? "")
  ) {
    const balance = n("remainingCounters");
    if (balance === undefined)
      throw Error("chronicle_franchise_counter_balance_missing");
    const wording =
      effect.reason === "mandatory_draw_skip_funded"
        ? "franchiseFunded"
        : effect.reason === "mandatory_draw_skipped"
          ? "franchiseSkipped"
          : "franchiseKept";
    return say(wording, { balance }, "turn");
  }
  if (
    (effect.kind === "remove_bad_publicity" &&
      effect.reason === "corp_trashed_runner_license") ||
    (effect.kind === "add_bad_publicity" &&
      effect.reason === "runner_scored_agenda_license")
  ) {
    if (
      effect.amount === undefined ||
      effect.corpBadPublicityAfter === undefined
    )
      throw Error("agenda_score_license_publicity_result_unbound");
    return say(
      effect.kind === "remove_bad_publicity"
        ? "licensePublicityRemoved"
        : "licensePublicityAdded",
      { amount: effect.amount, total: effect.corpBadPublicityAfter },
      "danger",
    );
  }
  if (effect.kind === "remove_bad_publicity")
    return say("badPublicityCleared", {}, "danger");
  if (effect.kind === "bad_publicity" || effect.kind === "add_bad_publicity")
    return say("badPublicityGained", {}, "danger");
  if (
    effect.kind === "counter_change" &&
    effect.reason === "start_of_turn" &&
    (effect.counterType === "bit" || effect.counterType === "recurring_credit")
  ) {
    const added = n("addedCounterAmount");
    const total = n("remainingCounters");
    if (added === undefined || total === undefined)
      throw Error("chronicle_recurring_credit_result_missing");
    return say("hostedRefilled", { amount: added, total }, "economy");
  }
  if (
    effect.kind === "counter_change" &&
    (effect.counterType === "bit" ||
      effect.counterType === "recurring_credit") &&
    (effect.reason === "run_end" || effect.reason === "icebreaker_payment")
  ) {
    const removed = n("removedCounterAmount");
    const remaining = n("remainingCounters");
    const target =
      publicCardTitle(d("cardDefinitionId"), catalog) ?? s("cardTitle");
    if (
      removed === undefined ||
      removed <= 0 ||
      remaining === undefined ||
      (effect.reason === "icebreaker_payment" && !target)
    )
      throw new Error("chronicle_restricted_credit_result_incomplete");
    return {
      title:
        effect.reason === "run_end"
          ? t("effect.runReserveReturned", { source, amount: removed })
          : t("effect.breakerReserveSpent", {
              source,
              card: target!,
              amount: removed,
              remaining,
            }),
      category: "economy",
    };
  }
  if (
    base.visibility === "public" &&
    effect.kind === "counter_change" &&
    effect.counterType === "jar" &&
    effect.counterMutation &&
    (effect.reason === "run_destination_lock_placed" ||
      effect.reason === "run_destination_lock_released")
  )
    return { description: chronicleCounterMutationResult(effect, catalog, t) };
  if (effect.kind === "counter_change" || effect.kind === "purge_counters") {
    if (effect.counterMutation)
      return say("counterMutationResult", {
        result: chronicleCounterMutationResult(effect, catalog, t),
      });
    const counterType = s("counterType");
    const counter = counterTitle(counterType, t);
    if (
      ["breaker_strength_penalty", "pattel_antibody"].includes(
        counterType ?? "",
      ) &&
      access
    )
      return say(
        "pattelTargets",
        {
          count: known(en("targetCount")),
          cards: cardDefinitionIdsFromCsv(ep.targetCardDefinitionIds)
            .map((id) => publicCardTitle(id, catalog))
            .filter(Boolean)
            .join(", "),
        },
        "run",
      );
    const removed = n("removedCounterAmount");
    const added = n("addedCounterAmount");
    if (effect.counterType === "shell" && removed !== undefined && removed > 0)
      return undefined;
    const target =
      publicCardTitle(d("cardDefinitionId"), catalog) ??
      s("cardTitle") ??
      (counterType?.startsWith("socket_") ? s("serverLabel") : undefined);
    const values = {
      counter,
      changed: known(removed && removed > 0 ? removed : added),
      remaining: known(n("remainingCounters", "amount")),
    };
    if (!target)
      return say(
        effect.kind === "purge_counters" ||
          (removed !== undefined && removed > 0)
          ? "countersRemovedWithoutTarget"
          : added !== undefined && added > 0
            ? "countersAddedWithoutTarget"
            : "countersRefreshedWithoutTarget",
        values,
      );
    return say(
      effect.kind === "purge_counters" || (removed !== undefined && removed > 0)
        ? "countersRemoved"
        : added !== undefined && added > 0
          ? "countersAdded"
          : "countersRefreshed",
      {
        ...values,
        target,
      },
    );
  }
  if (effect.kind === "damage" && n("cardsTrashed") !== undefined)
    return {
      description: t("details.damageCardsTrashed", {
        count: n("cardsTrashed")!,
      }),
    };
  if (effect.kind === "bypass_ice") {
    if (!sourceId || !n("icePosition") || !s("serverId"))
      throw Error("chronicle_ice_bypass_binding_missing");
    return say(
      "innerIceBypassed",
      {
        target:
          publicCardTitle(d("targetCardDefinitionId"), catalog) ??
          t("card.unknown"),
        position: n("icePosition")!,
        server: s("serverLabel") ?? s("serverId")!,
      },
      "run",
    );
  }
  if (effect.kind === "resolve_subroutine") {
    const subtype = s("subroutineType");
    const number =
      n("subroutineIndex") === undefined
        ? t("details.unknown")
        : n("subroutineIndex")! + 1;
    const dieRoll = n("dieRoll");
    const damageType = s("damageType");
    if (
      subtype === "corp_pay_to_end_run" ||
      subtype === "corp_pay_to_redirect_or_jack_out"
    ) {
      const paid = known(
        n("paidCredits") ?? en("paidCredits", "corpPaidRunSubroutinePrice"),
      );
      if (boolean(ep, "randomFortRedirected") === true)
        return say(
          "randomFortRedirected",
          {
            number,
            server:
              firstString(ep, ["selectedServerLabel", "selectedServerId"]) ??
              t("server.newRemote"),
            hasIce: boolean(ep, "randomFortHasIce") === true ? "yes" : "no",
          },
          "run",
        );
      if (boolean(ep, "randomFortRunnerJackOutChosen") === true)
        return say("randomFortJackOut", { number }, "run");
      if (boolean(ep, "randomFortRunnerChoiceOpened") === true)
        return say("randomFortRunnerChoice", { number, paid }, "run");
      if (boolean(ep, "corpPaidRunSubroutineOpened") === true)
        return say("corpPaidRunChoice", { number, paid }, "run");
      if (boolean(ep, "endedRun") === true || effect.endedRun === true)
        return say("corpPaidRunEnd", { number, paid }, "run");
      return say("corpPaidRunDeclined", { number }, "run");
    }
    if (subtype === "deflect_run") {
      const redirected = boolean(ep, "deflectedRun") === true;
      const opened = boolean(ep, "deflectorChoiceOpened") === true;
      // The subroutine affects the Runner. The public choice identifies
      // who decided on the redirect and paid for it.
      if (
        effect.visibility === "public" && ep.classicDeflector === true &&
        (ep.actionType ?? event.type) === "resolve_choice"
      ) {
        const paid = n("paidCredits") ?? en("paidCredits");
        const target = firstString(ep, ["selectedServerId", "selectedServerLabel"]);
        if (ep.actor !== "corp" || paid === undefined ||
            (redirected && !target) || typeof ep.deflectedRun !== "boolean")
          throw Error("chronicle_deflection_decision_unbound");
        const actor = ep.actor;
        const chosen = chronicleServerLabel(target, t);
        const decision = semanticChronicleSubject(
          actor, side, Boolean(ep.aiReasonCode || ep.aiExplanation), t,
        );
        const titleKey = !redirected
          ? "details.redirectRefused"
          : runGroupServerId != null && ep.selectedServerId === runGroupServerId
            ? "details.groupedRedirectDecision"
            : "details.redirectDecision";
        return {
          actor,
          chips: [t(`side.${actor}`)],
          category: "run",
          title: t(titleKey, { source, number, subject: decision, paid, server: chosen }),
          ...(redirected ? {
            groupLabel: t("group.run", { server: chosen }),
            description: t(ep.redirectedToRezzedIce === true
              ? "details.redirectRezzed" : "details.redirectPassed"),
          } : {}),
        };
      }
      return {
        ...say(
          redirected
            ? "redirected"
            : opened
              ? "redirectChoice"
              : "redirectDeclined",
          {
            number,
            server:
              firstString(ep, ["selectedServerLabel", "selectedServerId"]) ??
              t("server.newRemote"),
            paid: known(n("paidCredits") ?? en("paidCredits", "deflectorCost")),
          },
          "run",
        ),
        ...(redirected
          ? {
              description: t(
                boolean(ep, "redirectedToRezzedIce") === true
                  ? "details.redirectRezzed"
                  : "details.redirectPassed",
              ),
            }
          : {}),
      };
    }
    if (subtype === "rewind_run_to_rezzed_ice_by_die")
      return say(
        boolean(ep, "rezzedIceRewindApplied") === true
          ? "rewindApplied"
          : "rewindMiss",
        { roll: known(dieRoll) },
        "run",
      );
    if (
      subtype === "do_damage" &&
      en("preventedAmount") !== undefined &&
      en("finalAmount", "damageAmount") === n("amount")
    )
      return say(
        "subroutinePrevented",
        {
          number,
          original: known(en("originalAmount")),
          prevented: en("preventedAmount")!,
          prevention:
            publicCardTitle(
              firstDefinitionId(ep, ["sourceDefinitionId", "cardDefinitionId"]),
              catalog,
            ) ??
            firstString(ep, ["sourceTitle", "title"]) ??
            t("card.unknown"),
          damage: t(`damageType.${damageType ?? "unknown"}`),
        },
        "danger",
      );
    if (subtype === "gain_credits_and_bypass_inner_ice") {
      if (p.bypassScheduled === false)
        return say("subroutineInnerBypassNoTarget", { number }, "run");
      if (p.bypassScheduled !== true || !n("icePosition") || !s("serverId"))
        throw Error("chronicle_inner_bypass_result_missing");
      return say(
        n("amount") === undefined
          ? "subroutineInnerBypassPending"
          : "subroutineInnerBypass",
        {
          number,
          target:
            publicCardTitle(d("targetCardDefinitionId"), catalog) ??
            t("card.unknown"),
          position: n("icePosition")!,
          server: s("serverLabel") ?? s("serverId")!,
        },
        "run",
      );
    }
    if (subtype === "corp_optional_draw") {
      const amount = en("printedSubroutineDrawAmount");
      if (ep.printedSubroutineDrawChoiceOpened !== true || amount === undefined)
        throw Error("chronicle_printed_draw_opening_missing");
      return {
        title: t("details.subroutineDrawChoiceOpened", { source, amount }),
        category: "run",
        visibility: "public",
      };
    }
    if (subtype === "end_the_run_if_last_passage_resolved")
      return say(
        p.endedRun === true
          ? "subroutineLastPassageEndRun"
          : "subroutineLastPassageNoEndRun",
        { number },
        "run",
      );
    if (subtype === "roll_die_credit_or_optional_draw") {
      const rolled = say(
        n("amount") === undefined
          ? "subroutineDieRoll"
          : "subroutineDieCredits",
        { number, roll: known(dieRoll) },
        "run",
      );
      if (
        ep.printedSubroutineDrawChoiceOpened === true &&
        ep.printedSubroutineDrawSubroutineIndex === effect.subroutineIndex
      ) {
        const amount = en("printedSubroutineDrawAmount");
        if (amount === undefined)
          throw Error("chronicle_printed_draw_amount_missing");
        rolled.title +=
          " " + t("details.subroutineDrawChoiceOpened", { source, amount });
      }
      return rolled;
    }
    if (subtype === "roll_below_runner_icebreaker_counter_to_end_run") {
      const threshold = n("amount");
      if (dieRoll === undefined || threshold === undefined)
        throw Error("chronicle_rip_die_result_unbound");
      return say(
        effect.endedRun === true ? "ripDieRunEnds" : "ripDieRunContinues",
        { number, roll: dieRoll, threshold },
        "run",
      );
    }
    if (subtype === "random_damage")
      return say(
        p.randomDamageApplied === true
          ? "subroutineRandomDamage"
          : "subroutineRandomMiss",
        {
          number,
          roll: known(dieRoll),
          damage:
            damageType === "net" ||
            damageType === "core" ||
            damageType === "meat"
              ? t(`damageType.${damageType}`)
              : t("damageType.unknown"),
        },
        "danger",
      );
    if (subtype === "do_damage")
      return {
        ...say(
          ep.eventModificationWindowOpened === true &&
            ep.imminentEventType === "damage" &&
            ep.damageResolved !== true
            ? "subroutineDamageWindow"
            : effect.endedRun === true
              ? "subroutineDamageEndsRun"
              : "subroutineDamage",
          {
            number,
            damage:
              damageType === "net" ||
              damageType === "core" ||
              damageType === "meat"
                ? t(`damageType.${damageType}`)
                : t("damageType.unknown"),
          },
          "danger",
        ),
        ...(p.preventable === false
          ? { description: t("details.damageUnpreventable", { source }) }
          : {}),
      };
    if (subtype && SUBROUTINE_OUTCOMES.has(subtype))
      return say(
        "subroutineOutcome",
        {
          number,
          outcome: t(`details.subroutine_${subtype}`, {
            amount,
            trace: known(n("traceBase", "traceLimit")),
          }),
        },
        "run",
      );
  }
  return undefined;
}

const SUBROUTINE_OUTCOMES = new Set([
  "corp_gain_credit",
  "runner_lose_credits",
  "runner_lose_actions",
  "give_runner_tag",
  "initiate_trace",
  "set_run_encounter_tax",
  "set_run_break_subroutine_cost_modifier",
  "set_run_rip_break_subroutine_cost_modifier",
  "set_run_unbroken_subroutine_damage",
  "set_run_future_end_the_run_subroutine",
  "set_run_active_ice_program_trash",
  "set_run_future_strength_bonus",
  "set_next_encounter_unless_fully_break_damage",
  "set_next_encounter_lock",
  "set_next_encounter_no_break_subroutines",
  "set_run_jack_out_lock",
  "set_runner_forgo_next_action",
  "set_run_jack_out_additional_cost",
  "set_run_pass_rezzed_ice_program_trash",
  "secret_spend_compare_end_run_unless_corp_spent_at_least_runner",
  "reveal_corp_rd_top",
  "reorder_corp_rd_top2",
]);
