import type { EventFacts, EventDraft } from "./event-facts";
import { exposedInstalledCardLocation } from "./locations";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { phrase, creditText, creditLabel, joinChronicleParts } from "./wording";
import {
  privateLookActionText,
  privateLookChips,
  gypsyScheduleAnalyzerChronicleSummary,
} from "./access";
import { numberValue, stringValue } from "./payload";

export function describeRevealAndRunChoice(
  facts: EventFacts,
  item: EventDraft,
): boolean {
  const {
    hiddenZoneAction,
    publicRevealTitleFromPayload,
    payload,
    titleForDefinitionId,
    sourceDefinitionId,
    sourceTitle,
    subject,
    context,
  } = facts;
  if (hiddenZoneAction === "expose_installed_card_review") {
    const exposedTitle =
      publicRevealTitleFromPayload(payload) ??
      titleForDefinitionId(item.cardDefinitionId) ??
      item.cardTitle ??
      "eine installierte Korp-Karte";
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "eine Kartenfähigkeit";
    const location = exposedInstalledCardLocation(payload);
    item.category = "card";
    item.importance = "important";
    item.visibility = "public";
    item.cardDefinitionId =
      cardDefinitionIdValue(payload.publicRevealDefinitionId) ??
      item.cardDefinitionId;
    item.cardTitle = exposedTitle;
    item.title = phrase(
      subject,
      `mit ${source} ${exposedTitle}${location?.sentenceSuffix ?? ""} vorübergehend offengelegt`,
    );
    item.chips.push(source, "Expose", ...(location ? [location.chip] : []));
    return true;
  }
  if (hiddenZoneAction === "p3_33_private_look") {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      item.cardTitle ??
      "eine Karte";
    item.category = "hidden";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${source} genutzt und ${privateLookActionText(payload)}`,
    );
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.chips.push(source, ...privateLookChips(payload));
    return true;
  }
  if (
    hiddenZoneAction === "superior_net_barriers_reveal_walls" ||
    hiddenZoneAction === "encryption_breakthrough_reveal_code_gates"
  ) {
    const revealedCount = numberValue(payload.revealedCount) ?? 0;
    const rezzedCount = numberValue(payload.rezzedMatchingIceCount) ?? 0;
    const countedCount =
      numberValue(payload.countedMatchingIceCount) ??
      revealedCount + rezzedCount;
    const gainedCredits = numberValue(payload.gainedCredits) ?? countedCount;
    const source =
      hiddenZoneAction === "superior_net_barriers_reveal_walls"
        ? "Superior Net Barriers"
        : "Encryption Breakthrough";
    const subtypeLabel =
      hiddenZoneAction === "superior_net_barriers_reveal_walls"
        ? "Wall"
        : "Code Gate";
    item.category = "agenda";
    item.importance = gainedCredits > 0 ? "important" : "normal";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${source} genutzt: ${revealedCount} ${subtypeLabel}${revealedCount === 1 ? "" : "s"} aufgedeckt, ${creditText(gainedCredits)} erhalten`,
    );
    item.description = `${countedCount} ${subtypeLabel}${countedCount === 1 ? "" : "s"} waren aufgedeckt oder gerezzt; davon ${rezzedCount} bereits gerezzt.`;
    item.chips.push(
      source,
      `${revealedCount} Reveal`,
      `${rezzedCount} Rez`,
      `+${gainedCredits} ${creditLabel(gainedCredits)}`,
    );
    return true;
  }
  if (
    stringValue(payload.accessReplacement) ===
    "reveal_rd_until_agenda_store_in_hq"
  ) {
    const summary = gypsyScheduleAnalyzerChronicleSummary(
      payload,
      item.cardTitle,
      context.cardPresentationsById,
    );
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(subject, summary.title);
    item.description = summary.description;
    item.cardDefinitionId = item.cardDefinitionId ?? summary.cardDefinitionId;
    item.cardTitle = summary.sourceTitle;
    item.chips.push(...summary.chips);
    return true;
  }
  if (hiddenZoneAction === "classic_corporate_shuffle_hq_to_rd") {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "Corporate Shuffle";
    const movedCount = numberValue(payload.movedCount) ?? 0;
    item.category = "hidden";
    item.visibility = "public";
    item.title = phrase(
      subject,
      movedCount > 0
        ? `mit ${source} eine verdeckte HQ-Karte in F&E gemischt`
        : `${source} ohne verschobene HQ-Karte abgeschlossen`,
    );
    item.description =
      "Die Identität der gewählten HQ-Karte bleibt für den Runner verborgen.";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = source;
    item.chips.push(source, "HQ → F&E", "Verdeckt");
    return true;
  }
  if (
    hiddenZoneAction === "v1922_corp_archives_to_hq" &&
    numberValue(payload.archivesRevealCount) !== undefined
  ) {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      sourceTitle ??
      "Reclamation Project";
    const revealCount = numberValue(payload.archivesRevealCount) ?? 0;
    const revealedTitles = (stringValue(payload.archivesRevealTitles) ?? "")
      .split(",")
      .map((title) => title.trim())
      .filter(Boolean);
    item.category = "card";
    item.importance = revealCount > 0 ? "important" : "normal";
    item.visibility = "public";
    item.title = phrase(
      subject,
      revealCount > 0
        ? `mit ${source} ${revealCount === 1 ? "ein ICE" : `${revealCount} ICE`} aus Archiv gezeigt und nach HQ genommen`
        : `mit ${source} kein ICE aus Archiv gewählt`,
    );
    item.description =
      revealedTitles.length > 0
        ? `Gezeigt: ${joinChronicleParts(revealedTitles)}.`
        : "Es wurde keine Karte gezeigt oder nach HQ genommen.";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = source;
    item.chips.push(
      source,
      revealCount > 0 ? `${revealCount} Reveal` : "Keine Auswahl",
      ...revealedTitles,
      "Archiv → HQ",
    );
    return true;
  }
  if (hiddenZoneAction === "successful_run_temporary_encounter") {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      stringValue(payload.fortWindowSourceTitle) ??
      "Dr. Dreff";
    const selectedIceTitle = titleForDefinitionId(
      cardDefinitionIdValue(payload.publicRevealDefinitionId),
    );
    const selectedIce = selectedIceTitle ?? "ein ICE aus HQ";
    const selectedIceWithOrigin = selectedIceTitle
      ? `${selectedIceTitle} aus HQ`
      : selectedIce;
    const paid = numberValue(payload.rezCostPaid) ?? 0;
    item.category = "run";
    item.importance = "important";
    item.visibility = "public";
    item.title = phrase(
      subject,
      `${source} genutzt und ${selectedIceWithOrigin} für eine zusätzliche Begegnung gewählt`,
    );
    item.description = `Der Run ist noch nicht erfolgreich. Der Runner muss ${selectedIce} passieren; danach wird das temporäre ICE getrasht.${paid > 0 ? ` Die Korp hat ${creditText(paid)} bezahlt.` : ""}`;
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = source;
    item.chips.push(
      source,
      selectedIce,
      "Temporäre Begegnung",
      ...(paid > 0 ? [creditText(paid)] : []),
    );
    return true;
  }
  if (hiddenZoneAction === "successful_run_intervention_declined") {
    const source =
      titleForDefinitionId(sourceDefinitionId) ??
      stringValue(payload.fortWindowSourceTitle) ??
      "Dr. Dreff";
    item.category = "run";
    item.visibility = "public";
    item.title = phrase(subject, `auf ${source} verzichtet`);
    item.description =
      "Es wurde kein ICE aus HQ gewählt; der erfolgreiche Run setzt mit dem Zugriff fort.";
    item.cardDefinitionId = item.cardDefinitionId ?? sourceDefinitionId;
    item.cardTitle = source;
    item.chips.push(source, "Verzicht", "Run läuft weiter");
    return true;
  }
  return false;
}
