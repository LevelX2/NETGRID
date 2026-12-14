import { nextApproachRezDiscountDetail } from "./chronicle-next-approach-rez-discount";
import { iceReserveDetail } from "./chronicle-ice-reserve";
import { programReserveDetail } from "./chronicle-program-reserve";
import {
  choiceReportsTags,
  type ChoiceEvent,
} from "./chronicle/resolved-choices";
import { resolvedChoiceDetail } from "./chronicle/resolved-choice-detail";
import { iceMeasurementDetail } from "./chronicle-ice-measurements";
import { strengthCounterTransferDetail } from "./chronicle-strength-counter-transfer";
import {
  advancementPlacementDetails,
  isAdvancementPlacementEffect,
} from "./chronicle-advancement-placement";
import { trashProtectionOutcomes } from "./chronicle-trash-protection";
import { corpDrawPublicProgress } from "./chronicle-corp-draw";
import {
  firstDamageDrawPresentation,
  runnerInstallationDrawPresentation,
} from "./chronicle-first-damage-draw";
import { accessInstalledTrashDetail } from "./chronicle-access-trash";
import { chronicleRandomBreakOutcome } from "./chronicle-random-break";
import {
  cardDefinitionIdValue,
  cardDefinitionIdsFromCsv,
} from "./card-definition-id";
import { createTranslator } from "use-intl/core";
import deMessages from "../messages/de.json";
import { chronicleServerLabel } from "./chronicle-public-location";
import type {
  CardDefinitionId,
  PublicGameEvent,
  PublicResolvedGameEffect,
  Side,
} from "@netgrid/shared";
import {
  payloadAbilityId,
  payloadRandomRoll,
  isDataFortReclamationInstallPayload,
  isDataFortReclamationRezPayload,
  isRunCreditLossReplacementPayload,
  isSecurityPurgePayload,
} from "./action-payload";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
  publicCardPresentation,
} from "./public-card-presentation";
import type {
  ChronicleContext,
  ChronicleItem,
  ChronicleTranslate,
} from "./chronicle";

export type ChronicleDetail = Partial<ChronicleItem>;

