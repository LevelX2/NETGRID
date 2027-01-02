import { actionWithOutcomes } from "./wording";
import { appendCorpRunTemporaryCreditOutcomes } from "./run-temporary-credits";
import { scorePayoutText } from "./effect-outcomes";
import { publicityTradeItem } from "./chronicle-runner-bad-publicity";
import { accessPositionFromPayload } from "../../actions/access-progress";
import { endTurnSourceTrash } from "./leave-play-payment";
import { rezPayment, rezPaymentText } from "./rez-payment";
import { isPaymentSupport } from "./payment-support";
import {
  breakerPayment,
  breakCostReceipt,
  breakerPause,
  hasPumpDebt,
  pumpDebtText,
  pumpPayment,
} from "./breaker-payment";
import { activatedRun, activatedRunEnd, activatedRunOutcomes } from "./activated-run";
import { runCreditPaymentText, runStartLoss, runStartLossText } from "./run-credit-payment";
import { hostedCreditActionTitle, installPaymentText, paidRunnerInstallAgendaPoints, runnerInstallPayment, runnerReservePaymentText } from "./credit-payment";
import { HACKER_TRACKER_CENTRAL_ID } from "./card-ids";
import { chronicleResourceSacrificeRemoteRun } from "./resource-sacrifice-remote-run";
import { chronicleAccessedIceInstallation } from "./accessed-ice-installation";
import type { FaceupCorpHqDiscardPresentation } from "./faceup-corp-hq-discards";
import { encounterRdExchangeChronicleText } from "./encounter-rd-exchange-receipt";
import { fortTrashProtectionChronicleText } from "./fort-trash-protection-receipt";
import { fortLastIceLoopChronicleText } from "./fort-last-ice-loop-receipt";
import { cardRunDieText, cyberPsychosisChronicleText } from "./cyber-psychosis-receipt";
import { centralPileShuntChronicleText } from "./central-pile-shunt-receipt";
import { localInstallDieChronicleText } from "./local-install-die-receipt";
import { resourceControlChronicleText } from "./resource-control-receipt";
import { murphyChronicleText } from "./murphy-receipt";
import { softwareMarkerChronicleText } from "./software-marker-receipt";
import { ripCounterSinkChronicleText } from "./rip-counter-sink-receipt";
import { choiceTagGain, reportedChoiceEffect, hasCreditDecision, programMemoryStep, type ChoiceEvent } from "./resolved-choices";
import { trashProtectionOutcomes } from "./chronicle-trash-protection";
import { orderedTagOffer } from "./chronicle-tag-shield";
import { cardDefinitionIdsFromCsv } from "../../cards/card-definition-id";
import { spendLimitWindow } from "./run-spend-limit";
import { runStartMoveWindow, runStartReorderWindow } from "./run-start-movement";
import { chronicleServerLabel, runStartStrengthSources } from "./chronicle-public-location";
import {
  readDirectStackInstallSourceTrash,
  isCardDefinitionId,
  type CardDefinitionId,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import { publicCardTitle } from "../../cards/public-card-presentation";
import {
  type ChronicleContext,
  type ChronicleItem,
  type ChronicleViewer,
} from "./types";
import {
  string,
  firstDefinitionId,
  firstString,
  firstNumber,
  boolean,
} from "./detail-payload";
import { chronicleCounterMutationResult, counterTitle } from "./counter-detail";

export function chronicleEventSupplement(
  event: ChoiceEvent,
  item: ChronicleItem,
  context: Omit<ChronicleContext, "side">,
  mergedEffects: PublicResolvedGameEffect[],
  presentation: {
    viewerSide: ChronicleViewer;
    actorSubject: string;
    faceupHqDiscards: FaceupCorpHqDiscardPresentation;
    replaceGenericTitle: boolean;
    rezPaymentPresentedInTitle?: boolean;
    reportedInstallCost?: number;
    runActionReceipt?: { text: string; replacesTitle?: boolean };
    temporaryGrant?: string[];
    runStartServerId?: string;
    runStartRoll?: PublicResolvedGameEffect;
    runStartTollOffer?: string;
    reportedSourceTrash?: boolean;
    reportedDrawTax?: boolean;
  },
): ChronicleItem {
  const t = context.translate!;
  const p = event.publicPayload;
  const pause = breakerPause(p.actionType ?? event.type, p);
  const surchargeReceipt = breakCostReceipt(event);
  if (pause === "funding") return item;
  const n = (...keys: string[]) => firstNumber(p, keys);
  const s = (...keys: string[]) => firstString(p, keys);
  const name = (id: CardDefinitionId | undefined) =>
    publicCardTitle(id, context.cardPresentationsById);
  const lines: string[] = [];
  if (typeof p.runnerTagsAfter === "number" && choiceTagGain(p))
    lines.push(
      t(
        presentation.viewerSide === "runner"
          ? "effect.tagGainCurrentYou"
          : "effect.tagGainCurrentRunner",
        { amount: p.runnerTagsAfter },
      ),
    );
  const outcomes = trashProtectionOutcomes(p, context);
  appendCorpRunTemporaryCreditOutcomes(outcomes, p, t);
  if (p.scoredAgendaFreeRezChoiceOpened === true)
    outcomes.push(t("details.agendaFreeRezOffered"));
  if (p.pdcaDamageReplacementWindowOpened === true && p.actionType === "activated_card_ability") {
    const source = name(firstDefinitionId(p, ["sourceDefinitionId"]));
    const amount = n("originalDamageAmount");
    if (!source || amount === undefined) throw Error("pdca_window_unbound");
    outcomes.push(t("details.agendaDamagePending", { source, amount }));
  }
  if (isCardDefinitionId(p.handSizeReductionSourceDefinitionId) && !p.flatline) {
    const source = name(p.handSizeReductionSourceDefinitionId);
    const amount = n("damageAmount");
    const after = n("runnerMaxHandSizeAfter");
    const type = s("damageType");
    if (!source || amount === undefined || after === undefined || !type)
      throw Error("scored_damage_outcome_unbound");
    const damage = t(`damageType.${type}`);
    outcomes.push(t("details.agendaDamageResult", { source, amount, damage, after }));
  }
  const trade = publicityTradeItem(event, context.cardPresentationsById, t);
  const keepOutcomes = !!trade || hasCreditDecision(event);
  if (trade) {
    outcomes.push(trade.title);
    if (presentation.replaceGenericTitle)
      item = { ...item, cardDefinitionId: trade.cardDefinitionId, cardTitle: trade.cardTitle };
  }
  const beforeRun: string[] = [];
  const payments = (p.actionType ?? event.type) === "jack_out"
    ? []
    : runCreditPaymentText(event, name, t, context.runPayments);
  // A start tax is settled before the action is spent, also on resumption.
  // A marker may then remove its breaker before the first run effect.
  const grant = presentation.runActionReceipt;
  const runStartOutcomes: string[] = [];
  const withOutcome = (title: string): ChronicleItem => ({
    ...item, title,
    ...(item.hasProjectedOutcome === false && { hasProjectedOutcome: true }),
  });
  if (grant?.replacesTitle)
    item = withOutcome([...payments, grant.text].join(" "));
  else {
    runStartOutcomes.push(...payments);
    if (grant) runStartOutcomes.push(grant.text);
  }
  if (presentation.temporaryGrant) runStartOutcomes.push(...presentation.temporaryGrant);
  const installation = chronicleAccessedIceInstallation(p, context, presentation.runStartRoll);
  runStartOutcomes.push(...installation.beforeRun);
  const activation = activatedRun(event);
  const activatedSource = activation && name(activation.source);
  const loss = runStartLoss(event);
  const roll = activation?.roll ?? presentation.runStartRoll;
  // A scored toll can make the loss due before the die. Use the order
  // of these two public receipts even when the roll ends the run.
  const earlyLoss = loss && roll && !loss.afterAdvance &&
    p.resolvedEffects?.find(effect =>
      effect.effectId === loss.effectId || effect.effectId === roll.effectId,
    )?.effectId === loss.effectId ? runStartLossText(loss, name, t) : undefined;
  if (activation) {
    if (!activatedSource) throw Error("chronicle_activated_run_source_missing");
    runStartOutcomes.push(
      ...activatedRunOutcomes(activation, t, context.cardPresentationsById, context.runGroupServerId, earlyLoss),
    );
  } else if (roll) {
    if (earlyLoss) runStartOutcomes.push(earlyLoss);
    runStartOutcomes.push(cardRunDieText(
      roll, context.cardPresentationsById, t, context.runGroupServerId,
    ));
  }
  if (loss && !loss.afterAdvance && !earlyLoss)
    runStartOutcomes.push(runStartLossText(loss, name, t));
  const pump = pumpPayment(event);
  if (pump) outcomes.push(runnerReservePaymentText(pump, name, t));
  const breaker = breakerPayment(event);
  const breakCost = n("breakSubroutineTotalCost", "breakSubroutineCreditCost");
  if (breaker) {
    if (breakCost !== undefined && breakCost !== breaker.total)
      throw Error("chronicle_breaker_payment_price_conflict");
    outcomes.push(
      breaker.total === 0 &&
        (p.breakerTrashedAsCost === true || p.breakerEnteredMaintenance === true)
        ? t("event.breakerPaymentPoolOnly", { amount: 0 })
        : breakCost && breaker.poolCredits === breaker.total
          ? t("details.breakCost", { amount: breakCost })
          : runnerReservePaymentText(breaker, name, t),
    );
  }
  const rez = rezPayment(event);
  if (rez)
    outcomes.push(
      ...rezPaymentText(rez, !!presentation.rezPaymentPresentedInTitle, name, t),
    );
  for (const [field, key] of [
    ["runnerCentralRunCreditBanksPaidJson", "centralRunBankPaid"],
    ["runnerCentralRunCreditBanksExpiredJson", "centralRunBankExpired"],
  ] as const) {
    const raw = p[field];
    if (typeof raw !== "string") continue;
    const records: unknown = JSON.parse(raw);
    if (!Array.isArray(records)) throw Error("chronicle_central_run_bank_receipt_invalid");
    for (const { sourceDefinitionId, serverId, amount } of records) {
      if (!isCardDefinitionId(sourceDefinitionId) ||
          !["hq", "rd", "archives"].includes(serverId) ||
          !Number.isSafeInteger(amount) || amount < 0)
        throw Error("chronicle_central_run_bank_receipt_invalid");
      const source = name(sourceDefinitionId);
      if (!source) throw Error("chronicle_central_run_bank_source_missing");
      outcomes.push(t("details." + key, { source, fort: chronicleServerLabel(serverId, t), amount }));
    }
  }
  const { outcomes: discardOutcomes, invalid: invalidDiscard } = presentation.faceupHqDiscards;
  if (invalidDiscard) {
    item = {
      ...item,
      ...(item.hasProjectedOutcome === false && { title: "" }),
      hasProjectedOutcome: true,
      resultLines: [...(item.resultLines ?? []), {
        key: "faceup-hq-discard-invalid",
        diagnostic: "faceup-hq-discard-invalid",
        text: t("panel.sequenceInvalid", { eventId: event.eventId }),
        cardDefinitionIds: [],
      }],
    };
  }
  const sacrificeRunOutcomes = p.resourceSacrificeRemoteRun?.stage === "banked"
    ? chronicleResourceSacrificeRemoteRun(p, context) : [];
  outcomes.push(...discardOutcomes, ...installation.lines, ...sacrificeRunOutcomes);
  let hasCompactOutcomes = !!presentation.temporaryGrant || (!!activation && activation.kind !== "prepaid") ||
    discardOutcomes.length > 0 || installation.lines.length > 0 || sacrificeRunOutcomes.length > 0;
  if (typeof p.runnerTemporaryConnectionReturnsJson === "string") {
    const rows = JSON.parse(p.runnerTemporaryConnectionReturnsJson) as {
      sourceDefinitionId: number;
      connectionDefinitionId?: number;
    }[];
    const returned: string[] = [];
    for (const row of rows) {
      if (!isCardDefinitionId(row.sourceDefinitionId)) continue;
      const source = name(row.sourceDefinitionId);
      const card = isCardDefinitionId(row.connectionDefinitionId)
        ? name(row.connectionDefinitionId)
        : undefined;
      if (source)
        returned.push(
          card
            ? t("details.temporaryConnectionReturned", { source, card })
            : t("details.hiddenTemporaryConnectionReturned", { source }),
        );
    }
    if (returned.length && !keepOutcomes)
      return withOutcome((item.hasProjectedOutcome === false ? returned : [item.title, ...returned]).join(" "));
    outcomes.push(...returned);
  }
  // These results can supply the main title on their own. When a credit
  // decision already owns the title they are independent public outcomes.
  const headlines: string[] = [];
  if (typeof p.advancementRunCredits === "number") {
    const source = name(firstDefinitionId(p, ["sourceDefinitionId"]));
    if (!source || typeof p.advancementCounterCount !== "number")
      throw Error("advancement_run_receipt_missing");
    headlines.push(
      t("details.advancementRunCredits", {
        source,
        counters: p.advancementCounterCount,
        amount: p.advancementRunCredits,
        fort: chronicleServerLabel(s("serverLabel"), t),
      }),
    );
  }
  if (p.runnerTemporaryConnectionInstallResolved === true) {
    const source = name(
      firstDefinitionId(p, ["runnerTemporaryConnectionSourceDefinitionId"]),
    );
    const card = name(
      firstDefinitionId(p, ["runnerTemporaryConnectionDefinitionId"]),
    );
    if (source)
      headlines.push(p.runnerTemporaryConnectionInstalled === true
          ? card
            ? t("details.temporaryConnectionInstalled", { source, card })
            : t("details.hiddenTemporaryConnectionInstalled", { source })
          : t("details.temporaryConnectionNotFound", { source }));
  }
  if (!event.directStackInstallPrimaryHandled && p.runnerRecombinedInstallResolved === true) {
    const source = name(
      firstDefinitionId(p, ["runnerRecombinedSourceDefinitionId"]),
    );
    const card = name(firstDefinitionId(p, ["publicRevealDefinitionId"]));
    const used = n("runnerRecombinedReserveSpent");
    const returned = n("runnerRecombinedReserveReturned");
    if (source && p.runnerRecombinedInstalled === false)
      headlines.push(t("details.runnerRecombinedNotInstalled", { source }));
    else if (p.runnerRecombinedInstalled === true && source && card &&
             used !== undefined && returned !== undefined)
      headlines.push(t("details.runnerRecombinedInstalled", {
        source,
        card,
        used,
        returned,
      }));
  }
  if (typeof p.runnerEndProgramRollReceiptsJson === "string") {
    const rows = JSON.parse(p.runnerEndProgramRollReceiptsJson) as {
      sourceDefinitionId?: number;
      roll?: number;
    }[];
    const rendered = rows.flatMap((row) => {
      const source = name(firstDefinitionId(row, ["sourceDefinitionId"]));
      return source && Number.isInteger(row.roll)
        ? [t("details.endProgramRoll", { source, roll: row.roll! })]
        : [];
    });
    if (rendered.length) {
      outcomes.push(...rendered);
      hasCompactOutcomes = true;
    }
  }
  if (p.runnerEndProgramReturned === true) {
    const source = name(
      firstDefinitionId(p, ["runnerEndProgramReturnSourceDefinitionId"]),
    );
    const target = name(
      firstDefinitionId(p, ["runnerEndProgramReturnedDefinitionId"]),
    );
    if (source) {
      outcomes.push(
        target
          ? t("details.endProgramReturned", { source, target })
          : t("details.endHiddenProgramReturned", { source }),
      );
      hasCompactOutcomes = true;
    }
  }
  if (typeof p.traceBaseLinkDieSourceDefinitionId === "number") {
    const source = name(
      firstDefinitionId(p, ["traceBaseLinkDieSourceDefinitionId"]),
    );
    const roll = n("traceBaseLinkDieResult");
    if (source && roll !== undefined) {
      outcomes.push(t("details.traceBaseLinkDieResult", { source, roll }));
      hasCompactOutcomes = true;
    }
  }
  if (typeof p.runnerHardwareReserveRollSourceDefinitionId === "number") {
    const source = name(
      firstDefinitionId(p, ["runnerHardwareReserveRollSourceDefinitionId"]),
    );
    const roll = n("runnerHardwareReserveRollDie"),
      amount = n("runnerHardwareReserveCreditsLoaded");
    if (source && p.runnerHardwareReserveRollDeclined === true)
      headlines.push(t("details.hardwareReserveRollDeclined", { source }));
    else if (source && roll !== undefined && amount !== undefined)
      headlines.push(t("details.hardwareReserveRoll", { source, roll, amount }));
  }
  if (p.concealedRunnerResourceExposed === true) {
    const source = name(
      firstDefinitionId(p, [
        "concealedRunnerResourceExposureSourceDefinitionId",
      ]),
    );
    const target = name(firstDefinitionId(p, ["publicRevealDefinitionId"]));
    if (source && target)
      headlines.push(t("details.concealedRunnerResourceExposed", { source, target }));
  }
  if (headlines.length) {
    // A standalone result already accounts for its own resolver effects.
    if (!keepOutcomes) return withOutcome(headlines.join(" "));
    outcomes.push(...headlines);
  }
  if (p.scopedFortExposureResolved === true) {
    const source = name(
      firstDefinitionId(p, ["scopedFortExposureSourceDefinitionId"]),
    );
    const count = firstNumber(p, ["scopedFortExposureCount"]);
    if (source && count !== undefined) {
      outcomes.push(t("details.scopedFortExposure", { source, count }));
      hasCompactOutcomes = true;
    }
  }
  if (p.runStartSelfIceMoved === true) {
    const source = name(
      firstDefinitionId(p, ["runStartSelfIceSourceDefinitionId"]),
    );
    if (source) {
      outcomes.push(
        t(
          p.runStartSelfIceRevealed === true
            ? "details.runStartSelfIceMovedRevealed"
            : "details.runStartSelfIceMoved",
          { source },
        ),
      );
    }
  }
  if (typeof p.installedIceSwapSourceDefinitionId === "number") {
    const source = name(
      firstDefinitionId(p, ["installedIceSwapSourceDefinitionId"]),
    );
    if (source) {
      outcomes.push(t("details.installedIceSwap", { source }));
      hasCompactOutcomes = true;
    }
  }
  if (typeof p.installedIceSwapRezDefinitionId === "number") {
    const source = name(
      firstDefinitionId(p, ["installedIceSwapRezDefinitionId"]),
    );
    const credits = firstNumber(p, ["installedIceSwapRezPaid"]);
    if (source && credits !== undefined) {
      outcomes.push(t("details.installedIceSwapRez", { source, credits }));
      hasCompactOutcomes = true;
    }
  }
  if (typeof p.printedFortAdvanceResolved === "boolean") {
    const source = name(
      firstDefinitionId(p, ["printedFortAdvanceSourceDefinitionId"]),
    );
    if (source) {
      outcomes.push(
        t(
          p.printedFortAdvanceResolved
            ? "details.printedFortAdvancePaid"
            : "details.printedFortAdvanceDeclined",
          { source },
        ),
      );
      hasCompactOutcomes = true;
    }
  }
  if (p.selectedIceKeywordApplied === true) {
    const source = name(
      firstDefinitionId(p, ["selectedIceKeywordSourceDefinitionId"]),
    );
    const target = name(
      firstDefinitionId(p, ["selectedIceKeywordTargetDefinitionId"]),
    );
    const key =
      typeof p.selectedIceKeyword === "string"
        ? p.selectedIceKeyword
        : undefined;
    if (source && target && key) {
      const keyword =
        key === "ap"
          ? "AP"
          : key
              .split("_")
              .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
              .join(" ");
      outcomes.push(
        t("details.selectedIceKeyword", { source, target, keyword }),
      );
      hasCompactOutcomes = true;
    }
  }
  if (p.convertedIceSubtypeApplied === true) {
    const source = name(
      firstDefinitionId(p, ["convertedIceSubtypeSourceDefinitionId"]),
    );
    const target = name(
      firstDefinitionId(p, ["convertedIceSubtypeTargetDefinitionId"]),
    );
    const previous =
      p.convertedIceSubtypeFrom === "wall"
        ? "Wall"
        : p.convertedIceSubtypeFrom === "sentry"
          ? "Sentry"
          : undefined;
    if (
      source &&
      target &&
      previous &&
      p.convertedIceSubtypeTo === "code_gate"
    ) {
      outcomes.push(
        t("details.convertedIceSubtype", { source, target, previous }),
      );
      hasCompactOutcomes = true;
    }
  }
  if (typeof p.fullyBrokenIcePassCreditsGained === "number") {
    const source = name(
      firstDefinitionId(p, ["fullyBrokenIcePassCreditSourceDefinitionId"]),
    );
    if (source) {
      outcomes.push(
        t("details.fullyBrokenIcePassCredits", {
          source,
          credits: p.fullyBrokenIcePassCreditsGained,
        }),
      );
      hasCompactOutcomes = true;
    }
  }
  if (typeof p.iceEncounterSubtypeRolled === "string") {
    const source = name(
      firstDefinitionId(p, ["iceEncounterSubtypeSourceDefinitionId"]),
    );
    const die = firstNumber(p, ["iceEncounterSubtypeDie"]);
    const subtype = { sentry: "Sentry", wall: "Wall", code_gate: "Code Gate" }[
      p.iceEncounterSubtypeRolled as "sentry" | "wall" | "code_gate"
    ];
    if (source && die !== undefined && subtype) {
      outcomes.push(
        t("details.iceEncounterSubtypeRoll", { source, die, subtype }),
      );
      hasCompactOutcomes = true;
    }
  }
  if (p.paidFortIceStrengthResolved === true) {
    const source = name(
      firstDefinitionId(p, ["paidFortIceStrengthSourceDefinitionId"]),
    );
    const fort = firstString(p, ["paidFortIceStrengthServerId"]);
    const cost = firstNumber(p, ["paidFortIceStrengthCost"]);
    const amount = firstNumber(p, ["paidFortIceStrengthAmount"]);
    if (source && fort && cost !== undefined && amount !== undefined) {
      outcomes.push(
        t("details.paidFortIceStrength", {
          source,
          fort: chronicleServerLabel(fort, t),
          cost,
          amount,
        }),
      );
      hasCompactOutcomes = true;
    }
  }
  if (
    p.runnerHardwareInstallGrantSpent === true ||
    p.runnerHardwareInstallGrantBought === true
  ) {
    const source = name(
      firstDefinitionId(p, ["runnerHardwareInstallGrantSourceDefinitionId"]),
    );
    if (source) {
      outcomes.push(
        t(
          p.runnerHardwareInstallGrantSpent === true
            ? "details.hardwareActionGrantSpent"
            : "details.hardwareActionGrantBought",
          { source },
        ),
      );
      hasCompactOutcomes = true;
    }
  }
  if (
    typeof p.runnerResourceInstallSurchargeAmount === "number" &&
    typeof p.runnerResourceInstallSurchargeSourceDefinitionIds === "string"
  ) {
    const sources = [
      ...new Set(
        p.runnerResourceInstallSurchargeSourceDefinitionIds
          .split(",")
          .map((id) => name(Number(id)))
          .filter(Boolean),
      ),
    ].join(", ");
    if (sources) {
      outcomes.push(
        t("details.taggedResourceInstallSurcharge", {
          sources,
          amount: p.runnerResourceInstallSurchargeAmount,
        }),
      );
      hasCompactOutcomes = true;
    }
  }
  const voluntaryAgendaDeclineSource = firstDefinitionId(p, [
    "agendaVoluntaryDeclineSourceDefinitionId",
  ]);
  if (voluntaryAgendaDeclineSource !== undefined) {
    const source = name(voluntaryAgendaDeclineSource);
    if (!source)
      throw Error("chronicle_agenda_voluntary_decline_source_missing");
    outcomes.push(t("details.agendaDeclinedVoluntarily", { source }));
    hasCompactOutcomes = true;
  }
  const advanceSources = s("runStartAdvanceSourceDefinitionIds");
  if (advanceSources) {
    const ids = cardDefinitionIdsFromCsv(advanceSources);
    const source = [...new Set(ids.map((id) => name(id)))].join(" + ");
    const granted = n("runStartAdvanceGrantedCredits");
    const due = n("runStartAdvanceRepaymentDue");
    const runNumber = n("runStartAdvanceRunNumber");
    const scheduledDamage = n("runStartAdvanceMeatDamageAtEnd");
    if (
      !source ||
      granted === undefined ||
      due === undefined ||
      runNumber === undefined ||
      scheduledDamage === undefined ||
      [granted, due, runNumber, scheduledDamage].some(
        (value) => !Number.isSafeInteger(value) || value < 0,
      ) ||
      runNumber < 1 ||
      due <= 0
    )
      throw Error("chronicle_run_advance_receipt_invalid");
    runStartOutcomes.push(
      t("details.runCreditAdvance", { source, granted, due, runNumber }),
    );
    if (scheduledDamage > 0)
      runStartOutcomes.push(
        t("details.runCreditAdvanceDamageDue", { amount: scheduledDamage }),
      );
    hasCompactOutcomes = true;
  }
  if (loss?.afterAdvance && !loss.afterRepayment)
    runStartOutcomes.push(runStartLossText(loss, name, t));
  if (presentation.runStartTollOffer) {
    runStartOutcomes.push(presentation.runStartTollOffer);
    hasCompactOutcomes = true;
  }
  const collateralSourceDefinitionId = firstDefinitionId(p, [
    "runnerHardwareCollateralSourceDefinitionId",
  ]);
  const collateralIds = cardDefinitionIdsFromCsv(
    p.runnerHardwareCollateralTrashedDefinitionIds,
  );
  if (collateralSourceDefinitionId !== undefined && collateralIds.length > 0) {
    const source = name(collateralSourceDefinitionId);
    const targets = collateralIds.map((id) => name(id)).join(", ");
    if (!source || !targets)
      throw Error("chronicle_hardware_collateral_receipt_invalid");
    outcomes.push(t("details.runnerHardwareCollateral", { source, targets }));
    hasCompactOutcomes = true;
  }
  const pile = s("runnerPileShuffled");
  const shuffleCount = n("runnerPileShuffleCount");
  const topSeenId =
    presentation.viewerSide === "runner" && p.privateLookZone === "runner_stack"
      ? firstDefinitionId(p, ["knownRunnerStackTopDefinitionId"])
      : undefined;
  const topSeenTitle = name(topSeenId);
  if (shuffleCount !== undefined && pile === "stack") {
    outcomes.push(
      t(
        shuffleCount
          ? "details.runnerStackShuffleAndLook"
          : "details.runnerStackShuffleEmpty",
        { count: shuffleCount },
      ),
    );
    hasCompactOutcomes = true;
  }
  if (shuffleCount !== undefined && pile === "heap") {
    outcomes.push(t("details.runnerHeapShuffle", { count: shuffleCount }));
    hasCompactOutcomes = true;
  }
  if (topSeenTitle) {
    outcomes.push(
      t("details.runnerStackPrivatelySeenTop", { card: topSeenTitle }),
    );
    hasCompactOutcomes = true;
  }
  const debtSource = name(
    firstDefinitionId(p, ["licenseActionDebtSourceDefinitionId"]),
  );
  const debtAdded = n("licenseActionDebtAdded");
  const debtPending = n("licenseActionDebtPending");
  const licenseBrokenCount = n("licenseEncounterBrokenCount");
  const licenseBrokenIce = name(
    firstDefinitionId(p, ["licenseEncounterBrokenIceDefinitionId"]),
  );
  if (debtSource && debtAdded !== undefined && debtPending !== undefined) {
    if (
      s("licenseActionDebtStage") === "encounter_break" &&
      licenseBrokenCount &&
      licenseBrokenIce
    )
      outcomes.push(
        t("details.licenseEncounterBreak", {
          source: debtSource,
          target: licenseBrokenIce,
          count: licenseBrokenCount,
          pending: debtPending,
        }),
      );
    if (s("licenseActionDebtStage") === "corp_trash")
      outcomes.push(
        t("details.licenseCorpTrashActionDebt", {
          source: debtSource,
          amount: debtAdded,
          pending: debtPending,
        }),
      );
    hasCompactOutcomes = true;
  }
  const rdTrashSource = name(
    firstDefinitionId(p, ["licenseRdTrashSourceDefinitionId"]),
  );
  const rdMillCount = n("licenseRdTrashedCount");
  const rdRemaining = n("licenseRdRemainingCount");
  if (rdTrashSource && rdMillCount !== undefined && rdRemaining !== undefined) {
    outcomes.push(
      t("details.licenseRdTopTrashed", {
        source: rdTrashSource,
        count: rdMillCount,
        remaining: rdRemaining,
      }),
    );
    hasCompactOutcomes = true;
  }
  const agendaLicenseSubtype = s("licenseAgendaSubtype");
  if (
    agendaLicenseSubtype === "black_ops" ||
    agendaLicenseSubtype === "gray_ops" ||
    agendaLicenseSubtype === "research"
  ) {
    const subtype = t(
      agendaLicenseSubtype === "black_ops"
        ? "details.licenseAgendaBlackOps"
        : agendaLicenseSubtype === "gray_ops"
          ? "details.licenseAgendaGrayOps"
          : "details.licenseAgendaResearch",
    );
    const agendaLicense = name(
      firstDefinitionId(p, [
        "licenseAgendaSubtypeSourceDefinitionId",
        "licenseAgendaBonusSourceDefinitionId",
      ]),
    );
    const bonus = n("licenseAgendaBonusAmount");
    const stage = s("licenseAgendaSubtypeStage");
    if (agendaLicense && bonus !== undefined) {
      outcomes.push(
        t("details.licenseAgendaBonus", {
          source: agendaLicense,
          subtype,
          bonus,
        }),
      );
      hasCompactOutcomes = true;
    } else if (
      agendaLicense &&
      (stage === "installed" || stage === "retargeted")
    ) {
      outcomes.push(
        t("details.licenseAgendaSubtypeChosen", {
          source: agendaLicense,
          subtype,
        }),
      );
      hasCompactOutcomes = true;
    }
  }
  const heapSource = name(
    firstDefinitionId(p, ["runnerHeapTopPlayGrantDefinitionId"]),
  );
  if (heapSource) {
    outcomes.push(
      t(
        p.runnerHeapTopPrepRemoved === true
          ? "details.heapTopPrepPlayedAndRemoved"
          : "details.heapTopCardPlayed",
        { source: heapSource },
      ),
    );
    hasCompactOutcomes = true;
  }
  const trashedLicense = name(
    firstDefinitionId(p, ["corpTrashedLicenseSourceDefinitionId"]),
  );
  const freeHardware = s("licenseFreeHardwareInstallDecision");
  if (trashedLicense && freeHardware === "offered") {
    outcomes.push(
      t("details.licenseHardwareInstallOffered", { source: trashedLicense }),
    );
    hasCompactOutcomes = true;
  } else if (trashedLicense && freeHardware === "decline") {
    outcomes.push(
      t("details.licenseHardwareInstallDeclined", { source: trashedLicense }),
    );
    hasCompactOutcomes = true;
  } else if (trashedLicense && freeHardware === "install") {
    const card = name(
      firstDefinitionId(p, ["licenseFreeHardwareInstalledDefinitionId"]),
    );
    if (card) {
      outcomes.push(
        t("details.licenseHardwareInstalled", { source: trashedLicense, card }),
      );
      hasCompactOutcomes = true;
    }
  }
  const archiveShuffle = s("licenseArchivesShuffleStage");
  const archiveCount = n("licenseArchivesShuffleCount");
  if (
    trashedLicense &&
    archiveCount !== undefined &&
    (archiveShuffle === "offered" ||
      archiveShuffle === "declined" ||
      archiveShuffle === "shuffled")
  ) {
    outcomes.push(
      t(
        archiveShuffle === "offered"
          ? "details.licenseArchivesShuffleOffered"
          : archiveShuffle === "shuffled"
            ? "details.licenseArchivesShuffled"
            : "details.licenseArchivesShuffleDeclined",
        { source: trashedLicense, count: archiveCount },
      ),
    );
    hasCompactOutcomes = true;
  }
  const licenseDrawStage = s("licenseRunnerDrawStage");
  const licenseDrawCount = n("licenseRunnerDrawnCount");
  if (trashedLicense && licenseDrawCount !== undefined) {
    if (licenseDrawStage === "pending")
      outcomes.push(
        t("details.licenseCorpTrashDrawPending", { source: trashedLicense }),
      );
    else if (licenseDrawStage === "drawn")
      outcomes.push(
        t("details.licenseCorpTrashDrawResult", {
          source: trashedLicense,
          count: licenseDrawCount,
        }),
      );
    hasCompactOutcomes = true;
  }
  const offeredLicenseTargets = n("licenseBreakerTrashOfferedCount");
  const trashedBreakerCount = n("licenseBreakerTrashAppliedCount");
  if (trashedLicense && offeredLicenseTargets) {
    outcomes.push(
      t("details.licenseCorpTrashOffered", {
        source: trashedLicense,
        count: offeredLicenseTargets,
      }),
    );
    hasCompactOutcomes = true;
  } else if (trashedLicense && s("licenseBreakerTrashDecision") === "decline") {
    outcomes.push(
      t("details.licenseCorpTrashDeclined", { source: trashedLicense }),
    );
    hasCompactOutcomes = true;
  } else if (trashedLicense && trashedBreakerCount !== undefined) {
    const targets = cardDefinitionIdsFromCsv(
      p.licenseBreakerTrashedDefinitionIds,
    )
      .map((id) => name(id))
      .filter(Boolean)
      .join(", ");
    outcomes.push(
      t("details.licenseCorpTrashResolved", {
        source: trashedLicense,
        count: trashedBreakerCount,
        targets,
      }),
    );
    hasCompactOutcomes = true;
  }
  const protectedRunSource = firstDefinitionId(p, [
    "protectedRunSourceDefinitionId",
  ]);
  const protectedRunTitle = name(protectedRunSource);
  const ignoredSubroutines = n("protectedRunIgnoredApSubroutines");
  const ignoredRunDamage = n("ignoredRunDamage");
  if (protectedRunTitle && ignoredSubroutines) {
    outcomes.push(
      t("details.protectedRunIgnoredAp", {
        source: protectedRunTitle,
        count: ignoredSubroutines,
      }),
    );
    hasCompactOutcomes = true;
  }
  if (ignoredRunDamage) {
    outcomes.push(
      t(
        p.damageType === "core"
          ? "details.protectedRunIgnoredCore"
          : "details.protectedRunIgnoredNet",
        { amount: ignoredRunDamage },
      ),
    );
    hasCompactOutcomes = true;
  }
  const reserveRollSource = firstDefinitionId(p, [
    "counterReserveEncounterDefinitionId",
  ]);
  if (reserveRollSource !== undefined) {
    const source = name(reserveRollSource);
    const dice = n("counterReserveDiceCount");
    const rollText = s("counterReserveDiceResults");
    if (
      !source ||
      dice === undefined ||
      !Number.isSafeInteger(dice) ||
      dice < 0
    )
      throw Error("chronicle_ice_reserve_roll_invalid");
    outcomes.push(
      dice === 0
        ? t("details.iceReserveNoDice", { source })
        : t(
            p.counterReserveDiceEndedRun === true
              ? "details.iceReserveRollEndsRun"
              : "details.iceReserveRollContinues",
            { source, dice, rolls: rollText ?? "" },
          ),
    );
    hasCompactOutcomes = true;
  }
  const reserveDecaySource = firstDefinitionId(p, [
    "counterReserveDecayDefinitionId",
  ]);
  if (reserveDecaySource !== undefined) {
    const source = name(reserveDecaySource);
    const count = n("counterReserveDecayRemoved");
    const remaining = n("counterReserveDecayRemaining");
    if (!source || count === undefined || remaining === undefined)
      throw Error("chronicle_ice_reserve_decay_invalid");
    outcomes.push(
      p.counterReserveDecayTrashed === true
        ? t("details.iceReserveExhausted", { source })
        : t("details.iceReserveDecayed", { source, count, remaining }),
    );
    hasCompactOutcomes = true;
  }
  const fortDebuffSource = firstDefinitionId(p, [
    "fortIceStrengthTurnSourceDefinitionId",
  ]);
  if (fortDebuffSource !== undefined) {
    const source = name(fortDebuffSource);
    const fort = s("fortIceStrengthTurnTargetServerId");
    const amount = n("fortIceStrengthTurnAmount");
    const total = n("fortIceStrengthTurnTotal");
    if (
      !source ||
      fort !== "rd" ||
      amount === undefined ||
      total === undefined ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      !Number.isSafeInteger(total) ||
      total < amount
    )
      throw Error("chronicle_fort_strength_reduction_receipt_invalid");
    outcomes.push(
      t("details.fortStrengthTurnReduction", {
        source,
        fort: chronicleServerLabel(fort, t),
        amount,
        total,
      }),
    );
    hasCompactOutcomes = true;
  }
  const agendaTrashProgram = firstDefinitionId(p, [
    "agendaTrashProgramDefinitionId",
  ]);
  if (agendaTrashProgram !== undefined) {
    const source = name(agendaTrashProgram);
    if (!source)
      throw Error("chronicle_unscorable_agenda_trash_source_missing");
    outcomes.push(t("details.unscorableAgendaTrashed", { source }));
    hasCompactOutcomes = true;
  }
  for (const mutation of p.counterMutations ?? []) {
    if (mutation.counterType !== "bug") continue;
    outcomes.push(
      chronicleCounterMutationResult(
        {
          effectId: 0,
          kind: "counter_change",
          visibility: "public",
          counterMutation: mutation,
        },
        context.cardPresentationsById,
        t,
      ),
    );
    hasCompactOutcomes = true;
  }
  const add = (key: string, values: Record<string, string | number>) =>
    lines.push(t(`details.${key}`, values));
  const known = (v: number | undefined) => v ?? t("details.unknown");
  const decayTargets = n("hackCounterDecayTargetCount");
  if (decayTargets && decayTargets > 1)
    outcomes.push(
      t("details.hackCounterDecayChoiceOpened", { count: decayTargets }),
    );
  const action = s("actionType") ?? event.type;
  const source =
    item.cardTitle ?? s("sourceTitle", "title") ?? t("card.unknown");
  const subject = item.actor ? t(`side.${item.actor}`) : t("actor.game");
  if (
    s("imminentEventType") === "add_tag" &&
    p.tagShieldWindowDefinitionId === undefined && !orderedTagOffer(p) &&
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
  const preventionRunEnd = name(firstDefinitionId(p, ["preventionRunEndSourceDefinitionId"]));
  if (preventionRunEnd)
    outcomes.push(t("details.preventionRunEnd", { source: preventionRunEnd }));
  const maintenanceRun = name(
    firstDefinitionId(p, ["normalMaintenanceRunSourceDefinitionId"]),
  );
  if (maintenanceRun)
    outcomes.push(
      t("details.bonusRunOffered", { source: maintenanceRun }),
    );
  const maintenanceWear = name(
    firstDefinitionId(p, ["normalMaintenanceWearSourceDefinitionId"]),
  );
  if (maintenanceWear) {
    const target = name(
      firstDefinitionId(p, ["normalMaintenanceWearTargetDefinitionId"]),
    );
    outcomes.push(
      target
        ? t("details.normalMaintenanceWearPaid", {
            source: maintenanceWear,
            target,
          })
        : t("details.normalMaintenanceWearDeclined", {
            source: maintenanceWear,
          }),
    );
  }
  const receiptRemoval = name(
    firstDefinitionId(p, ["runTagReceiptRemovalSourceDefinitionId"]),
  );
  if (receiptRemoval)
    outcomes.push(
      t(
        boolean(p, "runTagReceiptRemovalAccepted")
          ? "details.runTagReceiptRemovalPaid"
          : "details.runTagReceiptRemovalDeclined",
        { source: receiptRemoval },
      ),
    );
  const hardwareRevealStatus = s("gripHardwareRevealStatus");
  if (hardwareRevealStatus) {
    const source = name(firstDefinitionId(p, ["gripHardwareRevealSourceDefinitionId"])) ?? t("card.unknown");
    const target = name(firstDefinitionId(p, ["publicRevealDefinitionId"])) ?? t("card.unknown");
    if (hardwareRevealStatus === "offered")
      outcomes.push(t("details.gripHardwareRevealOffered", { source }));
    else if (hardwareRevealStatus === "shown")
      outcomes.push(t("details.gripHardwareRevealShown", { source, target }));
    else
      outcomes.push(t("details.gripHardwareRevealDeclined", { source }));
  }
  const freeMaintenanceOpened = boolean(p, "freeMaintenanceOpened");
  const freeMaintenanceResolved = boolean(p, "freeMaintenanceResolved");
  if (freeMaintenanceOpened === true || freeMaintenanceResolved !== undefined) {
    const source = name(firstDefinitionId(p, ["freeMaintenanceSourceDefinitionId"])) ?? t("card.unknown");
    const target = name(firstDefinitionId(p, ["freeMaintenanceTargetDefinitionId"])) ?? t("card.unknown");
    if (freeMaintenanceOpened === true)
      outcomes.push(t("details.freeMaintenanceOpened", { source }));
    else if (freeMaintenanceResolved)
      outcomes.push(t("details.freeMaintenanceDone", { source, target }));
    else
      outcomes.push(t("details.freeMaintenanceDeclined", { source }));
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
  const paidStrengthFort = p.fortRunWindowAbility === "boost_other_fort_ice_at_run_start"
    ? p.runStartStrength?.serverId : undefined;
  const namedStartFort = (server: string) => context.runGroupServerId === server ||
    presentation.runStartServerId === server || activation?.server === server || paidStrengthFort === server ||
    p.runStartReorder?.serverId === server ||
    p.runSpendLimitDeclaration?.serverId === server || p.runStartWindowPassed?.serverId === server ||
    (p.runStartIceMovement?.payment !== undefined && p.runStartIceMovement.serverId === server);
  if (boolean(p, "startOfRunRedirectWindowOpened") === true) {
    const ids = cardDefinitionIdsFromCsv(p.redirectSourceDefinitionIds);
    const sources = ids.map(name);
    const origin = s("originalServerLabel");
    if (!ids.length || sources.some((source) => !source) || !origin)
      throw Error("chronicle_run_redirect_offer_missing");
    const namedOrigin = typeof p.originalServerId === "string" && namedStartFort(p.originalServerId);
    outcomes.push(
      t(namedOrigin ? "details.groupedRunRedirectOffered" : "details.runRedirectOffered", {
        source: sources.join(", "),
        origin: chronicleServerLabel(origin, t),
      }),
    );
  }
  if (s("runStartStrengthDecision") === "offered") {
    const server = p.runStartStrength?.serverId;
    if (!server) throw Error("chronicle_run_start_strength_offer_binding_missing");
    const named = namedStartFort(server) ||
      (p.startOfRunRedirectWindowOpened === true && p.originalServerId === server);
    outcomes.push(
      t(named ? "details.groupedFortIceStrengthOffered" : "details.fortIceStrengthOffered", {
        source: runStartStrengthSources(p, name, t).join(", "),
        destination: chronicleServerLabel(server, t),
      }),
    );
  }
  // A single pass can decline multiple effects. The redirect owns the
  // main title when present, so the ICE decision needs its own text.
  if (p.startOfRunRedirectDecision === "pass" && p.runStartStrengthDecision === "declined") {
    const server = p.runStartStrength?.serverId;
    if (!server) throw Error("chronicle_run_start_strength_decline_binding_missing");
    const named = namedStartFort(server) || p.originalServerId === server;
    outcomes.push(
      t(named ? "details.groupedFortIceStrengthDeclined" : "details.fortIceStrengthDeclined", {
        subject: presentation.actorSubject,
        source: runStartStrengthSources(p, name, t).join(", "),
        destination: chronicleServerLabel(server, t),
      }),
    );
  }
  // A pass declines the entire window. The first refusal supplies the
  // main title. Later decisions and renewed offers follow in display order.
  const redirectAt = (server: string) =>
    (p.startOfRunRedirectWindowOpened === true || p.startOfRunRedirectDecision === "pass") &&
    p.originalServerId === server;
  const strengthAt = (server: string) =>
    p.runStartStrengthDecision !== undefined && p.runStartStrength?.serverId === server;
  const server = p.runStartIceMovement?.serverId;
  let movementShown = false;
  for (const [kind, decision] of [
    ["move", p.runStartIceMoveDecision], ["swap", p.runStartIceSwapDecision],
  ] as const) {
    if (decision !== "offered" && decision !== "declined") continue;
    if (!server) throw Error("chronicle_fort_ice_move_window_missing");
    const prior = redirectAt(server) || strengthAt(server) || movementShown;
    if (decision === "offered" || prior)
      outcomes.push(runStartMoveWindow(
        p, kind, name, t, presentation.actorSubject, namedStartFort(server) || prior,
      ).title);
    movementShown = true;
  }
  const reorderWindow = p.runStartReorderWindow;
  if (reorderWindow) {
    const { serverId } = reorderWindow;
    const prior = redirectAt(serverId) || strengthAt(serverId) || (movementShown && serverId === server);
    if (reorderWindow.decision === "offered" || prior)
      outcomes.push(runStartReorderWindow(reorderWindow, name, t, presentation.actorSubject,
        namedStartFort(serverId) || prior).title);
  }
  const limit = spendLimitWindow(p, id => namedStartFort(id) || redirectAt(id) || strengthAt(id) ||
    (movementShown && server === id) || reorderWindow?.serverId === id, name, t);
  if (limit) outcomes.push(limit);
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
  const results =
    event.choiceSummary?.kind === "privateLook"
      ? [...event.choiceSummary.gains, ...mergedEffects]
      : mergedEffects;
  for (const effect of results) {
    if (effect.kind === "draw_cards" && reportedChoiceEffect(event, effect)) continue;
    if (
      p.printedSubroutineDrawDeclined === true &&
      effect.kind === "draw_cards" &&
      effect.amount === 0
    )
      continue;
    if (effect.visibility !== "public") continue;
    const ripSink = scorePayoutText(effect, t) ??
      softwareMarkerChronicleText(effect, context.cardPresentationsById, t) ??
      murphyChronicleText(effect, context.cardPresentationsById, t) ??
      resourceControlChronicleText(effect, context.cardPresentationsById, t) ??
      localInstallDieChronicleText(effect, context.cardPresentationsById, t) ??
      centralPileShuntChronicleText(effect, context.cardPresentationsById, t) ??
      cyberPsychosisChronicleText(effect, context.cardPresentationsById, t) ??
      fortLastIceLoopChronicleText(effect, context.cardPresentationsById, t, context.runGroupServerId) ??
      fortTrashProtectionChronicleText(effect, context.cardPresentationsById, t) ??
      encounterRdExchangeChronicleText(effect, context.cardPresentationsById, t) ??
      ripCounterSinkChronicleText(effect, context.cardPresentationsById, t);
    if (ripSink) {
      outcomes.push(ripSink);
      hasCompactOutcomes = true;
      continue;
    }
    if (
      effect.kind === "gain_actions" &&
      effect.reason === "runner_hardware_install_only"
    )
      continue;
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
    if (action === "play_event" && effect.kind === "remove_tags") {
      const remaining = effect.runnerTagsAfter;
      if (
        amount === undefined ||
        amount !== n("removedTags") ||
        remaining === undefined ||
        remaining !== n("runnerTagsAfter")
      )
        throw Error("chronicle_on_play_tag_result_invalid");
      outcomes.push(t("details.removalResult", { amount, remaining }));
      hasCompactOutcomes = true;
      continue;
    }
    if (action === "activated_card_ability" && effect.kind === "remove_tags") {
      const remaining = n("runnerTagsAfter");
      if (
        amount === undefined ||
        amount !== n("removedTags") ||
        remaining === undefined
      )
        throw Error("chronicle_activated_tag_result_invalid");
      outcomes.push(
        t(
          amount === 0
            ? "details.onPlayTagsDeclined"
            : "details.onPlayTagsRemoved",
          {
            subject: presentation.actorSubject,
            source,
            amount,
            remaining,
          },
        ),
      );
      continue;
    }
    const key =
      (presentation.replaceGenericTitle && effect.side === item.actor
        ? MERGED_ABILITY_EFFECT_KEYS[effect.kind]
        : undefined) ?? MERGED_EFFECT_KEYS[effect.kind];
    if (!key) continue;
    const sourceCardResult =
      effect.kind === "add_hosted_credits" ||
      effect.kind === "trash_source" ||
      effect.kind === "trash_source_when_empty";
    // The prepaid activation already names the source, also in a single cue.
    const prepaidIncome =
      p.prepaidRunActivationPaid === true &&
      effect.kind === "gain_credits" &&
      effect.sourceDefinitionId === p.sourceDefinitionId &&
      effect.side === "runner";
    const compactKey =
      (context.omitTurnActorPrefix || prepaidIncome) &&
      (context.resultListSourceDefinitionId ?? item.cardDefinitionId) !== undefined &&
      effect.sourceDefinitionId === (context.resultListSourceDefinitionId ?? item.cardDefinitionId) &&
      (sourceCardResult || effect.side !== undefined)
        ? COMPACT_MERGED_EFFECT_KEYS[effect.kind]
        : undefined;
    if (
      action === "activated_card_ability" &&
      ((effect.kind === "take_hosted_credits" && amount === 0) ||
        (effect.kind === "add_hosted_credits" && effect.paidCredits !== undefined))
    ) {
      const compact = compactKey !== undefined && effect.side === item.actor;
      outcomes.push(
        hostedCreditActionTitle(effect, presentation.actorSubject, source, t, compact),
      );
      if (compact) hasCompactOutcomes = true;
      continue;
    }
    // The event's damage price and prepaid activation income are settled
    // before the die, the credit loss and any new payment offer.
    const damagePrice =
      action === "play_event" && p.runnerEventRun === true &&
      p.unpreventableDamage === true && effect.kind === "damage" &&
      effect.preventable === false && effect.side === "runner" &&
      effect.sourceDefinitionId === p.cardDefinitionId;
    // Only income resolved before this run is available for its start.
    const playIncome = action === "play_event" && p.runnerEventRun === true &&
      effect.kind === "gain_credits" && effect.side === "runner" &&
      effect.sourceDefinitionId === p.cardDefinitionId;
    let advance = false;
    if (playIncome && p.resolvedEffects) {
      const income = p.resolvedEffects.findIndex(e => e.effectId === effect.effectId);
      const start = p.resolvedEffects.findIndex(e =>
        e.kind === "start_run" && e.runId === event.stateVersionAfter && e.visibility === "public",
      );
      advance = income >= 0 && income < start;
    }
    const destination = prepaidIncome || damagePrice || advance ? beforeRun : outcomes;
    if (compactKey) {
      const result = t(`details.${compactKey}`, {
        amount: known(amount),
        damage: t(`damageType.${string(effect.damageType) ?? "unknown"}`),
      });
      destination.push(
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
    destination.push(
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
  if (beforeRun.length || runStartOutcomes.length)
    outcomes.unshift(...beforeRun, ...runStartOutcomes);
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
    (!event.directStackInstallPrimaryHandled || readDirectStackInstallSourceTrash(event)) &&
    !activation?.trashed &&
    !endTurnSourceTrash(p) &&
    !isPaymentSupport(event) &&
    !presentation.reportedSourceTrash &&
    p.damageProtectionDefinitionId === undefined &&
    p.hiddenResourcePostMeatDamageDecision !== "apply" &&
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
    } else if (
      p.imminentEventType === "runner_installed_trash" &&
      p.eventModificationDecision === "apply"
    ) {
      const protection = name(firstDefinitionId(p, ["sourceDefinitionId"]));
      if (!protection) throw Error("chronicle_trash_prevention_source_missing");
      outcomes.push(t("details.protectionConsumed", { source: protection }));
    } else if (event.directStackInstallPrimaryHandled) {
      // The independent native source-trash proof survives a broken sequence
      // part. Its public definition, not an expired raw display title, names it.
      outcomes.push(t("details.sourceTrashed", {source:name(p.directStackInstallLocal?.sourceDefinitionId)??t("card.unknown")}));
    } else if (action === "activated_card_ability")
      outcomes.push(t("details.sourceTrashed", { source }));
    else add("sourceTrashed", { source });
  }
  if (
    !rez &&
    s("hiddenZoneAction") === "successful_run_temporary_encounter" &&
    n("rezCostPaid") !== undefined &&
    !presentation.rezPaymentPresentedInTitle
  )
    add("rezPaid", { amount: n("rezCostPaid")! });
  if (
    n("revealedCount") !== undefined &&
    s("accessReplacement") === "reveal_rd_until_agenda_store_in_hq"
  )
    add("revealedCount", { count: n("revealedCount")! });
  if (
    action === "install_card" || s("drawInstallStatus") === "installed" ||
    (boolean(p, "installed") === true && programMemoryStep(p) === "install")
  ) {
    const payment = runnerInstallPayment(event);
    if (payment) {
      outcomes.push(
        ...installPaymentText(payment, presentation.reportedInstallCost, name, t),
      );
    } else {
      const total = n("installCostPaid", "iceInstallTotalCost");
      if (total !== undefined && presentation.reportedInstallCost === undefined)
        add("installCost", { total });
    }
    const extra = n("iceInstallAdditionalCost");
    if (extra !== undefined && extra > 0) add("paymentExtra", { amount: extra });
    const replacements = cardDefinitionIdsFromCsv(p.trashedDeckDefinitionIds)
      .map(name)
      .filter(Boolean)
      .join(", ");
    if (replacements) add("replacedDecks", { cards: replacements });
  }
  const installAgendaPoints = paidRunnerInstallAgendaPoints(event);
  if (installAgendaPoints !== undefined)
    outcomes.push(t("details.delayedInstallAgendaPaid", { amount: installAgendaPoints }));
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
    const scoreGain = n("onScoreGainCredits");
    if (scoreGain !== undefined && scoreGain > 0 &&
        !mergedEffects.some(effect => effect.kind === "gain_credits"))
      add("mergedGain", { subject, source, amount: scoreGain });
    const scoreLoss = n("onScoreLoseCredits");
    if (scoreLoss !== undefined && !mergedEffects.some(effect => effect.kind === "lose_credits"))
      add("mergedLose", { subject, source, amount: scoreLoss });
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
  if (action === "pump_breaker" && !pause) {
    if (hasPumpDebt(event)) outcomes.push(pumpDebtText(event, t));
    if (boolean(p, "aiPumpPresentation") === true)
      add("pumpTotal", {
        count: known(n("pumpCount")),
        strength: known(n("pumpStrengthTotal")),
        before: known(n("pumpStrengthStart")),
        after: known(n("breakerStrengthAfter")),
      });
    else
      add("pumpDetails", {
        strength:
          n("pumpStrengthAmount") === undefined
            ? known(undefined)
            : `${n("pumpStrengthAmount")! >= 0 ? "+" : "−"}${Math.abs(n("pumpStrengthAmount")!)}`,
        duration: s("pumpStrengthDuration") ?? "current_encounter",
        after: known(n("breakerStrengthAfter")),
      });
  }
  if (action === "break_subroutine" && breakCost !== undefined) {
    if (!breaker) add("breakCost", { amount: breakCost });
  }
  if (surchargeReceipt) {
    const target = name(surchargeReceipt.iceDefinitionId);
    if (!target) throw Error("chronicle_break_cost_target_missing");
    const amount = surchargeReceipt.sources.reduce(
      (sum, source) => sum + source.credits,
      0,
    );
    const summary = t(
      p.runnerHardwareAbility === "runner_hardware_break_cost_modifier"
        ? "details.breakHardwareSurcharge"
        : "details.breakSurcharge",
      { amount },
    );
    const targetText = t("details.breakSurchargeTarget", {
      ice: target,
      fort: chronicleServerLabel(surchargeReceipt.serverId, t),
    });
    item = {
      ...item,
      resultLines: [
        ...(item.resultLines ?? []),
        {
          key: "break-cost-total",
          text: summary + " " + targetText,
          cardDefinitionIds: [surchargeReceipt.iceDefinitionId],
        },
        ...surchargeReceipt.sources.map((row, index) => {
          const source = name(row.sourceDefinitionId);
          if (!source) throw Error("chronicle_break_cost_source_missing");
          const text =
            row.scope === "perSubroutine"
              ? t("details.breakSurchargePerSubroutine", {
                  source,
                  amount: row.credits,
                  unit: row.credits / surchargeReceipt.subroutineCount,
                })
              : row.scope === "perActivation"
                ? t("details.breakSurchargePerActivation", {
                    source,
                    amount: row.credits,
                  })
                : t("details.breakSelectiveSurcharge", {
                    source,
                    amount: row.credits,
                  });
          return {
            key: "break-cost-source-" + index,
            text,
            cardDefinitionIds: [row.sourceDefinitionId],
          };
        }),
      ],
    };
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
    !event.directStackInstallPrimaryHandled &&
    !event.temporaryProgramInstallPrimaryHandled &&
    !(event.revealedStackInstallPrimaryHandled && !event.revealedStackInstallPrimaryAccepted && p.hiddenZoneAction === "p3_38_look_top_stack_show_to_corp_then_install_matching") &&
    !(event.stackInspectionPrimaryHandled && (p.hiddenZoneAction === "p3_37_look_top_stack_take_matching" || p.hiddenZoneAction === "stack_inspection_remainder")) &&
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
  if (action === "access_card" && (n("highlighterAccessBonus") ?? 0) > 0) {
    const position = accessPositionFromPayload(p);
    add("highlighterAccess", {
      counters: known(n("highlighterCounterCount")),
      number: known(position?.number),
      total: known(position?.total),
    });
  }
  if (
    action === "trash_accessed_card" &&
    boolean(p, "freeAccessTrash") === true
  )
    add("freeAccessTrash", {});
  if (!presentation.reportedDrawTax) {
    const credits = n("citySurveillanceCreditsPaid", "drawTaxCreditsPaid");
    const tags = n(
      "citySurveillanceTagsAdded", "citySurveillanceTags",
      "drawTaxTagsAdded", "drawTaxTags",
    );
    if (credits !== undefined || tags !== undefined)
      add("citySurveillance", { credits: known(credits), tags: known(tags) });
  }
  if (action === "advance_card" && s("serverLabel"))
    add("selectedServer", { server: s("serverLabel")! });
  if (n("passedIcePosition") !== undefined)
    add("passedIce", { number: n("passedIcePosition")! });
  const programSubtype = s("installedProgramSubtype");
  if (programSubtype && !event.directStackInstallPrimaryHandled)
    add("installedProgramSubtype", {
      subtype: t(`details.subtype_${programSubtype}`),
    });
  if (!event.directStackInstallPrimaryHandled && n("selectedTargetIcePosition") !== undefined)
    add("selectedIce", {
      card:
        name(firstDefinitionId(p, ["selectedTargetDefinitionId"])) ??
        s("selectedTargetLabel") ??
        t("card.unknown"),
      server: chronicleServerLabel(
        s("selectedTargetServerId", "selectedTargetServerLabel"),
        t,
      ),
      number: n("selectedTargetIcePosition")!,
    });
  else if (s("selectedServerLabel") && p.startOfRunRedirectDecision !== "apply")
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
  if (
    p.traceSuccessEffect === "trash_runner_resource_and_add_tag" &&
    p.trashedCount === 1
  ) {
    const source = name(firstDefinitionId(p, ["sourceDefinitionId"]));
    const target = name(firstDefinitionId(p, ["trashedCardDefinitionId"]));
    if (!source || !target || p.trashedCardType !== "resource")
      throw Error("chronicle_trace_resource_trash_missing");
    outcomes.push(t("details.traceResourceLost", { source, target }));
  }
  if (p.runnerRunEnded === true || p.fangRunEnded === true || p.traceStep === "program_trash") {
    const source = name(firstDefinitionId(p, ["sourceDefinitionId"]));
    const cost = n("runnerRunLockCreditCost");
    if (!source || cost === undefined || !Number.isSafeInteger(cost) || cost <= 0)
      throw Error("chronicle_trace_run_lock_missing");
    outcomes.push(t("details.traceRunLock", { source, cost }));
    if (p.trashedCardType === "program" && p.trashedCount === 1) {
      const card = name(firstDefinitionId(p, ["trashedCardDefinitionId"]));
      if (!card) throw Error("chronicle_trace_program_missing");
      outcomes.push(t("details.traceProgramLost", { card }));
    }
  }
  const trackerCounters = n("hackerTrackerCountersAdded");
  if (trackerCounters !== undefined) {
    const source = name(HACKER_TRACKER_CENTRAL_ID);
    if (!source) throw Error("chronicle_hacker_tracker_source_unbound");
    outcomes.push(t("details.hackerTracker", { source, amount: trackerCounters }));
  }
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
  const completed = activation && activatedRunEnd(activation, t);
  if (completed) outcomes.push(completed);
  if (!lines.length && !outcomes.length) return item;
  if (context.resultListOwnsAction) {
    // The action's explicit heading/badge already belongs to the validated
    // list. These are independent, not another activation. Keep even a
    // description-only public receipt visible in simple, without rebuilding
    // the source header or inferring its relationship from translated text.
    const fragments = [
      ...(item.hasProjectedOutcome === true ? [item.title] : []),
      ...outcomes, ...lines,
    ];
    return { ...item, title:fragments.join(" "), hasProjectedOutcome:fragments.length>0 || invalidDiscard };
  }
  return {
    ...item,
    ...(((action === "resolve_choice" || context.resultListOwnsAction) && outcomes.length > 0) &&
      { hasProjectedOutcome: true }),
    title:
      presentation.replaceGenericTitle && hasCompactOutcomes
        ? t("details.abilityWithOutcomes", {
            subject: presentation.actorSubject,
            source: activatedSource ?? source,
            outcomes: outcomes
              .map((outcome) => outcome.replace(/\.$/u, ""))
              .join(" · "),
          })
        : presentation.replaceGenericTitle && outcomes.length
          ? outcomes.join(" ")
          : hasCompactOutcomes
            ? actionWithOutcomes(t, item.title, outcomes)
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

/** Compact, source-free renderings of actual public result facts for structured lists. */
export function simpleBoundEffectKey(effect: PublicResolvedGameEffect): string | undefined {
  if (effect.kind !== "gain_credits" && effect.kind !== "draw_cards" &&
      effect.kind !== "lose_credits" && effect.kind !== "gain_actions") return;
  return COMPACT_MERGED_EFFECT_KEYS[effect.kind];
}
