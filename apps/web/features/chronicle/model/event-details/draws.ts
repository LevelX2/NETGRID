import type { EventDetailContext } from "../event-detail-context";
import { drawTaxReceipt } from "./damage-tags";
import { type ChronicleDetail } from "../detail-types";
import { publicCardTitle, requirePublicCardTitle } from "../../../cards/public-card-presentation";
import { cardDefinitionIdsFromCsv } from "../../../cards/card-definition-id";
import { corpDrawPublicProgress, corpDrawReplacement, corpDrawResultEffect } from "../chronicle-corp-draw";
import { firstDamageDrawPresentation } from "../chronicle-first-damage-draw";
import { firstDefinitionId, firstNumber } from "../detail-payload";

export function printedSubroutineDrawOpenedDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { context, t, p } = facts;
  if (p.printedSubroutineDrawChoiceOpened === true) {
    const source = publicCardTitle(
      firstDefinitionId(p, ["sourceDefinitionId"]),
      context.cardPresentationsById,
    );
    const amount = firstNumber(p, ["printedSubroutineDrawAmount"]);
    if (!source || amount === undefined)
      throw Error("chronicle_printed_draw_binding_missing");
    return {
      title: t("details.subroutineDrawChoiceOpened", { source, amount }),
      category: "run",
      visibility: "public",
    };
  }
}

export function printedSubroutineDrawDeclinedDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { context, t, p } = facts;
  if (p.printedSubroutineDrawDeclined === true) {
    const source = publicCardTitle(
      firstDefinitionId(p, ["sourceDefinitionId"]),
      context.cardPresentationsById,
    );
    if (!source) throw Error("chronicle_printed_draw_decline_binding_missing");
    return {
      title: t("details.subroutineDrawDeclined", { source }),
      category: "run",
      visibility: "public",
    };
  }
}

export function firstDamageDrawDecisionDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { context, t, p } = facts;
  if (p.firstDamageDrawDecision === true) {
    const result = firstDamageDrawPresentation(
      p,
      context.cardPresentationsById,
      t,
    ).result;
    if (!result) throw Error("chronicle_first_damage_draw_result_missing");
    return {
      title: result.text,
      category: "card",
      visibility: "public",
      cardDefinitionId: result.id,
      cardTitle: result.source,
      chips: [result.source],
    };
  }
}

function mandatoryDrawDetail({ p, context, subject, t }: EventDetailContext): ChronicleDetail {
  const count = p.corpRdDrawnToHqCount;
  const title = (id: number) => requirePublicCardTitle(id, context.cardPresentationsById);
  if (p.gameEndReason === "corp_deck_empty" && count !== undefined) {
    const ids = cardDefinitionIdsFromCsv(p.corpMandatoryAdditionalSourceDefinitionIds);
    if (p.drawReplacementSourceDefinitionId) ids.push(p.drawReplacementSourceDefinitionId);
    const sources = ids.map(title);
    const result = t("details.mandatoryDeckEmpty", { subject, count });
    return {
      title: sources.length ? result + " " + t("details.mandatoryDrawSources", { sources: sources.join(", ") }) : result,
      importance: "critical",
    };
  }
  if (p.corpRdDrawOrderUnresolved && p.drawReplacementSourceDefinitionId) {
    const source = title(p.drawReplacementSourceDefinitionId);
    const drawn = p.strategicPlanningGroupDrawnCardCount;
    if (drawn !== undefined && drawn > 0)
      return {
        title: t("details.mandatoryDrawPending", { source, count: drawn }),
        cardDefinitionId: p.drawReplacementSourceDefinitionId, cardTitle: source,
      };
  }
  if (p.corpMandatoryDrawCompleted && (p.corpMandatoryCardCount === 0 || p.corpMandatoryCardCount === 1) &&
      count !== undefined && count === p.corpMandatoryTotalBaseDrawCount && count >= p.corpMandatoryCardCount)
    return { title: p.corpMandatoryCardCount === 1
      ? t("event.mandatoryDraw", { subject })
      : t("event.cardsDrawn", { subject, count }) };
  throw Error("chronicle_mandatory_draw_unbound");
}