export function chronicleEventDetail(
  event: ChoiceEvent,
  side: Side,
  context: Omit<ChronicleContext, "side">,
  subject: string,
  server: string,
): ChronicleDetail | undefined {
  const t = context.translate!;
  const p = event.publicPayload;
  const summary = event.choiceSummary;
  if (summary) {
    const joined = resolvedChoiceDetail(summary, p, context, subject);
    if (joined) return joined;
  }
  if (p.maintenanceCompletionChanges?.length) {
    const parts = p.maintenanceCompletionChanges.map((change) => {
      const source = publicCardTitle(
        change.sourceDefinitionId,
        context.cardPresentationsById,
      );
      if (!source) throw Error("maintenance_chronicle_source_missing");
      const target = change.targetDefinitionId
        ? publicCardTitle(
            change.targetDefinitionId,
            context.cardPresentationsById,
          )
        : t("card.unknown");
      if (!target) throw Error("maintenance_chronicle_target_missing");
      return t(`details.completion_${change.status}`, {
        source,
        target,
        ...(change.serverId
          ? { server: chronicleServerLabel(change.serverId, t) }
          : {}),
        ...(change.position ? { position: change.position } : {}),
        ...(change.credits !== undefined ? { credits: change.credits } : {}),
      });
    });
    return { title: parts.join(" · "), category: "card", visibility: "public" };
  }
  const discount = nextApproachRezDiscountDetail(event, context);
  if (discount) {
    const payload = { ...p };
    delete payload.nextApproachRezDiscountChanges;
    const base = chronicleEventDetail(
      { ...event, publicPayload: payload },
      side,
      context,
      subject,
      server,
    );
    return {
      ...base,
      ...discount,
      title: [base?.title, discount.title].filter(Boolean).join(" · "),
    };
  }
  const measurement = iceMeasurementDetail(event, context);
  if (measurement) {
    const payload = { ...p };
    delete payload.iceMeasurementChanges;
    const base = chronicleEventDetail(
      { ...event, publicPayload: payload },
      side,
      context,
      subject,
      server,
    );
    return {
      ...base,
      ...measurement,
      title: [base?.title, measurement.title].filter(Boolean).join(" · "),
    };
  }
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
  if (event.type === "install_card" && typeof p.iceInstallIndex === "number")
    return {
      title: t("details.corpIcePositionInstalled", {
        subject,
        server,
        position: p.iceInstallIndex + 1,
      }),
      category: "card",
      visibility: "public",
    };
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
  const iceReserve = iceReserveDetail(event, context);
  if (iceReserve) return iceReserve;
  const reserve = programReserveDetail(event, context);
  if (reserve) return reserve;
  const strengthTransfer = strengthCounterTransferDetail(event, context);
  if (strengthTransfer) return strengthTransfer;
  const accessTrash = accessInstalledTrashDetail(event, context, server);
  if (accessTrash) return accessTrash;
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
  const action = string(p.actionType) ?? event.type;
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
  const ability = payloadAbilityId(p);
  const hidden = string(p.hiddenZoneAction);
  const n = (...keys: string[]) => firstNumber(p, keys);
  const s = (...keys: string[]) => firstString(p, keys);
  const d = (...keys: string[]) => firstDefinitionId(p, keys);
  const b = (key: string) => boolean(p, key);
  const sourceId = d(
    "programSwapSourceDefinitionId",
    "upgradeBuildSourceDefinitionId",
    "upgradeExchangeSourceDefinitionId",
    "scoreBuildSourceDefinitionId",
    "encounterAugmentationSourceDefinitionId",
    "sourceDefinitionId",
    "cardDefinitionId",
    "accessEffectSourceDefinitionId",
    "ambushDefinitionId",
  );
  const name = (id: CardDefinitionId | undefined) =>
    publicCardTitle(id, context.cardPresentationsById);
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
  const source =
    name(sourceId) ??
    s("sourceTitle", "title") ??
    context.cardTitle ??
    t("card.unknown");
  const targetId = d(
    "targetCardDefinitionId",
    "installedProgramDefinitionId",
    "publicRevealDefinitionId",
  );
  const target =
    name(targetId) ??
    s("targetCardTitle", "trashedCardTitle") ??
    t("card.unknown");
  const known = (value: number | undefined) => value ?? t("details.unknown");
  const titles = (key: string) =>
    cardDefinitionIdsFromCsv(p[key])
      .map(name)
      .filter((v): v is string => v !== undefined);
  const say = (
    key: string,
    values: Record<string, string | number> = {},
    description?: string,
    category: ChronicleItem["category"] = "card",
  ): ChronicleDetail & Pick<ChronicleItem, "title"> => ({
    title: t(`details.${key}`, { subject, source, target, server, ...values }),
    ...(description ? { description } : {}),
    category,
    visibility: "public",
    chips: sourceId || s("sourceTitle", "title") ? [source] : [],
    groupLabel:
      category === "run"
        ? t("group.run", { server })
        : t(`group.${category}`, {
            number: "",
            side:
              event.publicPayload.actor === "corp"
                ? t("side.corp")
                : t("side.runner"),
          }),
    ...(sourceId ? { cardDefinitionId: sourceId, cardTitle: source } : {}),
  });
  const detail = (key: string, values: Record<string, string | number> = {}) =>
    t(`details.${key}`, values);
  const revealedInstallStatus = s("revealedStackInstallStatus");
  if (
    revealedInstallStatus === "installed" ||
    revealedInstallStatus === "memory" ||
    (revealedInstallStatus === "trash_prevention" &&
      b("eventModificationWindowOpened"))
  ) {
    const boxId = d("revealedStackInstallSourceDefinitionId");
    const programId = d("revealedStackInstallProgramDefinitionId");
    const boxName = name(boxId);
    const programName = name(programId);
    if (!boxId || !programId || !boxName || !programName)
      throw Error("chronicle_revealed_stack_install_unbound");
    const parts: string[] = [];
    const protectorId = d("revealedStackInstallPreventionSourceDefinitionId");
    if (protectorId !== undefined) {
      const protector = name(protectorId);
      const count = n("revealedStackInstallPreventedCount");
      const disposition = s("revealedStackInstallPreventionDisposition");
      if (
        !protector ||
        !count ||
        !["trashed", "returned", "retained"].includes(disposition ?? "")
      )
        throw Error("chronicle_revealed_stack_install_prevention_unbound");
      parts.push(
        detail("trashPreventionWithTargets", {
          source: protector,
          count,
          targets: boxName,
        }),
      );
      if (disposition === "trashed")
        parts.push(detail("sourceTrashed", { source: protector }));
      if (disposition === "returned")
        parts.push(detail("preventionSourceReturned", { source: protector }));
      const credits = n("revealedStackInstallPreventionPaidCredits");
      if (credits !== undefined && credits > 0)
        parts.push(detail("preventionCreditsPaid", { amount: credits }));
    }
    const backupId = d("revealedStackInstallBackupSourceDefinitionId");
    if (
      revealedInstallStatus === "installed" &&
      b("installDeferredForMemory") &&
      n("trashedCount")
    ) {
      const cards = titles("trashedCardDefinitionIds");
      if (cards.length !== n("trashedCount"))
        throw Error("chronicle_box_memory_result_missing");
      parts.push(
        detail("muTrashed", { cards: cards.join(", "), count: cards.length }),
      );
    }
    if (backupId !== undefined) {
      const backup = name(backupId);
      if (!backup)
        throw Error("chronicle_revealed_stack_install_backup_unbound");
      parts.push(detail("mysteryBackup", { source: boxName, backup }));
    }
    if (revealedInstallStatus === "installed" && backupId === undefined)
      parts.push(
        detail(b("selfTrashed") === true ? "sourceTrashed" : "sourceRemains", {
          source: boxName,
        }),
      );
    const result = say(
      revealedInstallStatus === "installed"
        ? "mysteryInstalled"
        : revealedInstallStatus === "memory"
          ? "mysteryInstallMemory"
          : "mysteryTrashPrevention",
      { source: boxName, program: programName, count: known(n("revealCount")) },
      undefined,
      "run",
    );
    return {
      ...result,
      title: [result.title, ...parts].join(" "),
      cardDefinitionId: boxId,
      cardTitle: boxName,
      chips: [boxName],
    };
  }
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
    return {
      ...say(pending ? "rdReorderDrawPending" : "rdReorderDrawResolved", {
        source: title,
        count,
        drawn,
      }),
      cardDefinitionId: id,
      cardTitle: title,
      chips: [title],
    };
  }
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
  let basicAdvanceDiscountDetail: ReturnType<typeof say> | undefined;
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
  if (action === "advance_card" && (n("basicAdvanceDiscount") ?? 0) > 0) {
    const sources = titles("basicAdvanceDiscountSourceDefinitionIds");
    if (!sources.length || n("basicAdvanceCreditCost") === undefined)
      throw Error("chronicle_basic_advance_discount_missing");
    basicAdvanceDiscountDetail = say(
      "basicAdvanceDiscount",
      {
        sources: sources.join(", "),
        credits: n("basicAdvanceCreditCost")!,
        discount: n("basicAdvanceDiscount")!,
      },
      undefined,
      "agenda",
    );
    if (
      !d("normalAdvanceOpenedSourceDefinitionId") &&
      p.normalAdvanceOutcomes === undefined
    )
      return basicAdvanceDiscountDetail;
  }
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
  if (b("heapProgramInstalled")) {
    const program = name(d("installedProgramDefinitionId")),
      cost = n("installCostPaid");
    if (!sourceId || !program || cost === undefined)
      throw Error("heap_install_chronicle_incomplete");
    return say("heapProgramInstalled", { program, cost });
  }
  if (s("programSwapStatus")) {
    const status = s("programSwapStatus");
    const returned = name(d("returnedProgramDefinitionId"));
    const installed = name(d("installedProgramDefinitionId"));
    if (
      !sourceId ||
      !returned ||
      !["exchanged", "installed", "installation_pending"].includes(status!) ||
      (status !== "installation_pending" &&
        (!installed || n("programSwapInstallCredits") === undefined))
    )
      throw Error("chronicle_program_swap_binding_missing");
    return status === "installation_pending"
      ? say("programSwapPending", { returned })
      : say(
          status === "exchanged"
            ? "programSwapCompleted"
            : "programSwapInstalled",
          {
            returned,
            program: installed!,
            cost: n("programSwapInstallCredits")!,
          },
        );
  }
  if (d("tagTollOpenedDefinitionId") || s("tagTollStatus")) {
    const opened = d("tagTollOpenedDefinitionId"),
      result = d("tagTollSourceDefinitionId");
    const parts: string[] = [];
    const status = s("tagTollStatus");
    if (status) {
      if (
        !name(result) ||
        !["pay", "tag_pending", "tag"].includes(status) ||
        n("tagTollCreditsPaid") === undefined ||
        n("tagTollTagsRequested") === undefined ||
        n("tagTollTagsAdded") === undefined ||
        !s("tagTollServerId")
      )
        throw Error("chronicle_tag_toll_result_missing");
      parts.push(
        detail(
          status === "pay"
            ? "tagTollPaid"
            : status === "tag_pending"
              ? "tagTollPending"
              : "tagTollTags",
          {
            source: name(result)!,
            server: chronicleServerLabel(s("tagTollServerId"), t),
            credits: n("tagTollCreditsPaid")!,
            tags: n("tagTollTagsAdded")!,
            requested: n("tagTollTagsRequested")!,
            avoided: n("tagTollTagsRequested")! - n("tagTollTagsAdded")!,
          },
        ),
      );
    }
    if (opened) {
      if (
        !name(opened) ||
        n("tagTollCreditCost") === undefined ||
        n("tagTollTagAmount") === undefined ||
        !s("tagTollOpenedServerId")
      )
        throw Error("chronicle_tag_toll_offer_missing");
      parts.push(
        detail("tagTollOpened", {
          source: name(opened)!,
          server: chronicleServerLabel(s("tagTollOpenedServerId"), t),
          credits: n("tagTollCreditCost")!,
          tags: n("tagTollTagAmount")!,
        }),
      );
    }
    const cardDefinitionId = result ?? opened!;
    return {
      title: parts.join(" "),
      category: "run",
      visibility: "public",
      cardDefinitionId,
      cardTitle: name(cardDefinitionId)!,
      chips: [name(cardDefinitionId)!],
    };
  }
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
  if (
    d("corpRootToHqOpenedDefinitionId") ||
    b("corpRootToHqReturned") !== undefined
  ) {
    const opened = d("corpRootToHqOpenedDefinitionId");
    const result = d("corpRootToHqSourceDefinitionId");
    const parts: string[] = [];
    if (b("corpRootToHqReturned") !== undefined) {
      if (!name(result) || n("corpRootToHqCreditsPaid") === undefined)
        throw Error("chronicle_root_to_hq_result_missing");
      const returned = b("corpRootToHqReturned") === true;
      if (returned && n("corpRootToHqTargetPosition") === undefined)
        throw Error("chronicle_root_to_hq_target_position_missing");
      parts.push(
        detail(returned ? "corpRootToHqReturned" : "corpRootToHqDeclined", {
          source: name(result)!,
          target:
            name(d("corpRootToHqTargetDefinitionId")) ?? t("card.unknown"),
          position: n("corpRootToHqTargetPosition") ?? "",
          server: chronicleServerLabel(s("corpRootToHqServerId"), t),
          credits: n("corpRootToHqCreditsPaid")!,
        }),
      );
    }
    if (opened) {
      if (!name(opened)) throw Error("chronicle_root_to_hq_source_missing");
      parts.push(detail("corpRootToHqOpened", { source: name(opened)! }));
    }
    const cardDefinitionId = result ?? opened!;
    return {
      title: parts.join(" "),
      category: "run",
      visibility: "public",
      cardDefinitionId,
      cardTitle: name(cardDefinitionId)!,
      chips: [name(cardDefinitionId)!],
    };
  }
  if (typeof p.prepaidRunActivationPaid === "boolean") {
    if (
      sourceId === undefined ||
      typeof p.prepaidRunPaymentPending !== "boolean" ||
      typeof p.serverId !== "string"
    )
      throw Error("chronicle_prepaid_run_binding_missing");
    return say(
      p.prepaidRunPaymentPending
        ? "overloadedRunPaymentPending"
        : p.prepaidRunActivationPaid
          ? "overloadedRunStarted"
          : "prepaidRunStarted",
      {},
      undefined,
      "run",
    );
  }
  if (hidden === "upgrade_exchange") {
    const status = s("upgradeExchangeStatus"),
      target = name(d("upgradeExchangePredecessorDefinitionId"));
    const serverId = s("upgradeExchangeServerId"),
      credits = n("upgradeExchangeCreditsPaid");
    if (sourceId === undefined || !target || !serverId || credits === undefined)
      throw Error("chronicle_upgrade_exchange_binding_missing");
    const values = {
      target,
      server: chronicleServerLabel(serverId, t),
      credits,
    };
    if (status === "search") return say("upgradeExchangeSearch", values);
    if (status === "declined") return say("upgradeExchangeDeclined", values);
    const replacement = name(d("upgradeExchangeReplacementDefinitionId"));
    if (
      !replacement ||
      !["installed", "complete"].includes(status ?? "") ||
      typeof p.upgradeExchangeRezzed !== "boolean"
    )
      throw Error("chronicle_upgrade_exchange_result_missing");
    return say(
      status === "installed"
        ? "upgradeExchangeInstalled"
        : "upgradeExchangeComplete",
      {
        ...values,
        replacement,
        rez: p.upgradeExchangeRezzed ? t("details.upgradeExchangeRez") : "",
      },
    );
  }
  if (hidden === "hq_upgrade_install") {
    const status = s("upgradeBuildStatus"),
      count = n("upgradeBuildInstalledCount");
    if (
      sourceId === undefined ||
      count === undefined ||
      n("upgradeBuildCreditsPaid") === undefined ||
      n("upgradeBuildDrawCount") === undefined
    )
      throw Error("chronicle_upgrade_build_binding_missing");
    if (status === "choice" && count === 0) return say("upgradeBuildChoice");
    if (
      !s("upgradeBuildServerId") ||
      !["choice", "installed", "drawing", "complete"].includes(status ?? "")
    )
      throw Error("chronicle_upgrade_build_result_missing");
    return say(
      status === "choice"
        ? "upgradeBuildNext"
        : status === "drawing"
          ? "upgradeBuildDrawing"
          : status === "installed"
            ? "upgradeBuildInstalled"
            : "upgradeBuildComplete",
      {
        count,
        credits: n("upgradeBuildCreditsPaid")!,
        amount: n("upgradeBuildDrawCount")!,
        server: chronicleServerLabel(s("upgradeBuildServerId"), t),
      },
    );
  }
  if (hidden === "scored_ice_install") {
    const status = s("scoreBuildStatus");
    if (status === "choice") return say("scoreIceInstallChoice");
    if (status === "declined") return say("scoreIceInstallDeclined");
    if (status === "unavailable") return say("scoreIceInstallUnavailable");
    if (status === "installed")
      return say("scoreIceInstalled", {
        amount: known(n("scoreBuildCreditsPaid")),
        position: known(n("scoreBuildIcePosition")),
        server: chronicleServerLabel(s("scoreBuildServerId"), t),
      });
  }
  if (hidden === "score_draw_or_install") {
    const status = s("scoreBuildStatus");
    if (status === "choice")
      return say("scoreBuildChoice", {
        amount: known(n("scoreBuildDrawCount")),
      });
    if (status === "drawn")
      return say("scoreBuildDrawn", {
        amount: known(n("scoreBuildDrawCount")),
      });
    if (status === "drawing") return say("scoreBuildDrawing");
    if (status === "installed")
      return say("scoreBuildInstalled", {
        amount: known(n("scoreBuildCreditsPaid")),
        server: chronicleServerLabel(s("scoreBuildServerId"), t),
      });
  }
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
    return say(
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
    );
  }
  if (typeof p.conditionalAccessBonusApplied === "boolean")
    return say(
      p.conditionalAccessBonusApplied
        ? "conditionalAccessAdded"
        : "conditionalAccessNotAdded",
      { amount: known(n("additionalAccessCount")) },
      undefined,
      "run",
    );
  if (b("runStartExposePaid") === false)
    return say(
      "runStartExposeDeclined",
      { source: name(d("runStartExposeSourceDefinitionId")) ?? source },
      undefined,
      "run",
    );
  const roll = payloadRandomRoll(p);

  const replacement = p.creditGainReplacement;
  if (replacement) {
    const { opened, resolved } = replacement;
    const gainSourceId =
      resolved?.sourceDefinitionId ?? opened?.sourceDefinitionId;
    const gainFort = resolved?.serverLabel ?? opened?.serverLabel;
    const gainSource = [name(gainSourceId) ?? t("card.unknown"), gainFort]
      .filter(Boolean)
      .join(" · ");
    const opening = opened
      ? detail(
          action === "play_operation"
            ? "creditGainChoicePlayed"
            : "creditGainChoiceOpened",
          {
            subject:
              opened.reason === "unsuccessful_run" ? t("side.corp") : subject,
            source: [
              name(opened.sourceDefinitionId) ?? t("card.unknown"),
              opened.serverLabel,
            ]
              .filter(Boolean)
              .join(" · "),
            amount: opened.requestedCredits,
          },
        )
      : undefined;
    const completion = resolved
      ? detail(
          resolved.redirectedCredits > 0
            ? "creditGainRedirected"
            : "creditGainKept",
          {
            subject,
            source: gainSource,
            pool: resolved.poolCredits,
            redirected: resolved.redirectedCredits,
            hosted: resolved.hostedCredits,
            target: name(resolved.targetDefinitionId) ?? t("card.unknown"),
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
      chips: [gainSource],
      ...(gainSourceId
        ? { cardDefinitionId: gainSourceId, cardTitle: gainSource }
        : {}),
    };
  }

  if (
    s("fortRunWindowAbility") === "swap_rezzed_ice_between_forts_at_run_start"
  ) {
    const ice = name(d("targetDefinitionId"));
    const other = name(d("exchangedDefinitionId"));
    const origin = s("sourceServerLabel"),
      destination = s("targetServerLabel");
    const amount = n("creditCost"),
      firstPosition = n("sourceIceIndex"),
      secondPosition = n("targetIceIndex");
    if (
      !sourceId ||
      !name(sourceId) ||
      !ice ||
      !other ||
      !origin ||
      !destination ||
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      firstPosition === undefined ||
      !Number.isSafeInteger(firstPosition) ||
      firstPosition < 0 ||
      secondPosition === undefined ||
      !Number.isSafeInteger(secondPosition) ||
      secondPosition < 0 ||
      n("movedIceCount") !== 2
    )
      throw Error("chronicle_fort_ice_swap_binding_missing");
    return {
      ...say(
        "fortIceSwapped",
        {
          ice,
          other,
          origin,
          destination,
          amount,
          firstPosition: firstPosition + 1,
          secondPosition: secondPosition + 1,
        },
        undefined,
        "run",
      ),
      groupLabel: t("group.run", { server: destination }),
    };
  }
  if (
    s("fortRunWindowAbility") ===
      "move_rezzed_ice_from_other_fort_to_outermost_at_run_start" &&
    n("movedIceCount") === 1
  ) {
    const ice = name(d("targetDefinitionId"));
    const origin = s("sourceServerLabel");
    const destination = s("targetServerLabel");
    const amount = n("creditCost");
    if (
      !sourceId ||
      !name(sourceId) ||
      !ice ||
      !origin ||
      !destination ||
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0
    )
      throw new Error("chronicle_fort_ice_move_binding_missing");
    return {
      ...say(
        "fortIceMoved",
        { ice, origin, destination, amount },
        undefined,
        "run",
      ),
      groupLabel: t("group.run", { server: destination }),
    };
  }
  if (s("fortRunWindowAbility") === "boost_other_fort_ice_at_run_start") {
    const destination = s("runStartStrengthServerLabel");
    const count = n("runStartStrengthTargetCount");
    const amount = n("runStartStrengthAmount");
    const positions = s("runStartStrengthTargetPositions");
    if (
      !sourceId ||
      !name(sourceId) ||
      !destination ||
      !count ||
      !amount ||
      !positions
    )
      throw Error("chronicle_run_start_strength_binding_missing");
    return {
      ...say(
        "fortIceStrengthPaid",
        {
          destination,
          count,
          amount,
          positions: positions
            .split(",")
            .map((p) => Number(p) + 1)
            .join(", "),
        },
        undefined,
        "run",
      ),
      groupLabel: t("group.run", { server: destination }),
    };
  }
  if (s("runStartStrengthDecision") === "declined") {
    const ids = cardDefinitionIdsFromCsv(p.runStartStrengthSourceDefinitionIds);
    const sources = ids.map(name);
    const destination = s("runStartStrengthServerLabel");
    if (!ids.length || sources.some((source) => !source) || !destination)
      throw Error("chronicle_run_start_strength_decline_binding_missing");
    return {
      ...say(
        "fortIceStrengthDeclined",
        { source: sources.join(", "), destination },
        undefined,
        "run",
      ),
      groupLabel: t("group.run", { server: destination }),
      chips: sources as string[],
    };
  }
  if (s("runStartIceMoveDecision") === "declined") {
    const ids = cardDefinitionIdsFromCsv(p.runStartIceMoveSourceDefinitionIds);
    const sources = ids.map(name);
    const destination = s("runStartIceMoveTargetServerLabel");
    if (!ids.length || sources.some((source) => !source) || !destination)
      throw new Error("chronicle_fort_ice_move_decline_binding_missing");
    return {
      ...say(
        "fortIceMoveDeclined",
        { source: sources.join(", "), destination },
        undefined,
        "run",
      ),
      groupLabel: t("group.run", { server: destination }),
      chips: sources as string[],
    };
  }

  if (s("runStartIceSwapDecision") === "declined") {
    const ids = cardDefinitionIdsFromCsv(p.runStartIceSwapSourceDefinitionIds);
    const sources = ids.map(name),
      destination = s("runStartIceSwapTargetServerLabel");
    if (!ids.length || sources.some((source) => !source) || !destination)
      throw Error("chronicle_fort_ice_swap_decline_binding_missing");
    return {
      ...say(
        "fortIceSwapDeclined",
        { source: sources.join(", "), destination },
        undefined,
        "run",
      ),
      groupLabel: t("group.run", { server: destination }),
      chips: sources as string[],
    };
  }

  if (b("archivesRootInstalled") === true)
    return say("archivesRootInstalled", {
      amount: known(n("installCreditsPaid")),
    });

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
  if (s("tagRemovalStatus") === "resolved") {
    const sourceId = d("tagRemovalSourceDefinitionId");
    const source = name(sourceId);
    const amount = n("removedTags"),
      remaining = n("runnerTagsAfter");
    if (!sourceId || !source || amount === undefined || remaining === undefined)
      throw Error("chronicle_on_play_tag_result_missing");
    return {
      ...say(amount === 0 ? "onPlayTagsDeclined" : "onPlayTagsRemoved", {
        source,
        amount,
        remaining,
      }),
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [source],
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
          target: name(d("publicRevealDefinitionId"))!,
        }),
      );
    }
    if (s("drawTaxDecision")) {
      const taxSource = name(d("sourceDefinitionId", "cardDefinitionId"));
      if (!taxSource) throw Error("chronicle_draw_install_tax_source_missing");
      parts.push(
        t("details.drawTaxChoice", {
          subject,
          source: taxSource,
          credits: known(n("drawTaxCreditsPaid")),
          tags: known(n("drawTaxTagsAdded")),
        }),
      );
    }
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
        `details.${b("drawInstallFromSearch") ? "searchInstall" : "drawInstall"}_${status}`,
        {
          source,
          amount,
          ...(target ? { target } : {}),
          ...(credits === undefined ? {} : { credits }),
        },
      ),
    );
    return {
      title: parts.join(" "),
      category: "card",
      visibility: "public",
      cardDefinitionId: sourceId,
      cardTitle: source,
      chips: [source, ...(target ? [target] : [])],
    };
  }
  if (
    d("normalAdvanceOpenedSourceDefinitionId") ||
    p.normalAdvanceOutcomes !== undefined
  ) {
    const openedId = d("normalAdvanceOpenedSourceDefinitionId");
    if (
      p.normalAdvanceOutcomes !== undefined &&
      !Array.isArray(p.normalAdvanceOutcomes)
    )
      throw Error("chronicle_normal_advance_outcomes_invalid");
    const outcomes: readonly unknown[] = Array.isArray(p.normalAdvanceOutcomes)
      ? p.normalAdvanceOutcomes
      : [];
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
    const compact = action === "advance_card" && !openedId;
    let basicCost = 0;
    let bonusAmount = 0;
    let bonusCost = 0;
    const paidSources = new Set<string>();
    const declinedSources = new Set<string>();
    const placementIds = new Set<number>();
    if (action === "advance_card") {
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
      const effectId =
        "placementEffectId" in outcome ? outcome.placementEffectId : undefined;
      const effects = p.resolvedEffects?.filter(
        (effect) => effect.effectId === effectId,
      );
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
  if (d("tagCreditOpenedSourceDefinitionId") || s("tagCreditStatus")) {
    const opened = d("tagCreditOpenedSourceDefinitionId");
    const result = d("tagCreditSourceDefinitionId");
    const status = s("tagCreditStatus");
    const parts: string[] = [];
    if (status) {
      const source = name(result);
      if (
        !source ||
        !["declined", "pending", "received", "avoided"].includes(status)
      )
        throw Error("chronicle_tag_credit_result_missing");
      if (status === "received" || status === "avoided") {
        const tags = n("tagCreditReceivedTags"),
          credits = n("tagCreditGainedCredits");
        if (tags === undefined || credits === undefined)
          throw Error("chronicle_tag_credit_amount_missing");
        parts.push(t(`details.tagCredit_${status}`, { source, tags, credits }));
      } else parts.push(t(`details.tagCredit_${status}`, { source }));
    }
    if (opened) {
      const source = name(opened),
        tags = n("tagCreditOfferedTags"),
        credits = n("tagCreditOfferedCredits");
      if (!source || tags === undefined || credits === undefined)
        throw Error("chronicle_tag_credit_offer_missing");
      parts.push(t("details.tagCredit_opened", { source, tags, credits }));
    }
    const cardDefinitionId = result ?? opened!;
    return {
      title: parts.join(" "),
      category: "card",
      visibility: "public",
      cardDefinitionId,
      cardTitle: name(cardDefinitionId)!,
      chips: [name(cardDefinitionId)!],
    };
  }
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
    if (s("drawTaxDecision"))
      parts.push(
        t("details.drawTaxChoice", {
          subject,
          source,
          credits: known(n("drawTaxCreditsPaid")),
          tags: known(n("drawTaxTagsAdded")),
        }),
      );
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
        t(`details.${completionPrefix}Draw_opened`, { source, target, amount }),
      );
    }
    const cardDefinitionId = resultId ?? openedId!;
    return {
      title: parts.join(" "),
      category: "card",
      visibility: "public",
      cardDefinitionId,
      cardTitle: name(cardDefinitionId)!,
      chips: [name(cardDefinitionId)!],
    };
  }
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
      return say(
        b("encounterAugmentationOpened") === true
          ? "encounterStrengthOpened"
          : b("encounterAugmentationAccepted") === true
            ? "encounterStrengthAccepted"
            : "encounterStrengthDeclined",
        { strength, amount },
        undefined,
        "run",
      );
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
    return say(
      b("endedRun") === true ? "modePaymentDeclined" : "modePaymentPaid",
      { amount: n("payOrEndRunSubroutinePayment")! },
      undefined,
      "run",
    );
  }
  if (action === "play_operation" && n("repairedCardCount") !== undefined) {
    const amount = n("paidRepairCredits"),
      count = n("repairedCardCount");
    const encoded = s("maintenanceRepairTargets");
    if (
      (count !== 1 && count !== 2) ||
      amount === undefined ||
      amount < 0 ||
      !encoded
    )
      throw new Error("chronicle_operation_repair_result_binding_missing");
    const rows: unknown = JSON.parse(encoded);
    if (!Array.isArray(rows) || rows.length !== count)
      throw new Error("chronicle_operation_repair_targets_missing");
    const targets = rows
      .map((row: unknown) => {
        if (!row || typeof row !== "object")
          throw new Error("chronicle_operation_repair_target_invalid");
        const r = row as Record<string, unknown>;
        if (
          typeof r.serverId !== "string" ||
          !["ice", "root"].includes(String(r.zone)) ||
          typeof r.position !== "number" ||
          !Number.isSafeInteger(r.position) ||
          r.position < 1
        )
          throw new Error("chronicle_operation_repair_target_invalid");
        const id = cardDefinitionIdValue(r.definitionId);
        if (r.definitionId !== undefined && id === undefined)
          throw new Error("chronicle_operation_repair_target_identity_invalid");
        return `${chronicleServerLabel(r.serverId, t)}${r.zone === "ice" ? " ICE " : " · "}${r.position} · ${name(id) ?? t("card.unknown")}`;
      })
      .join("; ");
    const drawn = n("maintenanceRepairDrawnCards");
    const draw =
      b("maintenanceRepairDrawPending") === true
        ? detail("operationMaintenanceDrawPending")
        : drawn !== undefined
          ? detail("operationMaintenanceDrawn", { count: drawn })
          : "";
    return say("operationMaintenanceTargets", { amount, count, targets, draw });
  }
  if (n("repairedCardCount") !== undefined)
    return say("activatedRepair", { count: n("repairedCardCount")! });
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
      drawn: known(n("corpDiscardDrawnCount")),
      count: known(n("corpDiscardSelectionCount")),
    });
  if (hidden === "draw_discard" && action === "resolve_choice")
    return say(
      b("corpDiscardCreditGainPending") === true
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

  if (action === "break_subroutine" && b("breakerEndsRunAfterBreak") === true)
    return say(
      "breakEndsRun",
      {
        ice: name(d("targetIceDefinitionId")) ?? s("targetIceTitle") ?? target,
        cost: known(n("breakSubroutineCreditCost", "breakSubroutineBaseCost")),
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
  if (b("strategicPlanningGroupChoiceResolved") === true) {
    return say("strategicPlanning", {
      source: s("drawReplacementSourceTitle") ?? source,
      count: known(n("strategicPlanningGroupDrawnCardCount")),
      net: known(n("strategicPlanningGroupNetDrawCount")),
    });
  }
  if (b("smithsPawnshopTriggered") !== undefined) {
    return say(
      b("smithsPawnshopTriggered") ? "pawnshopUsed" : "pawnshopDeclined",
      { amount: known(n("creditsGained", "gainedCredits")) },
      undefined,
      b("smithsPawnshopTriggered") ? "economy" : "card",
    );
  }
  if (
    hidden === "archives_faceup_to_rd" ||
    s("accessReplacement") === "archives_faceup_to_rd"
  ) {
    return say(
      "archivesToRd",
      {
        amount: known(n("movedCount")),
        shuffled: known(n("shuffledFaceUpArchivesCount")),
      },
      undefined,
      "run",
    );
  }
  if (ability === "schlaghund_tag_damage") {
    return {
      ...say(
        "schlaghund",
        { roll: known(roll), tags: known(n("runnerTags")) },
        detail(
          b("tagThresholdMet") ? "schlaghundDamage" : "schlaghundNoDamage",
          { amount: known(n("damageAmount")) },
        ),
        "danger",
      ),
      importance: b("tagThresholdMet") ? "critical" : "normal",
    };
  }
  if (ability === "deterministic_die_probe")
    return say("dieProbe", { roll: known(roll) });
  if (hidden === "classic_corporate_shuffle_hq_to_rd")
    return say(
      "corporateShuffle",
      { count: known(n("movedCount")) },
      detail("privateHq"),
    );
  if (
    hidden === "v1922_corp_archives_to_hq" &&
    n("archivesRevealCount") !== undefined
  )
    return say(
      "reclamation",
      { count: n("archivesRevealCount")! },
      detail("revealed", {
        cards:
          titles("archivesRevealDefinitionIds").join(", ") ||
          s("archivesRevealTitles") ||
          "",
      }),
    );
  if (
    hidden === "corp_hq_agenda_reveal" ||
    hidden === "v1917_corporate_negotiating_center_hq_agenda_reveal"
  ) {
    return say(
      "agendaReveal",
      { count: known(n("revealedCount")), amount: known(n("gainedCredits")) },
      detail("revealed", {
        cards:
          titles("publicRevealDefinitionIds").join(", ") ||
          publicTitles(p.publicRevealTitles).join(", "),
      }),
      "agenda",
    );
  }
  if (hidden === "scored_agenda_hq_agenda_shuffle_credits")
    return say(
      "downsizing",
      {
        count: known(n("shownCount")),
        moved: known(n("shuffledIntoRndCount")),
        amount: known(n("gainedCredits")),
        points: known(n("combinedAgendaPoints")),
      },
      detail("revealed", {
        cards:
          titles("publicRevealDefinitionIds").join(", ") ||
          publicTitles(p.publicRevealTitles).join(", "),
      }),
      "agenda",
    );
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
  if (ability === "force_rez_or_trash_ice")
    return say(
      s("corpDecision") === "rez_ice"
        ? "forcedRez"
        : s("corpDecision") === "trash_ice"
          ? "forcedTrash"
          : "forcedRezTarget",
      {
        location: s("targetIcePositionLabel", "targetServerLabel") ?? server,
        amount: known(n("rezCostPaid")),
      },
    );
  if (
    hidden === "aardvark_rez_trash_worm" ||
    hidden === "aardvark_declined_worm_use"
  )
    return say(
      hidden === "aardvark_rez_trash_worm" ? "aardvarkRez" : "aardvarkDeclined",
      {},
      undefined,
      "run",
    );
  if (hidden === "v162_priority_requisition_free_rez")
    return say("priorityRez", {
      target: name(d("priorityRequisitionTargetDefinitionId")) ?? target,
      amount: known(n("rezCostPaid")),
    });
  if (ability === "successful_hq_run_pay_rez_cost_trash_rezzed_ice")
    return say(
      sourceId === undefined ? "paidIceTrashTarget" : "paidIceTrash",
      {
        amount: known(n("rezCostPaid")),
        location: s("targetServerLabel") ?? server,
      },
      undefined,
      "run",
    );
  if (ability === "successful_hq_run_corp_pay_to_retain_hq")
    return say("retainHq", {
      retained: known(n("retainedCount")),
      discarded: known(n("discardedCount")),
      amount:
        n("retainedCount") === undefined
          ? known(undefined)
          : n("retainedCount")! * 2,
    });
  if (isDataFortReclamationInstallPayload(p))
    return {
      ...say("fortInstall", {
        count: known(n("installedCount")),
        ice: known(n("installedIceCount")),
        roots: known(n("installedRootCount")),
        credits: known(n("temporaryCreditsProvided")),
        candidates: known(n("dataFortReclamationRezCandidateCount")),
      }),
      category: "hidden",
      visibility: "redacted",
      cardDetailLines: [],
    };
  if (isDataFortReclamationRezPayload(p))
    return say("fortRez", {
      count: known(n("rezzedCount")),
      ice: known(n("rezzedIceCount")),
      roots: known(n("rezzedRootCount")),
      temporary: known(n("temporaryCreditsSpent")),
      normal: known(n("corpCreditsSpent")),
    });
  if (s("flatlineReplacementAbility") === "installed_flatline_prevention") {
    const prevented = n("preventedAmount");
    const grip = n("gripCardsLost");
    const core = n("coreDamageRemoved");
    const handSize = n("runnerMaxHandSizeAfter");
    const actions = n("runnerActionsPerTurnOverride");
    const damageType = s("damageType");
    if (
      !sourceId ||
      !name(sourceId) ||
      prevented === undefined ||
      grip === undefined ||
      core === undefined ||
      handSize === undefined ||
      actions === undefined ||
      b("permanentMeatDamagePrevention") !== true ||
      !["net", "meat", "core", "brain"].includes(damageType ?? "")
    )
      throw Error("chronicle_installed_flatline_replacement_binding_missing");
    return {
      ...say(
        "installedFlatlinePrevention",
        {
          prevented,
          grip,
          core,
          handSize,
          actions,
          damage: t(`damageType.${damageType}`),
        },
        undefined,
        "danger",
      ),
      importance: "critical",
    };
  }
  if (ability === "arasaka_owns_you_flatline_replacement")
    return {
      ...say(
        "flatlineReplaced",
        {
          prevented: known(n("preventedAmount", "originalAmount")),
          drawn: known(n("drawnCards")),
          tags: known(n("removedTags")),
          core: known(n("coreDamageRemoved")),
          debt: known(n("futureAgendaPointForfeitPending")),
        },
        undefined,
        "danger",
      ),
      importance: "critical",
    };
  if (s("imminentEventType") === "runner_installed_trash") {
    const cause =
      name(d("trashPreventionCauseDefinitionId")) ??
      detail("trashPreventionEffect");
    const targetNames = titles("trashPreventionTargetDefinitionIds");
    const targets =
      targetNames.join(", ") ||
      detail("trashPreventionCards", {
        count: known(n("trashPreventionTargetCount")),
      });
    if (b("eventModificationWindowOpened"))
      return say(
        "trashPreventionOpened",
        { cause, targets },
        undefined,
        "danger",
      );
    if (s("eventModificationDecision") === "payment_pending")
      return say(
        "trashPreventionPayment",
        { cause, targets, credits: known(n("trashPreventionPaymentCredits")) },
        undefined,
        "danger",
      );
    if (s("eventModificationDecision") === "select_targets")
      return say(
        "trashPreventionTargetChoice",
        { targets },
        undefined,
        "danger",
      );
    if (s("eventModificationDecision") === "pass")
      return s("eventModificationOutcome") === "next_window_opened"
        ? say(
            "trashPreventionStageDeclined",
            { cause, targets },
            detail("trashPreventionPending"),
            "danger",
          )
        : say(
            "trashPreventionDeclined",
            { cause, targets, count: known(n("trashedCount")) },
            undefined,
            "danger",
          );
    if (s("eventModificationDecision") === "apply" && b("enteredMaintenance")) {
      const protectedTitles = titles("preventedPublicCardDefinitionIds");
      const protectedTargets =
        protectedTitles.join(", ") ||
        detail("trashPreventionCards", {
          count: known(n("preventedTrashCount")),
        });
      return say(
        "trashPreventionOverloaded",
        {
          cause,
          targets: protectedTargets,
          credits: known(n("paidCredits")),
        },
        s("eventModificationOutcome") === "next_window_opened"
          ? detail("trashPreventionPending")
          : detail("trashPreventionRemaining", {
              count: known(n("trashedCount")),
            }),
        "danger",
      );
    }
  }
  if (
    s("imminentEventType") === "runner_installed_trash" &&
    s("eventModificationDecision") === "apply" &&
    n("preventedTrashCount") !== undefined &&
    n("preventedTrashCount")! > 0
  ) {
    if (!sourceId || !name(sourceId))
      throw new Error("chronicle_trash_prevention_source_missing");
    const targetTitles = cardDefinitionIdsFromCsv(
      p.preventedPublicCardDefinitionIds,
    ).map(name);
    if (targetTitles.some((title) => title === undefined))
      throw new Error("chronicle_trash_prevention_target_missing");
    const targets = targetTitles.join(", ");
    return say(targets ? "trashPreventionWithTargets" : "trashPrevention", {
      count: n("preventedTrashCount")!,
      targets,
    });
  }
  if (
    s("imminentEventType") === "damage" &&
    b("eventModificationWindowOpened")
  ) {
    const amount = n("imminentDamageAmount");
    const damageType = s("imminentDamageType");
    const affectedSide = s("affectedSide");
    if (
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      !["net", "meat", "core"].includes(damageType ?? "") ||
      (affectedSide !== "runner" && affectedSide !== "corp")
    )
      throw Error("chronicle_damage_window_binding_missing");
    const damageSource =
      name(d("eventModificationCauseDefinitionId")) ?? source;
    const sources = titles("damagePreventionSourceDefinitionIds").join(", ");
    const opening =
      s("eventModificationKind") === "prevent" && sources
        ? say(
            "damagePreventionOpened",
            {
              source: damageSource,
              amount,
              damage: t(`damageType.${damageType}`),
              sources,
            },
            undefined,
            "danger",
          )
        : say(
            "damageModificationOpened",
            {
              source: damageSource,
              amount,
              damage: t(`damageType.${damageType}`),
              target: t(`side.${affectedSide}`),
            },
            undefined,
            "danger",
          );
    if (
      action !== "resolve_choice" ||
      s("actor") !== "corp" ||
      !Object.hasOwn(p, "ambushPaidCost")
    )
      return opening;
    const accessSource = name(
      d("accessEffectSourceDefinitionId", "ambushDefinitionId"),
    );
    const paid = n("ambushPaidCost");
    if (
      !accessSource ||
      paid === undefined ||
      !Number.isSafeInteger(paid) ||
      paid < 0
    )
      throw Error("chronicle_access_damage_payment_binding_missing");
    const payment = say("ambushPaid", { source: accessSource, amount: paid });
    return { ...opening, title: payment.title + " · " + opening.title };
  }
  const preventionResult = (entry: ReturnType<typeof say>, title: string) => {
    const consequences: string[] = [];
    const paid = n("paidCredits");
    if (paid !== undefined)
      consequences.push(detail("preventionCreditsPaid", { amount: paid }));
    if (b("enteredMaintenance"))
      consequences.push(detail("preventionMaintenance", { source: title }));
    if (b("sourceTrashed"))
      consequences.push(detail("sourceTrashed", { source: title }));
    return { ...entry, title: [entry.title, ...consequences].join(" ") };
  };
  if (
    s("imminentEventType") === "damage" &&
    s("eventModificationDecision") === "pass" &&
    b("damageResolved")
  ) {
    const sources = titles("damagePreventionSourceDefinitionIds").join(", ");
    return say(
      sources
        ? "damagePreventionDeclinedWithSources"
        : "damagePreventionDeclined",
      {
        sources,
        source:
          name(d("eventModificationCauseDefinitionId")) ?? t("card.unknown"),
        amount: known(n("damageAmount")),
        damage: t(`damageType.${s("damageType") ?? "unknown"}`),
      },
      undefined,
      "danger",
    );
  }
  if (s("imminentEventType") === "add_tag" && s("eventModificationDecision")) {
    if (s("eventModificationDecision") === "pass")
      return say(
        "tagPreventionDeclined",
        {
          source:
            name(d("eventModificationCauseDefinitionId")) ?? t("card.unknown"),
          final: known(n("finalAmount", "tagsAdded")),
        },
        undefined,
        "danger",
      );
    const preventionId =
      (b("sourceTrashed") ? d("trashedCardDefinitionId") : undefined) ??
      sourceId;
    const preventionTitle =
      name(preventionId) ??
      (b("sourceTrashed") ? s("trashedCardTitle") : undefined) ??
      (preventionId === sourceId ? source : t("card.unknown"));
    return {
      ...preventionResult(
        say(
          "tagPrevention",
          {
            source: preventionTitle,
            prevented: known(n("preventedTags")),
            final: known(n("finalAmount", "tagsAdded")),
            decision: detail(
              s("eventModificationDecision") === "apply" ? "used" : "declined",
            ),
          },
          undefined,
          "danger",
        ),
        preventionTitle,
      ),
      chips: [preventionTitle],
      ...(preventionId === undefined ? {} : { cardDefinitionId: preventionId }),
      cardTitle: preventionTitle,
    };
  }
  if (s("imminentEventType") === "damage" && s("damageType")) {
    const damage = t(`damageType.${s("damageType")}`);
    const sources = titles("damagePreventionSourceDefinitionIds").join(", ");
    if (s("eventModificationDecision") === "pass" && sources)
      return say(
        "damagePreventionDeclinedPending",
        {
          amount: known(n("damageAmount", "originalAmount")),
          damage,
          sources,
        },
        s("eventModificationOutcome") === "next_window_opened"
          ? detail("damagePreventionPending")
          : undefined,
        "danger",
      );
    if (s("eventModificationDecision") === "apply" && b("enteredMaintenance")) {
      if (
        !sourceId ||
        !name(sourceId) ||
        n("preventedAmount") === undefined ||
        n("finalAmount") === undefined
      )
        throw Error("chronicle_maintenance_prevention_binding_missing");
      return preventionResult(
        say(
          "damagePreventionOverloaded",
          {
            prevented: n("preventedAmount")!,
            final: n("finalAmount")!,
            damage,
          },
          s("eventModificationOutcome") === "next_window_opened"
            ? detail("damagePreventionPending")
            : undefined,
          "danger",
        ),
        name(sourceId)!,
      );
    }
  }
  if (
    s("eventModificationDecision") === "apply" &&
    n("preventedAmount") !== undefined
  )
    return preventionResult(
      say(
        "damagePrevention",
        {
          prevented: n("preventedAmount")!,
          final: known(n("damageAmount", "finalAmount")),
        },
        undefined,
        "danger",
      ),
      source,
    );

  if (b("classicIndiscriminateResponseTeam") === true) {
    if (s("interventionDecision") === "decline")
      return { ...say("gripShuffleDeclined"), importance: "important" };
    const count = n("runnerGripShuffledIntoStackCount");
    const drawn = n("runnerCardsDrawnAfterGripShuffle");
    return {
      ...(count === undefined || drawn === undefined
        ? say("gripShuffleResultMissing")
        : say("gripShuffled", { count, drawn })),
      importance: "important",
    };
  }

  const stackInstall =
    hidden === "search_stack" && s("searchDestination") === "install_program";
  if (
    hidden === "self_modifying_code_install_program" ||
    (hidden === "hidden_stack_program_install" &&
      s("publicRevealKind") === "reveal" &&
      d("publicRevealDefinitionId") !== undefined) ||
    stackInstall ||
    hidden === "sneak_preview_install_program"
  ) {
    const deferred =
      b("installDeferredForMemory") === true ||
      b("installPendingMemoryTrash") === true;
    const installed =
      b("installed") === true ||
      b("installSucceeded") === true ||
      s("searchDestination") === "runner_rig";
    const publicStackSearch = stackInstall && s("searchReveal") === "public";
    const searchSourceTitle = name(d("sourceDefinitionId")) ?? s("sourceTitle");
    const showSearchSource =
      !publicStackSearch || searchSourceTitle !== undefined;
    return say(
      deferred
        ? "programPendingMu"
        : installed
          ? showSearchSource
            ? "programInstalled"
            : "programInstalledFromStack"
          : showSearchSource
            ? "programNotInstalled"
            : "programNotInstalledFromStack",
      {
        ...(searchSourceTitle ? { source: searchSourceTitle } : {}),
        program:
          name(
            d(
              "publicRevealDefinitionId",
              "installedProgramDefinitionId",
              "cardDefinitionId",
            ),
          ) ??
          (publicStackSearch ? s("publicRevealTitle", "title") : undefined) ??
          context.cardTitle ??
          target,
      },
      b("temporaryInstall") === true ||
        hidden === "sneak_preview_install_program"
        ? detail("returnsAtTurnEnd")
        : undefined,
    );
  }
  if (
    hidden === "temporary_program_install" ||
    hidden === "p3_38_stack_or_trash_program_install"
  )
    return say(
      "temporaryProgramInstall",
      { program: name(d("installedProgramDefinitionId")) ?? target },
      detail("returnsAtTurnEnd"),
    );
  if (hidden === "temporary_program_install_end_turn_return")
    return say("temporaryProgramReturn", {
      count: known(n("returnedCount")),
      cards: titles("returnedCardDefinitionIds").join(", "),
    });
  if (ability === "runner_program_trash_before_install") {
    const programId = cardDefinitionIdValue(
      p.installedProgramDefinitionId ?? p.targets?.installedProgramDefinitionId,
    );
    const program = name(programId);
    if (!programId || !program)
      throw Error("chronicle_runner_program_install_target_unbound");
    const hostId = d("hostDefinitionId");
    const host = name(hostId);
    if (hostId && !host) throw Error("chronicle_program_install_host_missing");
    if (b("installDeferredForMemory") === true)
      return host
        ? say("programPendingHost", { program, host })
        : say("programPendingMu", { program });
    if (b("installed") === false)
      return say("programInstallCancelled", { program });
    const count = n("trashedCount");
    const trashedIds = cardDefinitionIdsFromCsv(s("trashedCardDefinitionIds"));
    const cards = trashedIds.map(name);
    if (
      b("installed") !== true ||
      count === undefined ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count !== trashedIds.length ||
      cards.some((title) => title === undefined)
    )
      throw Error("chronicle_runner_program_install_result_unbound");
    const used = n("memoryUsedAfter"),
      limit = n("memoryLimitAfter");
    if (host) {
      if (!count) throw Error("chronicle_program_install_host_trash_missing");
      return say("programHostedAfterTrash", {
        program,
        host,
        cards: cards.join(", "),
      });
    }
    return say(
      count > 0 ? "programInstalledAfterTrash" : "programInstalledDirect",
      { program, cards: cards.join(", ") },
      used !== undefined && limit !== undefined
        ? detail("programInstallMemoryUsage", { used, limit })
        : undefined,
    );
  }
  if (hidden === "self_modifying_code_free_mu") {
    const deferred = b("installDeferredForMemory") === true;
    return say(
      deferred ? "programPendingMu" : "programInstalled",
      {
        program:
          name(d("installedProgramDefinitionId", "publicRevealDefinitionId")) ??
          target,
      },
      deferred
        ? undefined
        : detail("muTrashed", {
            cards: titles("trashedCardDefinitionIds").join(", "),
            count: known(
              n("trashedCount", "programTrashCount", "trashedProgramCount"),
            ),
          }),
    );
  }
  if (b("uniqueCleanupResolved") === true)
    return say("uniqueCleanup", {
      card: name(d("uniqueDefinitionId")) ?? target,
      count: known(n("uniqueCleanupCount")),
    });
  if (b("runnerMemoryCheckpointResolved") === true)
    return say("memoryCheckpoint", {
      cards: titles("trashedCardDefinitionIds").join(", "),
      count: known(n("trashedCount", "trashedProgramCount")),
    });
  if (hidden === "stack_inspection_remainder")
    return say("stackInspectionOrdered", {
      count: known(n("stackRemainderCount")),
    });
  if (hidden === "p3_37_look_top_stack_take_matching") {
    const count = n("takenCardCount");
    const looked = n("privateLookCount");
    if (count === undefined || looked === 0)
      return say(
        action === "install_card"
          ? "stackInspectionInstalled"
          : "stackInspectionOpened",
        { count: known(looked) },
      );
    const cards = titles("publicRevealDefinitionIds");
    const paid = n("paidCredits");
    if (cards.length !== count || (count > 0 && paid === undefined))
      throw Error("chronicle_stack_inspection_result_unbound");
    const joined = action === "install_card" || summary?.kind === "inspection";
    const result = joined
      ? say(
          action === "install_card"
            ? "stackInspectionInstalled"
            : "stackInspectionOpened",
          { count: known(looked) },
        )
      : say(count ? "stackInspectionTaken" : "stackInspectionDeclined", {
          cards: cards.join(", "),
          count,
          paid: known(paid),
        });
    if (joined) {
      result.title +=
        " " +
        detail(count ? "stackInspectionAdded" : "stackInspectionSkipped", {
          cards: cards.join(", "),
          count,
        });
      if (paid)
        result.title +=
          " " + t("effect.creditsPaidChip", { amount: paid }) + ".";
    }
    const remainder = n("stackRemainderCount");
    if (remainder !== undefined && remainder > 0)
      result.title +=
        " " +
        detail(
          b("stackRemainderPending")
            ? "stackInspectionOrderPending"
            : "stackInspectionBottomDone",
          { count: remainder },
        );
    else if (b("shufflePerformed") && joined)
      result.title += " " + detail("stackShuffled");
    return result;
  }
  if (hidden === "sneak_preview_choose_source")
    return say("sneakSource", {
      zone:
        s("searchSource") === "runner_heap"
          ? t("server.runnerDiscard")
          : "Stack",
    });
  if (hidden === "v1911_short_circuit_search")
    return say(
      action === "resolve_choice" ? "shortCircuitChosen" : "stackSearchOpened",
      {
        program:
          name(d("publicRevealDefinitionId", "cardDefinitionId")) ??
          context.cardTitle ??
          target,
      },
    );
  if (
    hidden === "p3_37_search_stack_to_grip" &&
    (action === "play_event" || action === "activated_card_ability")
  )
    return say(
      action === "play_event" ? "stackSearchPlayed" : "stackSearchOpened",
    );
  if (
    hidden === "p3_37_search_trash_to_grip" &&
    (action === "activated_card_ability" || action === "play_event")
  )
    return say("heapSearchOpened");
  if (
    hidden === "p3_37_search_trash_to_grip" ||
    hidden === "p3_38_move_top_trash_to_grip" ||
    (b("returnedToGrip") === true && s("sourceZone") === "heap")
  )
    return say("heapToGrip", {
      card:
        name(
          d(
            "returnedCardDefinitionId",
            "targetDefinitionId",
            "targetCardDefinitionId",
            "publicRevealDefinitionId",
          ),
        ) ?? target,
      count: known(n("returnedCount", "movedCardCount", "selectedCount")),
    });
  if (hidden === "search_stack" && !stackInstall) {
    const publicReveal = s("searchReveal") === "public";
    return {
      ...say(publicReveal ? "stackToHand" : "privateStackToHand", {
        card:
          name(d("publicRevealDefinitionId", "cardDefinitionId")) ??
          (publicReveal ? s("publicRevealTitle", "title") : undefined) ??
          context.cardTitle ??
          target,
        count: known(n("selectedCount")),
      }),
      visibility: publicReveal ? "public" : "redacted",
    };
  }
  if (
    hidden === "p3_37_search_stack_to_grip" &&
    action === "resolve_choice" &&
    !d("publicRevealDefinitionId") &&
    s("publicRevealKind") !== "reveal"
  )
    return {
      ...say("privateStackToHand", { count: known(n("selectedCount")) }),
      visibility: "redacted",
    };
  if (hidden === "schematics_search_engine_expose_installed_cards_finish")
    return say("exposeReviewFinished");
  if (hidden === "expose_installed_card_finish")
    return say("exposeSingleReviewFinished", {
      card: name(d("publicRevealDefinitionId")) ?? target,
      location: chronicleServerLabel(s("exposedServerId")!, context.translate!),
    });
  if (hidden === "expose_installed_card_review")
    return say("exposeSingle", {
      card:
        name(d("publicRevealDefinitionId", "cardDefinitionId")) ??
        s("publicRevealTitle", "title") ??
        target,
      location:
        s("exposedServerLabel", "serverLabel", "targetServerLabel") ?? server,
    });
  if (
    (hidden === "expose_installed_cards_single_fort" ||
      hidden === "multi_expose_installed_corp_cards") &&
    s("publicRevealKind") === "expose"
  )
    return say("exposeMultiple", {
      count: known(n("revealedCount")),
      cards: titles("publicRevealDefinitionIds").join(", "),
      locations: s("exposedServerLabels") ?? "",
    });
  if (hidden === "schematics_search_engine_expose_installed_cards_review")
    return say(
      "schematicsReview",
      {
        count: known(n("revealedCount")),
        cards:
          publicTitles(p.publicRevealTitles).join(", ") ||
          titles("publicRevealDefinitionIds").join(", "),
      },
      detail("exposeAwaitingReview"),
      "run",
    );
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
  if (s("postPassFutureStrengthAbility") === "cancel_future_ice_strength_bonus")
    return say(
      s("decision") === "pay"
        ? "futureStrengthPrevented"
        : "futureStrengthAllowed",
      {
        amount: known(n("paidCredits", "paymentAmount")),
        strength: known(n("strengthBonusAmount")),
      },
      undefined,
      "run",
    );
  if (b("temporaryEncounterTrashed") === true)
    return say(
      b("successfulRunFinalizedAfterIntervention") === true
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
  if (b("passIceTrashProgramPrompt") === true)
    return say(
      "passProgramTrashChoice",
      { count: known(n("passIceTrashProgramCandidateCount")) },
      undefined,
      "run",
    );
  if (
    hidden === "v1922_viral_15_program_trash" ||
    (sourceId === 488 && n("programTrashCount") !== undefined)
  )
    return say(
      "viralProgramTrashed",
      {
        card: name(d("trashedCardDefinitionId")) ?? s("trashedTitle") ?? target,
        count: known(n("programTrashCount")),
      },
      undefined,
      "run",
    );
  if (action === "jack_out") {
    const number = n("jackOutIcePosition");
    const titleKey =
      number !== undefined
        ? "event.runJackedOutBeforeIce"
        : b("jackOutBeforeAccess") === true
          ? "event.runJackedOutBeforeAccess"
          : "event.runJackedOut";
    return {
      title: t(titleKey, { subject, server, number: known(number) }),
      description: detail(
        ability === "viral_15_jack_out_tax"
          ? "viralJackOut"
          : "jackOutNoAccess",
        { server, amount: known(n("jackOutAdditionalCost")) },
      ),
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
  if (n("vacuumLinkDieRoll", "rezzedIceRewindDieRoll") !== undefined)
    return say(
      b("vacuumLinkRewindApplied") === true ||
        b("rezzedIceRewindApplied") === true
        ? "vacuumRewind"
        : "vacuumNoRewind",
      {
        roll: n("vacuumLinkDieRoll", "rezzedIceRewindDieRoll")!,
        back: known(
          n("vacuumLinkRewindRezzedIceBack", "rezzedIceRewindRezzedIceBack"),
        ),
        position:
          n("vacuumLinkTargetIceIndex", "rezzedIceRewindTargetIceIndex") ===
          undefined
            ? known(undefined)
            : n("vacuumLinkTargetIceIndex", "rezzedIceRewindTargetIceIndex")! +
              1,
      },
      undefined,
      "run",
    );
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
    return say(
      "oliviaRez",
      {
        card: context.cardTitle ?? s("title") ?? source,
        amount: known(n("rezCostPaid")),
        cost: known(n("oliviaSalazarRezCostBase")),
      },
      undefined,
      "run",
    );
  if (action === "rez_ice" && s("selectedSubtypesAfterRez"))
    return say(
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
    );
  if (hidden === "v1911_aujourdoui_top5")
    return say("aujourdhui", {
      count: known(n("selectedCount")),
      cards: titles("publicRevealDefinitionIds").join(", "),
    });
  if (hidden === "p3_38_look_top_stack_show_to_corp_then_install_matching")
    return say(
      b("installed") === true ||
        (n("installedProgramCount") ?? 0) > 0 ||
        d("installedProgramDefinitionId") !== undefined
        ? "mysteryInstalled"
        : b("programFound") === false
          ? "mysteryNoProgram"
          : action === "activated_card_ability"
            ? "mysteryAwaitingReview"
            : "mysteryProgramChoice",
      {
        program:
          name(d("installedProgramDefinitionId", "publicRevealDefinitionId")) ??
          target,
        count: known(n("revealCount")),
      },
      detail(
        b("selfTrashed") === true || b("sourceTrashed") === true
          ? "sourceTrashed"
          : "sourceRemains",
        { source },
      ),
    );
  if (hidden === "shuffle_source_into_corp_rd")
    return say("sourceShuffledIntoRd", {}, undefined, "card");
  if (
    action === "stop_restricted_action_sequence" &&
    b("valuPakSequenceStopped")
  ) {
    const actions = n("valuPakRestrictedActionsForgone");
    const credits = n("valuPakTemporaryCreditsReturned");
    if (actions === undefined || credits === undefined)
      throw Error("chronicle_program_install_stop_missing");
    return say(
      "programInstallStopped",
      { actions, credits },
      undefined,
      "turn",
    );
  }
  if (
    (action === "play_event" && ability === "program_install_action_bundle") ||
    ability === "install_action_bundle"
  )
    return say(
      ability === "install_action_bundle"
        ? "installActionsOnly"
        : "installActions",
      {
        actions: known(n("gainedActions")),
        credits: known(n("temporaryProgramInstallCredits")),
        remaining: known(
          n(
            "valuPakProgramInstallActionsRemaining",
            "edgerunnerTempsInstallActionsRemaining",
          ),
        ),
      },
      undefined,
      "turn",
    );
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
  if (
    s("agendaAccessReplacement") === "delay_score_until_runner_next_turn_start"
  )
    return say(
      "agendaStealDelayed",
      { card: context.cardTitle ?? s("title") ?? source },
      detail("agendaStealDelayedDescription"),
      "agenda",
    );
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
    !s("traceLinkCreditPayments")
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
  if (action === "purge_virus_counters")
    return say(
      "virusPurge",
      { count: known(n("purgedVirusCounters", "removedCounterAmount")) },
      undefined,
      "danger",
    );
  if (action === "purge_runner_virus_counters")
    return say(
      "virusPurgeDebt",
      {
        count: known(n("purgedRunnerVirusCounters")),
        debt: known(n("actionDebtAdded")),
      },
      undefined,
      "danger",
    );
  if (action === "forgo_action")
    return say(
      "forgoDebt",
      { remaining: known(n("corpActionDebtTotalAfter")) },
      undefined,
      "turn",
    );
  if (b("advancementCounterChoiceOpened") === true)
    return say(
      "advancementDistributionOpened",
      {
        amount: known(n("advancementCounterAmount")),
      },
      undefined,
      "agenda",
    );
  if (b("advancementCounterChoiceResolved") === true) {
    const placements = advancementPlacementDetails(
      p.resolvedEffects,
      context.cardPresentationsById,
      t,
    );
    if (!placements.length) {
      if (n("addedAdvancementCounters") !== 0)
        throw Error("chronicle_advancement_result_missing");
      return say("advancementDistributionDeclined", {}, undefined, "agenda");
    }
    return say(
      summary?.kind === "overload"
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
  if (["corporate_coup", "political_coup"].includes(s("agendaAbility") ?? ""))
    return say(
      "coupTake",
      {
        amount: known(
          n("gainedCredits", "gainCreditsAmount", "removePowerCounterAmount"),
        ),
        spent: known(n("spentPowerCounters", "removePowerCounterAmount")),
        remaining: known(n("remainingPowerCounters")),
      },
      undefined,
      "economy",
    );
  if (s("shellTradersAbility") === "auto_install_after_memory_choice")
    return say(
      "shellAutoInstalled",
      { card: context.cardTitle ?? target },
      detail("freeInstalled"),
    );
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
  if (s("shellTradersAbility") === "set_aside_from_grip")
    return say("shellSetAside", {
      card: context.cardTitle ?? s("title") ?? target,
      counters: known(n("shellCounterAmount")),
    });
  if (
    ["remove_shell_counter", "start_turn_remove_shell_counter"].includes(
      s("shellTradersAbility") ??
        (sourceId === 388 ? ability : undefined) ??
        "",
    )
  )
    return say(
      "shellRemoved",
      {
        card: context.cardTitle ?? target,
        remaining: known(n("remainingCounters")),
      },
      b("installedFromSpecialZone") === true
        ? detail("freeInstalled")
        : b("shellAutoInstallPendingMemoryTrash") === true
          ? detail("muRequired")
          : undefined,
    );
  if (ability === "remove_runner_trace_counter")
    return say("traceCounterRemoved", {
      amount: known(n("removedCounterAmount")),
      remaining: known(n("remainingCounters")),
    });
  if (ability === "broken_ice_virus_counter" || ability === "pox_counter")
    return say(
      "virusTarget",
      {
        target:
          ability === "pox_counter"
            ? (s("targetServerLabel") ?? server)
            : target,
        remaining: known(n("remainingCounters", "poxCountersAfter")),
      },
      undefined,
      "run",
    );
  if (ability === "broken_ice_virus_counter_choice")
    return say(
      "virusTargetChoice",
      { count: known(n("pattelsVirusCandidateCount")) },
      undefined,
      "run",
    );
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
            : detail("privateZone"),
    });
  if (s("employeeEmpowermentStartDrawDecision"))
    return say(
      s("employeeEmpowermentStartDrawDecision") === "draw"
        ? "employeeDraw"
        : "employeeSkip",
      { amount: known(n("drawnCards")) },
    );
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
  if (action === "resolve_choice" && s("drawTaxDecision"))
    return say(
      "drawTaxChoice",
      {
        credits: known(n("drawTaxCreditsPaid")),
        tags: known(n("drawTaxTagsAdded")),
      },
      undefined,
      "danger",
    );
  if (isSecurityPurgePayload(p))
    return say(
      "securityPurge",
      {
        count: known(n("revealedCount")),
        ice: known(n("revealedIceCount")),
        installed: known(n("installedIceCount")),
        trashed: known(n("trashedCount")),
        cards: titles("publicRevealDefinitionIds").join(", "),
      },
      detail(
        b("securityPurgeTargetChoiceOpened") === true ||
          b("agendaPurgeTargetChoiceOpened") === true
          ? "securityPurgeTargets"
          : b("securityPurgeTargetChoiceResolved") === true ||
              b("agendaPurgeTargetChoiceResolved") === true
            ? "securityPurgeResolved"
            : "securityPurgeReview",
        {
          cards: titles("installedIceDefinitionIds").join(", "),
          trash: titles("trashedDefinitionIds").join(", "),
        },
      ),
      "agenda",
    );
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
      b("ambushPaymentDeclined") === true ? "ambushDeclined" : "ambushPaid",
      {
        source:
          name(d("ambushDefinitionId", "accessEffectSourceDefinitionId")) ??
          source,
        amount: known(n("ambushPaidCost")),
      },
      undefined,
      "run",
    );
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
  if (
    s("runnerEventAbility") ===
    "do_the_drine_unpreventable_core_damage_for_credits"
  )
    return say(
      "drine",
      {
        damage: known(n("damageAmount", "xValue")),
        amount: known(n("gainedCredits")),
        trashed: known(n("cardsTrashed")),
        hand: known(n("runnerMaxHandSizeAfter")),
      },
      undefined,
      "danger",
    );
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
  if (isRunCreditLossReplacementPayload(p)) {
    if (action === "play_event" && b("runnerEventRun") === true)
      return say("eventRun", {}, undefined, "run");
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
    return say("eventRun", {}, undefined, "run");
  const genericKey = (
    {
      decline_trash: "accessAcknowledged",
      move_to_set_aside: "setAside",
      move_to_removed_from_game: "removedFromGame",
      return_from_set_aside: "returnedFromSetAside",
      change_card_control: "controlChanged",
    } as Record<string, string>
  )[action];
  if (genericKey && b("hiddenZoneBarrier") !== true && !s("redactedKind"))
    return say(genericKey);
  return undefined;
}

export function chronicleEventSupplement(
  event: ChoiceEvent,
  item: ChronicleItem,
  context: Omit<ChronicleContext, "side">,
  mergedEffects: PublicResolvedGameEffect[],
  presentation: {
    viewerSide: Side;
    actorSubject: string;
    replaceGenericTitle: boolean;
  },
): ChronicleItem {
  const t = context.translate!;
  const p = event.publicPayload;
  const n = (...keys: string[]) => firstNumber(p, keys);
  const s = (...keys: string[]) => firstString(p, keys);
  const name = (id: CardDefinitionId | undefined) =>
    publicCardTitle(id, context.cardPresentationsById);
  const lines: string[] = [];
  if (typeof p.runnerTagsAfter === "number" && choiceReportsTags(p))
    lines.push(
      t(
        presentation.viewerSide === "runner"
          ? "effect.tagGainCurrentYou"
          : "effect.tagGainCurrentRunner",
        { amount: p.runnerTagsAfter },
      ),
    );
  const outcomes: string[] = trashProtectionOutcomes(p, context);
  if (!p.hostedCreditWithdrawal) {
    for (const effect of p.resolvedEffects ?? []) {
      if (
        effect.kind === "trash_source_when_empty" &&
        effect.reason === "empty_credit_reserve"
      ) {
        const source = name(effect.sourceDefinitionId);
        if (!source)
          throw Error("chronicle_empty_credit_reserve_source_missing");
        outcomes.push(t("details.hostedWithdrawalEmpty", { source }));
      }
    }
  }
  let hasCompactOutcomes = false;
  const damageDraw = firstDamageDrawPresentation(
    p,
    context.cardPresentationsById,
    t,
  );
  if (damageDraw.result && p.firstDamageDrawDecision !== true)
    outcomes.push(damageDraw.result.text);
  if (damageDraw.opened) outcomes.push(damageDraw.opened.text);
  const installationDraw = runnerInstallationDrawPresentation(
    p,
    context.cardPresentationsById,
    t,
  );
  if (p.runnerInstallationDrawDecision !== true) {
    if (installationDraw.result) outcomes.push(installationDraw.result.text);
    if (installationDraw.opened) outcomes.push(installationDraw.opened.text);
  }
  const add = (key: string, values: Record<string, string | number>) =>
    lines.push(t(`details.${key}`, values));
  const known = (v: number | undefined) => v ?? t("details.unknown");
  const action = s("actionType") ?? event.type;
  const source =
    item.cardTitle ?? s("sourceTitle", "title") ?? t("card.unknown");
  const subject = item.actor ? t(`side.${item.actor}`) : t("actor.game");
  if (
    s("imminentEventType") === "add_tag" &&
    boolean(p, "eventModificationWindowOpened") === true
  ) {
    const amount = n("imminentTagAmount");
    if (amount === undefined || !Number.isSafeInteger(amount) || amount < 1)
      throw Error("chronicle_tag_window_binding_missing");
    outcomes.push(
      t("details.tagPreventionOpened", {
        source:
          name(
            firstDefinitionId(p, [
              "eventModificationCauseDefinitionId",
              "sourceDefinitionId",
            ]),
          ) ?? source,
        amount,
      }),
    );
  }
  if (s("tagRemovalStatus") === "offered") {
    const source = name(firstDefinitionId(p, ["tagRemovalSourceDefinitionId"]));
    const amount = n("tagRemovalMaximum");
    if (!source || amount === undefined)
      throw Error("chronicle_on_play_tag_offer_missing");
    outcomes.push(t("details.onPlayTagsOffered", { source, amount }));
  }
  if (boolean(p, "runStartExposeChoice") === true)
    outcomes.push(
      t("details.runStartExposeOffered", {
        source:
          name(
            firstDefinitionId(p, ["runStartExposeChoiceSourceDefinitionId"]),
          ) ?? t("card.unknown"),
        server: chronicleServerLabel(s("serverLabel", "serverId"), t),
        amount: known(n("runStartExposeCreditCost")),
        count:
          n("runStartExposeMinTargets") === n("runStartExposeMaxTargets")
            ? known(n("runStartExposeMaxTargets"))
            : `${known(n("runStartExposeMinTargets"))}–${known(n("runStartExposeMaxTargets"))}`,
      }),
    );
  if (boolean(p, "runStartExposePaid") === true)
    outcomes.push(
      t("details.runStartExposePaid", {
        source:
          name(firstDefinitionId(p, ["runStartExposeSourceDefinitionId"])) ??
          t("card.unknown"),
        amount: known(n("runStartExposeCreditsPaid")),
      }),
    );
  if (s("runStartStrengthDecision") === "offered") {
    const ids = cardDefinitionIdsFromCsv(p.runStartStrengthSourceDefinitionIds);
    const sources = ids.map(name);
    const destination = s("runStartStrengthServerLabel");
    if (!ids.length || sources.some((source) => !source) || !destination)
      throw Error("chronicle_run_start_strength_offer_binding_missing");
    outcomes.push(
      t("details.fortIceStrengthOffered", {
        source: sources.join(", "),
        destination,
      }),
    );
  }
  // One pass can decline both run-start effects; retain both public outcomes.
  if (
    s("runStartStrengthDecision") === "declined" &&
    s("runStartIceMoveDecision") === "declined"
  ) {
    const ids = cardDefinitionIdsFromCsv(p.runStartIceMoveSourceDefinitionIds);
    const sources = ids.map(name);
    const destination = s("runStartIceMoveTargetServerLabel");
    if (!ids.length || sources.some((source) => !source) || !destination)
      throw Error("chronicle_fort_ice_move_decline_binding_missing");
    outcomes.push(
      t("details.fortIceMoveDeclined", {
        subject: presentation.actorSubject,
        source: sources.join(", "),
        destination,
      }),
    );
  }
  if (s("runStartIceMoveDecision") === "offered") {
    const ids = cardDefinitionIdsFromCsv(p.runStartIceMoveSourceDefinitionIds);
    const sources = ids.map(name);
    const destination = s("runStartIceMoveTargetServerLabel");
    if (!ids.length || sources.some((source) => !source) || !destination)
      throw new Error("chronicle_fort_ice_move_offer_binding_missing");
    add("fortIceMoveOffered", { source: sources.join(", "), destination });
  }
  if (
    s("runStartIceSwapDecision") === "offered" ||
    (s("runStartIceSwapDecision") === "declined" &&
      (s("runStartStrengthDecision") === "declined" ||
        s("runStartIceMoveDecision") === "declined"))
  ) {
    const ids = cardDefinitionIdsFromCsv(p.runStartIceSwapSourceDefinitionIds);
    const sources = ids.map(name),
      destination = s("runStartIceSwapTargetServerLabel");
    if (!ids.length || sources.some((source) => !source) || !destination)
      throw Error("chronicle_fort_ice_swap_window_binding_missing");
    outcomes.push(
      t(
        s("runStartIceSwapDecision") === "offered"
          ? "details.fortIceSwapOffered"
          : "details.fortIceSwapDeclined",
        {
          subject: presentation.actorSubject,
          source: sources.join(", "),
          destination,
        },
      ),
    );
  }
  if (
    boolean(p, "replacementWindowOpened") === true &&
    p.damagePreventionCauseDefinitionId !== undefined
  ) {
    const cause = name(
      firstDefinitionId(p, ["damagePreventionCauseDefinitionId"]),
    );
    const amount = n("damagePreventionAmount");
    const damageType = s("damagePreventionType");
    if (
      !cause ||
      amount === undefined ||
      !["net", "meat", "core", "brain"].includes(damageType ?? "")
    )
      throw Error("chronicle_damage_prevention_opening_binding_missing");
    outcomes.push(
      t("details.damageReplacementOpened", {
        source: cause,
        amount,
        damage: t(`damageType.${damageType}`),
      }),
    );
  }
  for (const effect of mergedEffects) {
    if (
      (p.corpDiscardSelectionStarted === true ||
        p.strategicPlanningGroupChoiceResolved === true) &&
      effect.kind === "draw_cards" &&
      effect.sourceDefinitionId === p.sourceDefinitionId &&
      effect.amount ===
        (p.strategicPlanningGroupChoiceResolved
          ? p.strategicPlanningGroupDrawnCardCount
          : p.corpDiscardDrawnCount)
    )
      continue;
    if (
      p.printedSubroutineDrawDeclined === true &&
      effect.kind === "draw_cards" &&
      effect.amount === 0
    )
      continue;
    if (effect.visibility !== "public") continue;
    if (effect.kind === "counter_change" && effect.counterMutation) {
      outcomes.push(
        chronicleCounterMutationResult(
          effect,
          context.cardPresentationsById,
          t,
        ),
      );
      hasCompactOutcomes = true;
      continue;
    }
    const amount = firstNumber(effect as Record<string, unknown>, ["amount"]);
    const key =
      (presentation.replaceGenericTitle && effect.side === item.actor
        ? MERGED_ABILITY_EFFECT_KEYS[effect.kind]
        : undefined) ?? MERGED_EFFECT_KEYS[effect.kind];
    if (!key) continue;
    if (
      (effect.kind === "take_hosted_credits" &&
        n("hostedCreditsTaken") !== undefined) ||
      (effect.kind === "add_hosted_credits" &&
        n("hostedCreditsAdded") !== undefined &&
        !["install_card", "rez_card", "rez_ice"].includes(action) &&
        s("drawInstallStatus") !== "installed")
    )
      continue;
    const sourceCardResult =
      effect.kind === "add_hosted_credits" ||
      effect.kind === "trash_source" ||
      effect.kind === "trash_source_when_empty";
    const compactKey =
      context.omitTurnActorPrefix &&
      item.cardDefinitionId !== undefined &&
      effect.sourceDefinitionId === item.cardDefinitionId &&
      (sourceCardResult || effect.side !== undefined)
        ? COMPACT_MERGED_EFFECT_KEYS[effect.kind]
        : undefined;
    if (compactKey) {
      const result = t(`details.${compactKey}`, {
        amount: known(amount),
        damage: t(`damageType.${string(effect.damageType) ?? "unknown"}`),
      });
      outcomes.push(
        !sourceCardResult && effect.side !== item.actor
          ? t("details.compactForSide", {
              subject:
                effect.side === presentation.viewerSide
                  ? t("actor.you")
                  : t(`side.${effect.side}`),
              result,
            })
          : result,
      );
      hasCompactOutcomes = true;
      continue;
    }
    outcomes.push(
      t(`details.${key}`, {
        damage: t(`damageType.${string(effect.damageType) ?? "unknown"}`),
        amount: known(amount),
        subject: presentation.replaceGenericTitle
          ? effect.side === presentation.viewerSide
            ? t("actor.you")
            : !effect.side || effect.side === item.actor
              ? presentation.actorSubject
              : t(`side.${effect.side}`)
          : effect.side
            ? t(`side.${effect.side}`)
            : subject,
        source:
          name(effect.sourceDefinitionId) ??
          string(effect.sourceTitle) ??
          source,
      }),
    );
  }
  if (
    n("hostedCreditsAfter") !== undefined &&
    n("hostedCreditsAfter") !==
      p.hostedCreditWithdrawal?.resolved?.storedCredits
  )
    add("hostedRemaining", { amount: n("hostedCreditsAfter")! });
  if (n("recurringCreditsLoaded") !== undefined)
    add("recurringLoaded", { amount: n("recurringCreditsLoaded")! });
  if (
    boolean(p, "sourceTrashed") === true &&
    !mergedEffects.some(
      (e) => e.kind === "trash_source" || e.kind === "trash_source_when_empty",
    )
  ) {
    if (
      p.imminentEventType === "add_tag" &&
      (p.tagCreditStatus || p.tagTollStatus)
    ) {
      const reaction = name(firstDefinitionId(p, ["sourceDefinitionId"]));
      if (!reaction) throw Error("chronicle_tag_reaction_source_missing");
      outcomes.push(t("details.sourceTrashed", { source: reaction }));
    } else if (action === "activated_card_ability")
      outcomes.push(t("details.sourceTrashed", { source }));
    else add("sourceTrashed", { source });
  }
  if (
    s("hiddenZoneAction") === "successful_run_temporary_encounter" &&
    n("rezCostPaid") !== undefined
  )
    add("rezPaid", { amount: n("rezCostPaid")! });
  if (
    n("revealedCount") !== undefined &&
    s("accessReplacement") === "reveal_rd_until_agenda_store_in_hq"
  )
    add("revealedCount", { count: n("revealedCount")! });
  if (action === "install_card" || s("drawInstallStatus") === "installed") {
    const total = n("installCostPaid", "iceInstallTotalCost");
    if (
      total !== undefined &&
      !(
        event.choiceSummary?.kind === "search" && total === p.drawInstallCredits
      )
    )
      add("installCost", { total });
    const payments = [
      ["runnerInstallNormalCreditsPaid", "paymentPool"],
      ["runnerInstallHostedCreditsPaid", "paymentHosted"],
      ["runnerInstallTemporaryCreditsPaid", "paymentTemporary"],
      ["iceInstallAdditionalCost", "paymentExtra"],
    ] as const;
    for (const [field, key] of payments)
      if (n(field) !== undefined && n(field)! > 0)
        add(key, { amount: n(field)! });
    const replacements = cardDefinitionIdsFromCsv(p.trashedDeckDefinitionIds)
      .map(name)
      .filter(Boolean)
      .join(", ");
    if (replacements) add("replacedDecks", { cards: replacements });
  }
  if (
    (action === "rez_card" || action === "rez_ice") &&
    n("rezCostPaid") !== undefined
  )
    add("rezPaid", { amount: n("rezCostPaid")! });
  if (action === "score_agenda" || action === "steal_agenda") {
    if (
      s("agendaAccessReplacement") !==
        "delay_score_until_runner_next_turn_start" &&
      s("agendaAccessReplacement") !== "install_as_runner_program" &&
      (n("agendaPoints") !== undefined || context.agendaPoints != null)
    )
      outcomes.push(
        t("details.agendaPoints", {
          amount:
            (n("agendaPoints") ?? context.agendaPoints!) +
            (n("agendaPointBonus") ?? 0),
        }),
      );
    if (n("onScoreGainCredits") !== undefined)
      add("mergedGain", { subject, source, amount: n("onScoreGainCredits")! });
    if (n("onScoreLoseCredits") !== undefined)
      add("mergedLose", { subject, source, amount: n("onScoreLoseCredits")! });
    if (n("overadvanceRecurringCredits") !== undefined)
      add("zurich", {
        overadvance: known(n("projectZurichOveradvance")),
        amount: n("overadvanceRecurringCredits")!,
      });
    if (n("stealAdditionalCost", "stealCost") !== undefined)
      add("stealCost", {
        amount: n("stealAdditionalCost", "stealCost")!,
        sources: s("stealCostSourceTitles") ?? "",
      });
  }
  if (action === "pump_breaker") {
    if (boolean(p, "aiPumpPresentation") === true)
      add("pumpTotal", {
        count: known(n("pumpCount")),
        strength: known(n("pumpStrengthTotal")),
        before: known(n("pumpStrengthStart")),
        after: known(n("breakerStrengthAfter")),
        paid: known(n("pumpCreditCostTotal")),
      });
    else
      add("pumpDetails", {
        strength:
          n("pumpStrengthAmount") === undefined
            ? known(undefined)
            : `${n("pumpStrengthAmount")! >= 0 ? "+" : "−"}${Math.abs(n("pumpStrengthAmount")!)}`,
        duration: s("pumpStrengthDuration") ?? "current_encounter",
        after: known(n("breakerStrengthAfter")),
        cost: known(n("pumpBreakerCreditCost")),
      });
  }
  if (
    action === "break_subroutine" &&
    n("breakSubroutineTotalCost", "breakSubroutineCreditCost") !== undefined
  ) {
    add("breakCost", {
      amount: n("breakSubroutineTotalCost", "breakSubroutineCreditCost")!,
    });
    if ((n("breakSubroutineAdditionalCost") ?? 0) > 0)
      add("breakSurcharge", { amount: n("breakSubroutineAdditionalCost")! });
  }
  if (n("runnerMemoryUsedAfter", "memoryUsedAfter") !== undefined)
    add("memoryAfter", {
      used: n("runnerMemoryUsedAfter", "memoryUsedAfter")!,
      limit: known(n("runnerMemoryLimitAfter", "memoryLimitAfter")),
    });
  if (n("memoryFreed") !== undefined)
    add("memoryFreed", { amount: n("memoryFreed")! });
  if (
    event.choiceSummary?.kind !== "search" &&
    event.choiceSummary?.kind !== "inspection" &&
    (boolean(p, "shuffled") === true ||
      boolean(p, "searchShuffleAfter") === true ||
      boolean(p, "shufflePerformed") === true)
  )
    add("stackShuffled", {});
  if (
    (n("baseAccessCount") ?? 1) > 1 &&
    n("serverCardsTotal") !== undefined &&
    action !== "access_card"
  )
    add("storedAccessCount", { amount: n("serverCardsTotal")! });
  if (action === "access_card" && (n("highlighterAccessBonus") ?? 0) > 0)
    add("highlighterAccess", {
      counters: known(n("highlighterCounterCount")),
      number:
        n("accessIndex") === undefined
          ? known(undefined)
          : n("accessIndex")! + 1,
      total: known(n("effectiveAccessCount")),
    });
  if (
    action === "trash_accessed_card" &&
    boolean(p, "freeAccessTrash") === true
  )
    add("freeAccessTrash", {});
  if (
    n("citySurveillanceCreditsPaid", "drawTaxCreditsPaid") !== undefined ||
    n(
      "citySurveillanceTagsAdded",
      "citySurveillanceTags",
      "drawTaxTagsAdded",
      "drawTaxTags",
    ) !== undefined
  )
    add("citySurveillance", {
      credits: known(n("citySurveillanceCreditsPaid", "drawTaxCreditsPaid")),
      tags: known(
        n(
          "citySurveillanceTagsAdded",
          "citySurveillanceTags",
          "drawTaxTagsAdded",
          "drawTaxTags",
        ),
      ),
    });
  if (action === "advance_card" && s("serverLabel"))
    add("selectedServer", { server: s("serverLabel")! });
  if (n("passedIcePosition") !== undefined)
    add("passedIce", { number: n("passedIcePosition")! });
  if (n("selectedTargetIcePosition") !== undefined)
    add("selectedIce", {
      card: s("selectedTargetLabel") ?? t("card.unknown"),
      server: s("selectedTargetServerLabel") ?? t("server.newRemote"),
      number: n("selectedTargetIcePosition")!,
    });
  else if (s("selectedServerLabel"))
    add("selectedServer", { server: s("selectedServerLabel")! });
  if (n("exposedIndex") !== undefined)
    add("exposedPosition", {
      area: s("exposedArea") === "ice" ? "ICE" : t("details.root"),
      number: n("exposedIndex")! + 1,
    });
  if (n("temporaryProgramReturnedCount") !== undefined)
    add("returnedPrograms", { count: n("temporaryProgramReturnedCount")! });
  if (
    n("pendingTrashCount") !== undefined &&
    boolean(p, "agendaPurgeTargetChoiceOpened") === true
  )
    add("pendingTrash", { count: n("pendingTrashCount")! });
  if (boolean(p, "fangRunEnded") === true)
    add("fangLock", { cost: known(n("fangRunLockCreditCost")) });
  if (n("hackerTrackerCountersAdded") !== undefined)
    add("hackerTracker", { amount: n("hackerTrackerCountersAdded")! });
  if (s("purgedCounterSummary"))
    for (const entry of s("purgedCounterSummary")!.split(";")) {
      const match = /^(?:[^:]+:)?([a-z_]+)=(\d+)$/.exec(entry);
      if (match)
        add("purgedType", {
          counter: counterTitle(match[1], t),
          amount: Number(match[2]),
        });
    }
  if (action === "forgo_action" && n("corpActionDebtTotalBefore") !== undefined)
    add("debtPaid", {
      paid: known(n("actionDebtPaid")),
      before: n("corpActionDebtTotalBefore")!,
    });
  if (!lines.length && !outcomes.length) return item;
  return {
    ...item,
    title:
      presentation.replaceGenericTitle && hasCompactOutcomes
        ? t("details.abilityWithOutcomes", {
            subject: presentation.actorSubject,
            source,
            outcomes: outcomes
              .map((outcome) => outcome.replace(/\.$/u, ""))
              .join(" · "),
          })
        : presentation.replaceGenericTitle && outcomes.length
          ? outcomes.join(" ")
          : hasCompactOutcomes
            ? t("details.actionWithOutcomes", {
                action: item.title.replace(/\.$/u, ""),
                outcomes: outcomes
                  .map((outcome) => outcome.replace(/\.$/u, ""))
                  .join(" · "),
              })
            : [item.title, ...outcomes].join(" "),
    description: [item.description, ...lines].filter(Boolean).join(" "),
  };
}

const MERGED_EFFECT_KEYS: Record<string, string> = {
  gain_credits: "mergedGain",
  lose_credits: "mergedLose",
  draw_cards: "mergedDraw",
  gain_actions: "mergedActions",
  damage: "mergedDamage",
  add_tags: "mergedTags",
  remove_tags: "mergedRemoveTags",
  add_hosted_credits: "mergedHosted",
  take_hosted_credits: "mergedTakeHosted",
  trash_source: "sourceTrashed",
  trash_source_when_empty: "sourceTrashed",
};

const MERGED_ABILITY_EFFECT_KEYS: Record<string, string> = {
  gain_credits: "abilityGain",
  draw_cards: "abilityDraw",
};

const COMPACT_MERGED_EFFECT_KEYS: Record<string, string> = {
  gain_credits: "compactGain",
  lose_credits: "compactLose",
  draw_cards: "compactDraw",
  gain_actions: "compactActions",
  damage: "compactDamage",
  add_tags: "compactTags",
  add_hosted_credits: "compactHosted",
  take_hosted_credits: "compactTakeHosted",
  trash_source: "compactSourceTrashed",
  trash_source_when_empty: "compactSourceTrashed",
};

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}
function string(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
function firstDefinitionId(
  p: Record<string, unknown>,
  keys: readonly string[],
): CardDefinitionId | undefined {
  return keys
    .map((key) => cardDefinitionIdValue(p[key]))
    .find((id) => id !== undefined);
}

function firstString(
  p: Record<string, unknown>,
  keys: string[],
): string | undefined {
  for (const key of keys) {
    const value = string(p[key]) ?? string(record(p.targets)?.[key]);
    if (value !== undefined) return value;
  }
  return undefined;
}
function firstNumber(
  p: Record<string, unknown>,
  keys: string[],
): number | undefined {
  for (const key of keys)
    for (const value of [p[key], record(p.amounts)?.[key]])
      if (typeof value === "number" && Number.isFinite(value)) return value;
  return undefined;
}
function boolean(p: Record<string, unknown>, key: string): boolean | undefined {
  const value = p[key] ?? record(p.targets)?.[key];
  return typeof value === "boolean" ? value : undefined;
}
function publicTitles(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : typeof value === "string"
      ? value.split("||").filter(Boolean)
      : [];
}

export function chronicleEffectDetail(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
  base: ChronicleItem,
  side: Side,
  t: ChronicleTranslate,
  catalog?: PublicCardPresentationsById,
): Partial<ChronicleItem> | undefined {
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
  const publicAccess =
    effect.visibility === "hidden_info_barrier" &&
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
    return say("breakerCounterChoice", {}, "run");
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
      mutation.counterType !== "breaker_strength_penalty" ||
      mutation.operation !== "add"
    )
      throw Error("chronicle_breaker_counter_result_binding_missing");
    return say(
      "breakerCounterResult",
      { target, amount: mutation.amount, total: mutation.after },
      "run",
    );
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
    if (
      !sourceId ||
      !card ||
      !Number.isSafeInteger(price) ||
      price < 0 ||
      !effect.serverId
    )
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
  if (
    effect.kind === "gain_credits" &&
    effect.reason === "start_of_turn" &&
    effect.serverId
  ) {
    if (!sourceId || !s("serverLabel") || n("amount") === undefined)
      throw Error("chronicle_fort_turn_income_binding_missing");
    return say("fortTurnIncome", { server: s("serverLabel")! }, "economy");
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
  if (effect.kind === "add_hosted_credits")
    return say("hostedAdded", {}, "economy");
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
    effect.kind === "trash_source_when_empty" ||
    effect.kind === "trash_source"
  )
    return say(
      effect.reason === "run_start" ? "sourceTrashedRunStart" : "sourceTrashed",
    );
  if (effect.kind === "pay_credits_or_lose_game")
    return {
      ...say(
        p.gameLost === true ? "leavePlayLost" : "leavePlayPaid",
        { paid: known(n("paidCredits")) },
        p.gameLost === true ? "danger" : "economy",
      ),
      importance: p.gameLost === true ? "critical" : "important",
    };
  if (effect.kind === "gain_actions") return say("actionsGained", {}, "turn");
  if (effect.kind === "lose_actions") return say("actionsLost", {}, "turn");
  if (effect.kind === "bad_publicity")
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
    if (subtype === "deflect_run") {
      const redirected = boolean(ep, "deflectedRun") === true;
      const opened = boolean(ep, "deflectorChoiceOpened") === true;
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
      return say(
        ep.eventModificationWindowOpened === true &&
          ep.imminentEventType === "damage" &&
          ep.damageResolved !== true
          ? "subroutineDamageWindow"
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
      );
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

const COUNTER_TYPES = new Set([
  "strength_penalty",
  "puzzle",
  "acid",
  "leech",
  "strain",
  "data_raven",
  "doppelganger",
  "cerberus",
  "mastiff",
  "crying",
  "garbage",
  "tax",
  "vienna",
  "pipe",
  "spy",
  "bit",
  "virus",
  "power",
  "credit",
  "recurring",
  "shell",
  "advancement",
  "agenda",
  "pox",
  "pattel",
  "cockroach",
  "cascade",
  "skivviss",
  "socket",
  "highlighter",
  "scaldan",
]);
const SUBROUTINE_OUTCOMES = new Set([
  "corp_gain_credit",
  "runner_lose_credits",
  "runner_lose_actions",
  "give_runner_tag",
  "initiate_trace",
  "set_run_encounter_tax",
  "set_run_break_subroutine_cost_modifier",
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

function counterTitle(
  type: string | undefined,
  t: ChronicleTranslate,
  amount?: number,
): string {
  const canonical = type ? (COUNTER_ALIASES[type] ?? type) : undefined;
  return canonical && COUNTER_TYPES.has(canonical)
    ? t(`details.counter_${canonical}`, { amount: amount ?? "unknown" })
    : t("details.counterUnknown");
}
const COUNTER_ALIASES: Record<string, string> = {
  trace_tag_counter: "data_raven",
  link_reduction_counter: "doppelganger",
  doppelganger_antibody: "doppelganger",
  breaker_strength_penalty: "strength_penalty",
  pattel_antibody: "pattel",
  socket_archives: "socket",
  socket_hq: "socket",
  socket_rd: "socket",
  recurring_credit: "recurring",
};

const germanChronicleTranslate = createTranslator({
  locale: "de",
  messages: deMessages,
  namespace: "Chronicle",
  onError: (error) => {
    throw error;
  },
}) as unknown as ChronicleTranslate;

/** Canonical counter facts drive both localized and default German outcomes. */
export function chronicleCounterMutationResult(
  effect: PublicResolvedGameEffect,
  catalog?: PublicCardPresentationsById,
  t: ChronicleTranslate = germanChronicleTranslate,
): string {
  const mutation = effect.counterMutation;
  if (!mutation) throw Error("chronicle_counter_mutation_missing");
  const scope = mutation.scope;
  const card =
    publicCardTitle(effect.cardDefinitionId, catalog) ?? effect.cardTitle;
  let target: string;
  if (scope.kind === "installed_corp_card") {
    const match = /^(ice|root):(0|[1-9]\d*)$/u.exec(scope.positionKey);
    if (
      !match ||
      match[1] !== scope.area ||
      !Number.isSafeInteger(Number(match[2]) + 1)
    )
      throw Error("chronicle_counter_position_invalid");
    const location = t(
      scope.area === "ice"
        ? "details.counterTargetIce"
        : "details.counterTargetRoot",
      {
        server: chronicleServerLabel(scope.serverId, t),
        position: Number(match[2]) + 1,
      },
    );
    target = card
      ? t("details.counterTargetNamed", { card, location })
      : location;
  } else if (scope.kind === "server") {
    target = chronicleServerLabel(scope.serverId, t);
  } else if (scope.kind === "side" || scope.kind === "shared_pool") {
    target = t(`side.${scope.kind === "side" ? scope.side : scope.ownerSide}`);
  } else if (scope.kind === "public_card") {
    target = card ?? t("card.unknown");
  } else if (scope.kind === "game") {
    target = t("actor.game");
  } else {
    throw Error("chronicle_counter_scope_invalid");
  }
  const keys = {
    remove: "counterMutationRemoved",
    purge: "counterMutationRemoved",
    add: "counterMutationAdded",
    set: "counterMutationSet",
    refresh: "counterMutationRefreshed",
  } as const;
  const result = t(`details.${keys[mutation.operation]}`, {
    target,
    counter: counterTitle(mutation.counterType, t, mutation.amount),
    changed: mutation.amount,
    remaining: mutation.after,
  });
  if (
    effect.paidCredits !== undefined &&
    (!Number.isSafeInteger(effect.paidCredits) || effect.paidCredits < 0)
  )
    throw Error("chronicle_counter_payment_invalid");
  return effect.paidCredits !== undefined && effect.paidCredits > 0
    ? `${t("effect.creditsPaidChip", { amount: effect.paidCredits })}; ${result}`
    : result;
}
