import type {
  PublicGameEvent,
  Side,
  PublicResolvedGameEffect,
} from "@netgrid/shared";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../../cards/public-card-presentation";
import type {
  ChronicleTranslate,
  ChronicleItem,
  ChronicleViewer,
} from "./types";
import {
  stringValue,
  positiveIntegerValue,
  numberValue,
  sideValue,
} from "./payload";
import {
  cardDefinitionIdsFromCsv,
  cardDefinitionIdValue,
} from "../../cards/card-definition-id";
import {
  semanticChronicleSubject,
  subjectFor,
  creditText,
  ensurePeriod,
  uniqueChips,
  baseChips,
  creditLabel,
  damageTypeLabel,
} from "./wording";
import { groupLabelFor } from "./grouping";
import { choiceReportsTags } from "./resolved-choices";
import { BALL_AND_CHAIN_ID, INSIDE_JOB_ID } from "./card-ids";
import { displayServerLabel } from "./locations";
import {
  payloadRandomRoll,
  payloadAbilityId,
} from "../../actions/action-payload";
import {
  tagGainAmountFromPublicPayload,
  nonNegativePayloadCount,
  runnerTagsAfterTagGain,
  tagCountText,
  runnerTagGainOutcomeText,
} from "./damage-and-tags";
import {
  citySurveillanceChronicleDetails,
  shouldMergeCardResolverEffect,
} from "./card-summary";
import { titleForDefinitionId } from "./card-titles";
import { semanticDamageTypeLabel } from "./localized-effect";

export function endTurnTrashChronicleItems(
  event: PublicGameEvent,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem[] {
  const payload = event.publicPayload;
  if ((stringValue(payload.actionType) ?? event.type) !== "end_turn") return [];
  const definitionIds = cardDefinitionIdsFromCsv(
    stringValue(payload.corpInstalledCardTrashAtTurnEndDefinitionIds),
  );
  return definitionIds.map((cardDefinitionId, index) => {
    const cardTitle = publicCardTitle(cardDefinitionId, cardPresentationsById);
    const card =
      cardTitle ?? (translate ? translate("card.unknown") : "Eine Karte");
    return {
      id: `${event.eventId}:end-turn-trash:${index}`,
      category: "card",
      importance: "important",
      visibility: "public",
      icon: "discard",
      actor: "corp",
      title: translate
        ? translate("effect.cardTrashedAtTurnEnd", { card })
        : `${card} wurde am Ende des Zuges getrasht.`,
      chips: [
        translate ? translate("effect.trashAtTurnEndChip") : "Trash am Zugende",
      ],
      cardDefinitionId,
      ...(cardTitle ? { cardTitle } : {}),
      cardDetailLines: [],
      groupLabel: translate ? translate("group.card") : "Karten",
    };
  });
}

export function successfulRunCreditGainChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const amount = positiveIntegerValue(payload.karlSuccessfulRunCreditGain);
  const sourceDefinitionId = cardDefinitionIdsFromCsv(
    stringValue(payload.karlSuccessfulRunSourceDefinitionIds),
  )[0];
  if (!amount || !sourceDefinitionId) return undefined;

  const sourceTitle =
    publicCardTitle(sourceDefinitionId, cardPresentationsById) ??
    "Karl de Veres, Corporate Stooge";
  const isAi = Boolean(
    stringValue(payload.aiExplanation) || stringValue(payload.aiReasonCode),
  );
  const subject = translate
    ? semanticChronicleSubject("runner", side, isAi, translate)
    : subjectFor("runner", side, isAi);
  const title = translate
    ? translate("effect.creditsGained", {
        subject,
        amount,
        source: sourceTitle,
      })
    : `${sourceTitle} gibt ${side === "runner" ? "dir" : "dem Runner"} ${creditText(amount)}.`;

  return {
    id: `${event.eventId}:successful-run-credit`,
    category: "economy",
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: ensurePeriod(title),
    chips: uniqueChips([
      ...(translate
        ? [translate("side.runner"), translate("category.economy")]
        : baseChips("runner", isAi)),
      sourceTitle,
      `+${creditText(amount)}`,
    ]),
    cardDefinitionId: sourceDefinitionId,
    cardTitle: sourceTitle,
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.economy")
      : groupLabelFor("economy", "runner", undefined, undefined, undefined),
  };
}