export function corpDrawProgressDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { subject, t, p, name } = facts;
  if (facts.action === "mandatory_draw" && p.corpMandatoryDraw === true) return mandatoryDrawDetail(facts);
  const drawProgress = corpDrawPublicProgress(p);
  if (drawProgress) {
    const drawSource = name(drawProgress.sourceDefinitionId);
    if (!drawSource) throw Error("chronicle_corp_draw_source_missing");
    return {
      title: t("details.drawAwaitingChoice", {
        subject,
        source: drawSource,
        amount: drawProgress.drawnCount,
      }),
      category: "card",
    };
  }
}

export function corpRdReorderDrawDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, d, b, name, say } = facts;
  if (
    b("corpRdReorderDrawResolved") === true ||
    b("corpRdReorderDrawPending") === true
  ) {
    const id = d("corpRdReorderSourceDefinitionId"),
      title = name(id);
    const pending = b("corpRdReorderDrawPending") === true;
    const count = pending
      ? n("arrangedCount")
      : n("corpRdReorderArrangedCount");
    const drawn = pending ? 0 : n("corpRdReorderDrawnCount");
    if (
      !id ||
      !title ||
      count === undefined ||
      drawn === undefined ||
      ![count, drawn].every((v) => Number.isSafeInteger(v) && v >= 0)
    )
      throw Error("chronicle_rd_reorder_draw_result_unbound");
    const key = pending ? "rdReorderDrawPending"
      : facts.p.strategicPlanningGroupChoiceResolved ? "rdReorderCompleted" : "rdReorderDrawResolved";
    return {
      ...say(key, { source: title, count, drawn }),
      cardDefinitionId: id,
      cardTitle: title,
      chips: [title],
    };
  }
}

export function handDiscardDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { n, s, say, action, detail } = facts;
  if (s("handDiscardStatus")) {
    const count = n("discardCount");
    if (count === undefined || !Number.isSafeInteger(count) || count < 0)
      throw Error("chronicle_hand_discard_result_missing");
    const discard = say(
      s("handDiscardStatus") === "pending"
        ? "handDiscardPending"
        : "handDiscardResolved",
      { count },
    );
    if (
      s("handDiscardStatus") === "resolved" &&
      action === "resolve_choice" &&
      n("gainedCredits")
    )
      discard.title +=
        " " + detail("compactGain", { amount: n("gainedCredits")! }) + ".";
    return discard;
  }
}

function drawBeforeChoice(facts: EventDetailContext, amount: number | undefined) {
  if (amount === undefined || !Number.isSafeInteger(amount) || amount < 0)
    throw Error("chronicle_corp_draw_progress_unbound");
  return amount && !facts.p.strategicPlanningGroupChoiceResolved
    ? facts.detail("compactDraw", { amount }) + ". " : "";
}

