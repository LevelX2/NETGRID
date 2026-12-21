import type { EventFacts, EventDraft } from "./event-facts";
import { numberValue } from "./payload";
import { creditText, phrase } from "./wording";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import {
  tagGainAmountFromPublicPayload,
  runnerTagGainOutcomeText,
} from "./damage-and-tags";
import { counterLabel } from "./counters";
import { traceParticipantLabel } from "./run-details";

export function describeTraceChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const { payload, sourceDefinitionId, titleForDefinitionId, subject, side } =
    facts;
  if (payload.secretSpendRevealed === true) {
    const corpSpend = numberValue(payload.secretSpendCorp) ?? 0;
    const runnerSpend = numberValue(payload.secretSpendRunner) ?? 0;
    const endRun = payload.tooManyDoorsEndRun === true;
    const corpCreditsAfter = numberValue(payload.corpCreditsAfter);
    const runnerCreditsAfter = numberValue(payload.runnerCreditsAfter);
    item.category = "run";
    item.importance = endRun ? "important" : "normal";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle =
      item.cardTitle ??
      titleForDefinitionId(sourceDefinitionId) ??
      "Too Many Doors";
    item.title = `Too Many Doors aufgedeckt: Korp ${creditText(corpSpend)}, Runner ${creditText(runnerSpend)}; ${endRun ? "Run endet" : "Run läuft weiter"}`;
    item.description =
      corpCreditsAfter !== undefined && runnerCreditsAfter !== undefined
        ? `Nach der Zahlung: Korp ${creditText(corpCreditsAfter)}, Runner ${creditText(runnerCreditsAfter)}.`
        : undefined;
    item.chips.push(
      "Too Many Doors",
      `Korp -${corpSpend}`,
      `Runner -${runnerSpend}`,
      endRun ? "Run endet" : "Weiter",
    );
    return true;
  }
  if (
    (payload.traceRulesProfile === "classic_blind" ||
      payload.traceRulesProfile === "classic_blind_corp_ties") &&
    payload.traceBidsRevealed === false
  ) {
    const committedSide =
      payload.traceBidCommittedSide === "runner" ? "Runner" : "Korp";
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.title = `${committedSide} hat ein verdecktes Trace-Gebot committed`;
    item.description =
      "Gebot und Zahlungsquellen bleiben bis zum gemeinsamen Reveal verborgen.";
    item.chips.push("Trace", "Verdecktes Gebot");
    return true;
  }
  if (payload.traceStep === "corp_bid") {
    const corpBid = numberValue(payload.corpBid) ?? 0;
    const hackerTrackerCountersSpent =
      numberValue(payload.hackerTrackerCountersSpent) ?? 0;
    const traceValue = numberValue(payload.traceValue);
    const runnerLink = numberValue(payload.runnerLink);
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(subject, `im Trace ${creditText(corpBid)} geboten`);
    item.description =
      traceValue !== undefined
        ? `Trace-Wert: ${traceValue}${runnerLink !== undefined ? `, Runner-Link: ${runnerLink}` : ""}${hackerTrackerCountersSpent > 0 ? `; ${hackerTrackerCountersSpent} Hacker-Tracker-Counter eingesetzt` : ""}.`
        : undefined;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Trace",
      `Korp-Gebot ${corpBid}`,
      ...(hackerTrackerCountersSpent > 0
        ? [`HTC -${hackerTrackerCountersSpent}`]
        : []),
      ...(traceValue !== undefined ? [`Trace ${traceValue}`] : []),
      ...(runnerLink !== undefined ? [`Link ${runnerLink}`] : []),
    );
    return true;
  }
  if (payload.traceStep === "base_link") {
    const baseLinkUsed = payload.baseLinkUsed === true;
    const baseLinkValue = numberValue(payload.baseLinkValue) ?? 0;
    const baseLinkCost = numberValue(payload.traceBaseLinkCostPaid) ?? 0;
    const runnerLink = numberValue(payload.runnerLink);
    const baseLinkDefinitionId = cardDefinitionIdValue(
      payload.traceBaseLinkSourceDefinitionId,
    );
    const baseLinkTitle =
      titleForDefinitionId(baseLinkDefinitionId) ?? "eine Base-Link-Karte";
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.title = baseLinkUsed
      ? phrase(
          subject,
          `${baseLinkTitle} als Base Link ${baseLinkValue} genutzt`,
        )
      : phrase(subject, "keine Base-Link-Karte genutzt");
    item.description =
      runnerLink !== undefined
        ? `Runner-Link: ${runnerLink}${baseLinkUsed && baseLinkCost > 0 ? `; Kosten: ${creditText(baseLinkCost)}` : ""}.`
        : undefined;
    item.cardDefinitionId =
      item.cardDefinitionId ?? baseLinkDefinitionId ?? sourceDefinitionId;
    item.cardTitle = baseLinkUsed ? baseLinkTitle : item.cardTitle;
    item.chips.push(
      "Trace",
      "Base Link",
      baseLinkUsed ? baseLinkTitle : "Nicht genutzt",
      ...(baseLinkUsed ? [`Link ${baseLinkValue}`] : []),
      ...(baseLinkCost > 0
        ? [`-${baseLinkCost} Credit${baseLinkCost === 1 ? "" : "s"}`]
        : []),
    );
    return true;
  }
  if (payload.traceStep === "runner_bid") {
    const corpBid = numberValue(payload.corpBid) ?? 0;
    const runnerBid = numberValue(payload.runnerBid) ?? 0;
    const traceValue = numberValue(payload.traceValue);
    const runnerStrength = numberValue(payload.runnerStrength);
    const tagsAdded = tagGainAmountFromPublicPayload(payload);
    const addedCounterAmount = numberValue(payload.addedCounterAmount) ?? 0;
    const addedCounterLabel =
      addedCounterAmount > 0 ? counterLabel(payload.counterType) : undefined;
    const hackerTrackerCountersAdded =
      numberValue(payload.hackerTrackerCountersAdded) ?? 0;
    const runnerRunLockCreditCost =
      numberValue(payload.runnerRunLockCreditCost) ??
      numberValue(payload.fangRunLockCreditCost);
    const successful = payload.traceSuccessful === true;
    const hardwareWreckerEffect =
      successful &&
      payload.traceSuccessEffect === "hardware_trash_meat_damage_end_run";
    const trashedCount = numberValue(payload.trashedCount) ?? 0;
    const damageAmount = numberValue(payload.damageAmount) ?? 0;
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.title = `Trace entschieden: ${traceParticipantLabel("corp", side)} ${creditText(corpBid)}, ${traceParticipantLabel("runner", side)} ${creditText(runnerBid)}; ${successful ? "Trace erfolgreich" : "Trace abgewehrt"}${tagsAdded > 0 ? `; ${runnerTagGainOutcomeText(side, tagsAdded)}` : ""}`;
    item.description =
      traceValue !== undefined && runnerStrength !== undefined
        ? `Endstand: Trace ${traceValue} gegen Runner-Stärke ${runnerStrength}${payload.runnerRunEnded === true || payload.fangRunEnded === true ? `; Karteneffekt beendet den Run und sperrt weitere Runs bis zur Zahlung von ${creditText(runnerRunLockCreditCost ?? 2)}` : ""}${addedCounterAmount > 0 && addedCounterLabel ? `; Runner erhält ${addedCounterAmount} ${addedCounterLabel}` : ""}${hardwareWreckerEffect ? `; Karteneffekt: ${trashedCount} Hardware getrasht, ${damageAmount} Meat-Schaden${payload.damageCannotBePrevented === true ? " nicht verhinderbar" : ""}, Run endet` : ""}${hackerTrackerCountersAdded > 0 ? `; Hacker Tracker Central erhält ${hackerTrackerCountersAdded} Counter` : ""}.`
        : undefined;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Trace",
      `Korp ${corpBid}`,
      `Runner ${runnerBid}`,
      ...(traceValue !== undefined && runnerStrength !== undefined
        ? [`${traceValue}:${runnerStrength}`]
        : []),
      successful ? "Erfolg" : "Fehlschlag",
      ...(tagsAdded > 0
        ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
        : []),
      ...(addedCounterAmount > 0 && addedCounterLabel
        ? [`+${addedCounterAmount} ${addedCounterLabel}`]
        : []),
      ...(hardwareWreckerEffect
        ? [`Hardware -${trashedCount}`, `${damageAmount} Schaden`, "Run endet"]
        : []),
      ...(payload.runnerRunEnded === true || payload.fangRunEnded === true
        ? ["Run endet", `Run-Sperre ${runnerRunLockCreditCost ?? 2}`]
        : []),
      ...(hackerTrackerCountersAdded > 0
        ? [`HTC +${hackerTrackerCountersAdded}`]
        : []),
    );
    return true;
  }
  if (payload.traceStep === "post_bid_link") {
    const linkDelta = numberValue(payload.postBidTraceLinkDelta) ?? 0;
    const linkBonus = numberValue(payload.postBidTraceLinkBonus) ?? 0;
    const linkCost = numberValue(payload.postBidTraceLinkCostPaid) ?? 0;
    const linkDefinitionId = cardDefinitionIdValue(
      payload.postBidTraceLinkSourceDefinitionId,
    );
    const linkTitle =
      titleForDefinitionId(linkDefinitionId) ??
      item.cardTitle ??
      "eine Link-Fähigkeit";
    const runnerLink = numberValue(payload.runnerLink);
    const runnerStrength = numberValue(payload.runnerStrength);
    const traceValue = numberValue(payload.traceValue);
    const runnerBid = numberValue(payload.runnerBid) ?? 0;
    const corpBid = numberValue(payload.corpBid) ?? 0;
    const successful = payload.traceSuccessful === true;
    const resolved = typeof payload.traceSuccessful === "boolean";
    const tagsAdded = tagGainAmountFromPublicPayload(payload);
    const openedNext = payload.postBidTraceLinkChoiceOpened === true;
    const applied =
      payload.eventModificationDecision === "apply" && linkDelta > 0;
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.title = applied
      ? phrase(
          subject,
          `${linkTitle} für +${linkDelta} Link genutzt${resolved ? `; ${successful ? "Trace erfolgreich" : "Trace abgewehrt"}` : ""}`,
        )
      : resolved
        ? `Trace entschieden: ${traceParticipantLabel("corp", side)} ${creditText(corpBid)}, ${traceParticipantLabel("runner", side)} ${creditText(runnerBid)}; ${successful ? "Trace erfolgreich" : "Trace abgewehrt"}`
        : phrase(subject, "keine Post-Bid-Link-Fähigkeit genutzt");
    if (resolved && tagsAdded > 0)
      item.title = `${item.title}; ${runnerTagGainOutcomeText(side, tagsAdded)}`;
    item.description =
      resolved && traceValue !== undefined && runnerStrength !== undefined
        ? `Endstand: Trace ${traceValue} gegen Runner-Stärke ${runnerStrength}${linkBonus > 0 ? `; Post-Bid-Link: +${linkBonus}` : ""}.`
        : runnerLink !== undefined || runnerStrength !== undefined
          ? `Runner-Link: ${runnerLink ?? 0}${runnerStrength !== undefined ? `, Runner-Stärke: ${runnerStrength}` : ""}${openedNext ? "; weitere Link-Fähigkeiten verfügbar" : ""}.`
          : undefined;
    item.cardDefinitionId =
      item.cardDefinitionId ?? linkDefinitionId ?? sourceDefinitionId;
    item.cardTitle = applied ? linkTitle : item.cardTitle;
    item.chips.push(
      "Trace",
      ...(applied ? [linkTitle, `+${linkDelta} Link`] : ["Post-Bid-Link"]),
      ...(linkCost > 0
        ? [`-${linkCost} Credit${linkCost === 1 ? "" : "s"}`]
        : []),
      ...(linkBonus > 0 ? [`Gesamt +${linkBonus}`] : []),
      ...(traceValue !== undefined && runnerStrength !== undefined
        ? [`${traceValue}:${runnerStrength}`]
        : []),
      ...(resolved ? [successful ? "Erfolg" : "Fehlschlag"] : []),
      ...(tagsAdded > 0
        ? [`+${tagsAdded} Tag${tagsAdded === 1 ? "" : "s"}`]
        : []),
    );
    return true;
  }
  return false;
}