export function recurringCreditPayoutCounterEffects(
  effects: PublicResolvedGameEffect[],
): Set<PublicResolvedGameEffect> {
  const payoutReason = "installed_economy_start_of_corp_turn";
  const matchedGains = new Set<PublicResolvedGameEffect>();
  const countersToMerge = new Set<PublicResolvedGameEffect>();

  for (const counterEffect of effects) {
    const sourceCardInstanceId = stringValue(
      counterEffect.sourceCardInstanceId,
    );
    const removed = positiveIntegerValue(counterEffect.removedCounterAmount);
    if (
      counterEffect.kind !== "counter_change" ||
      counterEffect.reason !== payoutReason ||
      counterEffect.counterType !== "recurring_credit" ||
      counterEffect.visibility !== "public" ||
      !sourceCardInstanceId ||
      !removed
    )
      continue;

    const matchingGain = effects.find(
      (candidate) =>
        !matchedGains.has(candidate) &&
        candidate.kind === "gain_credits" &&
        candidate.reason === payoutReason &&
        candidate.visibility === "public" &&
        candidate.side === counterEffect.side &&
        candidate.sourceDefinitionId === counterEffect.sourceDefinitionId &&
        candidate.sourceCardInstanceId === sourceCardInstanceId &&
        numberValue(candidate.amount) === removed,
    );
    if (!matchingGain) continue;
    matchedGains.add(matchingGain);
    countersToMerge.add(counterEffect);
  }

  return countersToMerge;
}

export function terminalFlatlineChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  if (event.publicPayload.gameEndReason !== "flatline") return undefined;
  const outcome =
    side === "observer"
      ? "flatlineObserved"
      : side === "runner"
        ? "flatlineLost"
        : "flatlineWon";
  return {
    id: `${event.eventId}:game-end:flatline`,
    category: "danger",
    importance: "critical",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate(`outcome.${outcome}`)
      : {
          flatlineObserved: "Die Korp gewinnt durch Flatline des Runners.",
          flatlineLost: "Du hast das Spiel durch Flatline verloren.",
          flatlineWon: "Du hast das Spiel durch Flatline des Runners gewonnen.",
        }[outcome],
    chips: ["Spielende", "Flatline"],
    cardDetailLines: [],
    groupLabel: translate ? translate("group.danger") : "Spielende",
  };
}

export function runnerForgoneActionChronicleItem(
  event: PublicGameEvent,
  effects: PublicResolvedGameEffect[],
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const effect = effects.find(
    (candidate) =>
      stringValue(candidate.subroutineType) ===
        "set_runner_forgo_next_action" &&
      positiveIntegerValue(candidate.runnerForgoneActionOrdinal) !== undefined,
  );
  if (!effect) return undefined;
  const actionOrdinal = positiveIntegerValue(effect.runnerForgoneActionOrdinal);
  if (actionOrdinal === undefined) return undefined;
  const sourceTitle = stringValue(effect.sourceTitle) ?? "ICE";
  const sourceDefinitionId = cardDefinitionIdValue(effect.sourceDefinitionId);
  return {
    id: `${event.eventId}:runner-forgone-action:${actionOrdinal}`,
    category: "danger",
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate("details.runnerForgone", {
          number: actionOrdinal,
          source: sourceTitle,
        })
      : `Aktion ${actionOrdinal}: Der Runner überspringt diese Aktion (${sourceTitle}).`,
    chips: translate
      ? [
          sourceTitle,
          translate("details.actionNumber", { number: actionOrdinal }),
        ]
      : ["Runner", `Aktion ${actionOrdinal}`, "Übersprungen", sourceTitle],
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    cardTitle: sourceTitle,
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.danger", { server: translate("server.newRemote") })
      : groupLabelFor("danger", "runner", undefined, undefined, undefined),
  };
}

export function shouldSuppressPaymentSupportCreditEffect(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
): boolean {
  const payload = event.publicPayload ?? {};
  const actionType = stringValue(payload.actionType) ?? event.type;
  return (
    actionType === "activated_card_ability" &&
    stringValue(payload.cardImplementationAbility) === "activated" &&
    stringValue(payload.cardImplementationAbilityTiming) ===
      "runner_cost_penalty_support" &&
    effect.kind === "gain_credits" &&
    effect.reason === "card_resolver" &&
    effect.visibility === "hidden_info_barrier"
  );
}