export function drawAndInstallDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { subject, t, n, s, d, b, name, titles } = facts;
  const upkeep = s("territoryUpkeepResult");
  if (upkeep) {
    const source = name(d("sourceDefinitionId"));
    const cost = n("territoryUpkeepCreditsPaid");
    if (!source || cost === undefined)
      throw Error("territory_upkeep_chronicle_unbound");
    return facts.say(
      upkeep === "paid" ? "territoryUpkeepPaid" : "territoryUpkeepTrashed",
      { source, cost },
    );
  }
  if (b("salvageResolved")) {
    const source = name(d("sourceDefinitionId"));
    const discard = name(d("salvageDiscardDefinitionId"));
    const price = n("salvageDiscardPrintedPrice");
    const gain = n("salvageRewardCredits");
    const after = n("salvageCreditsAfter");
    if (
      !source ||
      !discard ||
      price === undefined ||
      gain === undefined ||
      after === undefined
    )
      throw Error("chronicle_hardware_salvage_unbound");
    return facts.say("runnerHardwareSalvage", {
      source,
      discard,
      price,
      gain,
      after,
    });
  }
  if (b("coreRepairResolved")) {
    const source = name(d("sourceDefinitionId"));
    const before = n("coreRepairBefore");
    const remaining = n("coreRepairAfter");
    const limit = n("coreRepairHandLimitAfter");
    const cost = n("coreRepairCreditsPaid");
    if (
      !source ||
      before === undefined ||
      remaining === undefined ||
      limit === undefined ||
      cost === undefined ||
      before - remaining !== 1
    )
      throw Error("chronicle_core_damage_repair_unbound");
    return facts.say("runnerCoreDamageRepair", {
      source,
      before,
      remaining,
      limit,
      cost,
    });
  }
  const rootTrash = s("runnerRootTrashResult");
  if (rootTrash) {
    const discard = name(d("runnerRootTrashDiscardDefinitionId"));
    const target = name(d("runnerRootTrashTargetDefinitionId"));
    const price = n("runnerRootTrashDiscardPrice");
    const threshold = n("runnerRootTrashThreshold");
    if (!discard || !target || price === undefined || threshold === undefined)
      throw Error("chronicle_discard_for_root_trash_unbound");
    return facts.say(
      rootTrash === "trashed"
        ? b("runnerDiscardForBlackIce")
          ? "runnerDiscardTrashedBlackIce"
          : "runnerDiscardTrashedRoot"
        : "runnerDiscardDidNotTrashRoot",
      { discard, target, price, threshold },
    );
  }
  const rdDecision = s("runnerRdInspectionDecision");
  if (rdDecision === "shuffled" || rdDecision === "declined") {
    const credits = n("runnerRdShuffleCreditsPaid");
    const deck = n("runnerRdShuffleDeckCount");
    if (credits === undefined || deck === undefined)
      throw Error("chronicle_runner_rd_inspection_shuffle_unbound");
    return facts.say(
      rdDecision === "shuffled"
        ? "runnerPrivateRdShuffled"
        : "runnerPrivateRdShuffleDeclined",
      { credits, deck },
    );
  }
  if (s("hiddenZoneAction") === "runner_start_private_inspection") {
    const count = n("runnerInspectionCount");
    if (count === undefined)
      throw Error("chronicle_runner_private_inspection_count_unbound");
    return facts.say(
      s("runnerInspectionZone") === "stack"
        ? "runnerStartPrivateStackInspection"
        : s("runnerInspectionZone") === "rd"
          ? "runnerStartPrivateRdInspection"
          : "runnerStartPrivateHqInspection",
      { count },
    );
  }
  const returned = d("corpReturnedRunnerResourceDefinitionId");
  if (returned !== undefined) {
    const target = name(returned);
    const amount = n("corpResourceReturnCost");
    if (!target || amount === undefined)
      throw Error("chronicle_runner_resource_return_unbound");
    return facts.say("corpPaidRunnerResourceReturn", { target, amount });
  }
  const disruption = s("runnerPublicZoneResult");
  if (disruption) {
    const target = name(d("runnerPublicZoneTargetDefinitionId"));
    const publicity = n("runnerPublicZoneBadPublicity");
    if (!target || (disruption !== "attempted" && publicity === undefined))
      throw Error("chronicle_runner_zone_disruption_unbound");
    const key =
      disruption === "removed"
        ? "operationPublicZoneRemoved"
        : disruption === "trashed"
          ? "operationPublicZoneTrashed"
          : disruption === "prevented"
            ? "operationPublicZonePrevented"
            : "operationPublicZoneAttempted";
    return facts.say(key, { target, publicity: publicity ?? 0 });
  }
  if (s("hiddenZoneAction") === "trash_rd_for_income") {
    const { say } = facts;
    const count = n("trashedCardsCount");
    const credits = n("operationRdTrashCredits");
    if (count === undefined || credits === undefined)
      throw Error("chronicle_rd_trash_income_unbound");
    return say(
      count > 0 && n("archiveServiceTrashCount") === count
        ? "operationRdTrashIncomeService"
        : "operationRdTrashIncome",
      { count, credits },
    );
  }
  if (s("hiddenZoneAction") === "corp_draw_then_order_hq_on_rd") {
    const { say } = facts;
    const status = s("orderedHqOnRdStatus");
    const count = n("orderedHqOnRdCount");
    const drawn = n("orderedHqOnRdDrawnCount");
    if (count === undefined || (status !== "placed" && drawn === undefined))
      throw Error("chronicle_ordered_hq_on_rd_unbound");
    if (status === "placed") return say("orderedHqOnRdPlaced", { count });
    if (status === "drawing")
      return say("orderedHqOnRdDrawing", { drawn: drawn! });
    if (status === "game_over")
      return say("orderedHqOnRdExhausted", { drawn: drawn! });
    return say("orderedHqOnRdOffered", { count, draw: drawBeforeChoice(facts, drawn) });
  }
  const departures = (facts.event.publicPayload.resolvedEffects ?? []).filter(
    (effect) =>
      effect.kind === "trash_card" &&
      (effect.reason === "another_runner_installation_left_play" ||
        effect.reason === "another_runner_resource_left_play") &&
      effect.visibility === "public",
  );
  if (departures.length) {
    const lines = departures.map((effect) => {
      const source = name(effect.sourceDefinitionId);
      const target = name(effect.cardDefinitionId);
      if (
        !target ||
        (!source && effect.reason !== "another_runner_resource_left_play")
      )
        throw Error("chronicle_runner_departure_trash_unbound");
      return {
        source,
        target,
        line: source
          ? t("details.runnerDepartureTrashedHardware", { source, target })
          : t("details.runnerHiddenResourceDepartureTrash", { target }),
      };
    });
    return {
      title: lines.map((row) => row.line).join(" "),
      category: "card",
      visibility: "public",
      chips: [
        ...new Set(
          lines.flatMap((row) =>
            row.source ? [row.source, row.target] : [row.target],
          ),
        ),
      ],
      ...(departures[0]!.cardDefinitionId !== undefined
        ? { cardDefinitionId: departures[0]!.cardDefinitionId }
        : {}),
      cardTitle: lines[0]!.target,
    };
  }
  if (s("hardwareInstallBundleStatus")) {
    const status = s("hardwareInstallBundleStatus");
    const sourceId = d("hardwareInstallBundleSourceDefinitionId");
    const source = name(sourceId);
    const target = name(d("hardwareInstallBundleTargetDefinitionId"));
    const credits = n("hardwareInstallBundleCredits");
    const remaining = n("hardwareInstallBundleRemaining");
    if (
      sourceId === undefined ||
      !source ||
      remaining === undefined ||
      (status === "installed" && (!target || credits === undefined))
    )
      throw Error("chronicle_hardware_install_bundle_binding_invalid");
    const line =
      status === "installed"
        ? t(
            b("hardwareInstallBundleDiscountUsed")
              ? "details.hardwareInstallBundleDiscounted"
              : "details.hardwareInstallBundleInstalled",
            { source, target: target!, remaining, credits: credits! },
          )
        : t(
            status === "declined" || status === "unavailable"
              ? "details.hardwareInstallBundleStopped"
              : "details.hardwareInstallBundleOffered",
            { source, remaining },
          );
    return {
      title: line,
      category: "card",
      visibility: "public",
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [source, ...(target ? [target] : [])],
    };
  }
  const hardwareDiscount = n("hardwareInstallDiscountAmount");
  if (hardwareDiscount !== undefined) {
    const targetId = d("hardwareInstallDiscountTargetDefinitionId");
    const target = name(targetId);
    const sources = titles("hardwareInstallDiscountSourceDefinitionIds");
    const paid = n("hardwareInstallDiscountPaidCredits");
    if (
      targetId === undefined ||
      !target ||
      sources.length === 0 ||
      paid === undefined
    )
      throw Error("chronicle_hardware_install_discount_unbound");
    return {
      reportedInstallCost: paid,
      title: t("details.hardwareInstallCostDiscount", {
        sources: sources.join(", "),
        target,
        amount: hardwareDiscount,
        credits: paid,
      }),
      category: "card",
      visibility: "public",
      chips: [...sources, target],
      cardTitle: target,
      cardDefinitionId: targetId,
    };
  }
  if (s("drawInstallStatus")) {
    const status = s("drawInstallStatus")!;
    const sourceId = d("drawInstallSourceDefinitionId");
    const source = name(sourceId);
    const amount = n("drawInstallDrawnCount");
    const target = name(d("drawInstallTargetDefinitionId"));
    const credits = n("drawInstallCredits");
    if (
      sourceId === undefined ||
      !source ||
      amount === undefined ||
      ![
        "drawing",
        "offered",
        "unavailable",
        "declined",
        "installing",
        "installed",
      ].includes(status) ||
      (status === "installed" && (!target || credits === undefined))
    )
      throw Error("chronicle_runner_draw_install_binding_missing");
    const parts: string[] = [];
    if (
      b("drawInstallFromSearch") &&
      d("publicRevealDefinitionId") !== undefined
    ) {
      parts.push(
        t("details.searchInstall_found", {
          source,
          target:
            n("movedCardCount")! > 1
              ? titles("publicRevealDefinitionIds").join(", ")
              : name(d("publicRevealDefinitionId"))!,
        }),
      );
    }
    const taxSource = name(d("sourceDefinitionId", "cardDefinitionId"));
    if (s("drawTaxDecision") && !taxSource)
      throw Error("chronicle_draw_install_tax_source_missing");
    const tax = drawTaxReceipt(facts, taxSource);
    if (tax) parts.push(tax.title);
    if (n("rezCostPaid") !== undefined) {
      const rezzed = name(d("sourceDefinitionId", "cardDefinitionId"));
      if (!rezzed) throw Error("chronicle_draw_install_rez_source_missing");
      parts.push(
        t("event.cardRezzed", { subject, card: rezzed }),
        t("details.rezPaid", { amount: n("rezCostPaid")! }),
      );
    }
    if (b("crashEverettChoiceOpened") || s("crashEverettDisposition")) {
      const replacement = name(d("drawReplacementSourceDefinitionId"));
      if (!replacement)
        throw Error("chronicle_draw_install_replacement_missing");
      parts.push(
        t(
          b("crashEverettChoiceOpened")
            ? "details.drawReplacementChoiceOpened"
            : s("crashEverettDisposition") === "trash"
              ? "details.drawReplacementTrashed"
              : "details.drawReplacementReturned",
          { source: replacement },
        ),
      );
    }
    if (
      status === "installed" &&
      n("trashedCount") !== undefined &&
      n("trashedCount")! > 0
    ) {
      const cards = titles("trashedCardDefinitionIds");
      if (cards.length !== n("trashedCount"))
        throw Error("chronicle_draw_install_memory_result_missing");
      parts.push(
        t("details.muTrashed", {
          cards: cards.join(", "),
          count: n("trashedCount")!,
        }),
      );
    }
    parts.push(
      t(
        `details.${b("drawInstallThenRun") ? "installThenRun" : b("drawInstallFromSearch") ? "searchInstall" : "drawInstall"}_${status}`,
        {
          source,
          amount,
          ...(target ? { target } : {}),
          ...(credits === undefined ? {} : { credits }),
        },
      ),
    );
    return {
      ...(tax && { reportedDrawTax: tax.reportedDrawTax }),
      ...(n("rezCostPaid") !== undefined ? { reportedRezPayment: true } : {}),
      ...(status === "installed" && credits !== undefined
        ? { reportedInstallCost: credits }
        : {}),
      title: parts.join(" "),
      category: "card",
      visibility: "public",
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [source, ...(target ? [target] : [])],
    };
  }
}

