import type { EventFacts, EventDraft } from "./event-facts";
import { numberValue, stringValue } from "./payload";
import {
  phrase,
  creditText,
  sideLabel,
  cardCountText,
  creditLabel,
} from "./wording";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { tagCountText } from "./damage-and-tags";
import {
  isDataFortReclamationInstallPayload,
  isDataFortReclamationRezPayload,
} from "../../actions/action-payload";
import { displayServerLabel } from "./locations";
import { hqCardCountText } from "./run-details";

export function describePreventionAndRezChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const {
    abilityId,
    payload,
    subject,
    sourceDefinitionId,
    titleForDefinitionId,
    sourceTitle,
    hiddenZoneAction,
  } = facts;
  if (abilityId === "arasaka_owns_you_flatline_replacement") {
    const preventedAmount =
      numberValue(payload.preventedAmount) ??
      numberValue(payload.originalAmount) ??
      0;
    const drawnCards = numberValue(payload.drawnCards) ?? 0;
    const removedTags = numberValue(payload.removedTags) ?? 0;
    const coreDamageRemoved = numberValue(payload.coreDamageRemoved) ?? 0;
    const debt = numberValue(payload.futureAgendaPointForfeitPending) ?? 0;
    item.category = "danger";
    item.importance = "critical";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "Arasaka Owns You"} gespielt und ${preventedAmount} Schaden ersetzt`,
    );
    item.description = `${drawnCards} Karten nachgezogen, ${creditText(10)} erhalten, ${removedTags} Tag${removedTags === 1 ? "" : "s"} entfernt${coreDamageRemoved > 0 ? `, ${coreDamageRemoved} Core Damage entfernt` : ""}; die nächsten ${debt} Agenda-Punkte werden forfeitet.`;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Arasaka Owns You",
      "Flatline verhindert",
      "+10 Credits",
      "4 Aktionen Schuld",
      `${debt} Agenda-Punkte`,
    );
    return true;
  }
  if (
    stringValue(payload.imminentEventType) === "add_tag" &&
    typeof payload.eventModificationDecision === "string"
  ) {
    const originalTags =
      numberValue(payload.originalAmount) ??
      numberValue(payload.tagsAdded) ??
      0;
    const finalTags =
      numberValue(payload.finalAmount) ??
      numberValue(payload.tagsAdded) ??
      Math.max(0, originalTags - (numberValue(payload.preventedTags) ?? 0));
    const preventedTags =
      numberValue(payload.preventedTags) ??
      Math.max(0, originalTags - finalTags);
    const trashedCardDefinitionId = cardDefinitionIdValue(
      payload.trashedCardDefinitionId,
    );
    const preventionSourceDefinitionId =
      payload.sourceTrashed === true && trashedCardDefinitionId
        ? trashedCardDefinitionId
        : sourceDefinitionId;
    const preventionSource =
      titleForDefinitionId(preventionSourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle;
    const tagSourceDefinitionId =
      cardDefinitionIdValue(payload.accessEffectSourceDefinitionId) ??
      cardDefinitionIdValue(payload.ambushDefinitionId) ??
      (sourceDefinitionId !== preventionSourceDefinitionId
        ? sourceDefinitionId
        : undefined);
    const tagSource = titleForDefinitionId(tagSourceDefinitionId);
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId =
      item.cardDefinitionId ?? preventionSourceDefinitionId;
    if (preventionSource) item.cardTitle = preventionSource;
    if (payload.eventModificationDecision === "apply" && preventedTags > 0) {
      item.title =
        payload.sourceTrashed === true && preventionSource
          ? phrase(
              subject,
              `${preventionSource} getrasht und ${tagCountText(preventedTags)}${tagSource ? ` durch ${tagSource}` : ""} verhindert`,
            )
          : phrase(
              subject,
              `${tagCountText(preventedTags)}${tagSource ? ` durch ${tagSource}` : ""}${preventionSource ? ` mit ${preventionSource}` : ""} verhindert`,
            );
      item.description =
        finalTags > 0 ? `${tagCountText(finalTags)} bleibt übrig.` : undefined;
      item.chips.push(
        "Tag verhindert",
        `${preventedTags} verhindert`,
        ...(preventionSource ? [preventionSource] : []),
        ...(tagSource ? [tagSource] : []),
        ...(payload.sourceTrashed === true ? ["Source-Trash"] : []),
        ...(finalTags > 0 ? [`${finalTags} übrig`] : []),
      );
    } else {
      item.title = phrase(
        subject,
        tagSource
          ? `keine Tag-Prevention gegen ${tagSource} genutzt`
          : "keine Tag-Prevention genutzt",
      );
      item.description = `${sideLabel("runner")} hat ${tagCountText(finalTags)} erhalten.`;
      item.chips.push(
        "Tag-Prevention",
        "Nicht genutzt",
        ...(preventionSource ? [preventionSource] : []),
        ...(tagSource ? [tagSource] : []),
        ...(finalTags > 0
          ? [`+${finalTags} Tag${finalTags === 1 ? "" : "s"}`]
          : []),
      );
    }
    return true;
  }
  if (
    payload.eventModificationDecision === "apply" &&
    numberValue(payload.preventedAmount) !== undefined
  ) {
    const preventedAmount = numberValue(payload.preventedAmount) ?? 0;
    const damageAmount = numberValue(payload.damageAmount);
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${preventedAmount} Schaden${item.cardTitle ? ` mit ${item.cardTitle}` : ""} verhindert`,
    );
    item.description =
      damageAmount !== undefined
        ? `${damageAmount} Schaden bleibt übrig.`
        : undefined;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Prävention",
      `${preventedAmount} verhindert`,
      ...(damageAmount !== undefined ? [`${damageAmount} übrig`] : []),
    );
    return true;
  }
  if (isDataFortReclamationInstallPayload(payload)) {
    const installedCount = numberValue(payload.installedCount) ?? 0;
    const installedIceCount = numberValue(payload.installedIceCount) ?? 0;
    const installedRootCount = numberValue(payload.installedRootCount) ?? 0;
    const temporaryCreditsProvided =
      numberValue(payload.temporaryCreditsProvided) ?? 0;
    const rezCandidateCount =
      numberValue(payload.dataFortReclamationRezCandidateCount) ?? 0;
    item.category = "hidden";
    item.importance = "important";
    item.visibility = "redacted";
    item.title = phrase(
      subject,
      `${cardCountText(installedCount)} mit Data Fort Reclamation installiert`,
    );
    item.description = `${installedIceCount} ICE und ${installedRootCount} Root-Karte${installedRootCount === 1 ? "" : "n"} wurden verdeckt installiert${rezCandidateCount > 0 ? "; anschließend kann daraus gerezzt werden" : ""}.`;
    item.chips.push(
      "Data Fort",
      `${installedCount} Install`,
      `${installedIceCount} ICE`,
      `${temporaryCreditsProvided} Temp-Credits`,
    );
    return true;
  }
  if (hiddenZoneAction === "v162_priority_requisition_free_rez") {
    const targetDefinitionId = cardDefinitionIdValue(
      payload.priorityRequisitionTargetDefinitionId,
    );
    const rezCostPaid = numberValue(payload.rezCostPaid) ?? 0;
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = targetDefinitionId ?? item.cardDefinitionId;
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "ein ICE"} durch Priority Requisition kostenlos gerezzt`,
    );
    item.description = `Priority Requisition hat die Rez-Kosten auf ${creditText(rezCostPaid)} gesetzt.`;
    item.chips.push(
      "Priority Requisition",
      "Rez",
      `${rezCostPaid} ${creditLabel(rezCostPaid)}`,
    );
    return true;
  }
  if (isDataFortReclamationRezPayload(payload)) {
    const rezzedCount = numberValue(payload.rezzedCount) ?? 0;
    const rezzedIceCount = numberValue(payload.rezzedIceCount) ?? 0;
    const rezzedRootCount = numberValue(payload.rezzedRootCount) ?? 0;
    const temporaryCreditsSpent =
      numberValue(payload.temporaryCreditsSpent) ?? 0;
    const corpCreditsSpent = numberValue(payload.corpCreditsSpent) ?? 0;
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${cardCountText(rezzedCount)} aus Data Fort Reclamation gerezzt`,
    );
    item.description = `${rezzedIceCount} ICE und ${rezzedRootCount} Root-Karte${rezzedRootCount === 1 ? "" : "n"} wurden gerezzt; ${temporaryCreditsSpent} temporäre und ${corpCreditsSpent} normale Credits wurden ausgegeben.`;
    item.chips.push(
      "Data Fort",
      `${rezzedCount} Rez`,
      `${temporaryCreditsSpent} Temp`,
      `${corpCreditsSpent} Credits`,
    );
    return true;
  }
  if (abilityId === "force_rez_or_trash_ice") {
    const targetDefinitionId = cardDefinitionIdValue(
      payload.targetCardDefinitionId,
    );
    const targetTitle = titleForDefinitionId(targetDefinitionId);
    const targetIceLabel =
      displayServerLabel(stringValue(payload.targetIcePositionLabel)) ??
      displayServerLabel(stringValue(payload.targetServerLabel)) ??
      "einem Server";
    const corpDecision = stringValue(payload.corpDecision);
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = targetDefinitionId ?? item.cardDefinitionId;
    if (corpDecision === "rez_ice") {
      const rezCostPaid = numberValue(payload.rezCostPaid) ?? 0;
      item.title = phrase(
        subject,
        `entschieden, ${targetTitle ? `${targetTitle} als ${targetIceLabel}` : targetIceLabel} zu rezzen`,
      );
      item.description = `Rez-Kosten: ${creditText(rezCostPaid)}.`;
      item.chips.push(
        "Forged Activation Orders",
        "Rez",
        `${rezCostPaid} ${creditLabel(rezCostPaid)}`,
        targetIceLabel,
      );
      return true;
    }
    if (corpDecision === "trash_ice") {
      item.title = phrase(
        subject,
        `entschieden, ${targetTitle ? `${targetTitle} als ${targetIceLabel}` : targetIceLabel} zu trashen`,
      );
      item.chips.push("Forged Activation Orders", "Trashen", targetIceLabel);
      return true;
    }
    item.title = phrase(
      subject,
      `${targetIceLabel} für Forged Activation Orders gewählt`,
    );
    item.chips.push("Forged Activation Orders", "Ziel", targetIceLabel);
    return true;
  }
  if (hiddenZoneAction === "aardvark_rez_trash_worm") {
    item.category = "danger";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(subject, "Aardvark gerezzt und Worm getrasht");
    item.cardDefinitionId =
      item.cardDefinitionId ??
      cardDefinitionIdValue(payload.publicRevealDefinitionId);
    item.chips.push("Aardvark", "Rez", "Worm Trash");
    return true;
  }
  if (hiddenZoneAction === "aardvark_declined_worm_use") {
    item.category = "run";
    item.visibility = "public";
    item.title = phrase(subject, "Aardvark nicht gerezzt; Worm wurde genutzt");
    item.chips.push("Aardvark", "Kein Rez", "Worm");
    return true;
  }
  if (abilityId === "successful_hq_run_pay_rez_cost_trash_rezzed_ice") {
    const targetDefinitionId = cardDefinitionIdValue(
      payload.targetCardDefinitionId,
    );
    const targetServerLabel = displayServerLabel(
      stringValue(payload.targetServerLabel),
    );
    const rezCostPaid = numberValue(payload.rezCostPaid) ?? 0;
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${item.cardTitle ?? "ein gerezztes ICE"}${targetServerLabel ? ` in ${targetServerLabel}` : ""} getrasht und ${creditText(rezCostPaid)} bezahlt`,
    );
    item.cardDefinitionId =
      targetDefinitionId ?? item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(
      "Core Command",
      "Trashen",
      `${rezCostPaid} ${creditLabel(rezCostPaid)}`,
      ...(targetServerLabel ? [targetServerLabel] : []),
    );
    return true;
  }
  if (abilityId === "successful_hq_run_corp_pay_to_retain_hq") {
    const retainedCount = numberValue(payload.retainedCount) ?? 0;
    const discardedCount = numberValue(payload.discardedCount) ?? 0;
    const creditsPaid = retainedCount * 2;
    const isYou = subject === "Du";
    item.category = "hidden";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId ?? 325;
    item.title = `Synchronized Attack on HQ: ${subject} ${isYou ? "behältst" : "behält"} ${hqCardCountText(retainedCount)}, ${isYou ? "wirfst" : "wirft"} ${hqCardCountText(discardedCount)} verdeckt ab und ${isYou ? "bezahlst" : "bezahlt"} dafür ${creditText(creditsPaid)}.`;
    item.chips.push(
      "Synchronized Attack",
      `${retainedCount} behalten`,
      `${discardedCount} verdeckt abgeworfen`,
      `${creditsPaid} ${creditLabel(creditsPaid)}`,
    );
    return true;
  }
  return false;
}