export function encounterTaxChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const requiredAmount = positiveIntegerValue(payload.encounterTaxForFutureIce);
  const paidAmount = numberValue(payload.encounterTaxPaid);
  if (!requiredAmount || paidAmount === undefined) return undefined;

  const sourceDefinitionId =
    cardDefinitionIdValue(payload.encounterTaxSource) ?? BALL_AND_CHAIN_ID;
  const sourceTitle =
    publicCardTitle(sourceDefinitionId, cardPresentationsById) ??
    "Ball and Chain";
  const encounteredIceDefinitionId =
    cardDefinitionIdValue(payload.targetIceDefinitionId) ??
    cardDefinitionIdValue(payload.cardDefinitionId);
  const encounteredIceTitle =
    publicCardTitle(encounteredIceDefinitionId, cardPresentationsById) ??
    stringValue(payload.targetIceTitle) ??
    stringValue(payload.title);
  const encounteredIceSuffix =
    encounteredIceTitle && encounteredIceTitle !== sourceTitle
      ? ` mit ${encounteredIceTitle}`
      : "";
  const serverLabel = displayServerLabel(stringValue(payload.serverLabel));
  const paid = paidAmount > 0;
  const runnerSubject = side === "runner" ? "Du hast" : "Der Runner hat";
  const runnerCouldNotPay =
    side === "runner" ? "Du konntest" : "Der Runner konnte";

  return {
    id: `${event.eventId}:encounter-tax`,
    category: "run",
    importance: paid ? "important" : "critical",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate(
          paid ? "details.encounterTaxPaid" : "details.encounterTaxUnpaid",
          {
            source: sourceTitle,
            amount: paid ? paidAmount : requiredAmount,
            ice: encounteredIceTitle ?? translate("card.unknown"),
          },
        )
      : paid
        ? `${runnerSubject} wegen ${sourceTitle} ${creditText(paidAmount)} für die Begegnung${encounteredIceSuffix} bezahlt.`
        : `${runnerCouldNotPay} die von ${sourceTitle} verlangten ${creditText(requiredAmount)} nicht bezahlen; der Run endete bei der Begegnung${encounteredIceSuffix}.`,
    description: translate
      ? translate("details.encounterTaxRule", {
          source: sourceTitle,
          amount: requiredAmount,
        })
      : paid
        ? `Die ungebrochene Subroutine von ${sourceTitle} gilt für den restlichen Run; nach der Zahlung läuft der Run weiter.`
        : `Die ungebrochene Subroutine von ${sourceTitle} verlangt bei jeder weiteren ICE-Begegnung ${creditText(requiredAmount)}; ohne Zahlung endet der Run.`,
    chips: translate
      ? [
          sourceTitle,
          translate(paid ? "details.runContinues" : "details.runEnded"),
        ]
      : uniqueChips([
          ...baseChips("runner", false),
          sourceTitle,
          paid
            ? `${paidAmount} ${creditLabel(paidAmount)} bezahlt`
            : `${requiredAmount} ${creditLabel(requiredAmount)} fehlen`,
          ...(encounteredIceTitle && encounteredIceTitle !== sourceTitle
            ? [encounteredIceTitle]
            : []),
          ...(serverLabel ? [serverLabel] : []),
          paid ? "Run läuft weiter" : "Run endet",
        ]),
    cardDefinitionId: sourceDefinitionId,
    cardTitle: sourceTitle,
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.run", {
          server: serverLabel ?? translate("server.newRemote"),
        })
      : groupLabelFor("run", "runner", undefined, serverLabel),
  };
}

export function insideJobAutoPassChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  if (payload.runStartBypassAutoPassedIce !== true) return undefined;
  const passedIceDefinitionId = cardDefinitionIdValue(
    payload.runStartBypassPassedIceDefinitionId,
  );
  const passedIcePosition = positiveIntegerValue(payload.passedIcePosition);
  const passedIceTitle =
    publicCardTitle(passedIceDefinitionId, cardPresentationsById) ??
    "ein gerezztes ICE";
  const serverLabel = displayServerLabel(stringValue(payload.serverLabel));
  const subject = side === "runner" ? "Du hast" : "Der Runner hat";

  return {
    id: `${event.eventId}:inside-job-auto-pass`,
    category: "run",
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate("event.iceBypassedByInsideJob", {
          subject: semanticChronicleSubject("runner", side, false, translate),
          ice: passedIceTitle,
        })
      : `${subject}${passedIcePosition ? ` ICE ${passedIcePosition} (${passedIceTitle})` : ` ${passedIceTitle}`} durch Inside Job automatisch passiert.`,
    description: translate
      ? translate("event.insideJobBypassDescription")
      : "Das war das erste gerezzte ICE, dem der Runner in diesem Run begegnet ist; seine Subroutinen wurden nicht abgearbeitet.",
    chips: uniqueChips([
      ...baseChips("runner", false),
      "Inside Job",
      "Auto-Pass",
      passedIceTitle,
      ...(passedIcePosition ? [`ICE ${passedIcePosition}`] : []),
      ...(serverLabel ? [serverLabel] : []),
    ]),
    cardDefinitionId: INSIDE_JOB_ID,
    cardTitle: "Inside Job",
    cardDetailLines: [],
    groupLabel: groupLabelFor("run", "runner", undefined, serverLabel),
  };
}