export function completionDrawDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { subject, t, n, s, d, b, sourceId, name } = facts;
  const completionPrefix =
    d("runnerInstallationDrawOpenedSourceDefinitionId") ||
    s("runnerInstallationDrawStatus")
      ? "runnerInstallation"
      : "normalMaintenance";
  if (
    (completionPrefix === "normalMaintenance" ||
      b("runnerInstallationDrawDecision") === true) &&
    (d(completionPrefix + "DrawOpenedSourceDefinitionId") ||
      s(completionPrefix + "DrawStatus"))
  ) {
    const target =
      name(d(completionPrefix + "TargetDefinitionId")) ?? t("card.unknown");
    const openedId = d(completionPrefix + "DrawOpenedSourceDefinitionId");
    const resultId = d(completionPrefix + "DrawSourceDefinitionId");
    const parts: string[] = [];
    // Keep the child draw owner's actual costs and dispositions visible.
    const tax = drawTaxReceipt(facts);
    if (tax) parts.push(tax.title);
    if (n("rezCostPaid") !== undefined) {
      if (!name(sourceId))
        throw Error("chronicle_normal_maintenance_rez_source_missing");
      parts.push(
        t("event.cardRezzed", { subject, card: name(sourceId)! }),
        t("details.rezPaid", { amount: n("rezCostPaid")! }),
      );
    }
    const replacementOpened = b("crashEverettChoiceOpened") === true;
    const disposition = s("crashEverettDisposition");
    if (replacementOpened || disposition) {
      const replacement = name(d("drawReplacementSourceDefinitionId"));
      if (
        !replacement ||
        (disposition !== undefined && !["trash", "top"].includes(disposition))
      )
        throw Error("chronicle_normal_maintenance_draw_replacement_missing");
      parts.push(
        t(
          replacementOpened
            ? "details.drawReplacementChoiceOpened"
            : disposition === "trash"
              ? "details.drawReplacementTrashed"
              : "details.drawReplacementReturned",
          { source: replacement },
        ),
      );
    }
    const status = s(completionPrefix + "DrawStatus");
    if (status) {
      const amount = n(completionPrefix + "DrawnCount");
      const source = name(resultId);
      if (
        !source ||
        amount === undefined ||
        !["declined", "pending", "completed"].includes(status)
      )
        throw Error("chronicle_normal_maintenance_result_missing");
      parts.push(
        t(`details.${completionPrefix}Draw_${status}`, {
          source,
          target,
          amount,
        }),
      );
    }
    if (openedId) {
      const source = name(openedId);
      const amount = n(completionPrefix + "DrawOfferedAmount");
      if (!source || amount === undefined)
        throw Error("chronicle_normal_maintenance_offer_missing");
      parts.push(
        completionPrefix === "normalMaintenance" &&
          facts.event.publicPayload.actionType === "repair_card"
          ? t("details.maintenanceDrawOffer", { source, amount })
          : t(`details.${completionPrefix}Draw_opened`, { source, target, amount }),
      );
    }
    const cardDefinitionId = resultId ?? openedId!;
    return {
      ...(tax && { reportedDrawTax: tax.reportedDrawTax }),
      ...(n("rezCostPaid") !== undefined ? { reportedRezPayment: true } : {}),
      ...(facts.event.publicPayload.actionType === "repair_card"
        ? { includeActionTitle: true }
        : {}),
      title: parts.join(" "),
      category: "card",
      visibility: "public",
      cardDefinitionId,
      cardTitle: name(cardDefinitionId)!,
      chips: [name(cardDefinitionId)!],
    };
  }
}

export function corpDrawAndRecoveryDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    side,
    t,
    action,
    hidden,
    n,
    d,
    b,
    sourceId,
    name,
    targetId,
    target,
    known,
    say,
  } = facts;
  if (hidden === "rd_reorder_draw" && action === "activated_card_ability")
    return say("rdReorderStarted");
  if (b("corpHqBottomSelectionStarted") === true) {
    if (!sourceId) throw new Error("chronicle_hq_bottom_source_missing");
    return say(
      "hqBottomStarted",
      { subject: t(side === "corp" ? "actor.you" : "actor.corp") },
      undefined,
      "run",
    );
  }
  if (b("corpDiscardSelectionStarted") === true)
    return say("corpDiscardStarted", {
      draw: drawBeforeChoice(facts, n("corpDiscardDrawnCount")),
      count: known(n("corpDiscardSelectionCount")),
    });
  if (
    (hidden === "draw_discard" || hidden === "discard_gain_draw") &&
    action === "resolve_choice"
  )
    return say(
      facts.event.creditGainState
        ? "corpDiscardAllocated"
        : b("corpDiscardCreditGainPending") === true
          ? "corpDiscardGainPending"
          : "corpDiscardCompleted",
      {
        count: known(n("movedCount")),
        gain: known(n("corpDiscardCreditsGained")),
      },
    );
  if (hidden === "archives_bottom" && action === "activated_card_ability")
    return say("archivesBottomStarted");
  if (
    hidden === "access_recovery" ||
    b("accessRecoverySelectionStarted") === true
  ) {
    const start =
      b("accessRecoverySelectionStarted") === true
        ? (() => {
            const sourceId = d("accessRecoverySelectionSourceDefinitionId"),
              source = name(sourceId),
              target = name(d("accessRecoverySelectionTargetDefinitionId")),
              cost = n("accessRecoverySelectionCreditCost");
            if (
              sourceId === undefined ||
              !source ||
              !target ||
              cost === undefined
            )
              throw Error("chronicle_access_recovery_start_unbound");
            return {
              sourceId,
              source,
              target,
              cost,
              message: t("details.accessRecoveryStarted", {
                source,
                target,
                cost,
              }),
            };
          })()
        : undefined;
    if (hidden !== "access_recovery") {
      if (!start) throw Error("chronicle_access_recovery_start_unbound");
      return {
        ...say(
          "accessRecoveryStarted",
          {
            source: start.source,
            target: start.target,
            cost: start.cost,
          },
          undefined,
          "run",
        ),
        cardDefinitionId: start.sourceId,
        cardTitle: start.source,
        chips: [start.source],
      };
    }
    const used = b("accessRecoveryUsed"),
      cost = n("accessRecoveryCreditsPaid"),
      target = name(d("accessRecoveryTargetDefinitionId"));
    if (used === undefined || cost === undefined || !sourceId || !target)
      throw Error("chronicle_access_recovery_result_unbound");
    return say(
      used ? "accessRecoveryUsed" : "accessRecoveryPassed",
      { target, cost },
      start?.message,
      "run",
    );
  }
  if (hidden === "archives_bottom" && action === "resolve_choice") {
    if (!sourceId || !targetId)
      throw Error("chronicle_archives_bottom_result_unbound");
    return say("archivesBottom", { count: known(n("movedCount")), target });
  }
  if (hidden === "hq_before_access" && action === "resolve_choice") {
    const used = b("corpHqBottomUsed");
    const pending = b("corpHqBottomDrawPending");
    const count = n("movedCount");
    if (
      used === undefined ||
      pending === undefined ||
      count === undefined ||
      !sourceId ||
      !Number.isInteger(count) ||
      count < 0 ||
      count > 2 ||
      (!used && count !== 0)
    )
      throw new Error("chronicle_hq_bottom_result_invalid");
    return say(
      !used
        ? "hqBottomPassed"
        : count === 0
          ? "hqBottomZero"
          : pending
            ? "hqBottomDrawPending"
            : "hqBottomUsed",
      { count },
      undefined,
      "run",
    );
  }
}

