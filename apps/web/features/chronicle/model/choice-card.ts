import type { EventFacts, EventDraft } from "./event-facts";
import {
  isRunCreditLossReplacementPayload,
  isSecurityPurgePayload,
  payloadRandomRoll,
} from "../../actions/action-payload";
import { numberValue, stringValue, numberArrayValue } from "./payload";
import { creditText, phrase, joinChronicleParts, creditLabel } from "./wording";
import { citySurveillanceChronicleDetails } from "./card-summary";
import { tagCountText } from "./damage-and-tags";
import { securityPurgeChronicleSummary } from "./purge";
import {
  dieText,
  playfulAiResolveDescription,
  playfulAiRollChips,
} from "./run-details";

export function describeCardChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const {
    payload,
    sourceTitle,
    titleForDefinitionId,
    sourceDefinitionId,
    subject,
    side,
    hiddenZoneAction,
    titlesForDefinitionIds,
    context,
    abilityId,
    targetCardTitleFromPayload,
    shellTradersAbility,
    playfulAiDiceLoop,
  } = facts;
  if (
    isRunCreditLossReplacementPayload(payload) &&
    payload.choiceVisibility === "public"
  ) {
    const paid = numberValue(payload.runnerPaidAmount);
    const lost = numberValue(payload.corpLostCredits);
    const source = sourceTitle ?? titleForDefinitionId(sourceDefinitionId);
    const outcome =
      paid === undefined || lost === undefined
        ? ". Angaben zu Zahlung oder Creditverlust fehlen"
        : ` und ${creditText(paid)} gezahlt. Die Korp verlor ${creditText(lost)}`;
    item.category = "run";
    item.visibility = "public";
    item.cardDefinitionId = sourceDefinitionId;
    item.cardTitle = source;
    item.title = phrase(
      subject,
      `Zugriff durch ${source ?? "eine Karte"} ersetzt${outcome}`,
    );
    return true;
  }
  {
    const citySurveillanceDetails = citySurveillanceChronicleDetails(
      payload,
      side,
    );
    if (citySurveillanceDetails) {
      item.category =
        citySurveillanceDetails.tagsAdded > 0 ? "danger" : "economy";
      item.importance =
        citySurveillanceDetails.tagsAdded > 0 ? "important" : "normal";
      item.visibility = "public";
      item.cardDefinitionId = 525;
      item.cardTitle = "City Surveillance";
      item.title = phrase(
        subject,
        citySurveillanceDetails.creditsPaid > 0
          ? `${creditText(citySurveillanceDetails.creditsPaid)} für City Surveillance bezahlt`
          : `durch City Surveillance ${tagCountText(citySurveillanceDetails.tagsAdded)} erhalten`,
      );
      item.chips.push(...citySurveillanceDetails.chips);
      return true;
    }
  }
  if (payload.strategicPlanningGroupChoiceResolved === true) {
    const source =
      stringValue(payload.drawReplacementSourceTitle) ??
      titleForDefinitionId(sourceDefinitionId) ??
      "die Draw-Fähigkeit";
    const drawnCount = Math.max(
      2,
      numberValue(payload.strategicPlanningGroupDrawnCardCount) ?? 2,
    );
    const baseDrawCount = Math.max(
      1,
      numberValue(payload.strategicPlanningGroupBaseDrawCount) ??
        drawnCount - 1,
    );
    const additionalDrawCount = Math.max(
      1,
      numberValue(payload.strategicPlanningGroupAdditionalDrawCount) ?? 1,
    );
    const netDrawCount = Math.max(
      1,
      numberValue(payload.strategicPlanningGroupNetDrawCount) ?? drawnCount - 1,
    );
    const drawnSelectionText =
      drawnCount === 2
        ? "beiden gezogenen Karten"
        : `${drawnCount} gezogenen Karten`;
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `mit ${source} eine zusätzliche Karte gezogen und eine der ${drawnSelectionText} unter F&E gelegt`,
    );
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = source;
    item.chips.push(
      source,
      `${baseDrawCount} ${baseDrawCount === 1 ? "Basiskarte" : "Basiskarten"}`,
      `+${additionalDrawCount} durch ${source}`,
      `${drawnCount} gezogen`,
      `${netDrawCount} nach HQ`,
      "1 unter F&E",
    );
    return true;
  }
  if (
    (hiddenZoneAction === "expose_installed_cards_single_fort" ||
      hiddenZoneAction === "multi_expose_installed_corp_cards") &&
    stringValue(payload.publicRevealKind) === "expose"
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "eine Kartenfähigkeit";
    const exposedTitles = titlesForDefinitionIds(
      stringValue(payload.publicRevealDefinitionIds),
    );
    const exposedLocations = (stringValue(payload.exposedServerLabels) ?? "")
      .split(",")
      .map((label) => label.trim())
      .filter((label) => label.length > 0);
    const exposedCount =
      numberValue(payload.revealedCount) ??
      Math.max(exposedTitles.length, exposedLocations.length);
    const exposedCountText =
      exposedCount === 0
        ? "keine installierten Korp-Karten"
        : exposedCount === 1
          ? "eine installierte Korp-Karte"
          : `${exposedCount} installierte Korp-Karten`;
    const exposedCards = Array.from(
      { length: Math.max(exposedTitles.length, exposedLocations.length) },
      (_, index) => {
        const card = exposedTitles[index] ?? "eine installierte Korp-Karte";
        const location = exposedLocations[index];
        return location ? `${card} (${location})` : card;
      },
    );
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = sourceDefinitionId ?? item.cardDefinitionId;
    item.cardTitle = source;
    item.title = phrase(
      subject,
      `${source} genutzt und ${exposedCountText} exposed`,
    );
    item.description =
      exposedCards.length > 0
        ? `Exposed: ${exposedCards.join(", ")}.`
        : "Keine installierten Korp-Karten wurden exposed.";
    item.chips.push(
      source,
      "Expose",
      exposedCount === 1 ? "1 Karte" : `${exposedCount} Karten`,
      ...exposedLocations,
    );
    return true;
  }
  if (isSecurityPurgePayload(payload)) {
    const summary = securityPurgeChronicleSummary(
      payload,
      item.cardTitle,
      context.cardPresentationsById,
    );
    item.category = "agenda";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.title = phrase(subject, summary.title);
    item.description = summary.description;
    item.chips.push(...summary.chips);
    return true;
  }
  if (abilityId === "add_advancement_counters") {
    const added = numberValue(payload.addedAdvancementCounters) ?? 2;
    const targetCount = numberValue(payload.targetCount) ?? 1;
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "eine Karte";
    const targetTitles = titlesForDefinitionIds(
      stringValue(payload.targetCardDefinitionIds),
    );
    const targetTitle = targetCardTitleFromPayload(payload);
    const hiddenTargetCount = Math.max(
      0,
      numberValue(payload.hiddenTargetCount) ??
        targetCount - targetTitles.length,
    );
    const hiddenTargetText =
      hiddenTargetCount === 1
        ? "eine verdeckte Karte"
        : hiddenTargetCount > 1
          ? `${hiddenTargetCount} verdeckte Karten`
          : undefined;
    const projectedTargets = [
      ...targetTitles,
      ...(hiddenTargetText ? [hiddenTargetText] : []),
    ];
    const targetText =
      projectedTargets.length > 0
        ? (joinChronicleParts(projectedTargets) ?? "eine Karte")
        : (targetTitle ??
          (targetCount === 1 ? "eine Karte" : `${targetCount} Karten`));
    item.category = "agenda";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.title = phrase(
      subject,
      `${added} Advancement-Counter durch ${source} auf ${targetText} gelegt`,
    );
    item.chips.push(
      source,
      `+${added} Advancement`,
      targetCount === 1 ? "1 Ziel" : `${targetCount} Ziele`,
      ...(hiddenTargetCount > 0 ? ["Verdecktes Ziel"] : []),
    );
    return true;
  }
  if (shellTradersAbility === "auto_install_after_memory_choice") {
    item.category = "card";
    item.importance = "important";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "eine Karte"} durch The Shell Traders kostenlos installiert`,
    );
    item.chips.push("The Shell Traders", "Installiert", "0 Kosten");
    return true;
  }
  if (payload.smithsPawnshopTriggered === true) {
    const gainedCredits =
      numberValue(payload.creditsGained) ??
      numberValue(payload.gainedCredits) ??
      0;
    const trashedTitle =
      stringValue(payload.trashedCardTitle) ??
      targetCardTitleFromPayload(payload) ??
      "eine andere installierte Karte";
    item.category = "economy";
    item.importance = "important";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.title = phrase(
      subject,
      `${trashedTitle} mit Smith's Pawnshop getrasht und ${creditText(gainedCredits)} erhalten`,
    );
    item.chips.push(
      "Smith's Pawnshop",
      `+${gainedCredits} ${creditLabel(gainedCredits)}`,
      "Trashen",
    );
    return true;
  }
  if (payload.smithsPawnshopTriggered === false) {
    item.category = "card";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.title = phrase(subject, "Smith's Pawnshop nicht genutzt");
    item.chips.push("Smith's Pawnshop", "Pass");
    return true;
  }
  if (playfulAiDiceLoop) {
    const gainedCredits =
      numberValue(payload.playfulAiGainedCredits) ??
      numberValue(payload.randomDiceSplitGainedCredits) ??
      0;
    const setAsideDice =
      numberValue(payload.playfulAiSetAsideDice) ??
      numberValue(payload.randomDiceSplitSetAsideDice) ??
      0;
    const lastRoll = payloadRandomRoll(payload);
    const dieRolls = numberArrayValue(
      payload.playfulAiDieRolls ?? payload.randomDiceLoopRolls,
    );
    const queuedBeforeRolls = numberValue(
      payload.playfulAiDiceQueuedBeforeRolls ??
        payload.randomDiceLoopQueuedBeforeRolls,
    );
    const remainingDice =
      numberValue(payload.playfulAiRemainingDice) ??
      numberValue(payload.playfulAiDiceQueuedAfterRolls) ??
      numberValue(payload.randomDiceLoopRemainingDice) ??
      numberValue(payload.randomDiceLoopQueuedAfterRolls);
    const choiceOpened =
      (payload.playfulAiChoiceOpened ?? payload.randomDiceSplitChoiceOpened) ===
      true;
    const complete =
      (payload.playfulAiComplete ?? payload.randomDiceLoopComplete) === true;
    item.category = gainedCredits > 0 ? "economy" : "card";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `Playful AI aufgelöst: ${creditText(gainedCredits)} genommen${setAsideDice > 0 ? ` und ${setAsideDice} ${dieText(setAsideDice)} beiseitegelegt` : ""}`,
    );
    item.description = playfulAiResolveDescription(
      dieRolls,
      queuedBeforeRolls,
      remainingDice,
      choiceOpened,
      complete,
    );
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Playful AI",
      `+${gainedCredits} ${creditLabel(gainedCredits)}`,
      ...(setAsideDice > 0 ? [`${setAsideDice} beiseite`] : []),
      ...playfulAiRollChips(dieRolls, lastRoll),
      ...(choiceOpened && remainingDice !== undefined
        ? [`${remainingDice} offen`]
        : []),
    );
    return true;
  }
  return false;
}