export function aiBoonRunStrengthChronicleItem(
  event: PublicGameEvent,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const dieRoll = payloadRandomRoll(payload);
  const runStrength = numberValue(payload.runStartRandomStrength);
  if (
    payloadAbilityId(payload) !== "run_start_random_strength_bonus" ||
    cardDefinitionIdValue(payload.sourceDefinitionId) !== 214 ||
    dieRoll === undefined ||
    runStrength === undefined
  )
    return undefined;
  const serverLabel = displayServerLabel(stringValue(payload.serverLabel));

  return {
    id: `${event.eventId}:ai-boon-run-strength`,
    category: "run",
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: translate
      ? translate("details.aiBoon", { roll: dieRoll, strength: runStrength })
      : `AI Boon würfelt eine ${dieRoll} und hat für diesen Run Grundstärke ${runStrength}.`,
    chips: translate
      ? ["AI Boon", translate("details.dieResult", { roll: dieRoll })]
      : uniqueChips([
          ...baseChips("runner", false),
          "AI Boon",
          `Wurf ${dieRoll}`,
          `Grundstärke ${runStrength}`,
        ]),
    cardDefinitionId: 214,
    cardTitle: "AI Boon",
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.run", { server: translate("server.newRemote") })
      : groupLabelFor("run", "runner", undefined, serverLabel),
  };
}

export function tagGainChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  effects: PublicResolvedGameEffect[],
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const tagsAdded = tagGainAmountFromPublicPayload(payload);
  if (tagsAdded <= 0) return undefined;
  if (
    translate &&
    payload.tagsAdded === tagsAdded &&
    choiceReportsTags(payload)
  )
    return undefined;
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (
    actionType === "resolve_choice" &&
    citySurveillanceChronicleDetails(payload, side)
  )
    return undefined;
  const hasSeparateResolvedTagItem = effects.some(
    (effect) =>
      effect.kind === "add_tags" &&
      !shouldMergeCardResolverEffect(event, effect) &&
      (numberValue(effect.amount) ?? 0) > 0,
  );
  if (hasSeparateResolvedTagItem) return undefined;

  const actor: Side = "runner";
  const drawTaxTagsAdded = Math.max(
    nonNegativePayloadCount(payload.drawTaxTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTags) ?? 0,
  );
  const drawTaxOnly =
    nonNegativePayloadCount(payload.tagsAdded) === undefined &&
    drawTaxTagsAdded > 0;
  const sourceDefinitionId = drawTaxOnly
    ? undefined
    : (cardDefinitionIdValue(payload.sourceDefinitionId) ??
      cardDefinitionIdValue(payload.cardDefinitionId) ??
      cardDefinitionIdValue(payload.traceAutoSuccessSourceDefinitionId));
  const primarySourceTitle = drawTaxOnly
    ? "City Surveillance"
    : (titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
      stringValue(payload.sourceTitle) ??
      stringValue(payload.title));
  const additionalSourceDefinitionId = cardDefinitionIdValue(
    payload.traceAutoSuccessSourceDefinitionId,
  );
  const additionalSourceTitle = titleForDefinitionId(
    additionalSourceDefinitionId,
    cardPresentationsById,
  );
  const sourceTitles = Array.from(
    new Set(
      [primarySourceTitle, additionalSourceTitle].filter(
        (value): value is string => Boolean(value),
      ),
    ),
  );
  const runnerTagsAfter = runnerTagsAfterTagGain(payload);
  const subject = side === "runner" ? "Du" : "Der Runner";
  const descriptionParts = translate
    ? [
        sourceTitles.length > 0
          ? translate("effect.tagGainSource", {
              sources: sourceTitles.join(" / "),
            })
          : undefined,
        runnerTagsAfter !== undefined
          ? translate(
              side === "runner"
                ? "effect.tagGainCurrentYou"
                : "effect.tagGainCurrentRunner",
              { amount: runnerTagsAfter },
            )
          : undefined,
      ].filter((value): value is string => Boolean(value))
    : [
        sourceTitles.length > 0
          ? `Auslöser: ${sourceTitles.join(" und ")}`
          : undefined,
        runnerTagsAfter !== undefined
          ? `${subject} ${subject === "Du" ? "hast" : "hat"} jetzt ${tagCountText(runnerTagsAfter)}`
          : undefined,
      ].filter((value): value is string => Boolean(value));

  return {
    id: `${event.eventId}:tag-gain`,
    category: "danger",
    importance: "important",
    visibility: "public",
    actor,
    title: translate
      ? translate(
          side === "runner"
            ? "effect.tagGainTitleYou"
            : "effect.tagGainTitleRunner",
          {
            subject: translate(
              side === "runner" ? "actor.you" : "actor.runner",
            ),
            amount: tagsAdded,
          },
        )
      : ensurePeriod(runnerTagGainOutcomeText(side, tagsAdded)),
    ...(descriptionParts.length > 0
      ? { description: ensurePeriod(descriptionParts.join(". ")) }
      : {}),
    chips: uniqueChips(
      translate
        ? [
            translate("side.runner"),
            translate("effect.tagGainedChip"),
            translate("effect.tagsAddedChip", { amount: tagsAdded }),
            ...(runnerTagsAfter !== undefined
              ? [
                  translate("effect.tagsCurrentChip", {
                    amount: runnerTagsAfter,
                  }),
                ]
              : []),
            ...sourceTitles,
          ]
        : [
            ...baseChips(actor, false),
            "Tag erhalten",
            `+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`,
            ...(runnerTagsAfter !== undefined
              ? [
                  `Jetzt ${runnerTagsAfter} Tag${runnerTagsAfter === 1 ? "" : "s"}`,
                ]
              : []),
            ...sourceTitles,
          ],
    ),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    ...(primarySourceTitle ? { cardTitle: primarySourceTitle } : {}),
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.danger")
      : groupLabelFor("danger", actor, undefined, undefined),
  };
}