export function groupDrawReplacementDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { action, context, p, say } = facts;
  if (p.strategicPlanningGroupChoiceResolved !== true) return;
  const result = corpDrawReplacement(p);
  if (!result || action !== "resolve_choice")
    throw Error(p.corpMandatoryDraw ? "chronicle_mandatory_draw_result_unbound" : "chronicle_draw_replacement_result_missing");
  const { id, base, extra, count, net } = result;
  const source = requirePublicCardTitle(id, context.cardPresentationsById);
  const from = (amount: number, title: string) => facts.detail("drawFromSource", { amount, source: title });
  const origin = corpDrawResultEffect(p)?.sourceDefinitionId;
  return {
    ...say("strategicPlanning", {
      count, net, extra: from(extra, source),
      base: origin ? from(base, requirePublicCardTitle(origin, context.cardPresentationsById)) : base,
    }),
    cardTitle: source, cardDefinitionId: id, replaceCardContext: true,
    importance: "important", chips: [source],
  };
}

export function scoredAgendaDrawDecisionDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  const { action, d, p, name, say } = facts;
  const decision = p.scoredAgendaStartDrawDecision;
  if (decision !== undefined) {
    const amount = p.selectedAdditionalDrawCount;
    if (action === "resolve_choice" && p.actor === "corp" && name(d("sourceDefinitionId"))) {
      if (decision === "skip" && amount === 0) return say("extraDrawDeclined");
      if (decision === "draw" && amount !== undefined && Number.isSafeInteger(amount) && amount > 0)
        return say("extraDrawSelected", { amount });
    }
    throw Error("chronicle_scored_agenda_draw_decision_invalid");
  }
}

export function replacementDrawDetail(facts: EventDetailContext): ChronicleDetail | undefined {
  const { action, s, d, name, say } = facts;
  if (action === "resolve_choice" && s("crashEverettDisposition")) {
    const replacement =
      name(d("drawReplacementSourceDefinitionId", "sourceDefinitionId")) ??
      s("drawReplacementSourceTitle");
    if (
      !replacement ||
      !["trash", "top"].includes(s("crashEverettDisposition")!)
    )
      throw Error("chronicle_draw_replacement_result_missing");
    return say(
      s("crashEverettDisposition") === "trash"
        ? "drawReplacementTrashed"
        : "drawReplacementReturned",
      { source: replacement },
    );
  }
}