export function traceHardwareWreckerChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  if (
    payload.traceSuccessful !== true ||
    payload.traceSuccessEffect !== "hardware_trash_meat_damage_end_run"
  )
    return undefined;
  const actor = sideValue(payload.actor);
  const sourceDefinitionId = cardDefinitionIdValue(payload.sourceDefinitionId);
  const sourceTitle =
    titleForDefinitionId(sourceDefinitionId, cardPresentationsById) ??
    stringValue(payload.title) ??
    "Karteneffekt";
  const trashedCount = numberValue(payload.trashedCount) ?? 0;
  const trashedTitle = titleForDefinitionId(
    cardDefinitionIdValue(payload.trashedCardDefinitionId),
    cardPresentationsById,
  );
  const damageAmount = numberValue(payload.damageAmount) ?? 0;
  const damageType = damageTypeLabel(stringValue(payload.damageType) ?? "meat");
  const trashText = trashedTitle
    ? `${trashedTitle} getrasht`
    : trashedCount > 0
      ? `${trashedCount} Hardware getrasht`
      : "keine Hardware getrasht";
  const damageText =
    damageAmount > 0
      ? `${damageAmount} ${damageType} verursacht`
      : `kein ${damageType} verursacht`;
  return {
    id: `${event.eventId}:trace-hardware-wrecker`,
    category: "danger",
    importance: "critical",
    visibility: "public",
    ...(actor ? { actor } : {}),
    title: translate
      ? translate("details.traceHardware", {
          source: sourceTitle,
          card: trashedTitle ?? translate("card.unknown"),
          count: trashedCount,
          amount: damageAmount,
          damage: semanticDamageTypeLabel(
            stringValue(payload.damageType),
            translate,
          ),
        })
      : ensurePeriod(`${sourceTitle}: ${trashText} und ${damageText}`),
    description: translate
      ? translate(
          payload.damageCannotBePrevented === true
            ? "details.traceHardwareUnpreventable"
            : "details.runEnded",
        )
      : ensurePeriod(
          `Der erfolgreiche Trace beendet den Run${payload.damageCannotBePrevented === true ? "; der Schaden kann nicht verhindert werden" : ""}`,
        ),
    chips: translate
      ? [sourceTitle, translate("details.runEnded")]
      : uniqueChips([
          ...baseChips(actor, false),
          sourceTitle,
          "Trace-Erfolg",
          trashedTitle ??
            (trashedCount > 0 ? `${trashedCount} Hardware` : "Keine Hardware"),
          `${damageAmount} ${damageType}`,
          ...(payload.damageCannotBePrevented === true
            ? ["Nicht verhinderbar"]
            : []),
          "Run endet",
        ]),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    cardTitle: sourceTitle,
    cardDetailLines: [],
    groupLabel: translate
      ? translate("group.danger", { server: translate("server.newRemote") })
      : groupLabelFor(
          "run",
          actor,
          undefined,
          displayServerLabel(stringValue(payload.serverLabel)),
          undefined,
        ),
  };
}
